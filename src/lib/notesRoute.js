/**
 * 学习笔记轻量路由解析：与现有手写路由保持一致，不引入 React Router。
 * /notes          → 列表
 * /notes/:slug    → 详情
 * 其他路径        → null（交给首页）
 */
export function parseNotesPath(pathname) {
  const path = String(pathname || '').replace(/\/+$/, '') || '/'
  if (path === '/notes') return { kind: 'list' }
  const match = path.match(/^\/notes\/([^/]+)$/)
  if (!match) return null
  let slug = match[1]
  try {
    slug = decodeURIComponent(slug)
  } catch {
    // 非法百分号编码时保留原值，由详情接口按 slug 校验返回不存在
  }
  return { kind: 'detail', slug }
}
