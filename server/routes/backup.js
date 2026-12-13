/** 数据库/完整备份与恢复接口（需登录，恢复需二次确认） */
import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { asyncRoute, HttpError, ok, created } from '../http.js'
import {
  createBackup, listBackups, restoreBackup, getBackupInfo,
} from '../database/backup.js'

const router = Router()
router.use(requireAuth)

router.get('/', (_req, res) => ok(res, listBackups()))

router.post('/', asyncRoute(async (req, res) => {
  const type = req.body?.type === 'full' ? 'full' : 'db'
  const item = await createBackup(type)
  console.log(`[backup] 管理员创建了 ${type} 备份：${item.filename}`)
  created(res, item)
}))

router.post('/restore', asyncRoute(async (req, res) => {
  const { filename, confirm } = req.body || {}
  if (typeof filename !== 'string' || !filename) throw new HttpError(400, 'VALIDATION_ERROR', '请指定备份文件')
  if (confirm !== true) throw new HttpError(400, 'CONFIRM_REQUIRED', '请通过界面二次确认恢复操作')
  if (!getBackupInfo(filename)) throw new HttpError(404, 'NOT_FOUND', '备份文件不存在或名称不合法')
  const item = await restoreBackup(filename)
  console.log(`[backup] 管理员从备份恢复：${filename}`)
  ok(res, item)
}))

export default router
