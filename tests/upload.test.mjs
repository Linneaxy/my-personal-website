/** 第五阶段：图片真实解码、尺寸/像素限制、失败清理、引用保护与迁移字段测试 */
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
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-upload-test-'))
const uploadDir = path.join(tempDir, 'uploads')
const port = 42000 + Math.floor(Math.random() * 1000)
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

function uploadImage(buffer, filename = 'photo.png', type = 'image/png') {
  const form = new FormData()
  form.append('image', new Blob([buffer], { type }), filename)
  return api('/api/admin/media', { method: 'POST', body: form })
}

function countUploads() {
  return fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir).length : 0
}

function makeImage(width, height, format = 'png') {
  const pipeline = sharp({ create: { width, height, channels: 3, background: { r: 20, g: 80, b: 160 } } })
  return format === 'jpeg' ? pipeline.jpeg().toBuffer() : pipeline.png().toBuffer()
}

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

test('图片上传：解码校验、尺寸像素限制、失败清理、引用保护与迁移字段', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: {
      ...process.env,
      DATA_DIR: tempDir,
      PORT: String(port),
      ADMIN_USER: username,
      ADMIN_PASSWORD: password,
      SESSION_SECRET: 's'.repeat(48),
      MAX_IMAGE_DIMENSION: '100',
      MAX_IMAGE_PIXELS: '5000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(async () => {
    if (child && !child.killed) child.kill('SIGTERM')
    if (child && child.exitCode === null) {
      await new Promise((resolve) => {
        const done = () => resolve()
        child.once('exit', done)
        setTimeout(done, 3000)
      })
    }
    fs.rmSync(tempDir, { recursive: true, force: true })
  })
  await waitForServer()

  const good = await makeImage(40, 30)
  const unauthorized = await uploadImage(good)
  assert.equal(unauthorized.status, 401, '未登录不能上传图片')

  const login = await api('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  assert.equal(login.status, 200)

  // 合法图片：真实解码成功，返回宽高，公开地址可访问
  const okUpload = await uploadImage(good)
  assert.equal(okUpload.status, 201, JSON.stringify(okUpload.body))
  assert.equal(okUpload.body.data.width, 40)
  assert.equal(okUpload.body.data.height, 30)
  assert.equal(countUploads(), 1)
  const publicFile = await fetch(base + okUpload.body.data.path)
  assert.equal(publicFile.status, 200)
  const decoded = await sharp(Buffer.from(await publicFile.arrayBuffer())).metadata()
  assert.equal(decoded.width, 40)
  assert.equal(decoded.height, 30)

  // 非法内容、残缺图片：魔数/解码失败后不留文件
  const fake = await uploadImage(Buffer.from('this is definitely not an image'), 'fake.png')
  assert.equal(fake.status, 400)
  assert.equal(fake.body.error.code, 'INVALID_FILE_CONTENT')
  assert.equal(countUploads(), 1)

  const truncated = await uploadImage(good.subarray(0, 40), 'broken.png')
  assert.equal(truncated.status, 400)
  assert.equal(truncated.body.error.code, 'INVALID_IMAGE_CONTENT')
  assert.equal(countUploads(), 1)

  // 超过 multer 大小限制
  const huge = await uploadImage(Buffer.alloc(6 * 1024 * 1024, 7), 'huge.png')
  assert.equal(huge.status, 400)
  assert.equal(huge.body.error.code, 'FILE_TOO_LARGE')
  assert.equal(countUploads(), 1)

  // 单边尺寸与总像素上限
  const tooWide = await uploadImage(await makeImage(200, 50), 'wide.png')
  assert.equal(tooWide.status, 400)
  assert.equal(tooWide.body.error.code, 'IMAGE_DIMENSION_TOO_LARGE')
  assert.equal(countUploads(), 1)

  const tooManyPixels = await uploadImage(await makeImage(100, 60), 'pixels.png')
  assert.equal(tooManyPixels.status, 400)
  assert.equal(tooManyPixels.body.error.code, 'IMAGE_PIXELS_TOO_MANY')
  assert.equal(countUploads(), 1)

  // JPEG 重编码后仍可正常解码，尺寸信息正确
  const jpeg = await uploadImage(await makeImage(30, 20, 'jpeg'), 'photo.jpg', 'image/jpeg')
  assert.equal(jpeg.status, 201, JSON.stringify(jpeg.body))
  assert.equal(jpeg.body.data.width, 30)
  assert.equal(jpeg.body.data.height, 20)
  assert.equal(countUploads(), 2)

  // 正在使用的图片不能直接删除
  const projects = await api('/api/admin/projects')
  assert.equal(projects.status, 200)
  const projectId = projects.body.data[0].id
  const usedPath = okUpload.body.data.path
  const linked = await api(`/api/admin/projects/${projectId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ coverImage: usedPath }),
  })
  assert.equal(linked.status, 200, JSON.stringify(linked.body))
  const inUse = await api(`/api/admin/media/${okUpload.body.data.id}`, { method: 'DELETE' })
  assert.equal(inUse.status, 409)
  assert.equal(inUse.body.error.code, 'MEDIA_IN_USE')
  await api(`/api/admin/projects/${projectId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ coverImage: '' }),
  })

  // 数据库写入失败时，已落盘但未登记的图片必须被清理
  const db = new Database(path.join(tempDir, 'site.db'))
  db.exec('ALTER TABLE media RENAME TO media_disabled')
  const dbFailure = await uploadImage(await makeImage(20, 20), 'orphan.png')
  db.exec('ALTER TABLE media_disabled RENAME TO media')
  assert.equal(dbFailure.status, 400, JSON.stringify(dbFailure.body))
  assert.equal(countUploads(), 2, '数据库写入失败不能留下未登记图片')

  // 迁移字段与数据完整性
  const columns = db.prepare('PRAGMA table_info(media)').all().map((c) => c.name)
  assert.ok(columns.includes('width') && columns.includes('height'), 'v7 迁移应增加宽高字段')
  assert.ok(db.prepare('SELECT MAX(version) AS v FROM schema_migrations').get().v >= 7, 'v7 宽高迁移应已应用')
  const row = db.prepare('SELECT width, height FROM media WHERE id = ?').get(okUpload.body.data.id)
  assert.equal(row.width, 40)
  assert.equal(row.height, 30)
  db.close()
}, { timeout: 90000 })
