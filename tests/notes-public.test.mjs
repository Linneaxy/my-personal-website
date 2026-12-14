/** 学习笔记阶段四：前台路由、列表/详情结构、分类筛选与暗色阅读样式 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { parseNotesPath } from '../src/lib/notesRoute.js'
import { collectCategories, formatDate, normalizeNotes } from '../src/lib/notesData.js'
import { resolveNavHref } from '../src/lib/nav.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(path.join(root, rel), 'utf8')

/* ---------- 轻量路由 ---------- */

test('路由：/notes 与 /notes/:slug 正确解析，首页路径不受影响', () => {
  assert.deepEqual(parseNotesPath('/notes'), { kind: 'list' })
  assert.deepEqual(parseNotesPath('/notes/'), { kind: 'list' })
  assert.deepEqual(parseNotesPath('/notes/react-hooks'), { kind: 'detail', slug: 'react-hooks' })
  assert.deepEqual(parseNotesPath('/notes/my-first-note/'), { kind: 'detail', slug: 'my-first-note' })
  assert.equal(parseNotesPath('/'), null)
  assert.equal(parseNotesPath('/admin'), null)
  assert.equal(parseNotesPath('/preview'), null)
  assert.equal(parseNotesPath('/projects'), null)
})

test('路由：非法百分号编码不会抛异常', () => {
  assert.deepEqual(parseNotesPath('/notes/%ZZ'), { kind: 'detail', slug: '%ZZ' })
})

/* ---------- 公开取数与筛选 ---------- */

test('列表：只接受接口返回的数组，不生成示例文章', () => {
  const note = { id: 1, slug: 'a', title: 'A', category: 'React', tags: ['hooks'], publishedAt: '2026-12-14T00:00:00.000Z' }
  assert.deepEqual(normalizeNotes({ ok: true, data: [note] }), [note])
  assert.deepEqual(normalizeNotes({ ok: true, data: null }), [])
  assert.deepEqual(normalizeNotes(null), [])
  assert.deepEqual(normalizeNotes({ ok: true, data: [{ title: '无 slug' }, null] }), [])
})

test('分类：提取非空分类并保持顺序、去重', () => {
  const notes = [
    { category: 'React' }, { category: '' }, { category: 'Node.js' },
    { category: 'React' }, { category: '  ' }, {},
  ]
  assert.deepEqual(collectCategories(notes), ['React', 'Node.js'])
  assert.deepEqual(collectCategories(null), [])
})

test('时间：无效值不渲染为 NaN 或长 ISO 串', () => {
  assert.equal(formatDate('2026-12-14T10:00:00.000Z'), '2026.12.14')
  assert.equal(formatDate(''), '—')
  assert.equal(formatDate('not-a-date'), 'not-a-date')
})

/* ---------- 导航兼容 ---------- */

test('导航：首页锚点保持原样，独立页补 /，file 协议不变', () => {
  assert.equal(resolveNavHref('#home', '/'), '#home')
  assert.equal(resolveNavHref('#contact', '/notes'), '/#contact')
  assert.equal(resolveNavHref('/notes', '/notes/react-hooks'), '/notes')
  assert.equal(resolveNavHref('#home', '/notes', 'file:'), '#home')
})

/* ---------- 页面接线（源码级，避免引入 DOM 测试依赖） ---------- */

test('路由接线：main.jsx 分发列表页与详情页', () => {
  const source = read('src/main.jsx')
  assert.match(source, /import NotesPage from '\.\/pages\/NotesPage\.jsx'/)
  assert.match(source, /import NoteDetailPage from '\.\/pages\/NoteDetailPage\.jsx'/)
  assert.match(source, /notesRoute\?\.kind === 'list'/)
  assert.match(source, /notesRoute\?\.kind === 'detail'/)
  assert.match(source, /slug=\{notesRoute\.slug\}/)
})

test('导航接线：navItems 含学习笔记，列表/详情共用 Navbar 与 Footer', () => {
  const profile = read('src/data/profile.js')
  assert.match(profile, /\{ label: '学习笔记', href: '\/notes' \}/)
  for (const file of ['src/pages/NotesPage.jsx', 'src/pages/NoteDetailPage.jsx']) {
    const source = read(file)
    assert.match(source, /import Navbar from '\.\.\/components\/Navbar'/)
    assert.match(source, /import Footer from '\.\.\/components\/Footer'/)
  }
})

test('列表页：读取公开接口、分类筛选、空状态与详情链接', () => {
  const source = read('src/pages/NotesPage.jsx')
  assert.match(source, /fetch\('\/api\/notes'/)
  assert.match(source, /normalizeNotes\(payload\)/)
  assert.match(source, /setCategory\(/)
  assert.match(source, /visibleNotes\.length === 0/)
  assert.match(source, /href=\{`\/notes\/\$\{encodeURIComponent\(note\.slug\)\}`\}/)
  assert.match(source, /note\.category/)
  assert.match(source, /note\.tags/)
  assert.match(source, /formatDate\(note\.publishedAt\)/)
})

test('详情页：仅读公开 slug 接口，正文使用共享安全渲染', () => {
  const source = read('src/pages/NoteDetailPage.jsx')
  assert.match(source, /fetch\(`\/api\/notes\/\$\{encodeURIComponent\(slug\)\}`/)
  assert.match(source, /response\.status === 404/)
  assert.match(source, /renderMarkdown\(note\.content \|\| ''\)/)
  assert.match(source, /className="note-prose"/)
  assert.match(source, /href="\/notes"/)
})

test('样式：暗色令牌、代码块横滚与移动端适配存在', () => {
  const css = read('src/index.css')
  for (const selector of [
    '.notes-page {', '.notes-list {', '.notes-item__title {', '.note-detail__header {',
    '.note-prose {', '.note-prose pre {', '.note-prose blockquote {',
  ]) {
    assert.ok(css.includes(selector), `缺少样式 ${selector}`)
  }
  assert.match(css, /\.note-prose pre \{[^}]*overflow-x: auto/s)
  assert.match(css, /@media \(max-width: 640px\) \{[\s\S]*\.note-prose \{ font-size: 14px; \}/)
  assert.match(css, /\.notes-page \{ min-height: 100vh; background: var\(--bg-soft\); \}/)
})
