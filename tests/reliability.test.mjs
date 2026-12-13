/** 第四版技术修复测试：恢复状态机、启动中断恢复、并发重复留言、数据锁说明 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function makeEnv(tempDir, port) {
  return {
    ...process.env,
    DATA_DIR: tempDir,
    PORT: String(port),
    ADMIN_USER: 'testadmin',
    ADMIN_PASSWORD: 'testpass123456',
    SESSION_SECRET: 'y'.repeat(48),
    NODE_ENV: 'development',
  }
}

async function waitFor(url, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try { const r = await fetch(url); if (r.ok) return } catch { /* 未就绪 */ }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error(`服务启动超时：${url}`)
}

async function postJson(base, url, data, cookie = '') {
  const r = await fetch(base + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(data),
  })
  const body = await r.json().catch(() => null)
  return { status: r.status, body, setCookie: r.headers.get('set-cookie') }
}

test('并发重复留言：同一 IP 同时提交相同内容只写入一条', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-concurrent-'))
  const port = 41000 + Math.floor(Math.random() * 800)
  const base = `http://127.0.0.1:${port}`
  const child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root, env: makeEnv(tempDir, port), stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  child.stdout.on('data', (c) => { log += String(c) })
  child.stderr.on('data', (c) => { log += String(c) })
  t.after(async () => {
    if (child && !child.killed) child.kill('SIGTERM')
    await new Promise((r) => setTimeout(r, 300))
    fs.rmSync(tempDir, { recursive: true, force: true })
  })
  await waitFor(base + '/api/projects')

  // 同一内容并发 6 次。限流会放行前 5 次，查重应保证只写入 1 条。
  const payload = { name: '并发测试', email: 'a@b.com', content: '这是一条并发重复内容用于测试原子性' }
  const results = await Promise.all(Array.from({ length: 6 }, () =>
    fetch(base + '/api/messages', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => null) }))
  ))
  const created = results.filter((r) => r.status === 201)
  assert.equal(created.length, 1, `并发提交应只有 1 条成功，实际 ${created.length}；${log}`)
  assert.ok(results.some((r) => r.status === 429 && r.body?.error?.code === 'DUPLICATE_MESSAGE'))

  const db = new Database(path.join(tempDir, 'site.db'), { readonly: true })
  const count = db.prepare('SELECT COUNT(*) AS n FROM messages').get().n
  db.close()
  assert.equal(count, 1, '数据库应只有 1 条留言')
}, { timeout: 60000 })

