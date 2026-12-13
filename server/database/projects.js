/** 项目数据的数据库读写与前后台字段映射 */
import db from './index.js'

const parseTags = (raw) => {
  try {
    const value = JSON.parse(raw)
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

/** 前台展示格式：字段与现有 Projects.jsx 保持一致，改动最小 */
function toPublic(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    tags: parseTags(row.tags),
    gradient: row.gradient,
    icon: row.icon,
    demo: row.demo_url,
    github: row.github_url,
    coverImage: row.cover_image,
  }
}

/** 后台管理格式：保留全部可编辑字段 */
function toAdmin(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    detail: row.detail || '',
    coverImage: row.cover_image,
    demoUrl: row.demo_url,
    githubUrl: row.github_url,
    tags: parseTags(row.tags),
    gradient: row.gradient,
    icon: row.icon,
    sortOrder: row.sort_order,
    isPublic: Boolean(row.is_public),
    status: row.status || (row.is_public ? 'published' : 'hidden'),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

const STATUS = new Set(['draft', 'published', 'hidden'])

export function listPublicProjects() {
  // 只展示已发布内容：草稿与隐藏项即使 is_public=1 也不会出现在前台
  return db
    .prepare("SELECT * FROM projects WHERE status = 'published' AND is_public = 1 ORDER BY sort_order ASC, id ASC")
    .all()
    .map(toPublic)
}

export function listAllProjects() {
  return db
    .prepare('SELECT * FROM projects ORDER BY sort_order ASC, id ASC')
    .all()
    .map(toAdmin)
}

export function getProjectById(id) {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id)
  return row ? toAdmin(row) : null
}

const insertProject = db.prepare(`
  INSERT INTO projects
    (title, description, detail, cover_image, demo_url, github_url, tags, gradient, icon, sort_order, is_public, status, created_at, updated_at)
  VALUES
    (@title, @description, @detail, @coverImage, @demoUrl, @githubUrl, @tags, @gradient, @icon, @sortOrder, @isPublic, @status, @now, @now)
`)

export function createProject(input) {
  const now = new Date().toISOString()
  // 兼容旧的 isPublic 调用：未显式传 status 时按 isPublic 推导，避免旧客户端行为突变
  const status = STATUS.has(input.status) ? input.status : (input.isPublic === false ? 'hidden' : 'published')
  const result = insertProject.run({
    title: input.title,
    description: input.description,
    detail: input.detail || '',
    coverImage: input.coverImage,
    demoUrl: input.demoUrl,
    githubUrl: input.githubUrl,
    tags: JSON.stringify(input.tags),
    gradient: input.gradient,
    icon: input.icon,
    sortOrder: input.sortOrder,
    isPublic: status === 'published' ? 1 : 0,
    status,
    now,
  })
  return getProjectById(result.lastInsertRowid)
}

const editable = {
  title: 'title',
  description: 'description',
  detail: 'detail',
  coverImage: 'cover_image',
  demoUrl: 'demo_url',
  githubUrl: 'github_url',
  gradient: 'gradient',
  icon: 'icon',
  sortOrder: 'sort_order',
  isPublic: 'is_public',
}

export function updateProject(id, input) {
  const sets = []
  const values = { id }
  for (const [key, column] of Object.entries(editable)) {
    if (key in input) {
      sets.push(`${column} = @${key}`)
      values[key] = key === 'isPublic' ? (input[key] ? 1 : 0) : input[key]
    }
  }
  if ('tags' in input) {
    sets.push('tags = @tags')
    values.tags = JSON.stringify(input.tags)
  }
  if ('status' in input && STATUS.has(input.status)) {
    sets.push('status = @status')
    values.status = input.status
    // 同步公开标志，保持旧字段与状态一致（发布=1，其余=0）
    sets.push('is_public = @isPublic')
    values.isPublic = input.status === 'published' ? 1 : 0
  } else if ('isPublic' in input) {
    // 兼容旧客户端：只传 isPublic 时同步状态，避免公开状态与状态字段不一致
    sets.push('status = @status')
    values.status = input.isPublic ? 'published' : 'hidden'
  }
  if (sets.length === 0) return getProjectById(id)
  sets.push('updated_at = @now')
  values.now = new Date().toISOString()
  db.prepare(`UPDATE projects SET ${sets.join(', ')} WHERE id = @id`).run(values)
  return getProjectById(id)
}

export function deleteProject(id) {
  return db.prepare('DELETE FROM projects WHERE id = ?').run(id).changes > 0
}

export function countProjects() {
  return db.prepare('SELECT COUNT(*) AS n FROM projects').get().n
}
