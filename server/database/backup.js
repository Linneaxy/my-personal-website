/**
 * 完整备份与恢复：
 * - 数据库备份（db）：SQLite 一致性快照，单文件 .db
 * - 完整备份（full）：一致性快照 + uploads 全部有效图片 + manifest.json（含哈希清单）
 * - 恢复前自动安全备份，事务外切换外键，失败可回滚数据库与图片
 */
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID, createHash } from 'node:crypto'
import Database from 'better-sqlite3'
import config from '../config.js'
import db from './index.js'
import { runMigrations } from './migrate.js'
import { withDataLock } from './lock.js'

fs.mkdirSync(config.backupDir, { recursive: true })

// 核心表：所有备份都必须具备，完整性校验绝不降级
const CORE_TABLES = [
  'projects', 'site_profile', 'about_contents', 'skills_categories', 'skills',
  'experiences', 'media', 'messages', 'site_settings', 'schema_migrations',
]
// 迁移新增的可选表：旧备份允许缺失，恢复后由 runMigrations 补建；存在时仍参与数据复制与完整性校验
const OPTIONAL_TABLES = ['notes']
const TABLES = [...CORE_TABLES, ...OPTIONAL_TABLES]
const AUTOINC = ['projects', 'skills_categories', 'skills', 'experiences', 'media', 'messages', 'notes']
const DB_RE = /^backup-db-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.db$/
const LEGACY_DB_RE = /^backup-[a-zA-Z0-9-]+\.db$/
const FULL_RE = /^backup-full-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/
const IMAGE_RE = /^[a-f0-9-]+\.(jpg|jpeg|png|gif|webp)$/i
const INDEX_FILE = 'backup-index.json'
const RESTORE_STATE_FILE = 'restore-state.json'

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')
const indexPath = () => path.join(config.backupDir, INDEX_FILE)
const restoreStatePath = () => path.join(config.backupDir, RESTORE_STATE_FILE)

/**
 * 恢复状态机：每次恢复都会写入状态文件，记录 safety 快照、原图片目录、暂存目录。
 * 服务启动时若检测到未完成状态（staged/running），按阶段判断是否需要回滚，
 * 避免强制退出后留下“数据库是新的、图片是旧的”半完成状态。
 */
function readRestoreState() {
  try {
    const data = JSON.parse(fs.readFileSync(restoreStatePath(), 'utf8'))
    if (data?.version === 1 && data.status) return data
  } catch { /* 状态文件不存在或损坏时按“无任务”处理，但保留原文件供人工排查 */ }
  return null
}

function writeRestoreState(state) {
  const temp = path.join(config.backupDir, `.restore-state-${randomUUID()}.tmp`)
  fs.writeFileSync(temp, JSON.stringify({ version: 1, ...state }, null, 2))
  fs.renameSync(temp, restoreStatePath())
}

function clearRestoreState() {
  try { fs.unlinkSync(restoreStatePath()) } catch { /* 已不存在 */ }
}

function readIndex() {
  try {
    const data = JSON.parse(fs.readFileSync(indexPath(), 'utf8'))
    if (data?.version === 1 && data.items && typeof data.items === 'object') return data
  } catch { /* 索引损坏时按空索引重建 */ }
  return { version: 1, items: {} }
}

function writeIndex(index) {
  const temp = path.join(config.backupDir, `.index-${randomUUID()}.tmp`)
  fs.writeFileSync(temp, JSON.stringify(index, null, 2))
  fs.renameSync(temp, indexPath())
}

function sha256(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex')
}

function dirSize(dir) {
  let total = 0
  for (const name of fs.readdirSync(dir)) {
    const item = path.join(dir, name)
    const stat = fs.statSync(item)
    total += stat.isDirectory() ? dirSize(item) : stat.size
  }
  return total
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const name of fs.readdirSync(src)) {
    const from = path.join(src, name)
    const to = path.join(dest, name)
    if (fs.statSync(from).isDirectory()) copyDir(from, to)
    else fs.copyFileSync(from, to)
  }
}

