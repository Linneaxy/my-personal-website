import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const nodeEnv = process.env.NODE_ENV || 'development'
const isProd = nodeEnv === 'production'

// DATA_DIR 允许测试/迁移时把数据目录指向独立位置，默认仍是 server/data
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(here, 'data')
// 生产环境绝不能自动生成会话密钥；缺失时留空交由校验报错
const sessionSecret = process.env.SESSION_SECRET || (isProd ? '' : randomBytes(32).toString('hex'))

function positiveIntEnv(name, fallback) {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback
}

const config = {
  port: Number(process.env.PORT || 3001),
  nodeEnv,
  isProd,
  dataDir,
  uploadDir: path.join(dataDir, 'uploads'),
  backupDir: path.join(dataDir, 'backups'),
  backupRetention: Math.max(1, Number(process.env.BACKUP_RETENTION || 20)),
  maxUploadBytes: 5 * 1024 * 1024,
  // 图片解码防护：单边尺寸与总像素上限，超出即拒绝，避免超大像素图占用内存
  maxImageDimension: positiveIntEnv('MAX_IMAGE_DIMENSION', 8000),
  maxImagePixels: positiveIntEnv('MAX_IMAGE_PIXELS', 40_000_000),
  maxAnimatedFrames: positiveIntEnv('MAX_ANIMATED_FRAMES', 60),
  adminUser: process.env.ADMIN_USER || '',
  adminPasswordHash: process.env.ADMIN_PASSWORD_HASH || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  sessionSecret,
  // 留言 IP 的 HMAC 密钥，未单独配置时派生自 Session 密钥
  ipHashSecret: process.env.IP_HASH_SECRET || `ip-hash:${sessionSecret}`,
  generatedCredentials: false,
}

const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/
const PLACEHOLDER = /请改成|change.?me|your.?secret|your.?password|example|placeholder|xxx|test123/i
const WEAK_PASSWORDS = new Set([
  'password', 'password123', '123456', '12345678', '123456789', 'admin', 'admin123',
  'qwerty', 'abc123', 'letmein', 'iloveyou', '111111', '000000', 'ab666888',
])

/** 生产环境关键配置校验：缺任何一项都拒绝启动 */
function validateProduction() {
  const errors = []
  if (!config.adminUser) errors.push('缺少 ADMIN_USER')

  if (!config.sessionSecret) {
    errors.push('缺少 SESSION_SECRET')
  } else if (config.sessionSecret.length < 32) {
    errors.push('SESSION_SECRET 长度至少 32 位')
  } else if (PLACEHOLDER.test(config.sessionSecret) || /^(.)\1+$/.test(config.sessionSecret)) {
    errors.push('SESSION_SECRET 不能是占位符或单一重复字符')
  }

  const hasHash = Boolean(config.adminPasswordHash)
  const hasPassword = Boolean(config.adminPassword)
  if (!hasHash && !hasPassword) {
    errors.push('缺少 ADMIN_PASSWORD 或 ADMIN_PASSWORD_HASH')
  } else if (hasHash && !BCRYPT_HASH.test(config.adminPasswordHash)) {
    errors.push('ADMIN_PASSWORD_HASH 不是有效的 bcrypt 哈希')
  } else if (!hasHash && hasPassword) {
    if (config.adminPassword.length < 12) errors.push('ADMIN_PASSWORD 长度至少 12 位（生产环境不允许临时弱密码）')
    else if (WEAK_PASSWORDS.has(config.adminPassword.toLowerCase()) || PLACEHOLDER.test(config.adminPassword)) {
      errors.push('ADMIN_PASSWORD 是弱密码或占位符')
    }
  }

  if (errors.length) {
    throw new Error(`生产环境配置错误，服务拒绝启动：\n  - ${errors.join('\n  - ')}`)
  }
}

if (isProd) {
  validateProduction()
} else if (!config.adminUser && !config.adminPasswordHash && !config.adminPassword) {
  // 仅开发环境生成一次性随机密码，避免使用写死的弱密码
  config.adminUser = 'admin'
  config.adminPassword = randomBytes(9).toString('base64url')
  config.generatedPassword = config.adminPassword
  config.generatedCredentials = true
}

if (!config.adminUser) {
  throw new Error('请在 .env 中配置 ADMIN_USER')
}

config.cookie = {
  name: 'site_admin_sid',
  httpOnly: true,
  sameSite: 'lax',
  secure: isProd,
  maxAge: 1000 * 60 * 60 * 12,
}

export default config
