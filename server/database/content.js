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
