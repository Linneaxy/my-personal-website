/** 学习笔记 API：公开只读已发布；管理全部 requireAuth；草稿预览复用 Session 鉴权 */
import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { HttpError, created, ok } from '../http.js'
import {
  listPublicNotes, getPublicNoteBySlug,
  listAdminNotes, getNoteById, getNotePreview,
  createNote, updateNote, deleteNote, publishNote, hideNote,
} from '../database/notes.js'
import { validateNote, validateNoteSlug } from '../validation-notes.js'
import { validateId } from '../validation-content.js'

// Express 5 自动捕获同步处理器异常并交给错误中间件

/** 预览接口统一禁止缓存与索引 */
const previewHeaders = (res) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate')
  res.set('X-Robots-Tag', 'noindex, nofollow')
}

// ---------- 公开接口 ----------
export const publicNotesRouter = Router()

// 列表不含正文；分类筛选在数据库层完成，参数做类型约束避免意外值
publicNotesRouter.get('/notes', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim().slice(0, 60) : ''
  ok(res, listPublicNotes({ category }))
})

// 详情按 slug；非 published 一律 404，不暴露存在性
publicNotesRouter.get('/notes/:slug', (req, res) => {
  const note = getPublicNoteBySlug(validateNoteSlug(req.params.slug))
  if (!note) throw new HttpError(404, 'NOT_FOUND', '文章不存在')
  ok(res, note)
})

// ---------- 管理接口 ----------
export const adminNotesRouter = Router()
adminNotesRouter.use(requireAuth)

adminNotesRouter.get('/notes', (_req, res) => ok(res, listAdminNotes()))
adminNotesRouter.get('/notes/:id', (req, res) => {
  const note = getNoteById(validateId(req.params.id))
  if (!note) throw new HttpError(404, 'NOT_FOUND', '文章不存在')
  ok(res, note)
})
adminNotesRouter.post('/notes', (req, res) => created(res, createNote(validateNote(req.body))))

adminNotesRouter.put('/notes/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!getNoteById(id)) throw new HttpError(404, 'NOT_FOUND', '文章不存在')
  const note = updateNote(id, validateNote(req.body, { partial: true }))
  ok(res, note)
})

adminNotesRouter.delete('/notes/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!deleteNote(id)) throw new HttpError(404, 'NOT_FOUND', '文章不存在或已被删除')
  ok(res, { id, deleted: true })
})

adminNotesRouter.post('/notes/:id/publish', (req, res) => {
  const note = publishNote(validateId(req.params.id))
  if (!note) throw new HttpError(404, 'NOT_FOUND', '文章不存在')
  ok(res, note)
})

adminNotesRouter.post('/notes/:id/hide', (req, res) => {
  const note = hideNote(validateId(req.params.id))
  if (!note) throw new HttpError(404, 'NOT_FOUND', '文章不存在')
  ok(res, note)
})

// 草稿预览：挂载在 requireAuth 之后，权限来自 Session 而非 URL 参数
adminNotesRouter.get('/preview/notes/:id', (req, res) => {
  const note = getNotePreview(validateId(req.params.id))
  if (!note) throw new HttpError(404, 'NOT_FOUND', '文章不存在')
  previewHeaders(res)
  ok(res, note)
})

export default adminNotesRouter
