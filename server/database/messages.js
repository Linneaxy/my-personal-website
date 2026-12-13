/** 访客留言数据读写；IP 使用服务端密钥 HMAC，不明文保存 */
import { createHmac, createHash } from 'node:crypto'
import config from '../config.js'
import db from './index.js'

const hashIp = (ip) => {
  const raw = ip || ''
  return raw ? createHmac('sha256', config.ipHashSecret).update(raw).digest('hex').slice(0, 32) : ''
}

const contentDigest = (content) => createHash('sha256').update(content).digest('hex')

/** 同一 IP 在指定时间内是否提交过完全相同的留言内容 */
export function isDuplicateMessage(ip, content, withinMs = 5 * 60 * 1000) {
  const hash = hashIp(ip)
  if (!hash) return false
  const since = new Date(Date.now() - withinMs).toISOString()
  const rows = db.prepare('SELECT content FROM messages WHERE ip_hash = ? AND created_at >= ?').all(hash, since)
  const digest = contentDigest(content)
  return rows.some((row) => contentDigest(row.content) === digest)
}

function toAdmin(row) {
  return {
    id: row.id, name: row.name, email: row.email, content: row.content,
    isRead: Boolean(row.is_read), createdAt: row.created_at,
  }
}

/**
 * 查重 + 插入放在同一个 SQLite 事务中，保证并发请求不会同时通过查重后各自写入。
 * SQLite 的写事务天然串行，事务内先查后插具有原子性。
 * 返回 { duplicate: true } 表示命中重复，未写入。
 */
const createChecked = db.transaction((input, ip, withinMs) => {
  const hash = hashIp(ip)
  if (hash) {
    const since = new Date(Date.now() - withinMs).toISOString()
    const rows = db.prepare('SELECT content FROM messages WHERE ip_hash = ? AND created_at >= ?').all(hash, since)
    const digest = contentDigest(input.content)
    if (rows.some((row) => contentDigest(row.content) === digest)) return { duplicate: true }
  }
  const now = new Date().toISOString()
  const r = db.prepare(`INSERT INTO messages (name, email, content, is_read, ip_hash, created_at)
    VALUES (@name, @email, @content, 0, @ipHash, @now)`).run({
    name: input.name, email: input.email, content: input.content, ipHash: hash, now,
  })
  return { duplicate: false, id: r.lastInsertRowid, createdAt: now }
})

export function createMessageChecked(input, ip, withinMs = 5 * 60 * 1000) {
  return createChecked(input, ip, withinMs)
}

export function createMessage(input, ip) {
  const now = new Date().toISOString()
  const r = db.prepare(`INSERT INTO messages (name, email, content, is_read, ip_hash, created_at)
    VALUES (@name, @email, @content, 0, @ipHash, @now)`).run({
    name: input.name, email: input.email, content: input.content, ipHash: hashIp(ip), now,
  })
  return { id: r.lastInsertRowid, createdAt: now }
}

export function listMessages() {
  return db.prepare('SELECT * FROM messages ORDER BY created_at DESC, id DESC').all().map(toAdmin)
}
export function setRead(id, isRead) {
  return db.prepare('UPDATE messages SET is_read = ? WHERE id = ?').run(isRead ? 1 : 0, id).changes > 0
}
export function deleteMessage(id) {
  return db.prepare('DELETE FROM messages WHERE id = ?').run(id).changes > 0
}
export function getMessageById(id) {
  const row = db.prepare('SELECT * FROM messages WHERE id = ?').get(id)
  return row ? toAdmin(row) : null
}
