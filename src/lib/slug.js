/**
 * 由标题生成 slug 草稿：小写、连字符、去多余符号。用户手改后不再自动覆盖。
 * 非英文标题（含纯中文）无法直接转成 ASCII 时，用稳定 hash 生成 note-xxxxxxxx，
 * 保证得到后端校验可接受的 slug，且同一标题每次结果一致。
 */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_LENGTH = 100

function asciiSlug(title) {
  return String(title ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_LENGTH)
    .replace(/-+$/g, '')
}

/** FNV-1a 32 位：对同一标题稳定，输出 8 位十六进制（只含小写字母与数字） */
function hashTitle(title) {
  let hash = 0x811c9dc5
  for (const char of String(title ?? '')) {
    hash ^= char.codePointAt(0)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function slugify(title) {
  const ascii = asciiSlug(title)
  if (ascii) return ascii
  const source = String(title ?? '').trim()
  // 空标题不造 slug：交给表单必填校验，避免出现无来源的随机标识
  return source ? `note-${hashTitle(source)}` : ''
}

/**
 * 在已有 slug 列表中取一个不冲突的候选：先试基础 slug，再追加 -2、-3 …
 * taken 为已存在的 slug 数组，exclude 用于编辑时排除文章自身。
 * 后端仍保留唯一性校验，这里只减少用户遇到 409 的概率。
 */
export function uniqueSlug(title, taken = [], exclude = '') {
  const base = slugify(title)
  if (!base) return ''
  const used = new Set((Array.isArray(taken) ? taken : []).filter(
    (value) => typeof value === 'string' && value !== exclude,
  ))
  if (!used.has(base)) return base

  const stem = base.slice(0, MAX_LENGTH - 4).replace(/-+$/g, '') || 'note'
  for (let i = 2; i <= 999; i += 1) {
    const candidate = `${stem}-${i}`
    if (!used.has(candidate)) return candidate
  }
  return `${stem}-${hashTitle(`${title}-${used.size}`)}`
}

/** 供测试与调用方确认生成的 slug 符合后端规则 */
export function isValidSlug(value) {
  return typeof value === 'string' && SLUG_RE.test(value) && value.length <= MAX_LENGTH
}
