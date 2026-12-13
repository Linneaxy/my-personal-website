/** 第二阶段：完整备份与安全恢复测试（独立数据目录，不触碰真实站点数据） */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-backup-test-'))
const port = 39000 + Math.floor(Math.random() * 1000)
const base = `http://127.0.0.1:${port}`
const username = 'testadmin'
const password = 'testpass123456'
let cookie = ''
let child

async function api(url, options = {}) {
  const response = await fetch(base + url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
  })
  const setCookie = response.headers.get('set-cookie')
  if (setCookie) cookie = setCookie.split(';')[0]
  const body = await response.json().catch(() => null)
  return { status: response.status, body }
}

const json = (method, data) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
})

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const response = await fetch(base + '/api/projects')
      if (response.ok) return
    } catch { /* 服务尚未就绪 */ }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('测试服务器启动超时')
}

test('完整备份与恢复：一致性、回滚、外键、保留策略', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: {
      ...process.env,
      DATA_DIR: tempDir,
      PORT: String(port),
      BACKUP_RETENTION: '5',
      ADMIN_USER: username,
      ADMIN_PASSWORD: password,
      SESSION_SECRET: 'x'.repeat(48),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let serverLog = ''
  child.stdout.on('data', (chunk) => { serverLog += String(chunk) })
  child.stderr.on('data', (chunk) => { serverLog += String(chunk) })

  t.after(() => {
    if (child && !child.killed) child.kill('SIGTERM')
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  await waitForServer()
  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200, `登录失败：${JSON.stringify(login.body)} ${serverLog}`)

  // 上传一张真实可解码的 PNG，并创建引用它的项目
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: { r: 10, g: 20, b: 30 } } }).png().toBuffer()
  const form = new FormData()
  form.append('image', new Blob([png], { type: 'image/png' }), 'pixel.png')
  const uploadResponse = await fetch(base + '/api/admin/media', {
    method: 'POST',
    headers: { Cookie: cookie },
    body: form,
  })
  const uploaded = await uploadResponse.json()
  assert.equal(uploadResponse.status, 201, `上传失败：${JSON.stringify(uploaded)}`)
  const imagePath = uploaded.data.path

  const created = await api('/api/admin/projects', json('POST', {
    title: '原始标题', description: '备份测试', coverImage: imagePath,
  }))
  assert.equal(created.status, 201)
  const projectId = created.body.data.id

  const dbBackup = await api('/api/admin/backups', json('POST', { type: 'db' }))
  assert.equal(dbBackup.status, 201, JSON.stringify(dbBackup.body))
  assert.match(dbBackup.body.data.filename, /^backup-db-/)
  // 备份必须包含新增的 site_settings 表，否则恢复会丢失网站设置
  const backupProbe = new Database(path.join(tempDir, 'backups', dbBackup.body.data.filename), { readonly: true })
  assert.equal(backupProbe.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='site_settings'").get().n, 1)
  backupProbe.close()

  const fullBackup = await api('/api/admin/backups', json('POST', { type: 'full' }))
  assert.equal(fullBackup.status, 201, JSON.stringify(fullBackup.body))
  assert.match(fullBackup.body.data.filename, /^backup-full-/)
  assert.equal(fullBackup.body.data.files, 1)

  // 概览应显示最近一次成功备份时间
  const stats = await api('/api/admin/stats')
  assert.equal(stats.status, 200)
  assert.ok(stats.body.data.lastBackupAt, '创建备份后概览应显示最近备份时间')

  const list = await api('/api/admin/backups')
  assert.equal(list.status, 200)
  assert.deepEqual(list.body.data.map((item) => item.type).sort(), ['db', 'full'])

  // 修改数据后再恢复，验证数据库内容回到备份时状态
  await api(`/api/admin/projects/${projectId}`, json('PUT', { title: '被修改的标题' }))
  const beforeRestore = await api('/api/projects')
  assert.equal(beforeRestore.body.data.find((p) => p.id === projectId).title, '被修改的标题')

  const confirmCheck = await api('/api/admin/backups/restore', json('POST', { filename: dbBackup.body.data.filename }))
  assert.equal(confirmCheck.status, 400, '恢复必须二次确认')

  const restoredDb = await api('/api/admin/backups/restore', json('POST', {
    filename: dbBackup.body.data.filename, confirm: true,
  }))
  assert.equal(restoredDb.status, 200, JSON.stringify(restoredDb.body))
  const afterDb = await api('/api/projects')
  assert.equal(afterDb.body.data.find((p) => p.id === projectId).title, '原始标题')

  // 删除图片目录中的文件后恢复完整备份，图片应被还原
  const uploadFile = path.join(tempDir, 'uploads', path.basename(imagePath))
  assert.ok(fs.existsSync(uploadFile), '上传图片应存在')
  fs.unlinkSync(uploadFile)

  const restoredFull = await api('/api/admin/backups/restore', json('POST', {
    filename: fullBackup.body.data.filename, confirm: true,
  }))
  assert.equal(restoredFull.status, 200, JSON.stringify(restoredFull.body))
  assert.ok(fs.existsSync(uploadFile), '完整备份恢复后图片应还原')
  const imageResponse = await fetch(base + imagePath)
  assert.equal(imageResponse.status, 200, '恢复后图片应可公开访问')

  // 数据库恢复后的完整性、外键与自增序列检查
  const checkDb = new Database(path.join(tempDir, 'site.db'), { readonly: true })
  assert.equal(checkDb.pragma('integrity_check', { simple: true }), 'ok')
  assert.deepEqual(checkDb.pragma('foreign_key_check'), [])
  const maxSkill = checkDb.prepare('SELECT COALESCE(MAX(id),0) AS m FROM skills').get().m
  const seqSkill = checkDb.prepare("SELECT COALESCE(seq,0) AS s FROM sqlite_sequence WHERE name='skills'").get().s
  assert.ok(seqSkill >= maxSkill, '自增序列不能小于现有最大 ID')
  checkDb.close()

  // 篡改备份中的图片，恢复应失败且原数据保持不变
  const tamperedFile = path.join(tempDir, 'backups', fullBackup.body.data.filename, 'uploads', path.basename(imagePath))
  fs.writeFileSync(tamperedFile, 'not an image')
  const failed = await api('/api/admin/backups/restore', json('POST', {
    filename: fullBackup.body.data.filename, confirm: true,
  }))
  assert.equal(failed.status, 500, '校验失败的备份不应被恢复')
  assert.ok(fs.existsSync(uploadFile), '恢复失败时当前图片不能被删除')
  const afterFailed = await api('/api/projects')
  assert.equal(afterFailed.body.data.find((p) => p.id === projectId).title, '原始标题', '恢复失败时数据不能被改写')

  // 保留策略：BACKUP_RETENTION=5，再创建 4 份后总数不应超过 5
  for (let i = 0; i < 4; i += 1) {
    const extra = await api('/api/admin/backups', json('POST', { type: 'db' }))
    assert.equal(extra.status, 201)
  }
  const finalList = await api('/api/admin/backups')
  assert.ok(finalList.body.data.length <= 5, `备份数量应受保留策略限制，实际 ${finalList.body.data.length}`)
}, { timeout: 60000 })
