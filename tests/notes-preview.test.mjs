/** 学习笔记草稿预览：前端接线、Session 权限与只读行为 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-note-preview-'))
const port = 49000 + Math.floor(Math.random() * 500)
const base = `http://127.0.0.1:${port}`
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
    try { const r = await fetch(base + '/api/notes'); if (r.ok) return } catch { /* 未就绪 */ }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('测试服务器启动超时')
}

test('笔记预览页：识别 note 类型并复用安全渲染与暗色排版', () => {
  const source = fs.readFileSync(path.join(root, 'src', 'PreviewApp.jsx'), 'utf8')
  assert.match(source, /type === 'note' && id/)
  assert.match(source, /\/api\/admin\/preview\/notes\/\$\{id\}/)
  assert.match(source, /\{data && type === 'note' && <NotePreview data=\{data\} \/>\}/)
  assert.match(source, /请先登录管理员账号后再预览/, '未登录应显示权限提示')
  assert.match(source, /data\.title/)
  assert.match(source, /data\.summary/)
  assert.match(source, /data\.category/)
  assert.match(source, /data\.tags/)
  assert.match(source, /renderMarkdown\(data\.content \|\| ''\)/, '正文必须走安全渲染')
  assert.match(source, /className="note-prose"/, '沿用前台暗色正文样式')
  assert.match(source, /<PreviewTag item=\{data\} \/>/)
  // 预览只读：整页只有一处 GET fetch，不含任何写请求
  assert.equal((source.match(/fetch\(/g) || []).length, 1)
  assert.doesNotMatch(source, /preview\/notes[\s\S]{0,200}method:\s*['"](?:POST|PUT|DELETE)/)
})

test('笔记草稿预览：未登录拒绝，登录后可读且不改变发布状态', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: {
      ...process.env, DATA_DIR: tempDir, PORT: String(port),
      ADMIN_USER: 'previewadmin', ADMIN_PASSWORD: 'previewpass123',
      SESSION_SECRET: 'p'.repeat(48),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let serverLog = ''
  child.stdout.on('data', (c) => { serverLog += String(c) })
  child.stderr.on('data', (c) => { serverLog += String(c) })
  t.after(async () => {
    if (child && !child.killed) child.kill('SIGTERM')
    if (child && child.exitCode === null) {
      await new Promise((resolve) => { const done = () => resolve(); child.once('exit', done); setTimeout(done, 3000) })
    }
    fs.rmSync(tempDir, { recursive: true, force: true })
  })
  await waitForServer()

  const login = await api('/api/auth/login', json('POST', { username: 'previewadmin', password: 'previewpass123' }))
  assert.equal(login.status, 200, `登录失败：${login.body?.error?.message || ''} ${serverLog}`)

  const created = await api('/api/admin/notes', json('POST', {
    title: '数据结构与算法', slug: 'note-1234abcd',
    summary: '草稿摘要', content: '# 草稿标题\n\n正文 **加粗**',
    category: '算法', tags: ['排序'], status: 'draft',
  }))
  assert.equal(created.status, 201, JSON.stringify(created.body))
  const id = created.body.data.id
  const previewPath = `/api/admin/preview/notes/${id}`

  // 未登录不能预览草稿（清除 Session Cookie）
  cookie = ''
  assert.equal((await api(previewPath)).status, 401)
  assert.equal((await api(`/preview?type=note&id=${id}`)).status, 200, '预览页本身可打开，但数据接口拒绝')

  // 登录后可读任意状态，且携带 noindex / no-store
  await api('/api/auth/login', json('POST', { username: 'previewadmin', password: 'previewpass123' }))
  const preview = await api(previewPath)
  assert.equal(preview.status, 200)
  assert.equal(preview.body.data.title, '数据结构与算法')
  assert.equal(preview.body.data.summary, '草稿摘要')
  assert.equal(preview.body.data.category, '算法')
  assert.deepEqual(preview.body.data.tags, ['排序'])
  assert.match(preview.body.data.content, /^# 草稿标题/)
  assert.equal(preview.body.data.status, 'draft')
  assert.match(preview.headers.get('cache-control') || '', /no-store/)
  assert.match(preview.headers.get('x-robots-tag') || '', /noindex/)

  // 预览是纯读取：发布状态与公开可见性都不变
  const after = await api(`/api/admin/notes/${id}`)
  assert.equal(after.body.data.status, 'draft')
  assert.equal(after.body.data.publishedAt, '')
  assert.equal((await api('/api/notes/react-hooks')).status, 404)
  assert.ok(!(await api('/api/notes')).body.data.some((n) => n.id === id))
}, { timeout: 120000 })
