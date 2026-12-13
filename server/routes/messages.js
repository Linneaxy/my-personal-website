/** 留言接口：公开提交（限流 + 蜜罐 + 重复拦截）+ 管理端查看/标记/删除 */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { requireAuth } from '../middleware/auth.js'
import { HttpError, ok, created } from '../http.js'
import { validateMessage, validateId } from '../validation-content.js'
import {
  createMessageChecked, listMessages, setRead, deleteMessage, getMessageById,
} from '../database/messages.js'

export const publicMessagesRouter = Router()

/** 公开留言独立限流：同一 IP 15 分钟最多 5 次，不影响浏览/后台接口 */
export const messageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: { code: 'TOO_MANY_REQUESTS', message: '留言提交过于频繁，请 15 分钟后再试' } },
})

publicMessagesRouter.post('/', messageLimiter, (req, res) => {
  const input = validateMessage(req.body)
  // 蜜罐字段：机器人通常会填写，正常用户看不到；静默成功避免暴露识别逻辑
  if (input.website) {
    return created(res, { id: 0, accepted: true })
  }
  const ip = req.ip || req.socket?.remoteAddress || ''
  // 查重与写入在同一事务内完成，避免并发重复写入
  const result = createMessageChecked(input, ip)
  if (result.duplicate) {
    throw new HttpError(429, 'DUPLICATE_MESSAGE', '相同留言内容提交过于频繁，请稍后再试')
  }
  return created(res, { id: result.id, createdAt: result.createdAt })
})

export const adminMessagesRouter = Router()
adminMessagesRouter.use(requireAuth)

adminMessagesRouter.get('/', (_req, res) => ok(res, listMessages()))
adminMessagesRouter.patch('/:id/read', (req, res) => {
  const id = validateId(req.params.id)
  if (!getMessageById(id)) throw new HttpError(404, 'NOT_FOUND', '留言不存在')
  const isRead = typeof req.body?.isRead === 'boolean' ? req.body.isRead : true
  ok(res, { id, updated: setRead(id, isRead), isRead })
})
adminMessagesRouter.delete('/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!deleteMessage(id)) throw new HttpError(404, 'NOT_FOUND', '留言不存在或已被删除')
  ok(res, { id, deleted: true })
})
