/** 后端入口：API + 静态站点托管（单端口可同时访问前台与后台） */
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import express from 'express'
import session from 'express-session'
import connectSqlite3 from 'connect-sqlite3'
import { rateLimit } from 'express-rate-limit'
import config from './config.js'
import { fail, HttpError } from './http.js'
import authRoutes from './routes/auth.js'
import { adminProjectsRouter, publicProjectsRouter } from './routes/projects.js'
import { publicContentRouter, adminContentRouter } from './routes/content.js'
import { publicMessagesRouter, adminMessagesRouter } from './routes/messages.js'
import { publicUploadsRouter, adminMediaRouter } from './routes/media.js'
import backupRouter from './routes/backup.js'
import { publicSettingsRouter, adminSettingsRouter } from './routes/settings.js'
import { publicNotesRouter, adminNotesRouter } from './routes/notes.js'
import { injectMeta, shouldNoIndex } from './seo.js'
import './database/index.js'
import { recoverInterruptedRestore } from './database/backup.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.join(here, '..', 'dist')

// Session 持久化：存到 SQLite 文件，避免默认内存存储导致重启后登录失效
fs.mkdirSync(config.dataDir, { recursive: true })
const SQLiteStore = connectSqlite3(session)
const sessionStore = new SQLiteStore({
  db: 'sessions.db',
  dir: config.dataDir,
  table: 'sessions',
})

const app = express()
app.disable('x-powered-by')
if (config.isProd) app.set('trust proxy', 1)

app.use(express.json({ limit: '100kb' }))
app.use(session({
  name: config.cookie.name,
  secret: config.sessionSecret,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: config.cookie.httpOnly,
    sameSite: config.cookie.sameSite,
    secure: config.cookie.secure,
    maxAge: config.cookie.maxAge,
  },
}))

// 登录限速：仅针对登录接口，15 分钟内最多 8 次尝试
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { ok: false, error: { code: 'TOO_MANY_REQUESTS', message: '登录尝试次数过多，请 15 分钟后再试' } },
})

app.use('/api/auth/login', loginLimiter)
app.use('/api/auth', authRoutes)
app.use('/api/projects', publicProjectsRouter)
app.use('/api/admin/projects', adminProjectsRouter)
// 全站内容：公开读 + 管理写
app.use('/api', publicContentRouter)
app.use('/api', publicSettingsRouter)
app.use('/api', publicNotesRouter)
app.use('/api/messages', publicMessagesRouter)
app.use('/uploads', publicUploadsRouter)
// 管理接口（各自内部已 requireAuth）
app.use('/api/admin', adminContentRouter)
app.use('/api/admin', adminSettingsRouter)
app.use('/api/admin', adminNotesRouter)
app.use('/api/admin/messages', adminMessagesRouter)
app.use('/api/admin/media', adminMediaRouter)
app.use('/api/admin/backups', backupRouter)
app.use('/api', (_req, res) => fail(res, 404, 'NOT_FOUND', '接口不存在'))

// 托管构建产物；数据库位于 server/data/，不会被静态目录暴露
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false }))
}

// SPA 回退：/admin 等路径交给前端路由处理
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next()
  const indexFile = path.join(distDir, 'index.html')
  if (!fs.existsSync(indexFile)) {
    return res.status(200).type('html').send('<h1>请先运行 npm run build</h1>')
  }
  // HTML 中注入来自数据库的 SEO meta，分享爬虫无需执行 JS 即可读取
  const noindex = shouldNoIndex(req)
  const html = injectMeta(fs.readFileSync(indexFile, 'utf8'), req)
  res.set('Cache-Control', noindex ? 'no-store, no-cache, must-revalidate' : 'no-cache')
  // 预览、后台与未发布笔记详情不得被收录；数据接口另有 no-store 与 X-Robots-Tag
  if (noindex) res.set('X-Robots-Tag', 'noindex, nofollow')
  res.status(200).type('html').send(html)
})

app.use((err, _req, res, _next) => {
  const known = err instanceof HttpError
  if (!known) console.error('[error]', err)
  fail(res, known ? err.status : 500, known ? err.code : 'INTERNAL_ERROR', known ? err.message : '服务器内部错误')
})

app.listen(config.port, () => {
  // 启动时检查上次被强制中断的备份恢复任务，按状态回滚到操作前状态
  recoverInterruptedRestore()
  console.log(`[server] 已启动：http://localhost:${config.port}`)
  console.log('[server] Session 已持久化到 server/data/sessions.db')
  if (config.generatedCredentials) {
    console.log(`[auth] 未配置 .env，本次临时账号：${config.adminUser} / ${config.generatedPassword}`)
    console.log('[auth] 重启后会变化，如需固定账号请在 .env 中配置 ADMIN_USER 与 ADMIN_PASSWORD')
    config.generatedPassword = ''
  }
})