/** 仅靠文件头识别图片真实格式，过滤伪装文件 */
function isImageFile(file) {
  const fd = fs.openSync(file, 'r')
  const buf = Buffer.alloc(12)
  let read = 0
  try { read = fs.readSync(fd, buf, 0, 12, 0) } finally { fs.closeSync(fd) }
  if (read < 4) return false
  return (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
    || (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)
    || buf.subarray(0, 3).toString('ascii') === 'GIF'
    || (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP')
}

/** 备份前确认数据库引用的图片都还在，避免生成不一致的备份 */
function assertUploadsConsistent(dir = config.uploadDir) {
  fs.mkdirSync(dir, { recursive: true })
  const names = db.prepare('SELECT filename FROM media').all().map((row) => row.filename)
  for (const name of names) {
    if (!IMAGE_RE.test(name)) throw new Error(`素材记录文件名非法：${name}`)
    const file = path.join(dir, path.basename(name))
    if (!fs.existsSync(file)) throw new Error(`图片文件缺失，无法创建完整备份：${name}`)
  }
}

/** notes 表一旦存在必须具备的完整字段，防止残缺表通过校验 */
const NOTE_COLUMNS = [
  'id', 'title', 'slug', 'summary', 'content', 'category', 'tags',
  'status', 'published_at', 'created_at', 'updated_at',
]

/** 数据库结构与完整性验证（在快照上执行，不影响主库） */
function validateDatabaseFile(file) {
  if (!fs.existsSync(file)) throw new Error('数据库快照不存在')
  const probe = new Database(file, { readonly: true })
  try {
    // 核心表缺一不可：完整性校验绝不因新表兼容而降级
    for (const table of CORE_TABLES) {
      const exists = probe.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name=?").get(table).n
      if (!exists) throw new Error(`备份数据库缺少表：${table}`)
    }
    // 迁移新增表：旧备份允许缺失（恢复后由 runMigrations 补建）；若存在则校验字段完整
    for (const table of OPTIONAL_TABLES) {
      const exists = probe.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name=?").get(table).n
      if (!exists) continue
      const cols = probe.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name)
      for (const column of NOTE_COLUMNS) {
        if (!cols.includes(column)) throw new Error(`备份数据库表 ${table} 缺少字段：${column}`)
      }
    }
    // 整库级检查不受可选表影响，覆盖所有实际存在的表
    if (probe.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('备份数据库完整性检查失败')
    if (probe.pragma('foreign_key_check').length) throw new Error('备份数据库外键检查失败')
    return Number(probe.prepare('SELECT MAX(version) AS v FROM schema_migrations').get().v || 0)
  } finally {
    probe.close()
  }
}

/** 验证完整备份目录：manifest、哈希、图片格式、数据库引用一致性 */
function validateFullBackup(dir) {
  const manifestPath = path.join(dir, 'manifest.json')
  if (!fs.existsSync(manifestPath)) throw new Error('完整备份缺少 manifest.json')
  let manifest
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) } catch { throw new Error('manifest.json 格式错误') }
  if (manifest.format !== 'full-backup' || manifest.version !== 1) throw new Error('完整备份格式版本不兼容')

  const dbFile = path.join(dir, 'database.db')
  if (!fs.existsSync(dbFile)) throw new Error('完整备份缺少数据库文件')
  const schemaVersion = validateDatabaseFile(dbFile)
  if (manifest.database?.sha256 && sha256(dbFile) !== manifest.database.sha256) {
    throw new Error('备份数据库哈希校验失败')
  }

  const uploadsDir = path.join(dir, 'uploads')
  if (!fs.existsSync(uploadsDir)) throw new Error('完整备份缺少图片目录')
  for (const item of manifest.uploads || []) {
    if (!IMAGE_RE.test(item.filename)) throw new Error(`备份包含非法文件名：${item.filename}`)
    const file = path.join(uploadsDir, path.basename(item.filename))
    if (!fs.existsSync(file)) throw new Error(`备份图片缺失：${item.filename}`)
    if (sha256(file) !== item.sha256) throw new Error(`备份图片哈希校验失败：${item.filename}`)
    if (!isImageFile(file)) throw new Error(`备份图片格式无效：${item.filename}`)
  }

  const probe = new Database(dbFile, { readonly: true })
  let referenced
  try { referenced = probe.prepare('SELECT filename FROM media').all().map((row) => row.filename) } finally { probe.close() }
  const backed = new Set((manifest.uploads || []).map((item) => item.filename))
  for (const name of referenced) {
    if (!backed.has(name)) throw new Error(`备份缺少数据库引用的图片：${name}`)
  }
  return { manifest, schemaVersion }
}

