/** 内容模块校验：profile / about / skills / experiences / messages / media */
import { HttpError } from './http.js'

const bad = (msg) => { throw new HttpError(400, 'VALIDATION_ERROR', msg) }

function text(value, field, max, { required = false, allowEmpty = true } = {}) {
  if (value === undefined) return undefined
  if (typeof value !== 'string') bad(`${field} 必须是文字`)
  const v = value.trim()
  if (required && !v) bad(`${field} 不能为空`)
  if (!allowEmpty && !v) bad(`${field} 不能为空`)
  if (v.length > max) bad(`${field} 不能超过 ${max} 个字符`)
  return v
}
function url(value, field) {
  const v = text(value, field, 500)
  if (v === undefined || v === '') return ''
  if (!/^https?:\/\//i.test(v) && !v.startsWith('mailto:') && !v.startsWith('/uploads/')) bad(`${field} 地址不合法`)
  return v
}
function list(value, field, { max = 20, itemMax = 200, requiredKeys = [] } = {}) {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) bad(`${field} 必须是列表`)
  if (value.length > max) bad(`${field} 最多 ${max} 项`)
  return value.map((item, i) => {
    if (typeof item === 'string') {
      const s = item.trim()
      if (!s || s.length > itemMax) bad(`${field} 第 ${i + 1} 项不合法`)
      return s
    }
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      for (const key of requiredKeys) {
        if (typeof item[key] !== 'string' || !item[key].trim()) bad(`${field} 第 ${i + 1} 项缺少 ${key}`)
      }
      const out = {}
      for (const [k, v] of Object.entries(item)) {
        if (typeof v === 'string') out[k] = v.trim().slice(0, itemMax)
        else if (typeof v === 'number' || typeof v === 'boolean') out[k] = v
      }
      return out
    }
    bad(`${field} 第 ${i + 1} 项格式不正确`)
  })
}
function integer(value, field, min, max) {
  if (value === undefined) return undefined
  const n = Number(value)
  if (!Number.isInteger(n) || n < min || n > max) bad(`${field} 必须是 ${min}–${max} 的整数`)
  return n
}
function bool(value, field) {
  if (value === undefined) return undefined
  if (typeof value !== 'boolean') bad(`${field} 必须是 true 或 false`)
  return value
}
const requireObject = (payload) => {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) bad('请求内容必须是 JSON 对象')
}

export function validateProfile(payload) {
  requireObject(payload)
  const keys = ['name', 'englishName', 'initials', 'greeting', 'heroTitleTop', 'heroAccent', 'description', 'location', 'email', 'availability', 'years', 'avatar']
  const out = {}
  for (const k of keys) {
    const v = text(payload[k], k, k === 'description' ? 2000 : 200)
    if (v !== undefined) out[k] = v
  }
  if ('email' in out && out.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.email)) bad('邮箱格式不正确')
  if ('avatar' in out) out.avatar = url(out.avatar, '头像')
  if ('socials' in payload) out.socials = list(payload.socials, '社交链接', { max: 10, itemMax: 300, requiredKeys: ['label', 'url'] })
    .map((s) => ({ label: s.label, icon: s.icon || 'Link2', url: url(s.url, '社交链接地址') }))
  if ('stats' in payload) out.stats = list(payload.stats, '统计数据', { max: 8, itemMax: 100, requiredKeys: ['value', 'label'] })
  return out
}

export function validateAbout(payload) {
  requireObject(payload)
  const out = {}
  for (const k of ['eyebrow', 'title']) {
    const v = text(payload[k], k, 200)
    if (v !== undefined) out[k] = v
  }
  const desc = text(payload.description, 'description', 500)
  if (desc !== undefined) out.description = desc
  // 编辑器的「添加段落 / 添加亮点」会插入空行，校验前先剔除，避免整次保存失败
  if ('paragraphs' in payload) {
    const items = Array.isArray(payload.paragraphs)
      ? payload.paragraphs.filter((p) => typeof p !== 'string' || p.trim())
      : payload.paragraphs
    out.paragraphs = list(items, '介绍段落', { max: 20, itemMax: 3000 })
  }
  if ('highlights' in payload) {
    const items = Array.isArray(payload.highlights)
      ? payload.highlights.filter((h) => h && typeof h === 'object' && (String(h.title || '').trim() || String(h.desc || '').trim()))
      : payload.highlights
    out.highlights = list(items, '个人亮点', { max: 12, itemMax: 500 })
      .map((h) => ({ icon: h.icon || 'Code2', title: h.title || '', desc: h.desc || '' }))
  }
  return out
}

