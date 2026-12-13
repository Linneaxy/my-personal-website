/** 第三阶段：留言限流、重复拦截、蜜罐、HMAC 与管理操作测试 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createHmac } from 'node:crypto'
import Database from 'better-sqlite3'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-message-test-'))
const port = 41000 + Math.floor(Math.random() * 1000)
const base = `http://127.0.0.1:${port}`
const username = 'testadmin'
const password = 'testpass123456'
const ipSecret = 'test-ip-hmac-secret-1234567890'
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

test('留言接口：校验、蜜罐、限流、重复拦截、HMAC 与管理操作', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: {
      ...process.env,
      DATA_DIR: tempDir,
      PORT: String(port),
      ADMIN_USER: username,
      ADMIN_PASSWORD: password,
      SESSION_SECRET: 's'.repeat(48),
      IP_HASH_SECRET: ipSecret,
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

  const message = { name: '访客', email: 'visitor@example.com', content: '这是一条正常的测试留言内容' }

  // 第 1 次：正常留言
  const ok = await api('/api/messages', json('POST', message))
  assert.equal(ok.status, 201, JSON.stringify(ok.body))
  assert.ok(ok.body.data.id > 0)

  // 第 2 次：非法邮箱（限流计数已生效，但仍返回校验错误）
  const badEmail = await api('/api/messages', json('POST', { ...message, email: 'not-an-email', content: '另一条留言内容' }))
  assert.equal(badEmail.status, 400)
  assert.equal(badEmail.body.error.code, 'VALIDATION_ERROR')

  // 第 3 次：超长内容
  const tooLong = await api('/api/messages', json('POST', { ...message, content: 'x'.repeat(2100) }))
  assert.equal(tooLong.status, 400)

  // 第 4 次：蜜罐字段，静默成功但不入库
  const honeypot = await api('/api/messages', json('POST', { ...message, content: '机器人留言', website: 'https://spam.example' }))
  assert.equal(honeypot.status, 201)
  assert.equal(honeypot.body.data.id, 0)

  // 第 5 次：短时间重复相同内容，应被内容拦截（此时尚未触发限流）
  const duplicate = await api('/api/messages', json('POST', message))
  assert.equal(duplicate.status, 429, JSON.stringify(duplicate.body))
  assert.equal(duplicate.body.error.code, 'DUPLICATE_MESSAGE')

  // 第 6 次：超出 15 分钟 5 次上限，返回统一限流错误
  const limited = await api('/api/messages', json('POST', { ...message, content: '第六条不同内容的留言' }))
  assert.equal(limited.status, 429, JSON.stringify(limited.body))
  assert.equal(limited.body.error.code, 'TOO_MANY_REQUESTS')
  assert.equal(limited.body.ok, false)

  // 管理接口需登录
  const unauthorized = await api('/api/admin/messages')
  assert.equal(unauthorized.status, 401)

  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200)

  // 只有第 1 次正常留言入库，蜜罐与重复拦截均未写入
  const list = await api('/api/admin/messages')
  assert.equal(list.status, 200)
  assert.equal(list.body.data.length, 1, '蜜罐和重复留言不应入库')
  assert.equal(list.body.data[0].content, message.content)
  const messageId = list.body.data[0].id

  const marked = await api(`/api/admin/messages/${messageId}/read`, json('PATCH', { isRead: true }))
  assert.equal(marked.status, 200)
  const afterMark = await api('/api/admin/messages')
  assert.equal(afterMark.body.data[0].isRead, true)

  // IP 使用服务端密钥 HMAC，不可从库中读到明文 IP
  const db = new Database(path.join(tempDir, 'site.db'), { readonly: true })
  const row = db.prepare('SELECT ip_hash FROM messages LIMIT 1').get()
  // 不同 Node/Express 版本中 req.ip 可能为 127.0.0.1 或 ::ffff:127.0.0.1
  const candidates = ['127.0.0.1', '::1', '::ffff:127.0.0.1']
  const expected = new Set(candidates.map((ip) => createHmac('sha256', ipSecret).update(ip).digest('hex').slice(0, 32)))
  assert.ok(expected.has(row.ip_hash), 'ip_hash 必须是服务端密钥 HMAC 的结果')
  assert.notEqual(row.ip_hash, '127.0.0.1')
  assert.match(row.ip_hash, /^[a-f0-9]{32}$/)
  db.close()

  const deleted = await api(`/api/admin/messages/${messageId}`, { method: 'DELETE' })
  assert.equal(deleted.status, 200)
  const afterDelete = await api('/api/admin/messages')
  assert.equal(afterDelete.body.data.length, 0)
}, { timeout: 60000 })
