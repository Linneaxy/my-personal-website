/** 学习笔记模块校验：title / slug / summary / content / category / tags / status */
import { HttpError } from './http.js'

const bad = (msg) => { throw new HttpError(400, 'VALIDATION_ERROR', msg) }
const requireObject = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) bad('请求内容必须是 JSON 对象')
}

function text(value, field, max, { required = false } = {}) {
  if (value === undefined) return undefined
  if (typeof value !== 'string') bad(`${field} 必须是文字`)
  const v = value.trim()
  if (required && !v) bad(`${field} 不能为空`)
  if (v.length > max) bad(`${field} 不能超过 ${max} 个字符`)
  return v
}

// slug：小写字母、数字、连字符，且不以连字符开头/结尾、不连续连字符
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
function slug(value, field, { required = false } = {}) {
  if (value === undefined) return undefined
  if (typeof value !== 'string') bad(`${field} 必须是文字`)
  const v = value.trim().toLowerCase()
  if (required && !v) bad(`${field} 不能为空`)
  if (v.length > 100) bad(`${field} 不能超过 100 个字符`)
  if (!SLUG_RE.test(v)) bad(`${field} 只能包含小写字母、数字和连字符，且不能以连字符开头或结尾`)
  return v
}

function tags(value) {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) bad('标签必须是列表')
  if (value.length > 20) bad('标签最多 20 个')
  return value.map((item, i) => {
    if (typeof item !== 'string') bad(`标签第 ${i + 1} 项不合法`)
    const v = item.trim()
    if (!v || v.length > 40) bad(`标签第 ${i + 1} 项不合法`)
    return v
  })
}

const STATUS = ['draft', 'published', 'hidden']
function status(value) {
  if (value === undefined) return undefined
  if (!STATUS.includes(value)) bad('文章状态必须是 draft / published / hidden')
  return value
}

/**
 * 新建/编辑文章校验。partial=true 用于编辑时只更新传入字段。
 * 正文保存 Markdown 原文，仅做长度与类型校验；渲染时统一安全过滤，不在此处改写内容。
 */
export function validateNote(payload, { partial = false } = {}) {
  requireObject(payload)
  const out = {}
  const title = text(payload.title, '标题', 200, { required: !partial })
  if (title !== undefined) out.title = title
  const s = slug(payload.slug, 'URL 标识', { required: !partial })
  if (s !== undefined) out.slug = s
  const summary = text(payload.summary, '摘要', 500)
  if (summary !== undefined) out.summary = summary
  const content = text(payload.content, '正文', 100000)
  if (content !== undefined) out.content = content
  const category = text(payload.category, '分类', 60)
  if (category !== undefined) out.category = category
  const t = tags(payload.tags)
  if (t !== undefined) out.tags = t
  const st = status(payload.status)
  if (st !== undefined) out.status = st
  if (!partial && out.tags === undefined) out.tags = []
  return out
}

export function validateNoteSlug(raw) {
  if (typeof raw !== 'string') bad('URL 标识不合法')
  const v = slug(raw, 'URL 标识', { required: true })
  return v
}