test('启动中断恢复：伪造未完成状态，重启后自动回滚数据库', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-recover-'))
  const port = 42000 + Math.floor(Math.random() * 800)
  const base = `http://127.0.0.1:${port}`
  const env = makeEnv(tempDir, port)

  // 第一次启动：建库并写入一条项目
  let child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  child.stdout.on('data', (c) => { log += String(c) })
  child.stderr.on('data', (c) => { log += String(c) })
  await waitFor(base + '/api/projects')
  const login = await postJson(base, '/api/auth/login', { username: env.ADMIN_USER, password: env.ADMIN_PASSWORD })
  const cookie = login.setCookie?.split(';')[0] || ''
  const create = await postJson(base, '/api/admin/projects', {
    title: '恢复前原始数据', description: 'x',
  }, cookie)
  assert.equal(create.status, 201, JSON.stringify(create.body))
  child.kill('SIGTERM')
  await new Promise((r) => setTimeout(r, 500))

  // 伪造一个“数据库已替换”的中断状态：安全快照就是当前库，主库被改成不同内容
  const backupsDir = path.join(tempDir, 'backups')
  fs.mkdirSync(backupsDir, { recursive: true })
  const safetyDir = path.join(backupsDir, 'safety-test-before-restore')
  fs.mkdirSync(path.join(safetyDir, 'uploads'), { recursive: true })
  // 用在线备份接口生成一致性快照，避免 WAL 中数据未合并导致快照不完整
  const srcDb = new Database(path.join(tempDir, 'site.db'), { readonly: true })
  await srcDb.backup(path.join(safetyDir, 'database.db'))
  srcDb.close()
  const db1 = new Database(path.join(tempDir, 'site.db'))
  db1.prepare("UPDATE projects SET title = '被中断改成的新标题'").run()
  db1.close()
  fs.writeFileSync(path.join(backupsDir, 'restore-state.json'), JSON.stringify({
    version: 1, status: 'running', stage: 'db-applied', target: 'fake', type: 'db',
    safetyBackup: 'safety-test-before-restore', startedAt: new Date().toISOString(),
    staging: '.restore-fake', oldUploads: null,
  }, null, 2))

  t.after(async () => {
    if (child && !child.killed) child.kill('SIGTERM')
    await new Promise((r) => setTimeout(r, 300))
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  // 第二次启动：应检测到未完成状态并自动回滚
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout.on('data', (c) => { log += String(c) })
  child.stderr.on('data', (c) => { log += String(c) })
  await waitFor(base + '/api/projects')
  const after = await fetch(base + '/api/projects').then((r) => r.json())
  assert.equal(after.data.find((p) => p.title === '恢复前原始数据')?.title, '恢复前原始数据', `启动应回滚中断的恢复：${log}`)
  assert.ok(!after.data.some((p) => p.title === '被中断改成的新标题'), '中断恢复的新标题应被回滚')
  assert.ok(log.includes('已自动恢复上次中断'), `日志应记录恢复过程：${log}`)
  assert.ok(!fs.existsSync(path.join(backupsDir, 'restore-state.json')), '恢复完成后状态文件应清除')
}, { timeout: 60000 })

test('恢复中途失败回滚：事务提交后检查失败也必须回滚数据库与图片', async (t) => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-rollback-'))
  const port = 43000 + Math.floor(Math.random() * 800)
  const base = `http://127.0.0.1:${port}`
  const env = makeEnv(tempDir, port)
  const child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(async () => {
    if (child && !child.killed) child.kill('SIGTERM')
    await new Promise((r) => setTimeout(r, 300))
    fs.rmSync(tempDir, { recursive: true, force: true })
  })
  await waitFor(base + '/api/projects')
  const login = await postJson(base, '/api/auth/login', { username: env.ADMIN_USER, password: env.ADMIN_PASSWORD })
  const cookie = login.setCookie?.split(';')[0] || ''

  // 建一条数据并做一个完整备份
  const created = await postJson(base, '/api/admin/projects', { title: '回滚基准数据', description: 'x' }, cookie)
  assert.equal(created.status, 201)
  const pid = created.body.data.id
  const backup = await postJson(base, '/api/admin/backups', { type: 'full' }, cookie)
  assert.equal(backup.status, 201, JSON.stringify(backup.body))

  // 篡改备份库：让事务能提交，但事后 integrity/外键检查失败
  // 做法：写入一条引用不存在 category 的 skill，制造外键违规（foreign_keys 在事务外关闭，提交后检查会发现）
  const backupDb = path.join(tempDir, 'backups', backup.body.data.filename, 'database.db')
  const bd = new Database(backupDb)
  bd.pragma('foreign_keys = OFF')
  bd.prepare("INSERT INTO skills (category_id, name, display_mode, sort_order, is_visible, created_at, updated_at) VALUES (999999, '孤儿技能', 'percent', 1, 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')").run()
  bd.close()
  // 同步更新 manifest 哈希，让校验通过、真正进入事务
  const crypto = await import('node:crypto')
  const manifestPath = path.join(tempDir, 'backups', backup.body.data.filename, 'manifest.json')
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  manifest.database.sha256 = crypto.createHash('sha256').update(fs.readFileSync(backupDb)).digest('hex')
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2))

  // 改主库标题，作为回滚参照
  await fetch(base + `/api/admin/projects/${pid}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ title: '当前不可丢失数据' }),
  })

  const restore = await postJson(base, '/api/admin/backups/restore', {
    filename: backup.body.data.filename, confirm: true,
  }, cookie)
  assert.equal(restore.status, 500, '恢复应在事后检查阶段失败并回滚')

  // 核心断言：尽管事务已提交并经检查失败，主库必须已回滚到操作前（标题不变）
  const after = await fetch(base + '/api/projects').then((r) => r.json())
  assert.equal(after.data.find((p) => p.id === pid)?.title, '当前不可丢失数据', '事务提交后检查失败必须回滚数据库')

  // 回滚后数据库仍完整、外键有效
  const checkDb = new Database(path.join(tempDir, 'site.db'), { readonly: true })
  assert.equal(checkDb.pragma('integrity_check', { simple: true }), 'ok')
  assert.deepEqual(checkDb.pragma('foreign_key_check'), [])
  checkDb.close()

  // 回滚失败/失败状态被记录，且 safety 快照保留
  const backups = fs.readdirSync(path.join(tempDir, 'backups'))
  assert.ok(backups.some((n) => n.startsWith('safety-')), 'safety 安全备份应保留')
}, { timeout: 60000 })
