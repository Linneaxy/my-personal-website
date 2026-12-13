/** 图片素材元数据读写（文件本身存 uploads 目录，数据库只存路径） */
import db from './index.js'

function toAdmin(row) {
  return {
    id: row.id, filename: row.filename, originalName: row.original_name,
    path: row.path, mimeType: row.mime_type, size: row.size,
    width: row.width || 0, height: row.height || 0, createdAt: row.created_at,
  }
}

export function createMedia({ filename, originalName, path: filePath, mimeType, size, width = 0, height = 0 }) {
  const now = new Date().toISOString()
  const r = db.prepare(`INSERT INTO media (filename, original_name, path, mime_type, size, width, height, created_at)
    VALUES (@filename, @originalName, @path, @mimeType, @size, @width, @height, @now)`)
    .run({ filename, originalName, path: filePath, mimeType, size, width, height, now })
  return getMediaById(r.lastInsertRowid)
}

export function getMediaById(id) {
  const row = db.prepare('SELECT * FROM media WHERE id = ?').get(id)
  return row ? toAdmin(row) : null
}

export function listMedia() {
  return db.prepare('SELECT * FROM media ORDER BY created_at DESC, id DESC').all().map(toAdmin)
}

export function deleteMedia(id) {
  return db.prepare('DELETE FROM media WHERE id = ?').run(id).changes > 0
}

/** 删除前检查是否被项目封面引用（database 只存相对路径） */
export function isMediaReferenced(path) {
  const byProject = db.prepare('SELECT COUNT(*) AS n FROM projects WHERE cover_image = ?').get(path).n
  const byProfile = db.prepare("SELECT COUNT(*) AS n FROM site_profile WHERE avatar = ?").get(path).n
  return byProject > 0 || byProfile > 0
}
