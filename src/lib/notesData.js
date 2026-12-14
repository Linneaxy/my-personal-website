/** 公开笔记接口的纯数据处理，便于在列表页复用与单测 */

/** 只接受 API 明确返回的数组，避免静态快照场景出现虚构文章 */
export function normalizeNotes(payload) {
  return Array.isArray(payload?.data)
    ? payload.data.filter((note) => note && typeof note === 'object' && typeof note.slug === 'string')
    : []
}

/** 从已发布笔记中提取非空分类，保持接口返回顺序 */
export function collectCategories(notes) {
  const seen = new Set()
  const result = []
  for (const note of Array.isArray(notes) ? notes : []) {
    const category = String(note?.category || '').trim()
    if (!category || seen.has(category)) continue
    seen.add(category)
    result.push(category)
  }
  return result
}

/** 统一时间显示：无效值不渲染成 NaN 或长 ISO 串 */
export function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10) || '—'
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}.${month}.${day}`
}
