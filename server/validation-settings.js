/**
 * 网站设置校验：只接受白名单字段，剥离控制字符并拒绝 HTML 标签与非法协议。
 * 校验后的值是纯文本 / 安全 URL，服务端注入 meta 时仍会再做一次 HTML 转义。
 */
import { HttpError } from './http.js'

const bad = (message) => { throw new HttpError(400, 'VALIDATION_ERROR', message) }

const ICONS = ['GitBranch', 'BookOpen', 'Bird', 'Mail', 'Globe', 'Link2']

function asPlainText(value, field, max, { required = false } = {}) {
  if (value === undefined || value === null) {
    if (required) bad(`${field} 不能为空`)
    return undefined
  }
  if (typeof value !== 'string') bad(`${field} 必须是文字`)
  const text = Array.from(value).filter((ch) => {
    const code = ch.codePointAt(0)
    return code >= 0x20 && code !== 0x7f
  }).join('').trim()
  if (required && !text) bad(`${field} 不能为空`)
  if (/[<>]/.test(text)) bad(`${field} 不能包含 HTML 标签`)
  if (text.length > max) bad(`${field} 不能超过 ${max} 个字符`)
  return text
}

function asUrl(value, field, { allowRelative = false, allowMailto = false, absoluteOnly = false } = {}) {
  const text = asPlainText(value, field, 500)
  if (text === undefined || text === '') return ''
  if (absoluteOnly) {
    if (!/^https?:\/\/[^\s]+$/i.test(text)) bad(`${field} 必须是完整的 http(s) 地址`)
    return text
  }
  const isHttp = /^https?:\/\/[^\s]+$/i.test(text)
  const isRelative = allowRelative && /^\/uploads\/[a-zA-Z0-9._-]+$/.test(text)
  const isMail = allowMailto && /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(text)
  if (!isHttp && !isRelative && !isMail) {
    bad(`${field} 必须是 http(s) 地址${allowRelative ? '或 /uploads/ 图片路径' : ''}${allowMailto ? '或 mailto 邮箱链接' : ''}`)
  }
  return text
}

function asEmail(value, field) {
  const text = asPlainText(value, field, 120)
  if (text === undefined || text === '') return ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) bad(`${field} 不是有效的邮箱地址`)
  return text
}

function asGroup(payload, key) {
  const value = payload[key]
  if (value === undefined) return null
  if (!value || typeof value !== 'object' || Array.isArray(value)) bad(`${key} 必须是对象`)
  return value
}

/** partial 语义：只返回出现的字段，调用方与现有配置合并，避免漏字段被清空 */
export function validateSettings(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) bad('请求内容必须是 JSON 对象')

  const out = {}
  const b = asGroup(payload, 'basic')
  if (b) {
    const group = {}
    const text = (key, max) => { const v = asPlainText(b[key], key, max); if (v !== undefined) group[key] = v }
    text('siteName', 80); text('subtitle', 120); text('description', 500)
    text('footerCopyright', 200); text('icp', 100)
    const email = asEmail(b.contactEmail, 'contactEmail')
    if (b.contactEmail !== undefined) group.contactEmail = email
    const logo = asUrl(b.logo, 'logo', { allowRelative: true })
    if (b.logo !== undefined) group.logo = logo
    out.basic = group
  }

  const s = asGroup(payload, 'seo')
  if (s) {
    const group = {}
    for (const key of ['title', 'description', 'keywords', 'ogTitle', 'ogDescription']) {
      const v = asPlainText(s[key], key, key === 'title' || key === 'ogTitle' ? 200 : 500)
      if (v !== undefined) group[key] = v
    }
    const ogImage = asUrl(s.ogImage, 'ogImage', { allowRelative: true })
    if (s.ogImage !== undefined) group.ogImage = ogImage
    const canonical = asUrl(s.canonical, 'canonical', { absoluteOnly: true })
    if (s.canonical !== undefined) group.canonical = canonical
    out.seo = group
  }

  const sh = asGroup(payload, 'share')
  if (sh) {
    const group = {}
    const title = asPlainText(sh.title, 'title', 200)
    const description = asPlainText(sh.description, 'description', 500)
    const image = asUrl(sh.image, 'image', { allowRelative: true })
    if (sh.title !== undefined) group.title = title
    if (sh.description !== undefined) group.description = description
    if (sh.image !== undefined) group.image = image
    out.share = group
  }

  if (payload.socialLinks !== undefined) {
    if (!Array.isArray(payload.socialLinks)) bad('社交链接必须是列表')
    if (payload.socialLinks.length > 12) bad('最多添加 12 个社交链接')
    out.socialLinks = payload.socialLinks.map((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) bad(`第 ${index + 1} 个社交链接格式错误`)
      const label = asPlainText(item.label, '链接名称', 40, { required: true })
      const url = asUrl(item.url, '链接地址', { allowMailto: true })
      if (!url) bad(`第 ${index + 1} 个社交链接缺少地址`)
      const icon = item.icon === undefined || item.icon === '' ? 'Link2' : item.icon
      if (!ICONS.includes(icon)) bad(`第 ${index + 1} 个社交链接图标不合法`)
      if (item.enabled !== undefined && typeof item.enabled !== 'boolean') bad('启用状态必须是 true 或 false')
      return { label, icon, url, enabled: item.enabled !== false }
    })
  }

  if (!Object.keys(out).length) bad('没有需要更新的内容')
  return out
}
