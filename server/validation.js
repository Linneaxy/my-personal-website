/** 项目表单校验：仅接受白名单字段，拒绝非法 URL 与超长内容 */
import { HttpError } from './http.js'

const GRADIENTS = ['violet', 'cyan', 'amber', 'rose']
const ICONS = ['Blocks', 'PenTool', 'ChartNoAxesCombined', 'Camera']

const bad = (message) => {
  throw new HttpError(400, 'VALIDATION_ERROR', message)
}

function asText(value, field, max, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) bad(`${field} 不能为空`)
    return undefined
  }
  if (typeof value !== 'string') bad(`${field} 必须是文字`)
  const text = value.trim()
  if (required && !text) bad(`${field} 不能为空`)
  if (text.length > max) bad(`${field} 不能超过 ${max} 个字符`)
  return text
}

function asUrl(value, field) {
  const text = asText(value, field, 500)
  if (text === undefined || text === '') return ''
  // 允许 http(s) 外链，以及素材库的站内相对路径 /uploads/xxx
  if (!/^https?:\/\//i.test(text) && !/^\/uploads\/[a-zA-Z0-9._-]+$/.test(text)) {
    bad(`${field} 必须是 http(s) 地址或 /uploads/ 图片路径`)
  }
  return text
}

function asTags(value) {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) bad('标签必须是列表')
  if (value.length > 10) bad('最多添加 10 个标签')
  const tags = []
  for (const item of value) {
    if (typeof item !== 'string') bad('标签必须是文字')
    const tag = item.trim()
    if (!tag || tag.length > 30) bad('每个标签需为 1–30 个字符')
    if (!tags.includes(tag)) tags.push(tag)
  }
  return tags
}

function asChoice(value, field, allowed) {
  if (value === undefined) return undefined
  if (!allowed.includes(value)) bad(`${field} 取值不合法`)
  return value
}

function asNumber(value, field, min, max) {
  if (value === undefined) return undefined
  const num = Number(value)
  if (!Number.isInteger(num) || num < min || num > max) bad(`${field} 必须是 ${min}–${max} 之间的整数`)
  return num
}

function asBool(value, field) {
  if (value === undefined) return undefined
  if (typeof value !== 'boolean') bad(`${field} 必须是 true 或 false`)
  return value
}

/** partial=true 用于更新：未提供的字段不改动；创建时未提供则用默认值 */
export function validateProjectInput(payload, { partial = false } = {}) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) bad('请求内容必须是 JSON 对象')

  const get = (key, fallback) => (key in payload ? payload[key] : fallback)

  const input = {
    title: asText(get('title'), '标题', 120),
    description: asText(get('description'), '描述', 1000),
    detail: asText(get('detail'), '详情', 8000),
    coverImage: asUrl(get('coverImage'), '封面图片地址'),
    demoUrl: asUrl(get('demoUrl'), '演示链接'),
    githubUrl: asUrl(get('githubUrl'), '源码链接'),
    tags: asTags(get('tags')),
    gradient: asChoice(get('gradient'), '配色', GRADIENTS),
    icon: asChoice(get('icon'), '图标', ICONS),
    sortOrder: asNumber(get('sortOrder'), '展示顺序', 0, 9999),
    isPublic: asBool(get('isPublic'), '是否公开'),
    status: asChoice(get('status'), '内容状态', ['draft', 'published', 'hidden']),
  }

  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) delete input[key]
  }

  if (!partial) {
    if (!input.title) bad('标题 不能为空')
    input.description ??= ''
    input.detail ??= ''
    input.coverImage ??= ''
    input.demoUrl ??= ''
    input.githubUrl ??= ''
    input.tags ??= []
    input.gradient ??= 'violet'
    input.icon ??= 'Blocks'
    input.sortOrder ??= 999
    input.isPublic ??= true
    // 兼容旧调用：传了 isPublic 但没传 status 时，公开=published、隐藏=hidden
    input.status ??= (input.isPublic ? 'published' : 'hidden')
  } else if (Object.keys(input).length === 0) {
    bad('没有需要更新的内容')
  }

  return input
}

export function validateId(raw) {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0) bad('项目 ID 不合法')
  return id
}
