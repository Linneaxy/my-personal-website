import { resolveHeroTitle } from './profile.js'

/**
 * 把后台 About 内容规范化为前台与草稿预览共用的渲染结构。
 *
 * 字段来源与后台编辑器（src/admin/pages/AboutPage.jsx）一致：
 * eyebrow / title / description / paragraphs / highlights。
 * 这里只做纯数据整理，不引入 React，便于 node:test 直接测试。
 */

const asText = (value) => {
  if (typeof value === 'string') return value.trim()
  // 兼容历史数据里 { text: '...' } 形式的段落
  if (value && typeof value === 'object' && typeof value.text === 'string') return value.text.trim()
  return ''
}

export function normalizeAboutContent(about = {}, profile = {}) {
  const source = about && typeof about === 'object' ? about : {}
  const safeProfile = profile && typeof profile === 'object' ? profile : {}
  const { accent } = resolveHeroTitle(safeProfile)
  const name = asText(safeProfile.name)
  const title = asText(source.title)

  // 保留既有三段 pull-up 视觉：普通 / Instrument Serif 斜体 / 普通。
  // 最后一段改为读取后台 title，不再写死文案。
  const titleSegments = []
  if (name) titleSegments.push({ text: `我是 ${name}，`, className: 'seg-normal' })
  if (accent) titleSegments.push({ text: accent, className: 'seg-serif' })
  if (title) titleSegments.push({ text: title, className: 'seg-normal' })

  const paragraphs = Array.isArray(source.paragraphs)
    ? source.paragraphs.map(asText).filter(Boolean)
    : []

  const highlights = Array.isArray(source.highlights)
    ? source.highlights
      .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
      .map((item) => ({
        icon: asText(item.icon),
        title: asText(item.title),
        desc: asText(item.desc),
      }))
      .filter((item) => item.title || item.desc)
    : []

  return {
    eyebrow: asText(source.eyebrow) || '关于我',
    titleSegments,
    description: asText(source.description),
    paragraphs,
    highlights,
  }
}
