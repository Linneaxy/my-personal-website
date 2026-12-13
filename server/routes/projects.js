import { Router } from 'express'
import { requireAuth } from '../middleware/auth.js'
import { asyncRoute, created, HttpError, ok } from '../http.js'
import { validateId, validateProjectInput } from '../validation.js'
import {
  createProject,
  deleteProject,
  getProjectById,
  listAllProjects,
  listPublicProjects,
  updateProject,
} from '../database/projects.js'

/** 公开接口：只返回 is_public=1 的项目 */
export const publicProjectsRouter = Router()

publicProjectsRouter.get('/', (_req, res) => {
  ok(res, listPublicProjects())
})

/** 管理接口：全部要求管理员登录 */
export const adminProjectsRouter = Router()
adminProjectsRouter.use(requireAuth)

adminProjectsRouter.get('/', (_req, res) => {
  ok(res, listAllProjects())
})

adminProjectsRouter.post('/', asyncRoute((req, res) => {
  const input = validateProjectInput(req.body)
  created(res, createProject(input))
}))

adminProjectsRouter.put('/:id', asyncRoute((req, res) => {
  const id = validateId(req.params.id)
  if (!getProjectById(id)) throw new HttpError(404, 'NOT_FOUND', '项目不存在')
  const input = validateProjectInput(req.body, { partial: true })
  ok(res, updateProject(id, input))
}))

adminProjectsRouter.delete('/:id', asyncRoute((req, res) => {
  const id = validateId(req.params.id)
  if (!deleteProject(id)) throw new HttpError(404, 'NOT_FOUND', '项目不存在或已被删除')
  ok(res, { id, deleted: true })
}))
