/** 学习笔记数据读写：公开只读已发布，管理可读写全部状态。数据库 snake_case → 前端 camelCase */
import db from './index.js'
import { HttpError } from '../http.js'

const parseTags = (raw) => {
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

const STATUS = new Set(['draft', 'published', 'hidden'])

/** 列表字段：不返回正文，避免公开列表泄露/传输大段内容 */
function toList(row) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    category: row.category,
    tags: parseTags(row.tags),
    status: row.status,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** 详情字段：含正文（调用方必须先确认状态/权限） */
function toDetail(row) {
  return { ...toList(row), content: row.content }
}

/* ---------------- 公开接口：仅已发布 ---------------- */

export function listPublicNotes({ category } = {}) {
  let sql = "SELECT * FROM notes WHERE status = 'published'"
  const params = {}
  if (category) { sql += ' AND category = @category'; params.category = category }
  sql += ' ORDER BY published_at DESC, id DESC'
  return db.prepare(sql).all(params).map(toList)
}

/** 按 slug 读取已发布文章；草稿/隐藏一律视为不存在 */
export function getPublicNoteBySlug(slug) {
  const row = db.prepare("SELECT * FROM notes WHERE slug = ? AND status = 'published'").get(slug)
  return row ? toDetail(row) : null
}

/* ---------------- 管理接口：全部状态 ---------------- */

export function listAdminNotes() {
  return db.prepare('SELECT * FROM notes ORDER BY id DESC').all().map(toList)
}

export function getNoteById(id) {
  const row = db.prepare('SELECT * FROM notes WHERE id = ?').get(id)
  return row ? toDetail(row) : null
}

/** 管理预览：可读任意状态（由上层 Session 鉴权） */
export function getNotePreview(id) {
  return getNoteById(id)
}

export function slugExists(slug, excludeId = null) {
  const row = excludeId
    ? db.prepare('SELECT id FROM notes WHERE slug = ? AND id <> ?').get(slug, excludeId)
    : db.prepare('SELECT id FROM notes WHERE slug = ?').get(slug)
  return Boolean(row)
}

function assertSlugAvailable(slug, excludeId) {
  if (slugExists(slug, excludeId)) {
    throw new HttpError(409, 'SLUG_EXISTS', 'URL 标识已存在，请更换')
  }
}

const insertNote = db.prepare(`
  INSERT INTO notes
    (title, slug, summary, content, category, tags, status, published_at, created_at, updated_at)
  VALUES
    (@title, @slug, @summary, @content, @category, @tags, @status, @publishedAt, @now, @now)
`)

export function createNote(input) {
  assertSlugAvailable(input.slug)
  const now = new Date().toISOString()
  const status = STATUS.has(input.status) ? input.status : 'draft'
  const result = insertNote.run({
    title: input.title,
    slug: input.slug,
    summary: input.summary ?? '',
    content: input.content ?? '',
    category: input.category ?? '',
    tags: JSON.stringify(input.tags ?? []),
    status,
    // 新建即发布时记录发布时间；否则留空，等发布动作写入
    publishedAt: status === 'published' ? now : '',
    now,
  })
  return getNoteById(result.lastInsertRowid)
}

const EDITABLE = {
  title: 'title', slug: 'slug', summary: 'summary', content: 'content', category: 'category',
}

export function updateNote(id, input) {
  const current = getNoteById(id)
  if (!current) return null
  if (input.slug !== undefined && input.slug !== current.slug) assertSlugAvailable(input.slug, id)
  const sets = []
  const values = { id }
  for (const [key, column] of Object.entries(EDITABLE)) {
    if (input[key] !== undefined) { sets.push(`${column} = @${key}`); values[key] = input[key] }
  }
  if (input.tags !== undefined) { sets.push('tags = @tags'); values.tags = JSON.stringify(input.tags) }
  if (input.status !== undefined && STATUS.has(input.status)) {
    sets.push('status = @status')
    values.status = input.status
    // 首次进入 published 时写入发布时间；重复发布保留原时间
    if (input.status === 'published' && !current.publishedAt) {
      sets.push('published_at = @publishedAt')
      values.publishedAt = new Date().toISOString()
    }
  }
  if (sets.length === 0) return current
  sets.push('updated_at = @now')
  values.now = new Date().toISOString()
  db.prepare(`UPDATE notes SET ${sets.join(', ')} WHERE id = @id`).run(values)
  return getNoteById(id)
}

function setStatus(id, status) {
  const current = getNoteById(id)
  if (!current) return null
  const now = new Date().toISOString()
  const sets = ['status = @status', 'updated_at = @now']
  const values = { id, status, now }
  if (status === 'published' && !current.publishedAt) {
    sets.push('published_at = @publishedAt')
    values.publishedAt = now
  }
  db.prepare(`UPDATE notes SET ${sets.join(', ')} WHERE id = @id`).run(values)
  return getNoteById(id)
}

export function publishNote(id) {
  return setStatus(id, 'published')
}

export function hideNote(id) {
  return setStatus(id, 'hidden')
}

export function deleteNote(id) {
  return db.prepare('DELETE FROM notes WHERE id = ?').run(id).changes > 0
}
