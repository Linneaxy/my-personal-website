/**
 * 网站设置数据层：单行 site_settings，JSON 分组存 basic/seo/share/socialLinks。
 * - getSettings() 供后台读取完整配置（含可选的空字段）
 * - getPublicSettings() 供前台与 SEO 使用，只返回公开白名单字段
 */
import db from './index.js'

const EMPTY = { basic: {}, seo: {}, share: {}, socialLinks: [] }

function parseGroup(raw, fallback) {
  try {
    const value = JSON.parse(raw || '')
    return value && typeof value === 'object' && !Array.isArray(value) ? value : fallback
  } catch {
    return fallback
  }
}

function parseList(raw) {
  try {
    const value = JSON.parse(raw || '')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

export function getSettings() {
  const row = db.prepare('SELECT * FROM site_settings WHERE id = 1').get()
  if (!row) return { ...EMPTY }
  return {
    basic: parseGroup(row.basic, {}),
    seo: parseGroup(row.seo, {}),
    share: parseGroup(row.share, {}),
    socialLinks: parseList(row.social_links),
    updatedAt: row.updated_at,
  }
}

/** 公开配置：显式白名单，绝不返回后台敏感项或未知字段 */
export function getPublicSettings() {
  const raw = getSettings()
  const b = raw.basic || {}
  const s = raw.seo || {}
  const sh = raw.share || {}
  const pick = (obj, keys) => {
    const out = {}
    for (const key of keys) if (obj[key] !== undefined && obj[key] !== null) out[key] = obj[key]
    return out
  }
  return {
    basic: pick(b, ['siteName', 'subtitle', 'logo', 'description', 'footerCopyright', 'icp', 'contactEmail']),
    seo: pick(s, ['title', 'description', 'keywords', 'ogTitle', 'ogDescription', 'ogImage', 'canonical']),
    share: pick(sh, ['title', 'description', 'image']),
    socialLinks: Array.isArray(raw.socialLinks)
      ? raw.socialLinks.map((item) => pick(item, ['label', 'icon', 'url', 'enabled']))
      : [],
  }
}

/** 覆盖式保存（调用方已做白名单校验） */
export function saveSettings({ basic, seo, share, socialLinks }) {
  db.prepare(`
    UPDATE site_settings
       SET basic = @basic, seo = @seo, share = @share, social_links = @socialLinks, updated_at = @now
     WHERE id = 1
  `).run({
    basic: JSON.stringify(basic || {}),
    seo: JSON.stringify(seo || {}),
    share: JSON.stringify(share || {}),
    socialLinks: JSON.stringify(socialLinks || []),
    now: new Date().toISOString(),
  })
  return getSettings()
}
