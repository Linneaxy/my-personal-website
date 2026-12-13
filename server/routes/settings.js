/** 网站设置 API：公开只读白名单 + 管理端读写（Session 鉴权） */
import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { ok } from '../http.js'
import { getSettings, getPublicSettings, saveSettings } from '../database/settings.js'
import { validateSettings } from '../validation-settings.js'

export const publicSettingsRouter = Router()
publicSettingsRouter.get('/settings/public', (_req, res) => ok(res, getPublicSettings()))

export const adminSettingsRouter = Router()
adminSettingsRouter.use(requireAuth)

adminSettingsRouter.get('/settings', (_req, res) => ok(res, getSettings()))

adminSettingsRouter.put('/settings', (req, res) => {
  const patch = validateSettings(req.body)
  const current = getSettings()
  ok(res, saveSettings({
    basic: { ...current.basic, ...(patch.basic || {}) },
    seo: { ...current.seo, ...(patch.seo || {}) },
    share: { ...current.share, ...(patch.share || {}) },
    socialLinks: patch.socialLinks !== undefined ? patch.socialLinks : current.socialLinks,
  }))
})