/** 恢复后确认数据库引用与图片文件一一对应 */
function checkFinalConsistency() {
  const names = db.prepare('SELECT filename FROM media').all().map((row) => row.filename)
  for (const name of names) {
    if (!fs.existsSync(path.join(config.uploadDir, path.basename(name)))) {
      throw new Error(`恢复后图片缺失：${name}`)
    }
  }
  const refs = [
    ...db.prepare("SELECT cover_image AS p FROM projects WHERE cover_image LIKE '/uploads/%'").all(),
    ...db.prepare("SELECT avatar AS p FROM site_profile WHERE avatar LIKE '/uploads/%'").all(),
  ]
  for (const row of refs) {
    const name = path.basename(row.p)
    if (!fs.existsSync(path.join(config.uploadDir, name))) {
      throw new Error(`恢复后被引用的图片缺失：${name}`)
    }
  }
}

/**
 * 从指定快照覆盖主库：只负责事务替换，外键开关必须在事务外执行。
 * 事务一旦提交，主库即视为“已修改”；调用方据此决定是否需要回滚。
 * 注意：这里刻意不做事后检查——把“是否提交”与“检查是否通过”解耦，
 * 避免事务已提交但检查失败时调用方误判为未修改而跳过回滚。
 */
function applyDatabaseFrom(sourcePath) {
  validateDatabaseFile(sourcePath)
  db.exec(`ATTACH DATABASE '${sourcePath.replace(/'/g, "''")}' AS restore_src`)
  try {
    db.pragma('foreign_keys = OFF') // 事务外，事务内执行该 PRAGMA 无效
    try {
      db.transaction(() => {
        for (const table of TABLES) {
          db.exec(`DELETE FROM ${table}`)
          // 只复制双方共有的列：旧备份恢复到新增列（如 media.width/height）后的库仍可成功
          const targetCols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name)
          const sourceCols = db.prepare(`PRAGMA restore_src.table_info(${table})`).all().map((c) => c.name)
          const common = targetCols.filter((name) => sourceCols.includes(name))
          if (!common.length) continue
          const columns = common.join(', ')
          db.exec(`INSERT INTO ${table} (${columns}) SELECT ${columns} FROM restore_src.${table}`)
        }
        // 同步自增序列，避免恢复后新记录 ID 与旧数据冲突
        db.exec('DELETE FROM sqlite_sequence')
        const hasSequence = db.prepare("SELECT COUNT(*) AS n FROM restore_src.sqlite_master WHERE type='table' AND name='sqlite_sequence'").get().n
        if (hasSequence) {
          db.exec('INSERT INTO sqlite_sequence (name, seq) SELECT name, seq FROM restore_src.sqlite_sequence')
        } else {
          for (const table of AUTOINC) {
            db.exec(`INSERT INTO sqlite_sequence (name, seq) SELECT '${table}', COALESCE(MAX(id), 0) FROM ${table}`)
          }
        }
      })()
    } finally {
      db.pragma('foreign_keys = ON') // 事务外重新开启
    }
  } finally {
    db.exec('DETACH DATABASE restore_src')
  }
}

