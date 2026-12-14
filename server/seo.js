/**
 * SEO meta 生成：服务端把配置写进 HTML head，分享爬虫无需执行 JS 即可读取。
 * - 所有值做 HTML 转义，避免配置内容注入标签
 * - 未配置的字段按优先级回退，canonical 未配置则不生成（避免错误 URL）
 * - /notes/:slug 按已发布笔记直出独立 title/description/OG；草稿/隐藏/不存在一律 noindex
 * - /admin 与 /preview 同样禁止索引
 */
import { getPublicSettings } from './database/settings.js'
import { getPublicNoteBySlug } from './database/notes.js'

const escapeAttr = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;')

const FALLBACK_TITLE = 'liyaxin · 计算机专业大二学生'
const FALLBACK_DESC = 'liyaxin — 浙大城市学院计算机专业大二本科生。在代码里持续成长。'

const NOINDEX = 'noindex, nofollow'

/** 从请求推导页面 URL，仅用于 og:url；canonical 仍以后台配置为准 */
function requestUrl(req) {
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim()
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim()
  if (!host) return ''
  return `${proto}://${host}${req.originalUrl || req.path || '/'}`
}

function requestPath(req) {
  const raw = String(req?.path || req?.originalUrl || '').split('?')[0]
  return raw.replace(/\/+$/, '') || '/'
}

/**
 * 解析当前请求对应的 SEO 数据。
 * 单独导出供 injectMeta 与 HTTP 层复用，保证 meta 与 X-Robots-Tag 判断一致。
 */
export function resolveSeo(req, settings = getPublicSettings()) {
  const { basic = {}, seo = {}, share = {} } = settings
  const path = requestPath(req)
  const siteName = basic.siteName || 'liyaxin'

  // 仅匹配规范 slug；命中后只读取已发布笔记，草稿/隐藏视为不存在
  const slugMatch = path.match(/^\/notes\/([a-z0-9]+(?:-[a-z0-9]+)*)$/)
  let note = null
  if (slugMatch) {
    try { note = getPublicNoteBySlug(slugMatch[1]) } catch { note = null }
  }

  let title = seo.title || FALLBACK_TITLE
  let description = seo.description || basic.description || FALLBACK_DESC
  if (note) {
    title = `${note.title} - 学习笔记`
    description = note.summary || description
  }

  const noindex = path === '/preview' || path === '/admin' || (Boolean(slugMatch) && !note)
  const ogTitle = note ? note.title : (share.title || seo.ogTitle || title)
  const ogDescription = note ? (note.summary || description) : (share.description || seo.ogDescription || description)
  const ogImage = share.image || seo.ogImage || basic.logo || ''
  // 全局 canonical 只适用于首页；文章页使用当前 URL，避免指向错误地址
  const canonical = note ? '' : (seo.canonical || '')
  const ogUrl = canonical || requestUrl(req)

  const tags = [
    `<meta property="og:type" content="${note ? 'article' : 'website'}">`,
    `<meta property="og:site_name" content="${escapeAttr(siteName)}">`,
    `<meta property="og:title" content="${escapeAttr(ogTitle)}">`,
    `<meta property="og:description" content="${escapeAttr(ogDescription)}">`,
  ]
  if (ogImage) tags.push(`<meta property="og:image" content="${escapeAttr(ogImage)}">`)
  if (ogUrl) tags.push(`<meta property="og:url" content="${escapeAttr(ogUrl)}">`)
  if (canonical) tags.push(`<link rel="canonical" href="${escapeAttr(canonical)}">`)
  tags.push(
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeAttr(ogTitle)}">`,
    `<meta name="twitter:description" content="${escapeAttr(ogDescription)}">`,
  )
  if (ogImage) tags.push(`<meta name="twitter:image" content="${escapeAttr(ogImage)}">`)
  if (noindex) tags.push(`<meta name="robots" content="${NOINDEX}">`)
  return { title, description, extra: tags.join('\n    '), noindex }
}

/** 兼容原有调用：构建完整 head 片段（不含 title/description，这两项单独替换） */
export function buildMetaTags(req, settings = getPublicSettings()) {
  return resolveSeo(req, settings)
}

/** HTTP 层用它决定是否输出 X-Robots-Tag，与 HTML meta 保持同一判断 */
export function shouldNoIndex(req, settings = getPublicSettings()) {
  return resolveSeo(req, settings).noindex
}

/** 把生成的 meta 注入 dist/index.html，替换 title/description 并追加 OG/Twitter 标签 */
export function injectMeta(html, req, settings = getPublicSettings()) {
  const { title, description, extra } = resolveSeo(req, settings)
  let out = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeAttr(title)}</title>`)
  out = out.replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${escapeAttr(description)}">`)
  if (out.includes('</head>')) {
    out = out.replace('</head>', `    ${extra}\n  </head>`)
  }
  return out
}
