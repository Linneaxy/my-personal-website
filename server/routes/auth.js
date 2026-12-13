import { Router } from 'express'
import config from '../config.js'
import { checkCredentials } from '../middleware/auth.js'
import { asyncRoute, HttpError, ok } from '../http.js'

const router = Router()

router.post('/login', asyncRoute(async (req, res) => {
  const { username, password } = req.body || {}
  if (!checkCredentials(username, password)) {
    throw new HttpError(401, 'INVALID_CREDENTIALS', '账号或密码不正确')
  }
  // 登录成功后重建 session，防止会话固定攻击
  await new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()))
  })
  req.session.admin = { username: config.adminUser, loginAt: Date.now() }
  ok(res, { username: config.adminUser })
}))

router.post('/logout', asyncRoute(async (req, res) => {
  await new Promise((resolve) => req.session.destroy(() => resolve()))
  res.clearCookie(config.cookie.name, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
  })
  ok(res, { loggedOut: true })
}))

router.get('/me', (req, res) => {
  const admin = req.session?.admin
  ok(res, {
    authenticated: Boolean(admin),
    username: admin?.username || null,
  })
})

export default router
