/** 学习笔记阶段二：后端 API、状态过滤、权限、slug 校验、备份恢复与旧备份兼容 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import Database from 'better-sqlite3'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-notes-test-'))
const port = 47000 + Math.floor(Math.random() * 1000)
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

test('学习笔记：后端 API 与备份兼容', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: { ...process.env, DATA_DIR: tempDir, PORT: String(port), ADMIN_USER: username, ADMIN_PASSWORD: password, SESSION_SECRET: 'n'.repeat(48) },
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

  // 未登录：管理接口与预览全部拒绝；公开接口可读；无种子文章
  assert.equal((await api('/api/admin/notes')).status, 401)
  assert.equal((await api('/api/admin/preview/notes/1')).status, 401)
  const empty = await api('/api/notes')
  assert.equal(empty.status, 200)
  assert.deepEqual(empty.body.data, [], '不应生成虚构的学习笔记')

  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200, `登录失败：${login.body?.error?.message || ''} ${serverLog}`)

  // 新建（默认草稿）；tags 解析、slug 规范化
  const created = await api('/api/admin/notes', json('POST', {
    title: 'React Hooks 笔记', slug: 'React-Hooks', summary: '摘要', content: '# 标题\n正文',
    category: 'React', tags: ['react', 'hooks'], status: 'draft',
  }))
  assert.equal(created.status, 201, JSON.stringify(created.body))
  assert.equal(created.body.data.slug, 'react-hooks', 'slug 应规范化为小写')
  assert.equal(created.body.data.status, 'draft')
  assert.deepEqual(created.body.data.tags, ['react', 'hooks'])
  const id = created.body.data.id

  // 草稿不能公开访问（列表与详情），预览可读且带 noindex/no-store
  assert.ok(!(await api('/api/notes')).body.data.some((n) => n.id === id), '草稿不能出现在公开列表')
  assert.equal((await api('/api/notes/react-hooks')).status, 404, '草稿详情不能公开访问')
  const preview = await api(`/api/admin/preview/notes/${id}`)
  assert.equal(preview.status, 200)
  assert.equal(preview.body.data.content, '# 标题\n正文')
  assert.match(preview.headers.get('cache-control') || '', /no-store/)
  assert.match(preview.headers.get('x-robots-tag') || '', /noindex/)

  // slug 重复与非法 slug
  const dup = await api('/api/admin/notes', json('POST', { title: '重复', slug: 'react-hooks' }))
  assert.equal(dup.status, 409, '重复 slug 应返回 409')
  const badSlug = await api('/api/admin/notes', json('POST', { title: '非法', slug: 'Bad Slug!' }))
  assert.equal(badSlug.status, 400, '非法 slug 应返回 400')

  // 编辑正文与标题；发布后公开可读，摘要/分类/标签正确
  const edited = await api(`/api/admin/notes/${id}`, json('PUT', { title: 'React Hooks 详解', content: '更新正文' }))
  assert.equal(edited.body.data.title, 'React Hooks 详解')
  const pub = await api(`/api/admin/notes/${id}/publish`, json('POST', {}))
  assert.equal(pub.body.data.status, 'published')
  assert.ok(pub.body.data.publishedAt, '发布应写入发布时间')
  const list = await api('/api/notes')
  assert.ok(list.body.data.some((n) => n.id === id), '发布后应出现在公开列表')
  assert.ok(!('content' in list.body.data[0]), '公开列表不应包含正文')
  const detail = await api('/api/notes/react-hooks')
  assert.equal(detail.body.data.title, 'React Hooks 详解')
  assert.equal(detail.body.data.content, '更新正文')

  // 分类筛选
  const other = await api('/api/admin/notes', json('POST', {
    title: 'CSS 笔记', slug: 'css-basics', content: 'x', category: 'CSS', tags: [], status: 'published',
  }))
  assert.equal(other.status, 201)
  const filtered = await api('/api/notes?category=React')
  assert.ok(filtered.body.data.length >= 1)
  assert.ok(filtered.body.data.every((n) => n.category === 'React'), '分类筛选结果应全部匹配')

  // 隐藏后公开不可见，但管理仍可读；再发布恢复
  await api(`/api/admin/notes/${id}/hide`, json('POST', {}))
  assert.ok(!(await api('/api/notes')).body.data.some((n) => n.id === id), '隐藏后公开不可见')
  assert.equal((await api('/api/notes/react-hooks')).status, 404)
  assert.equal((await api(`/api/admin/notes/${id}`)).status, 200, '隐藏后管理仍可读')
  await api(`/api/admin/notes/${id}/publish`, json('POST', {}))

  // 备份包含 notes：创建持久文章 → 备份 → 改标题 → 恢复 → 内容一致
  const persistent = await api('/api/admin/notes', json('POST', {
    title: '持久文章', slug: 'persistent', content: '持久正文', category: 'Node', tags: ['node'], status: 'published',
  }))
  assert.equal(persistent.status, 201)
  const persistentId = persistent.body.data.id
  const backup = await api('/api/admin/backups', json('POST', { type: 'db' }))
  assert.equal(backup.status, 201, JSON.stringify(backup.body))
  const backupName = backup.body.data.filename
  const backupFile = path.join(tempDir, 'backups', backupName)
  const probe = new Database(backupFile, { readonly: true })
  assert.equal(probe.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='notes'").get().n, 1, '备份必须包含 notes 表')
  assert.equal(probe.prepare('SELECT COUNT(*) AS n FROM notes').get().n >= 1, true, '备份必须包含笔记数据')
  probe.close()

  await api(`/api/admin/notes/${persistentId}`, json('PUT', { title: '被改坏的标题' }))
  const restored = await api('/api/admin/backups/restore', json('POST', { filename: backupName, confirm: true }))
  assert.equal(restored.status, 200, JSON.stringify(restored.body))
  assert.equal((await api(`/api/admin/notes/${persistentId}`)).body.data.title, '持久文章', '恢复后笔记内容应一致')

  // 旧备份兼容：删掉 notes 表与 v9 迁移记录模拟旧备份，恢复后由迁移补建，其他表数据保留
  const legacy = new Database(backupFile)
  legacy.exec('DROP TABLE IF EXISTS notes')
  legacy.exec('DELETE FROM schema_migrations WHERE version = 9')
  legacy.close()
  const legacyRestore = await api('/api/admin/backups/restore', json('POST', { filename: backupName, confirm: true }))
  assert.equal(legacyRestore.status, 200, `旧备份恢复应成功：${JSON.stringify(legacyRestore.body)}`)
  const afterLegacy = new Database(path.join(tempDir, 'site.db'), { readonly: true })
  assert.equal(afterLegacy.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='notes'").get().n, 1, 'notes 表应由迁移自动补建')
  assert.equal(afterLegacy.prepare('SELECT COALESCE(MAX(version),0) AS v FROM schema_migrations').get().v >= 9, true, 'v9 迁移记录应补回')
  assert.ok(afterLegacy.prepare('SELECT COUNT(*) AS n FROM site_profile').get().n >= 1, '其他表数据不应丢失')
  afterLegacy.close()
  assert.equal((await api('/api/notes')).status, 200, '补建后公开接口应正常')

  // 删除（旧备份恢复后 notes 数据属旧快照已被清空，需新建一条再删）
  const toDelete = await api('/api/admin/notes', json('POST', {
    title: '待删除', slug: 'to-delete', content: 'x', status: 'draft',
  }))
  assert.equal(toDelete.status, 201)
  const delId = toDelete.body.data.id
  const del = await api(`/api/admin/notes/${delId}`, json('DELETE'))
  assert.equal(del.status, 200)
  assert.equal((await api(`/api/admin/notes/${delId}`)).status, 404)
}, { timeout: 120000 })