/** 恢复后数据库自检；独立于事务提交，失败时调用方必须回滚 */
function validateRestoredDatabase() {
  if (db.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('恢复后数据库完整性检查失败')
  if (db.pragma('foreign_key_check').length) throw new Error('恢复后外键检查失败')
  for (const table of AUTOINC) {
    const seq = db.prepare('SELECT seq FROM sqlite_sequence WHERE name=?').get(table)?.seq || 0
    const max = db.prepare(`SELECT COALESCE(MAX(id), 0) AS m FROM ${table}`).get().m
    if (seq < max) throw new Error(`恢复后自增序列不正确：${table}`)
  }
}

/** 安全备份最多保留 3 份，避免恢复操作无限堆积磁盘占用 */
function pruneSafety() {
  const dirs = fs.readdirSync(config.backupDir)
    .filter((name) => /^safety-\d{4}-/.test(name))
    .sort()
  for (const name of dirs.slice(0, Math.max(0, dirs.length - 3))) {
    fs.rmSync(path.join(config.backupDir, name), { recursive: true, force: true })
  }
}

/**
 * 清理进程异常退出时残留的临时目录（超过 24 小时）。
 * 注意：只有当没有“未完成恢复任务”时才清理 .restore-* 与 uploads.old-*，
 * 因为这些可能是异常退出后等待启动时回滚的现场，不能当作普通垃圾删除。
 */
function cleanupTemp() {
  const now = Date.now()
  const state = readRestoreState()
  const hasPendingRestore = state && (state.status === 'staged' || state.status === 'running')
  for (const name of fs.readdirSync(config.backupDir)) {
    if (!/^\.(staging|restore)-/.test(name)) continue
    if (hasPendingRestore && /^\.restore-/.test(name)) continue // 恢复现场保留
    const full = path.join(config.backupDir, name)
    if (now - fs.statSync(full).mtimeMs > 24 * 3600 * 1000) {
      fs.rmSync(full, { recursive: true, force: true })
    }
  }
  if (hasPendingRestore) return
  // 无未完成任务时，清理孤立的 uploads.old-*（超过 24 小时）
  try {
    for (const name of fs.readdirSync(config.dataDir)) {
      if (!/^uploads\.old-/.test(name)) continue
      const full = path.join(config.dataDir, name)
      if (now - fs.statSync(full).mtimeMs > 24 * 3600 * 1000) {
        fs.rmSync(full, { recursive: true, force: true })
      }
    }
  } catch { /* dataDir 尚未建立时忽略 */ }
}

async function createSafetyBackup(tag) {
  const dir = path.join(config.backupDir, `safety-${stamp()}-${tag}`)
  fs.mkdirSync(path.join(dir, 'uploads'), { recursive: true })
  await db.backup(path.join(dir, 'database.db'))
  if (fs.existsSync(config.uploadDir)) copyDir(config.uploadDir, path.join(dir, 'uploads'))
  pruneSafety()
  return dir
}

/** 严格文件名校验，返回备份信息；不会读取备份目录外的任何文件 */
export function getBackupInfo(filename) {
  if (typeof filename !== 'string') return null
  const name = path.basename(filename)
  if (name !== filename) return null
  const meta = readIndex().items[name] || {}

  if (name.endsWith('.db') && (DB_RE.test(name) || LEGACY_DB_RE.test(name))) {
    const full = path.join(config.backupDir, name)
    if (fs.existsSync(full) && fs.statSync(full).isFile()) {
      return { type: 'db', filename: name, path: full, ...meta }
    }
  }
  if (FULL_RE.test(name)) {
    const full = path.join(config.backupDir, name)
    if (fs.existsSync(path.join(full, 'manifest.json'))) {
      return { type: 'full', filename: name, path: full, ...meta }
    }
  }
  return null
}

export function getBackupPath(filename) {
  return getBackupInfo(filename)?.path || null
}

export function listBackups() {
  const index = readIndex()
  const items = []
  for (const filename of fs.readdirSync(config.backupDir)) {
    const info = getBackupInfo(filename)
    if (!info) continue
    const meta = index.items[filename] || {}
    const stat = fs.statSync(info.path)
    items.push({
      filename,
      type: info.type,
      createdAt: meta.createdAt || new Date(stat.mtimeMs).toISOString(),
      size: meta.size || (stat.isDirectory() ? dirSize(info.path) : stat.size),
      files: meta.files || 0,
      schemaVersion: meta.schemaVersion ?? null,
      restoredAt: meta.restoredAt || null,
      restoreStatus: meta.restoreStatus || null,
      restores: meta.restores || [],
    })
  }
  return items.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

/** 新备份成功创建后才删除旧备份，且只删除自己生成的目录/文件 */
function pruneBackups(index) {
  const entries = Object.entries(index.items)
    .filter(([, meta]) => meta.type === 'db' || meta.type === 'full')
    .sort((a, b) => String(b[1].createdAt || '').localeCompare(String(a[1].createdAt || '')))
  if (entries.length <= config.backupRetention) return
  for (const [name] of entries.slice(config.backupRetention)) {
    const info = getBackupInfo(name)
    if (!info) continue
    if (info.type === 'full') fs.rmSync(info.path, { recursive: true, force: true })
    else fs.unlinkSync(info.path)
    delete index.items[name]
  }
  writeIndex(index)
}

/** type = db | full；返回备份元数据 */
export function createBackup(type = 'db') {
  return withDataLock(async () => {
    cleanupTemp()
    const kind = type === 'full' ? 'full' : 'db'
    const name = `${kind === 'full' ? 'backup-full-' : 'backup-db-'}${stamp()}${kind === 'full' ? '' : '.db'}`
    const createdAt = new Date().toISOString()
    const index = readIndex()
    try {
      if (kind === 'db') {
        const target = path.join(config.backupDir, name)
        await db.backup(target)
        index.items[name] = { type: 'db', createdAt, size: fs.statSync(target).size, files: 0, restores: [] }
      } else {
        assertUploadsConsistent()
        const staging = path.join(config.backupDir, `.staging-${name}-${randomUUID()}`)
        fs.mkdirSync(path.join(staging, 'uploads'), { recursive: true })
        try {
          await db.backup(path.join(staging, 'database.db'))
          const files = []
          for (const entry of fs.readdirSync(config.uploadDir)) {
            if (!IMAGE_RE.test(entry)) continue
            const source = path.join(config.uploadDir, entry)
            if (!fs.statSync(source).isFile() || !isImageFile(source)) continue
            const dest = path.join(staging, 'uploads', entry)
            fs.copyFileSync(source, dest)
            files.push({ filename: entry, size: fs.statSync(dest).size, sha256: sha256(dest) })
          }
          const versionRow = db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get()
          const manifest = {
            format: 'full-backup', version: 1, type: 'full', createdAt,
            schemaVersion: Number(versionRow?.v || 0),
            database: { filename: 'database.db', sha256: sha256(path.join(staging, 'database.db')) },
            uploads: files,
            counts: { files: files.length, bytes: files.reduce((sum, item) => sum + item.size, 0) },
          }
          fs.writeFileSync(path.join(staging, 'manifest.json'), JSON.stringify(manifest, null, 2))
          const target = path.join(config.backupDir, name)
          if (fs.existsSync(target)) throw new Error('备份目录已存在，请稍后重试')
          fs.renameSync(staging, target)
          index.items[name] = {
            type: 'full', createdAt, size: dirSize(target), files: files.length,
            schemaVersion: manifest.schemaVersion, restores: [],
          }
        } finally {
          if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true })
        }
      }
      writeIndex(index)
      pruneBackups(index)
      const saved = readIndex().items[name] || {}
      return { filename: name, type: kind, createdAt, size: saved.size || 0, files: saved.files || 0 }
    } catch (err) {
      const target = path.join(config.backupDir, name)
      if (fs.existsSync(target)) {
        if (kind === 'full') fs.rmSync(target, { recursive: true, force: true })
        else fs.unlinkSync(target)
      }
      delete index.items[name]
      writeIndex(index)
      throw err
    }
  })
}

