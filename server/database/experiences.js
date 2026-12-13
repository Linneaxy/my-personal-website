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
    status: row.status || (row.is_public ? 'published' : 'hidden'),
    createdAt: row.created_at, updatedAt: row.updated_at,
  }
}

const STATUS = new Set(['draft', 'published', 'hidden'])

export function listPublicExperiences() {
  // 只展示已发布内容
  return db.prepare("SELECT * FROM experiences WHERE status = 'published' AND is_public = 1 ORDER BY sort_order ASC, id ASC").all().map(toPublic)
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
  const status = STATUS.has(input.status) ? input.status : (input.isPublic === false ? 'hidden' : 'published')
  const r = db.prepare(`INSERT INTO experiences
    (role, company, period, detail, tags, sort_order, is_public, status, created_at, updated_at)
    VALUES (@role, @company, @period, @detail, @tags, @sortOrder, @isPublic, @status, @now, @now)`).run({
    role: input.role, company: input.company, period: input.period, detail: input.detail,
    tags: JSON.stringify(input.tags), sortOrder: input.sortOrder ?? 999,
    isPublic: status === 'published' ? 1 : 0, status, now,
  })
  return getExperienceById(r.lastInsertRowid)
}
export function updateExperience(id, input) {
  const map = { role: 'role', company: 'company', period: 'period', detail: 'detail', sortOrder: 'sort_order' }
  const sets = [], values = { id }
  for (const [key, col] of Object.entries(map)) if (key in input) { sets.push(`${col} = @${key}`); values[key] = input[key] }
  if ('tags' in input) { sets.push('tags = @tags'); values.tags = JSON.stringify(input.tags) }
  if ('isPublic' in input) { sets.push('is_public = @isPublic'); values.isPublic = input.isPublic ? 1 : 0 }
  if ('status' in input && STATUS.has(input.status)) {
    sets.push('status = @status', 'is_public = @isPublic')
    values.status = input.status
    values.isPublic = input.status === 'published' ? 1 : 0
  } else if ('isPublic' in input) {
    sets.push('status = @status')
    values.status = input.isPublic ? 'published' : 'hidden'
  }
  if (sets.length) { sets.push('updated_at = @now'); values.now = new Date().toISOString(); db.prepare(`UPDATE experiences SET ${sets.join(', ')} WHERE id = @id`).run(values) }
  return getExperienceById(id)
}
export function deleteExperience(id) {
  return db.prepare('DELETE FROM experiences WHERE id = ?').run(id).changes > 0
}
export function countExperiences() {
  return db.prepare('SELECT COUNT(*) AS n FROM experiences').get().n
}
