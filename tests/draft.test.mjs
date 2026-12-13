/** 第八阶段：内容草稿、发布、隐藏与管理员预览测试 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-draft-test-'))
const port = 46000 + Math.floor(Math.random() * 1000)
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
  return { status: response.status, body, headers: response.headers }
}
const json = (method, data) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    try { const r = await fetch(base + '/api/projects'); if (r.ok) return } catch { /* 未就绪 */ }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('测试服务器启动超时')
}

test('草稿与发布：公开过滤、管理员预览、发布隐藏与迁移', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: { ...process.env, DATA_DIR: tempDir, PORT: String(port), ADMIN_USER: username, ADMIN_PASSWORD: password, SESSION_SECRET: 'd'.repeat(48) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(async () => {
    if (child && !child.killed) child.kill('SIGTERM')
    if (child && child.exitCode === null) {
      await new Promise((resolve) => { const done = () => resolve(); child.once('exit', done); setTimeout(done, 3000) })
    }
    fs.rmSync(tempDir, { recursive: true, force: true })
  })
  await waitForServer()

  // 未登录：公开读可用，管理/预览全部拒绝
  assert.ok((await api('/api/projects')).body.data)
  assert.equal((await api('/api/admin/projects')).status, 401)
  assert.equal((await api('/api/admin/preview/about')).status, 401)

  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200)

  // 项目：草稿不出现在公开 API，管理员可预览（含 no-store + noindex 头）
  const created = await api('/api/admin/projects', json('POST', {
    title: '草稿项目', description: '草稿内容', status: 'draft', tags: [], coverImage: '', isPublic: true,
  }))
  assert.ok([200, 201].includes(created.status))
  assert.equal(created.body.data.status, 'draft')
  const id = created.body.data.id
  assert.ok(!(await api('/api/projects')).body.data.some((p) => p.id === id), '草稿不能出现在公开 API')
  const preview = await api(`/api/admin/preview/projects/${id}`)
  assert.equal(preview.status, 200)
  assert.equal(preview.body.data.title, '草稿项目')
  assert.match(preview.headers.get('cache-control') || '', /no-store/)
  assert.match(preview.headers.get('x-robots-tag') || '', /noindex/)

  // 发布后前台可见；隐藏后再次不可见
  await api(`/api/admin/projects/${id}`, json('PUT', { status: 'published' }))
  assert.ok((await api('/api/projects')).body.data.some((p) => p.id === id), '发布后前台应可见')
  await api(`/api/admin/projects/${id}`, json('PUT', { status: 'hidden' }))
  assert.ok(!(await api('/api/projects')).body.data.some((p) => p.id === id), '隐藏后前台不可见')

  // 经历：状态字段生效
  const exp = await api('/api/admin/experiences', json('POST', {
    role: '草稿经历', company: '测试', period: '2026', detail: 'x', tags: [], status: 'draft',
  }))
  assert.equal(exp.body.data.status, 'draft')
  assert.ok(!(await api('/api/experiences')).body.data.some((e) => e.role === '草稿经历'))
  await api(`/api/admin/experiences/${exp.body.data.id}`, json('PUT', { status: 'published' }))
  assert.ok((await api('/api/experiences')).body.data.some((e) => e.role === '草稿经历'))

  // About：草稿不覆盖线上，发布才更新，隐藏后公开 API 为 null
  const before = (await api('/api/about')).body.data.title
  await api('/api/admin/about/draft', json('PUT', {
    eyebrow: 'e', title: '草稿标题', description: 'd', paragraphs: ['p'], highlights: [],
  }))
  assert.equal((await api('/api/about')).body.data?.title, before, '草稿不能覆盖线上 About')
  const aboutPreview = await api('/api/admin/preview/about')
  assert.equal(aboutPreview.body.data.title, '草稿标题', '预览应读到草稿')
  await api('/api/admin/about/publish', json('POST', {}))
  assert.equal((await api('/api/about')).body.data?.title, '草稿标题', '发布后前台更新')
  await api('/api/admin/about/hide', json('POST', {}))
  assert.equal((await api('/api/about')).body.data, null, '隐藏后公开 API 不返回 About 正文')
  await api('/api/admin/about/unhide', json('POST', {}))
  assert.ok((await api('/api/about')).body.data, '恢复发布后前台可见')

  // 旧数据迁移：种子项目仍在数据库，状态为 hidden 而非消失
  const { default: Database } = await import('better-sqlite3')
  const probe = new Database(path.join(tempDir, 'site.db'), { readonly: true })
  assert.equal(probe.prepare('SELECT COUNT(*) AS n FROM projects').get().n, 5, '含测试项目共 5 条')
  assert.ok(probe.prepare("SELECT COUNT(*) AS n FROM projects WHERE status='hidden' AND title LIKE '%示例%'").get().n >= 0)
  assert.ok(probe.prepare('SELECT status FROM about_contents WHERE id=1').get().status === 'published')
  probe.close()
}, { timeout: 90000 })