/** 恢复：先安全备份 → 暂存校验 → 数据库恢复 → 图片替换 → 一致性验证，任一步失败均回滚 */
export function restoreBackup(filename) {
  return withDataLock(async () => {
    cleanupTemp()
    const info = getBackupInfo(filename)
    if (!info) throw new Error('备份不存在或文件名不合法')
    const safetyDir = await createSafetyBackup('before-restore')
    const staging = path.join(config.backupDir, `.restore-${randomUUID()}`)
    const state = {
      status: 'staged', target: info.filename, type: info.type,
      safetyBackup: path.basename(safetyDir), startedAt: new Date().toISOString(),
      staging: path.basename(staging), oldUploads: null, stage: 'staged',
    }
    writeRestoreState(state) // 状态 1：安全快照已就绪
    let oldUploads = null
    let dbCommitted = false   // 数据库事务是否已提交（提交后任何失败都必须回滚数据库）
    let picturesSwapped = false
    const index = readIndex()

    try {
      fs.mkdirSync(staging, { recursive: true })
      let dbSource
      if (info.type === 'db') {
        dbSource = path.join(staging, 'database.db')
        fs.copyFileSync(info.path, dbSource)
        validateDatabaseFile(dbSource)
      } else {
        copyDir(info.path, staging)
        validateFullBackup(staging)
        dbSource = path.join(staging, 'database.db')
      }

      applyDatabaseFrom(dbSource)
      dbCommitted = true // 事务已提交，从这一刻起任何失败都要回滚数据库
      state.stage = 'db-applied'
      state.status = 'running'
      writeRestoreState(state) // 状态 2：数据库已替换

      if (info.type === 'full') {
        oldUploads = path.join(config.dataDir, `uploads.old-${randomUUID()}`)
        fs.renameSync(config.uploadDir, oldUploads)
        state.oldUploads = path.basename(oldUploads)
        state.stage = 'uploads-moved'
        writeRestoreState(state) // 状态 3：原图片已挪走
        try {
          fs.renameSync(path.join(staging, 'uploads'), config.uploadDir)
          picturesSwapped = true
          state.stage = 'uploads-swapped'
          writeRestoreState(state) // 状态 4：新图片已就位
        } catch (err) {
          fs.renameSync(oldUploads, config.uploadDir)
          oldUploads = null
          state.oldUploads = null
          state.stage = 'db-applied'
          writeRestoreState(state)
          throw err
        }
      }
      checkFinalConsistency()

      // 旧备份可能没有迁移新增表（如 notes）：数据复制完成后补跑迁移，建表并登记版本。
      // 此步在 dbCommitted=true 之后、try 块之内；一旦失败即进入 catch 回滚到 safety 快照，原数据不丢失。
      runMigrations(db)

      const meta = index.items[info.filename] || { type: info.type, createdAt: new Date().toISOString() }
      meta.restores = Array.isArray(meta.restores) ? meta.restores : []
      meta.restores.push({ at: new Date().toISOString(), status: 'success', safetyBackup: path.basename(safetyDir) })
      meta.restoreStatus = 'success'
      meta.restoredAt = new Date().toISOString()
      index.items[info.filename] = meta
      writeIndex(index)
      clearRestoreState() // 终态：清除状态文件

      return { restored: true, filename: info.filename, type: info.type, safetyBackup: path.basename(safetyDir) }
    } catch (err) {
      let rollbackError = null
      const safeUploads = path.join(safetyDir, 'uploads')
      // 图片回滚：优先用仍保留的原目录（原子 rename 恢复），否则从 safety 快照复制
      if (picturesSwapped || (oldUploads && fs.existsSync(oldUploads))) {
        try {
          if (fs.existsSync(config.uploadDir)) fs.rmSync(config.uploadDir, { recursive: true, force: true })
          if (oldUploads && fs.existsSync(oldUploads)) fs.renameSync(oldUploads, config.uploadDir)
          else if (fs.existsSync(safeUploads)) copyDir(safeUploads, config.uploadDir)
          else throw new Error('安全备份中缺少图片目录')
          oldUploads = null
          picturesSwapped = false
        } catch (e) { rollbackError = e }
      }
      // 数据库回滚：只要事务提交过就必须恢复，不依赖 applyDatabaseFrom 是否“整体成功”
      if (dbCommitted) {
        try { applyDatabaseFrom(path.join(safetyDir, 'database.db')) } catch (e) { rollbackError ||= e }
      }
      // 回滚后复检：确保数据库完整、外键有效；若仍不一致，明确标记回滚失败
      if (dbCommitted) {
        try { validateRestoredDatabase() } catch (e) { rollbackError ||= e }
      }

      // 若回滚失败，保留 safety 快照与现场文件，状态标记为 rollback-failed，绝不自动删除
      if (rollbackError) {
        state.status = 'rollback-failed'
        state.stage = 'rolled-back-with-error'
        state.error = err.message
        state.rollbackError = rollbackError.message
        state.finishedAt = new Date().toISOString()
        writeRestoreState(state)
      } else {
        state.status = 'failed'
        state.stage = 'rolled-back'
        state.error = err.message
        state.finishedAt = new Date().toISOString()
        writeRestoreState(state)
      }
      try {
        const meta = index.items[info.filename] || { type: info.type }
        meta.restores = Array.isArray(meta.restores) ? meta.restores : []
        meta.restores.push({ at: new Date().toISOString(), status: rollbackError ? 'rollback-failed' : 'failed', error: err.message })
        meta.restoreStatus = rollbackError ? 'rollback-failed' : 'failed'
        meta.restoredAt = new Date().toISOString()
        index.items[info.filename] = meta
        writeIndex(index)
      } catch { /* 记录失败状态失败时不影响原错误 */ }
      if (oldUploads && fs.existsSync(oldUploads)) {
        err.message += `；原图片目录已保留在 ${oldUploads}，可从 safety 备份中恢复`
      }
      if (rollbackError) err.message += `；回滚失败：${rollbackError.message}；安全备份与现场已保留，请人工处理`
      throw err
    } finally {
      // 仅当没有未解决现场时才删除暂存目录；rollback-failed 时保留现场供排查/启动恢复
      if (!readRestoreState()?.status?.includes('rollback')) {
        if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true })
      }
    }
  })
}

