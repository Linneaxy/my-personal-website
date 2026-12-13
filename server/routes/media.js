/** 图片素材：管理端上传/列表/删除，公开只读访问上传文件 */
import { Router } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { requireAuth } from '../middleware/auth.js'
import { HttpError, ok, created } from '../http.js'
import { validateId } from '../validation-content.js'
import { upload, verifyUploadedFile, cleanupUploadedFile, config } from '../upload.js'
import { withDataLock } from '../database/lock.js'
import {
  createMedia, listMedia, deleteMedia, getMediaById, isMediaReferenced,
} from '../database/media.js'

// 公开只读：从上传目录提供图片，文件名用 basename 严格限制了路径遍历
export const publicUploadsRouter = Router()
publicUploadsRouter.get('/:filename', (req, res) => {
  const name = path.basename(req.params.filename)
  if (name !== req.params.filename || !/^[a-f0-9-]+\.(jpg|jpeg|png|gif|webp)$/i.test(name)) {
    throw new HttpError(404, 'NOT_FOUND', '图片不存在')
  }
  const filePath = path.join(config.uploadDir, name)
  if (!fs.existsSync(filePath)) throw new HttpError(404, 'NOT_FOUND', '图片不存在')
  res.sendFile(filePath)
})

function sendUploadError(res, err) {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ ok: false, error: { code: 'FILE_TOO_LARGE', message: '图片不能超过 5MB' } })
  }
  if (err instanceof HttpError) {
    return res.status(err.status).json({ ok: false, error: { code: err.code, message: err.message } })
  }
  return res.status(400).json({ ok: false, error: { code: 'UPLOAD_ERROR', message: '上传失败：' + (err?.message || '未知错误') } })
}

export const adminMediaRouter = Router()
adminMediaRouter.use(requireAuth)

adminMediaRouter.get('/', (_req, res) => ok(res, listMedia()))

// 上传全程持有数据锁，避免备份过程中图片文件与数据库记录错配
adminMediaRouter.post('/', (req, res) => {
  withDataLock(async () => {
    const uploadError = await new Promise((resolve) => {
      upload.single('image')(req, res, resolve)
    })
    if (uploadError) {
      cleanupUploadedFile(req.file)
      throw uploadError
    }
    const info = await verifyUploadedFile(req.file)
    const file = req.file
    try {
      return createMedia({
        filename: file.filename,
        originalName: file.originalname,
        path: `/uploads/${file.filename}`,
        mimeType: info.mimeType,
        size: file.size,
        width: info.width,
        height: info.height,
      })
    } catch (dbError) {
      // 数据库写入失败：删除已落盘但未登记的图片，避免残留垃圾文件
      cleanupUploadedFile(file)
      throw dbError
    }
  }).then((item) => created(res, item)).catch((err) => sendUploadError(res, err))
})

// 删除同样持锁，保证备份/恢复看到的是稳定的图片目录
adminMediaRouter.delete('/:id', (req, res, next) => {
  withDataLock(() => {
    const id = validateId(req.params.id)
    const item = getMediaById(id)
    if (!item) throw new HttpError(404, 'NOT_FOUND', '图片不存在')
    if (isMediaReferenced(item.path)) {
      throw new HttpError(409, 'MEDIA_IN_USE', '该图片仍被项目或头像使用，请先移除引用')
    }
    if (deleteMedia(id)) {
      try { fs.unlinkSync(path.join(config.uploadDir, path.basename(item.filename))) } catch { /* 文件可能已被删除 */ }
    }
    return { id, deleted: true }
  }).then((result) => ok(res, result)).catch(next)
})
