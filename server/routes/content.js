/** 全站内容 API：公开读接口 + 需登录的管理接口 */
import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { HttpError, ok } from '../http.js'
import { getProfile, updateProfile, getAbout, updateAbout } from '../database/content.js'
import {
  listPublicSkills, listAdminSkills, createCategory, getCategoryById, updateCategory, deleteCategory,
  createSkill, getSkillById, updateSkill, deleteSkill,
} from '../database/skills.js'
import {
  listPublicExperiences, listAdminExperiences, getExperienceById,
  createExperience, updateExperience, deleteExperience,
} from '../database/experiences.js'
import {
  validateProfile, validateAbout, validateCategory, validateSkill, validateExperience, validateId,
} from '../validation-content.js'
import { getStats } from '../database/stats.js'
// 说明：Express 5 会自动捕获同步处理器抛出的异常并交给错误中间件，无需 asyncRoute 包裹

// ---------- 公开接口 ----------
export const publicContentRouter = Router()
publicContentRouter.get('/profile', (_req, res) => ok(res, getProfile()))
publicContentRouter.get('/about', (_req, res) => ok(res, getAbout()))
publicContentRouter.get('/skills', (_req, res) => ok(res, listPublicSkills()))
publicContentRouter.get('/experiences', (_req, res) => ok(res, listPublicExperiences()))

// ---------- 管理接口（统一 requireAuth） ----------
export const adminContentRouter = Router()
adminContentRouter.use(requireAuth)

adminContentRouter.get('/stats', (_req, res) => ok(res, getStats()))

adminContentRouter.put('/profile', (req, res) => ok(res, updateProfile(validateProfile(req.body))))
adminContentRouter.put('/about', (req, res) => ok(res, updateAbout(validateAbout(req.body))))

// 技能分类
adminContentRouter.get('/skills', (_req, res) => ok(res, listAdminSkills()))
adminContentRouter.post('/skills/categories', (req, res) => ok(res, createCategory(validateCategory(req.body))))
adminContentRouter.put('/skills/categories/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!getCategoryById(id)) throw new HttpError(404, 'NOT_FOUND', '分类不存在')
  ok(res, updateCategory(id, validateCategory(req.body, { partial: true })))
})
adminContentRouter.delete('/skills/categories/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!deleteCategory(id)) throw new HttpError(404, 'NOT_FOUND', '分类不存在或已被删除')
  ok(res, { id, deleted: true })
})
// 技能
adminContentRouter.post('/skills', (req, res) => ok(res, createSkill(validateSkill(req.body))))
adminContentRouter.put('/skills/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!getSkillById(id)) throw new HttpError(404, 'NOT_FOUND', '技能不存在')
  ok(res, updateSkill(id, validateSkill(req.body, { partial: true })))
})
adminContentRouter.delete('/skills/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!deleteSkill(id)) throw new HttpError(404, 'NOT_FOUND', '技能不存在或已被删除')
  ok(res, { id, deleted: true })
})

// 经历
adminContentRouter.get('/experiences', (_req, res) => ok(res, listAdminExperiences()))
adminContentRouter.post('/experiences', (req, res) => ok(res, createExperience(validateExperience(req.body))))
adminContentRouter.put('/experiences/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!getExperienceById(id)) throw new HttpError(404, 'NOT_FOUND', '经历不存在')
  ok(res, updateExperience(id, validateExperience(req.body, { partial: true })))
})
adminContentRouter.delete('/experiences/:id', (req, res) => {
  const id = validateId(req.params.id)
  if (!deleteExperience(id)) throw new HttpError(404, 'NOT_FOUND', '经历不存在或已被删除')
  ok(res, { id, deleted: true })
})

// 异常处理交给顶层中间件，这里用 asyncRoute 包裹同步路由以统一抛错
export default adminContentRouter
