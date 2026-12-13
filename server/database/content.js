/** 单条配置型内容：个人资料(profile) 与首页 About。数据库 snake_case → 前端字段映射 */
import db from './index.js'

const parseJson = (raw, fallback) => {
  try {
    const value = JSON.parse(raw)
    return value ?? fallback
  } catch {
    return fallback
  }
}

const PROFILE_FIELDS = {
  name: 'name', englishName: 'english_name', initials: 'initials', greeting: 'greeting',
  heroTitleTop: 'hero_title_top', heroAccent: 'hero_accent', description: 'description',
  location: 'location', email: 'email', availability: 'availability', years: 'years',
  avatar: 'avatar',
}

export function getProfile() {
  const row = db.prepare('SELECT * FROM site_profile WHERE id = 1').get()
  if (!row) return null
  const result = { name: '', englishName: '', initials: '', greeting: '', heroTitleTop: '', heroAccent: '', description: '', location: '', email: '', availability: '', years: '', avatar: '' }
  for (const [key, column] of Object.entries(PROFILE_FIELDS)) result[key] = row[column]
  result.socials = parseJson(row.socials, [])
  result.stats = parseJson(row.stats, [])
  result.updatedAt = row.updated_at
  return result
}

export function updateProfile(input) {
  const sets = []
  const values = { id: 1 }
  for (const [key, column] of Object.entries(PROFILE_FIELDS)) {
    if (key in input) { sets.push(`${column} = @${key}`); values[key] = input[key] }
  }
  if ('socials' in input) { sets.push('socials = @socials'); values.socials = JSON.stringify(input.socials) }
  if ('stats' in input) { sets.push('stats = @stats'); values.stats = JSON.stringify(input.stats) }
  if (sets.length) {
    sets.push('updated_at = @now')
    values.now = new Date().toISOString()
    db.prepare(`UPDATE site_profile SET ${sets.join(', ')} WHERE id = 1`).run(values)
  }
  return getProfile()
}

const ABOUT_FIELDS = { eyebrow: 'eyebrow', title: 'title', description: 'description' }

export function getAbout() {
  const row = db.prepare('SELECT * FROM about_contents WHERE id = 1').get()
  if (!row) return null
  const result = { eyebrow: '', title: '', description: '' }
  for (const [key, column] of Object.entries(ABOUT_FIELDS)) result[key] = row[column]
  result.paragraphs = parseJson(row.paragraphs, [])
  result.highlights = parseJson(row.highlights, [])
  result.updatedAt = row.updated_at
  return result
}

export function updateAbout(input) {
  const sets = []
  const values = { id: 1 }
  for (const [key, column] of Object.entries(ABOUT_FIELDS)) {
    if (key in input) { sets.push(`${column} = @${key}`); values[key] = input[key] }
  }
  if ('paragraphs' in input) { sets.push('paragraphs = @paragraphs'); values.paragraphs = JSON.stringify(input.paragraphs) }
  if ('highlights' in input) { sets.push('highlights = @highlights'); values.highlights = JSON.stringify(input.highlights) }
  if (sets.length) {
    sets.push('updated_at = @now')
    values.now = new Date().toISOString()
    db.prepare(`UPDATE about_contents SET ${sets.join(', ')} WHERE id = 1`).run(values)
  }
  return getAbout()
}

/* ---------------- About 草稿 / 发布 ---------------- */
const ABOUT_KEYS = ['eyebrow', 'title', 'description', 'paragraphs', 'highlights']

function rowToAbout(row) {
  const result = { eyebrow: '', title: '', description: '' }
  for (const [key, column] of Object.entries(ABOUT_FIELDS)) result[key] = row[column]
  result.paragraphs = parseJson(row.paragraphs, [])
  result.highlights = parseJson(row.highlights, [])
  return result
}

/** 前台只读已发布内容；hidden/draft 状态不返回正文，避免未发布内容泄露 */
export function getPublicAbout() {
  const row = db.prepare('SELECT * FROM about_contents WHERE id = 1').get()
  if (!row || row.status !== 'published') return null
  return rowToAbout(row)
}

/** 后台读取：已发布内容 + 草稿快照 + 当前状态 */
export function getAboutAdmin() {
  const row = db.prepare('SELECT * FROM about_contents WHERE id = 1').get()
  if (!row) return null
  const published = rowToAbout(row)
  let draft = null
  try {
    const parsed = JSON.parse(row.draft_data || '')
    if (parsed && typeof parsed === 'object') draft = parsed
  } catch { draft = null }
  return {
    ...published,
    status: row.status || 'published',
    draft,
    updatedAt: row.updated_at,
  }
}

/** 保存草稿：只写 draft_data，绝不改动正式字段，线上内容不受影响 */
export function saveAboutDraft(input) {
  const draft = {}
  for (const key of ABOUT_KEYS) {
    if (key in input) draft[key] = input[key]
  }
  db.prepare('UPDATE about_contents SET draft_data = @draft, updated_at = @now WHERE id = 1')
    .run({ draft: JSON.stringify(draft), now: new Date().toISOString() })
  return getAboutAdmin()
}

/** 管理员预览：返回草稿内容；没有草稿则返回已发布内容 */
export function getAboutPreview() {
  const admin = getAboutAdmin()
  if (!admin) return null
  const source = admin.draft || admin
  return {
    eyebrow: source.eyebrow ?? admin.eyebrow,
    title: source.title ?? admin.title,
    description: source.description ?? admin.description,
    paragraphs: source.paragraphs ?? admin.paragraphs,
    highlights: source.highlights ?? admin.highlights,
  }
}

/** 发布：把草稿（或传入内容）写入正式字段，清空草稿，前台随即可见 */
export function publishAbout() {
  const admin = getAboutAdmin()
  if (!admin) return null
  const content = admin.draft || rowToAbout(db.prepare('SELECT * FROM about_contents WHERE id = 1').get())
  const sets = []
  const values = { id: 1 }
  for (const [key, column] of Object.entries(ABOUT_FIELDS)) {
    sets.push(`${column} = @${key}`)
    values[key] = content[key] ?? ''
  }
  sets.push('paragraphs = @paragraphs', 'highlights = @highlights')
  values.paragraphs = JSON.stringify(content.paragraphs || [])
  values.highlights = JSON.stringify(content.highlights || [])
  sets.push("status = 'published'", "draft_data = ''", 'updated_at = @now')
  values.now = new Date().toISOString()
  db.prepare(`UPDATE about_contents SET ${sets.join(', ')} WHERE id = 1`).run(values)
  return getAboutAdmin()
}

/** 隐藏：前台不再展示 About 正文，但内容完整保留 */
export function hideAbout() {
  db.prepare("UPDATE about_contents SET status = 'hidden', updated_at = @now WHERE id = 1")
    .run({ now: new Date().toISOString() })
  return getAboutAdmin()
}

/** 恢复发布（从 hidden 回到 published，不改内容） */
export function publishAboutDirect() {
  db.prepare("UPDATE about_contents SET status = 'published', updated_at = @now WHERE id = 1")
    .run({ now: new Date().toISOString() })
  return getAboutAdmin()
}
