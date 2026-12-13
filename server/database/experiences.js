/** 经历数据读写 */
import db from './index.js'

const parseTags = (raw) => {
  try { const v = JSON.parse(raw); return Array.isArray(v) ? v : [] } catch { return [] }
}

function toPublic(row) {
  return {
    id: row.id, role: row.role, company: row.company, period: row.period,
    desc: row.detail, tags: parseTags(row.tags),
  }
}
function toAdmin(row) {
  return {
    id: row.id, role: row.role, company: row.company, period: row.period,
    detail: row.detail, tags: parseTags(row.tags),
    sortOrder: row.sort_order, isPublic: Boolean(row.is_public),
    createdAt: row.created_at, updatedAt: row.updated_at,
  }
}

export function listPublicExperiences() {
  return db.prepare('SELECT * FROM experiences WHERE is_public = 1 ORDER BY sort_order ASC, id ASC').all().map(toPublic)
}
export function listAdminExperiences() {
  return db.prepare('SELECT * FROM experiences ORDER BY sort_order ASC, id ASC').all().map(toAdmin)
}
export function getExperienceById(id) {
  const row = db.prepare('SELECT * FROM experiences WHERE id = ?').get(id)
  return row ? toAdmin(row) : null
}
export function createExperience(input) {
  const now = new Date().toISOString()
  const r = db.prepare(`INSERT INTO experiences
    (role, company, period, detail, tags, sort_order, is_public, created_at, updated_at)
    VALUES (@role, @company, @period, @detail, @tags, @sortOrder, @isPublic, @now, @now)`).run({
    role: input.role, company: input.company, period: input.period, detail: input.detail,
    tags: JSON.stringify(input.tags), sortOrder: input.sortOrder ?? 999,
    isPublic: input.isPublic === false ? 0 : 1, now,
  })
  return getExperienceById(r.lastInsertRowid)
}
export function updateExperience(id, input) {
  const map = { role: 'role', company: 'company', period: 'period', detail: 'detail', sortOrder: 'sort_order' }
  const sets = [], values = { id }
  for (const [key, col] of Object.entries(map)) if (key in input) { sets.push(`${col} = @${key}`); values[key] = input[key] }
  if ('tags' in input) { sets.push('tags = @tags'); values.tags = JSON.stringify(input.tags) }
  if ('isPublic' in input) { sets.push('is_public = @isPublic'); values.isPublic = input.isPublic ? 1 : 0 }
  if (sets.length) { sets.push('updated_at = @now'); values.now = new Date().toISOString(); db.prepare(`UPDATE experiences SET ${sets.join(', ')} WHERE id = @id`).run(values) }
  return getExperienceById(id)
}
export function deleteExperience(id) {
  return db.prepare('DELETE FROM experiences WHERE id = ?').run(id).changes > 0
}
export function countExperiences() {
  return db.prepare('SELECT COUNT(*) AS n FROM experiences').get().n
}
