/**
 * 导航链接适配：首页锚点与独立笔记页混用时的最小处理。
 * - 首页：#home 原样保留，继续走平滑滚动
 * - 独立页面：#home 转成 /#home，保证能回到首页对应区块
 * - 文件协议（静态快照）：保持锚点原样，独立笔记页改为页内 #notes 存档锚点
 */
export function resolveNavHref(href, pathname = '/', protocol = 'http:') {
  const value = String(href || '')
  // 静态快照没有 /notes 路由：导航指向首页内嵌的笔记存档区块，避免 file:// 死链
  if (protocol === 'file:') return value === '/notes' ? '#notes' : value
  if (!value.startsWith('#')) return value
  const path = String(pathname || '/').replace(/\/+$/, '')
  return path === '' || path === '/' ? value : `/${value}`
}
