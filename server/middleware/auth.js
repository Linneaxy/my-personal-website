/** 管理员身份校验：密码哈希只在内存中保留，明文配置使用后立即清空 */
import bcrypt from 'bcryptjs'
import config from '../config.js'
import { HttpError } from '../http.js'

if (!config.adminPasswordHash && config.adminPassword) {
  config.adminPasswordHash = bcrypt.hashSync(config.adminPassword, 12)
}
config.adminPassword = ''

const passwordHash = config.adminPasswordHash
// 用户名不匹配时也执行一次哈希比对，避免时序侧信道泄露账号是否存在
const dummyHash = bcrypt.hashSync(`invalid-user-${config.adminUser}-${Date.now()}`, 12)

export function checkCredentials(username, password) {
  if (typeof password !== 'string') return false
  const hash = username === config.adminUser ? passwordHash : dummyHash
  if (!hash) return false
  const matched = bcrypt.compareSync(password, hash)
  return username === config.adminUser && matched
}

export function requireAuth(req, _res, next) {
  if (!req.session || !req.session.admin) {
    return next(new HttpError(401, 'UNAUTHORIZED', '请先登录后台'))
  }
  next()
}
