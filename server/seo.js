/**
 * SEO meta 生成：服务端把配置写进 HTML head，分享爬虫无需执行 JS 即可读取。
 * - 所有值做 HTML 转义，避免配置内容注入标签
 * - 未配置的字段按优先级回退，canonical 未配置则不生成（避免错误 URL）
 */
import { getPublicSettings } from './database/settings.js'

const escapeAttr = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  .replace(/</g, '&lt;').replace(/>/g, '&gt;')

const FALLBACK_TITLE = 'liyaxin · 计算机专业大二学生'
const FALLBACK_DESC = 'liyaxin — 浙大城市学院计算机专业大二本科生。在代码里持续成长。'

/** 从请求推导页面 URL，仅用于 og:url；canonical 仍以后台配置为准 */
function requestUrl(req) {
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim()
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim()
  if (!host) return ''
  return `${proto}://${host}${req.originalUrl || req.path || '/'}`
}

/** 构建完整 head 片段（不含 title/description，这两项单独替换） */
export function buildMetaTags(req, settings = getPublicSettings()) {
  const { basic = {}, seo = {}, share = {} } = settings
  const title = seo.title || FALLBACK_TITLE
  const description = seo.description || basic.description || FALLBACK_DESC
  const ogTitle = share.title || seo.ogTitle || title
  const ogDescription = share.description || seo.ogDescription || description
  const ogImage = share.image || seo.ogImage || basic.logo || ''
  const canonical = seo.canonical || ''
  const ogUrl = canonical || requestUrl(req)
  const siteName = basic.siteName || 'liyaxin'

  const tags = [
    `<meta property="og:type" content="website">`,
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
  return { title, description, extra: tags.join('\n    ') }
}

/** 把生成的 meta 注入 dist/index.html，替换 title/description 并追加 OG/Twitter 标签 */
export function injectMeta(html, req, settings = getPublicSettings()) {
  const { title, description, extra } = buildMetaTags(req, settings)
  let out = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeAttr(title)}</title>`)
  out = out.replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${escapeAttr(description)}">`)
  if (out.includes('</head>')) {
    out = out.replace('</head>', `    ${extra}\n  </head>`)
  }
  return out
}
