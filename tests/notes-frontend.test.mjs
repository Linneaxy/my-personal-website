/** 学习笔记阶段三：Markdown 安全渲染、slug 生成、后台菜单与 API 接线 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { renderMarkdown } from '../src/lib/markdown.js'
import { slugify, uniqueSlug, isValidSlug } from '../src/lib/slug.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => readFileSync(path.join(root, rel), 'utf8')

/* ---------- Markdown 安全渲染 ---------- */

test('Markdown：标题、段落、粗体斜体正常渲染', () => {
  const html = renderMarkdown('# 标题\n\n一段文字 **粗体** *斜体*')
  assert.match(html, /<h1>标题<\/h1>/)
  assert.match(html, /<strong>粗体<\/strong>/)
  assert.match(html, /<em>斜体<\/em>/)
})

test('Markdown：有序/无序列表、引用、代码块保留', () => {
  const html = renderMarkdown('- 甲\n- 乙\n\n> 引用句\n\n```js\nconst a = 1\n```')
  assert.match(html, /<ul>/)
  assert.match(html, /<li>甲<\/li>/)
  assert.match(html, /<blockquote>/)
  assert.match(html, /<pre><code class="language-js">/)
})

test('Markdown：script 标签被过滤', () => {
  const html = renderMarkdown('<script>alert(1)</script>\n\n正文')
  assert.ok(!html.includes('<script'))
  assert.ok(!html.includes('alert(1)'))
  assert.match(html, /正文/)
})

test('Markdown：onerror 等事件属性被过滤', () => {
  const html = renderMarkdown('<img src=x onerror=alert(1)>')
  assert.ok(!/onerror/i.test(html))
})

test('Markdown：javascript: 与 data: 危险链接被拦截', () => {
  for (const url of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=']) {
    const html = renderMarkdown(`[点我](${url})`)
    assert.ok(!/href=/i.test(html), `危险链接不应保留 href：${url}`)
  }
})

test('Markdown：安全链接与站内图片保留', () => {
  const link = renderMarkdown('[官网](https://example.com)')
  assert.match(link, /href="https:\/\/example\.com"/)
  const img = renderMarkdown('![图](/uploads/a.png)')
  assert.match(img, /src="\/uploads\/a\.png"/)
})

/* ---------- slug 生成 ---------- */

test('slug：由标题生成小写连字符格式', () => {
  assert.equal(slugify('React Hooks'), 'react-hooks')
  assert.equal(slugify('  JavaScript 入门 '), 'javascript')
  assert.equal(slugify('Node.js  Getting Started'), 'node-js-getting-started')
})

test('slug：符合后端校验的纯英文标题', () => {
  const s = slugify('Node.js Getting Started')
  assert.match(s, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  assert.equal(isValidSlug(s), true)
})

test('slug：纯中文标题生成非空且合法的固定 slug', () => {
  const s = slugify('数据结构与算法')
  assert.ok(s.length > 0, '纯中文标题不能生成空 slug')
  assert.equal(isValidSlug(s), true)
  assert.match(s, /^note-[a-z0-9]{8}$/)
  assert.equal(s, slugify('数据结构与算法'), '同一标题应得到稳定 slug')
  assert.notEqual(slugify('数据结构与算法'), slugify('数据库基础'))
})

test('slug：emoji 与其他非英文标题也能生成合法 slug', () => {
  for (const title of ['学习笔记 📚', 'Записки', 'ノート', '💻']) {
    const s = slugify(title)
    assert.ok(s.length > 0, `${title} 不应为空`)
    assert.equal(isValidSlug(s), true, `${title} 应生成合法 slug：${s}`)
  }
})

test('slug：英文标题原有规则不受影响', () => {
  assert.equal(slugify('React Hooks'), 'react-hooks')
  assert.equal(slugify('Node.js  Getting Started'), 'node-js-getting-started')
  assert.equal(slugify('  JavaScript 入门 '), 'javascript')
})

test('slug：重复标题自动追加序号，不覆盖已有 slug', () => {
  assert.equal(uniqueSlug('数据结构与算法', []), slugify('数据结构与算法'))
  assert.equal(uniqueSlug('数据结构与算法', [slugify('数据结构与算法')]), `${slugify('数据结构与算法')}-2`)
  assert.equal(uniqueSlug('React Hooks', ['react-hooks']), 'react-hooks-2')
  assert.equal(uniqueSlug('React Hooks', ['react-hooks', 'react-hooks-2']), 'react-hooks-3')
  assert.equal(uniqueSlug('React Hooks', ['react-hooks', 'react-hooks-2'], 'react-hooks-2'), 'react-hooks-2')
  const result = uniqueSlug('React Hooks', ['react-hooks', 'react-hooks-2'])
  assert.equal(isValidSlug(result), true)
})

test('slug：超长英文标题截断后仍符合后端 100 字符限制', () => {
  const s = slugify('word '.repeat(60))
  assert.ok(s.length <= 100)
  assert.equal(isValidSlug(s), true)
  assert.ok(!s.endsWith('-'))
})

/* ---------- 后台接线 ---------- */

test('后台菜单：学习笔记入口与标题已注册', () => {
  const dash = read('src/admin/Dashboard.jsx')
  assert.match(dash, /key: 'notes'/)
  assert.match(dash, /label: '学习笔记'/)
  assert.match(dash, /notes: '内容管理 \/ 学习笔记'/)
  assert.match(dash, /case 'notes': return <NotesPage \/>/)
})

test('后台 API：笔记接口方法齐全', () => {
  const api = read('src/admin/api.js')
  for (const m of ['listNotes', 'getNote', 'createNote', 'updateNote', 'deleteNote', 'publishNote', 'hideNote', 'previewNote']) {
    assert.match(api, new RegExp(`${m}:`), `缺少 API 方法 ${m}`)
  }
  assert.match(api, /\/api\/admin\/preview\/notes\/\$\{id\}/)
})

test('编辑器：复用共享安全渲染并支持分栏预览', () => {
  const page = read('src/admin/pages/NotesPage.jsx')
  assert.match(page, /renderMarkdown/)
  assert.match(page, /admin-note-editor__input/)
  assert.match(page, /admin-note-editor__preview/)
  assert.match(page, /dangerouslySetInnerHTML/)
  assert.match(page, /slugTouched/)
})
