/** 学习笔记阶段五：SEO 直出、noindex、静态快照存档与备份兼容接线 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-notes-seo-test-'))
const port = 48000 + Math.floor(Math.random() * 1000)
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
    try { const r = await fetch(base + '/api/notes'); if (r.ok) return } catch { /* 未就绪 */ }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('测试服务器启动超时')
}

/** HTML 页面请求：不走 /api，返回注入 meta 后的 SPA 壳 */
async function html(url) {
  const response = await fetch(base + url)
  return { status: response.status, text: await response.text(), headers: response.headers }
}

test('学习笔记 SEO：已发布文章直出 meta，草稿/后台/预览 noindex', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: { ...process.env, DATA_DIR: tempDir, PORT: String(port), ADMIN_USER: username, ADMIN_PASSWORD: password, SESSION_SECRET: 's'.repeat(48) },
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

  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200, `登录失败：${login.body?.error?.message || ''} ${serverLog}`)

  const created = await api('/api/admin/notes', json('POST', {
    title: 'SEO 测试笔记', slug: 'seo-test-note', summary: 'SEO测试摘要内容',
    content: '# 标题\n正文', category: 'React', tags: ['seo'], status: 'draft',
  }))
  assert.equal(created.status, 201, JSON.stringify(created.body))
  const draftId = created.body.data.id

  const published = await api('/api/admin/notes', json('POST', {
    title: '已发布笔记', slug: 'published-note', summary: '已发布摘要内容',
    content: '# 标题\n正文', category: 'Node.js', tags: [], status: 'published',
  }))
  assert.equal(published.status, 201, JSON.stringify(published.body))

  // 已发布：独立 title/description、article 类型，无 noindex
  const detail = await html('/notes/published-note')
  assert.equal(detail.status, 200)
  assert.match(detail.text, /<title>已发布笔记 - 学习笔记<\/title>/)
  assert.match(detail.text, /<meta name="description" content="已发布摘要内容">/)
  assert.match(detail.text, /<meta property="og:type" content="article">/)
  assert.match(detail.text, /<meta property="og:title" content="已发布笔记">/)
  assert.doesNotMatch(detail.text, /<meta name="robots"/)
  assert.equal(detail.headers.get('x-robots-tag'), null)

  // 草稿详情：HTML meta 与响应头都 noindex，公开 API 仍 404
  const draftPage = await html(`/notes/seo-test-note`)
  assert.match(draftPage.text, /<meta name="robots" content="noindex, nofollow">/)
  assert.match(draftPage.headers.get('x-robots-tag') || '', /noindex/)
  assert.equal((await api('/api/notes/seo-test-note')).status, 404)

  // 不存在的 slug 同样 noindex
  const missing = await html('/notes/no-such-note')
  assert.match(missing.text, /<meta name="robots" content="noindex, nofollow">/)
  assert.match(missing.headers.get('x-robots-tag') || '', /noindex/)

  // 后台与预览页：noindex + no-store
  for (const page of ['/preview', '/admin']) {
    const result = await html(page)
    assert.match(result.text, /<meta name="robots" content="noindex, nofollow">/)
    assert.match(result.headers.get('x-robots-tag') || '', /noindex/)
    assert.match(result.headers.get('cache-control') || '', /no-store/)
  }

  // 首页仍可索引
  const home = await html('/')
  assert.doesNotMatch(home.text, /<meta name="robots"/)
  assert.equal(home.headers.get('x-robots-tag'), null)
  assert.match(home.text, /<meta property="og:type" content="website">/)

  // 草稿预览 API：Session 鉴权 + no-store/noindex（未登录拒绝）
  assert.equal((await api(`/api/admin/preview/notes/${draftId}`)).status, 200)
  const preview = await api(`/api/admin/preview/notes/${draftId}`)
  assert.match(preview.headers.get('x-robots-tag') || '', /noindex/)
  assert.match(preview.headers.get('cache-control') || '', /no-store/)
})

/* ---------- 快照与备份接线（源码级） ---------- */

test('静态快照：导出已发布笔记并在 file:// 下内嵌存档', () => {
  const snapshot = read('scripts/build-snapshot.mjs')
  assert.match(snapshot, /import \{ listPublicNotes \}/)
  assert.match(snapshot, /const notes = listPublicNotes\(\)/)
  assert.match(snapshot, /export const notes = \$\{JSON\.stringify\(notes/)
  assert.match(snapshot, /\{ label: '学习笔记', href: '\/notes' \}/)

  const archive = read('src/components/NotesArchive.jsx')
  assert.match(archive, /window\.location\.protocol !== 'file:'/)
  assert.match(archive, /id="notes"/)
  assert.match(archive, /renderMarkdown\(note\.content \|\| ''\)/)
  assert.match(read('src/App.jsx'), /<NotesArchive \/>/)
  assert.match(read('src/data/profile.js'), /export const notes = \[\]/)

  const nav = read('src/lib/nav.js')
  assert.match(nav, /value === '\/notes' \? '#notes'/)
})

test('备份：notes 纳入白名单，迁移补建逻辑保留', () => {
  const backup = read('server/database/backup.js')
  assert.match(backup, /const OPTIONAL_TABLES = \['notes'\]/)
  assert.match(backup, /AUTOINC = \[[^\]]*'notes'\]/)
  assert.match(backup, /runMigrations\(db\)/)
})
