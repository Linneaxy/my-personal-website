/** 第六阶段：登录权限、项目 CRUD 与登录限流测试 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-auth-test-'))
const port = 43000 + Math.floor(Math.random() * 1000)
const base = `http://127.0.0.1:${port}`
const username = 'testadmin'
const password = 'testpass123456'
let cookie = ''
let child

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

test('登录权限与项目管理：鉴权、CRUD、退出、限流', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: {
      ...process.env,
      DATA_DIR: tempDir,
      PORT: String(port),
      ADMIN_USER: username,
      ADMIN_PASSWORD: password,
      SESSION_SECRET: 'a'.repeat(48),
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

  // 未登录：公开读可用，所有管理接口拒绝
  assert.equal((await api('/api/auth/me')).body.data.authenticated, false)
  assert.equal((await api('/api/admin/projects')).status, 401)
  assert.equal((await api('/api/admin/projects', json('POST', { title: '越权项目' }))).status, 401)

  // 错误密码不能登录
  const wrong = await api('/api/auth/login', json('POST', { username, password: 'wrong-password' }))
  assert.equal(wrong.status, 401)
  assert.equal(wrong.body.error.code, 'INVALID_CREDENTIALS')

  // 正确登录
  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200)
  assert.equal(login.body.data.username, username)
  assert.equal((await api('/api/auth/me')).body.data.authenticated, true)

  // 项目新增
  const created = await api('/api/admin/projects', json('POST', {
    title: '测试项目', description: '自动化测试', coverImage: '', tags: ['React'], isPublic: true,
  }))
  assert.equal(created.status, 201, JSON.stringify(created.body))
  const id = created.body.data.id
  assert.ok(id > 0)

  // 查询：公开列表可见，管理列表可见
  assert.ok((await api('/api/projects')).body.data.some((p) => p.id === id && p.title === '测试项目'))
  assert.ok((await api('/api/admin/projects')).body.data.some((p) => p.id === id))

  // 修改：标题与发布状态
  const updated = await api(`/api/admin/projects/${id}`, json('PUT', { title: '已修改标题', isPublic: false }))
  assert.equal(updated.status, 200, JSON.stringify(updated.body))
  assert.equal(updated.body.data.title, '已修改标题')
  assert.ok(!(await api('/api/projects')).body.data.some((p) => p.id === id), '隐藏项目不应出现在公开列表')

  // 删除
  const deleted = await api(`/api/admin/projects/${id}`, { method: 'DELETE' })
  assert.equal(deleted.status, 200)
  assert.ok(!(await api('/api/admin/projects')).body.data.some((p) => p.id === id))

  // 退出后管理接口立即失效
  const logout = await api('/api/auth/logout', { method: 'POST' })
  assert.equal(logout.status, 200)
  assert.equal((await api('/api/auth/me')).body.data.authenticated, false)
  assert.equal((await api('/api/admin/projects')).status, 401)

  // 登录限流：15 分钟最多 8 次（前面已尝试 2 次，继续错误密码应触发 429）
  let limited = false
  for (let i = 0; i < 8; i += 1) {
    const result = await api('/api/auth/login', json('POST', { username, password: 'wrong-password' }))
    if (result.status === 429) {
      assert.equal(result.body.error.code, 'TOO_MANY_REQUESTS')
      limited = true
      break
    }
    assert.equal(result.status, 401)
  }
  assert.ok(limited, '连续错误密码应触发登录限流')
}, { timeout: 90000 })
