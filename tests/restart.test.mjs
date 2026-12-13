/** 第六阶段：服务重启后项目、资料、技能经历、图片、留言与 Session 持久化测试 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-restart-test-'))
const port = 45000 + Math.floor(Math.random() * 1000)
const base = `http://127.0.0.1:${port}`
const username = 'testadmin'
const password = 'testpass123456'
let cookie = ''
let child

const env = {
  ...process.env,
  DATA_DIR: tempDir,
  PORT: String(port),
  ADMIN_USER: username,
  ADMIN_PASSWORD: password,
  SESSION_SECRET: 'c'.repeat(48),
}

function startServer() {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'],
  })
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

async function stopServer() {
  if (!child || child.killed) return
  const exited = child.exitCode !== null
  child.kill('SIGTERM')
  if (!exited) {
    await new Promise((resolve) => {
      const done = () => resolve()
      child.once('exit', done)
      setTimeout(done, 3000)
    })
  }
}

async function api(url, options = {}) {
  const response = await fetch(base + url, {
    ...options,
    headers: { ...(options.headers || {}), ...(cookie ? { Cookie: cookie } : {}) },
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

test('重启持久化：内容与 Session 在服务重启后保持', async (t) => {
  startServer()
  t.after(async () => {
    await stopServer()
    fs.rmSync(tempDir, { recursive: true, force: true })
  })
  await waitForServer()

  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200)

  const project = await api('/api/admin/projects', json('POST', {
    title: '重启前项目', description: '持久化测试',
  }))
  assert.equal(project.status, 201)
  const projectId = project.body.data.id

  const profile = await api('/api/admin/profile', json('PUT', { name: '重启前资料' }))
  assert.equal(profile.status, 200)

  const message = await api('/api/messages', json('POST', {
    name: '重启访客', email: 'restart@example.com', content: '重启后仍需存在的留言',
  }))
  assert.equal(message.status, 201)

  const png = await sharp({ create: { width: 12, height: 8, channels: 3, background: { r: 30, g: 60, b: 90 } } }).png().toBuffer()
  const form = new FormData()
  form.append('image', new Blob([png], { type: 'image/png' }), 'restart.png')
  const uploaded = await api('/api/admin/media', { method: 'POST', body: form })
  assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body))
  const imagePath = uploaded.body.data.path

  const skillsBefore = (await api('/api/skills')).body.data.reduce((sum, cat) => sum + cat.items.length, 0)
  const experiencesBefore = (await api('/api/experiences')).body.data.length

  // 重启，使用完全相同的 dataDir 与端口
  await stopServer()
  startServer()
  await waitForServer()

  const projectsAfter = await api('/api/projects')
  assert.ok(projectsAfter.body.data.some((p) => p.id === projectId && p.title === '重启前项目'), '项目应持久化')
  assert.equal((await api('/api/profile')).body.data.name, '重启前资料', '个人资料应持久化')
  assert.equal((await api('/api/skills')).body.data.reduce((sum, cat) => sum + cat.items.length, 0), skillsBefore, '技能应持久化')
  assert.equal((await api('/api/experiences')).body.data.length, experiencesBefore, '经历应持久化')

  // Session 持久化：重启前的 Cookie 仍然有效
  const adminProjects = await api('/api/admin/projects')
  assert.equal(adminProjects.status, 200, 'Session 应持久化，重启后仍可访问管理接口')
  assert.ok((await api('/api/admin/media')).body.data.some((m) => m.path === imagePath), '图片记录应持久化')
  const imageResponse = await fetch(base + imagePath)
  assert.equal(imageResponse.status, 200, '图片文件应持久化且可访问')
  assert.ok((await api('/api/admin/messages')).body.data.some((m) => m.content === '重启后仍需存在的留言'), '留言应持久化')

  // 退出后 Session 失效
  assert.equal((await api('/api/auth/logout', { method: 'POST' })).status, 200)
  assert.equal((await api('/api/admin/projects')).status, 401)
}, { timeout: 90000 })
