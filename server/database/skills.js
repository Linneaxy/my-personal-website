/** 技能分类与技能：支持百分比(percent) 与文字状态(status) 双展示模式 */
import db from './index.js'

function toPublicSkill(row) {
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    level: row.level,
    status: row.status,
    displayMode: row.display_mode,
  }
}

export function listPublicSkills() {
  const categories = db.prepare('SELECT * FROM skills_categories WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC').all()
  const skillStmt = db.prepare('SELECT * FROM skills WHERE category_id = ? AND is_visible = 1 ORDER BY sort_order ASC, id ASC')
  return categories.map((cat) => ({
    id: cat.id,
    category: cat.name,
    icon: cat.icon,
    items: skillStmt.all(cat.id).map(toPublicSkill),
  }))
}

function toAdminSkill(row) {
  return {
    id: row.id, categoryId: row.category_id, name: row.name, icon: row.icon,
    level: row.level, status: row.status, displayMode: row.display_mode,
    sortOrder: row.sort_order, isVisible: Boolean(row.is_visible),
    createdAt: row.created_at, updatedAt: row.updated_at,
  }
}

export function listAdminSkills() {
  const categories = db.prepare('SELECT * FROM skills_categories ORDER BY sort_order ASC, id ASC').all()
  const skillStmt = db.prepare('SELECT * FROM skills WHERE category_id = ? ORDER BY sort_order ASC, id ASC')
  return categories.map((cat) => ({
    id: cat.id, name: cat.name, icon: cat.icon,
    sortOrder: cat.sort_order, isVisible: Boolean(cat.is_visible),
    items: skillStmt.all(cat.id).map(toAdminSkill),
  }))
}

// ------- 分类 CRUD -------
export function createCategory(input) {
  const now = new Date().toISOString()
  const r = db.prepare(`INSERT INTO skills_categories (name, icon, sort_order, is_visible, created_at, updated_at)
    VALUES (@name, @icon, @sortOrder, @isVisible, @now, @now)`).run({
    name: input.name, icon: input.icon || 'LayoutGrid', sortOrder: input.sortOrder ?? 999,
    isVisible: input.isVisible === false ? 0 : 1, now,
  })
  return getCategoryById(r.lastInsertRowid)
}
export function getCategoryById(id) {
  const row = db.prepare('SELECT * FROM skills_categories WHERE id = ?').get(id)
  return row ? { id: row.id, name: row.name, icon: row.icon, sortOrder: row.sort_order, isVisible: Boolean(row.is_visible) } : null
}
export function updateCategory(id, input) {
  const map = { name: 'name', icon: 'icon', sortOrder: 'sort_order' }
  const sets = [], values = { id }
  for (const [key, col] of Object.entries(map)) if (key in input) { sets.push(`${col} = @${key}`); values[key] = input[key] }
  if ('isVisible' in input) { sets.push('is_visible = @isVisible'); values.isVisible = input.isVisible ? 1 : 0 }
  if (sets.length) { sets.push('updated_at = @now'); values.now = new Date().toISOString(); db.prepare(`UPDATE skills_categories SET ${sets.join(', ')} WHERE id = @id`).run(values) }
  return getCategoryById(id)
}
export function deleteCategory(id) {
  return db.prepare('DELETE FROM skills_categories WHERE id = ?').run(id).changes > 0
}

// ------- 技能 CRUD -------
export function createSkill(input) {
  const now = new Date().toISOString()
  const r = db.prepare(`INSERT INTO skills
    (category_id, name, icon, level, status, display_mode, sort_order, is_visible, created_at, updated_at)
    VALUES (@categoryId, @name, @icon, @level, @status, @displayMode, @sortOrder, @isVisible, @now, @now)`).run({
    categoryId: input.categoryId, name: input.name, icon: input.icon || '',
    level: input.displayMode === 'status' ? null : (input.level ?? 60),
    status: input.displayMode === 'status' ? (input.status || '正在学习') : '',
    displayMode: input.displayMode === 'status' ? 'status' : 'percent',
    sortOrder: input.sortOrder ?? 999, isVisible: input.isVisible === false ? 0 : 1, now,
  })
  return getSkillById(r.lastInsertRowid)
}
export function getSkillById(id) {
  const row = db.prepare('SELECT * FROM skills WHERE id = ?').get(id)
  return row ? toAdminSkill(row) : null
}
export function updateSkill(id, input) {
  const map = { categoryId: 'category_id', name: 'name', icon: 'icon', level: 'level', status: 'status', displayMode: 'display_mode', sortOrder: 'sort_order' }
  const sets = [], values = { id }
  for (const [key, col] of Object.entries(map)) if (key in input) { sets.push(`${col} = @${key}`); values[key] = input[key] }
  if ('isVisible' in input) { sets.push('is_visible = @isVisible'); values.isVisible = input.isVisible ? 1 : 0 }
  if (sets.length) { sets.push('updated_at = @now'); values.now = new Date().toISOString(); db.prepare(`UPDATE skills SET ${sets.join(', ')} WHERE id = @id`).run(values) }
  return getSkillById(id)
}
export function deleteSkill(id) {
  return db.prepare('DELETE FROM skills WHERE id = ?').run(id).changes > 0
}

export function countSkills() {
  return db.prepare('SELECT COUNT(*) AS n FROM skills').get().n
}