/**
 * 服务启动时调用：检测并恢复上一次被强制中断的恢复任务。
 * 根据状态里的 stage 判断已完成到哪一步，只回滚确实动过的部分；
 * 若现场文件缺失或无法判断，保留所有相关文件并记录日志，不自动删除。
 */
export function recoverInterruptedRestore() {
  const state = readRestoreState()
  if (!state || (state.status !== 'staged' && state.status !== 'running')) return null

  const safetyDir = path.join(config.backupDir, state.safetyBackup || '')
  const safetyDb = path.join(safetyDir, 'database.db')
  const logs = []

  // 校验安全快照是否可用；缺失则不能安全回滚，保留现场等待人工处理
  try {
    if (!state.safetyBackup || !fs.existsSync(safetyDb)) throw new Error('安全备份缺失')
    validateDatabaseFile(safetyDb)
  } catch (err) {
    console.error(`[restore] 检测到未完成的恢复任务，但安全备份不可用，已保留现场等待人工处理：${err.message}`)
    return { recovered: false, reason: 'safety-backup-unavailable', state }
  }

  try {
    // 阶段 db-applied / uploads-moved / uploads-swapped 都可能已经改动了数据库
    if (['db-applied', 'uploads-moved', 'uploads-swapped'].includes(state.stage)) {
      applyDatabaseFrom(safetyDb)
      logs.push('数据库已回滚到恢复前状态')
    }
    // 图片回滚：uploads-moved（原图挪走）或 uploads-swapped（新图就位）
    if (['uploads-moved', 'uploads-swapped'].includes(state.stage)) {
      const oldUploads = state.oldUploads ? path.join(config.dataDir, state.oldUploads) : null
      if (fs.existsSync(config.uploadDir)) fs.rmSync(config.uploadDir, { recursive: true, force: true })
      if (oldUploads && fs.existsSync(oldUploads)) {
        fs.renameSync(oldUploads, config.uploadDir)
        logs.push('图片已从 uploads.old 恢复')
      } else if (fs.existsSync(path.join(safetyDir, 'uploads'))) {
        copyDir(path.join(safetyDir, 'uploads'), config.uploadDir)
        logs.push('图片已从 safety 快照恢复')
      } else {
        throw new Error('原图片目录与安全快照均缺失，无法恢复图片')
      }
    }
    // 回滚后自检
    validateRestoredDatabase()
    logs.push('回滚后数据库完整性与外键检查通过')
    clearRestoreState()
    console.log(`[restore] 已自动恢复上次中断的备份恢复任务：${logs.join('；')}`)
    return { recovered: true, logs, state }
  } catch (err) {
    console.error(`[restore] 自动恢复中断任务失败：${err.message}；已保留现场等待人工处理`)
    return { recovered: false, reason: err.message, state }
  }
}
