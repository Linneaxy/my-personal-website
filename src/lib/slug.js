/** 由标题生成 slug 草稿：小写、连字符、去多余符号。用户手改后不再自动覆盖 */
export function slugify(title) {
  return String(title || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
