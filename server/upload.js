/** 图片上传：白名单 + 魔数 + sharp 真实解码 + 尺寸/像素限制 + 元数据清理 + 失败清理 */
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import sharp from 'sharp'
import config from './config.js'
import { HttpError } from './http.js'

fs.mkdirSync(config.uploadDir, { recursive: true })

// 扩展名 → MIME 白名单
const ALLOWED = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.gif': 'image/gif', '.webp': 'image/webp',
}
const FORMAT_MIME = {
  jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
}

/** 读取文件头前 16 字节判断真实格式，防止伪装扩展名上传可执行文件 */
function detectMime(filePath) {
  const fd = fs.openSync(filePath, 'r')
  const buf = Buffer.alloc(16)
  let read = 0
  try { read = fs.readSync(fd, buf, 0, 16, 0) } finally { fs.closeSync(fd) }
  if (read < 4) return ''
  const b = buf
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'image/png'
  if (b.subarray(0, 3).toString('ascii') === 'GIF') return 'image/gif'
  if (b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp'
  return ''
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    // FileName 完全随机，绝不使用用户提供的原始文件名
    cb(null, `${randomUUID()}${ext}`)
  },
})

export const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    if (!ALLOWED[ext] || file.mimetype !== ALLOWED[ext]) {
      return cb(new HttpError(400, 'INVALID_FILE_TYPE', '只允许上传 JPG、PNG、GIF、WebP 图片'))
    }
    cb(null, true)
  },
})

/** 删除未登记的图片文件（上传校验失败或数据库写入失败时调用） */
export function cleanupUploadedFile(file) {
  if (!file?.path) return
  try { fs.unlinkSync(file.path) } catch { /* 忽略清理失败 */ }
}

/** 重编码去掉 EXIF 等元数据；GIF 不重编码以免丢失动画 */
async function reencodeWithoutMetadata(filePath, buffer, mimeType) {
  if (mimeType === 'image/gif') return null
  let pipeline = sharp(buffer, { failOn: 'error' })
  if (mimeType === 'image/jpeg') pipeline = pipeline.jpeg({ quality: 88, mozjpeg: true })
  else if (mimeType === 'image/png') pipeline = pipeline.png({ compressionLevel: 9 })
  else pipeline = pipeline.webp({ quality: 88 })

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true })
  if (!data.length) throw new Error('重编码结果为空')
  if (data.length > config.maxUploadBytes) throw new HttpError(400, 'FILE_TOO_LARGE', '图片重编码后超过 5MB')

  const tmp = `${filePath}.tmp-${randomUUID()}`
  try {
    fs.writeFileSync(tmp, data)
    // Windows 下 copyFile 覆盖已存在文件比 rename 更可靠，且目标文件不会短暂消失
    fs.copyFileSync(tmp, filePath)
  } finally {
    try { fs.unlinkSync(tmp) } catch { /* 临时文件可能已清理 */ }
  }
  return { width: info.width, height: info.height, size: data.length }
}

/**
 * 上传后校验：扩展名/MIME/魔数一致 → 元数据与尺寸检查 → 完整解码 → 重编码清元数据。
 * 任一步失败都会删除未登记的文件，不让残缺图片留在上传目录。
 */
export async function verifyUploadedFile(file) {
  if (!file?.path) throw new HttpError(400, 'NO_FILE', '请选择要上传的图片')
  const ext = path.extname(file.originalname).toLowerCase()
  const expectedMime = ALLOWED[ext]
  const realMime = detectMime(file.path)
  if (!expectedMime || !realMime || realMime !== expectedMime) {
    cleanupUploadedFile(file)
    throw new HttpError(400, 'INVALID_FILE_CONTENT', '文件内容不是有效的图片，已拒绝上传')
  }

  try {
    // 读入内存后再交给 sharp，避免 Windows 下文件路径句柄占用导致回写失败
    const source = fs.readFileSync(file.path)
    // 先只读文件头（不设 sharp 像素限制），由我们自己的检查给出明确的错误码
    const meta = await sharp(source, { failOn: 'error', limitInputPixels: false }).metadata()
    const options = { limitInputPixels: config.maxImagePixels, failOn: 'error' }
    if (FORMAT_MIME[meta.format] !== expectedMime || !meta.width || !meta.height) {
      throw new HttpError(400, 'INVALID_IMAGE_CONTENT', '图片格式或尺寸异常，已拒绝上传')
    }
    const pages = meta.pages || 1
    if (pages > config.maxAnimatedFrames) {
      throw new HttpError(400, 'IMAGE_FRAMES_TOO_MANY', `动图帧数不能超过 ${config.maxAnimatedFrames}`)
    }
    if (meta.width > config.maxImageDimension || meta.height > config.maxImageDimension) {
      throw new HttpError(400, 'IMAGE_DIMENSION_TOO_LARGE', `图片单边尺寸不能超过 ${config.maxImageDimension}px`)
    }
    if (meta.width * meta.height > config.maxImagePixels) {
      throw new HttpError(400, 'IMAGE_PIXELS_TOO_MANY', `图片总像素不能超过 ${config.maxImagePixels}`)
    }

    // 真正解码（动图解码全部帧），确认不是只有文件头合法的残缺图片
    let decoder = sharp(source, { ...options, animated: pages > 1 })
    if (pages === 1) decoder = decoder.rotate() // 按 EXIF 方向校正后，元数据会被丢弃
    const decoded = await decoder.toBuffer()
    if (!decoded.length) throw new Error('解码结果为空')

    const encoded = await reencodeWithoutMetadata(file.path, decoded, expectedMime)
    if (encoded) {
      file.size = encoded.size
      return { mimeType: expectedMime, width: encoded.width, height: encoded.height, reencoded: true }
    }
    // GIF 保留原始字节，避免重编码丢失动画（GIF 本身不承载 EXIF 元数据）
    return { mimeType: expectedMime, width: meta.width, height: meta.height, reencoded: false }
  } catch (err) {
    cleanupUploadedFile(file)
    if (err instanceof HttpError) throw err
    console.error('[upload] 图片解码失败：', err)
    throw new HttpError(400, 'INVALID_IMAGE_CONTENT', '图片无法完整解码，已拒绝上传')
  }
}

export { config }