const SKILL_ICONS = ['LayoutGrid', 'Wrench', 'Database', 'Code2', 'Palette', 'Users', 'Cpu', 'Layers', 'Globe', 'Blocks']
const STATUSES = ['正在学习', '已掌握基础', '熟悉使用', '熟练运用']
const displayMode = (v) => {
  if (v === undefined) return undefined
  if (v !== 'percent' && v !== 'status') bad('展示模式必须是 percent 或 status')
  return v
}

export function validateCategory(payload, { partial = false } = {}) {
  requireObject(payload)
  const out = {}
  const name = text(payload.name, '分类名称', 60, { required: !partial })
  if (name !== undefined) out.name = name
  const icon = payload.icon
  if (icon !== undefined) { if (!SKILL_ICONS.includes(icon)) bad('分类图标不合法'); out.icon = icon }
  const so = integer(payload.sortOrder, '展示顺序', 0, 9999)
  if (so !== undefined) out.sortOrder = so
  const vis = bool(payload.isVisible, '是否展示')
  if (vis !== undefined) out.isVisible = vis
  return out
}

export function validateSkill(payload, { partial = false } = {}) {
  requireObject(payload)
  const out = {}
  const name = text(payload.name, '技能名称', 60, { required: !partial })
  if (name !== undefined) out.name = name
  const cat = integer(payload.categoryId, '所属分类', 1, 999999)
  if (cat !== undefined) out.categoryId = cat
  else if (!partial) bad('请选择所属分类')
  const icon = text(payload.icon, '图标', 40)
  if (icon !== undefined) out.icon = icon
  const mode = displayMode(payload.displayMode)
  if (mode !== undefined) out.displayMode = mode
  const level = integer(payload.level, '熟练度', 0, 100)
  if (level !== undefined) out.level = level
  const status = text(payload.status, '学习状态', 40)
  if (status !== undefined) {
    if (!STATUSES.includes(status)) bad(`学习状态必须是：${STATUSES.join(' / ')}`)
    out.status = status
  }
  const so = integer(payload.sortOrder, '展示顺序', 0, 9999)
  if (so !== undefined) out.sortOrder = so
  const vis = bool(payload.isVisible, '是否展示')
  if (vis !== undefined) out.isVisible = vis
  if (!partial) {
    out.displayMode ??= 'percent'
    if (out.displayMode === 'status' && !out.status) bad('状态模式下请选择学习状态')
    if (out.displayMode === 'percent' && out.level === undefined) out.level = 60
  }
  return out
}

export function validateExperience(payload, { partial = false } = {}) {
  requireObject(payload)
  const out = {}
  for (const k of ['role', 'company', 'period']) {
    const v = text(payload[k], k, 200, { required: !partial && k === 'role' })
    if (v !== undefined) out[k] = v
  }
  const detail = text(payload.detail, '经历描述', 4000)
  if (detail !== undefined) out.detail = detail
  if ('tags' in payload) out.tags = list(payload.tags, '标签', { max: 12, itemMax: 40 })
  const so = integer(payload.sortOrder, '展示顺序', 0, 9999)
  if (so !== undefined) out.sortOrder = so
  const pub = bool(payload.isPublic, '是否公开')
  if (pub !== undefined) out.isPublic = pub
  if (payload.status !== undefined) {
    if (!['draft', 'published', 'hidden'].includes(payload.status)) bad('内容状态不合法')
    out.status = payload.status
  }
  if (!partial && out.role === undefined) bad('经历标题不能为空')
  return out
}

export function validateMessage(payload) {
  requireObject(payload)
  const name = text(payload.name, '姓名', 60, { required: true, allowEmpty: false })
  const email = text(payload.email, '邮箱', 200, { required: true, allowEmpty: false })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) bad('邮箱格式不正确')
  const content = text(payload.content, '留言内容', 2000, { required: true, allowEmpty: false })
  if (content.length < 5) bad('留言内容至少需要 5 个字')
  return { name, email, content, website: typeof payload.website === 'string' ? payload.website : '' }
}

export function validateId(raw) {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0) bad('ID 不合法')
  return id
}
