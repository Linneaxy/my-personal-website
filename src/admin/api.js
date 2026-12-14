/** 后台与后端通信的统一封装，携带 Session Cookie */
async function request(path, options = {}) {
  let response
  try {
    response = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    })
  } catch {
    throw new Error('无法连接服务器，请确认后端服务已启动')
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(payload?.error?.message || `请求失败（${response.status}）`)
  }
  return payload?.data
}

const json = (method, body) => ({ method, body: JSON.stringify(body) })

export const adminApi = {
  me: () => request('/api/auth/me'),
  login: (username, password) => request('/api/auth/login', json('POST', { username, password })),
  logout: () => request('/api/auth/logout', { method: 'POST' }),

  // 项目
  listProjects: () => request('/api/admin/projects'),
  createProject: (data) => request('/api/admin/projects', json('POST', data)),
  updateProject: (id, data) => request(`/api/admin/projects/${id}`, json('PUT', data)),
  deleteProject: (id) => request(`/api/admin/projects/${id}`, { method: 'DELETE' }),

  // 个人资料 / 首页
  getProfile: () => request('/api/profile'),
  saveProfile: (data) => request('/api/admin/profile', json('PUT', data)),
  getAbout: () => request('/api/about'),
  saveAbout: (data) => request('/api/admin/about', json('PUT', data)),

  // About 草稿与发布
  getAboutAdmin: () => request('/api/admin/about-admin'),
  saveAboutDraft: (data) => request('/api/admin/about/draft', json('PUT', data)),
  publishAbout: () => request('/api/admin/about/publish', json('POST', {})),
  hideAbout: () => request('/api/admin/about/hide', json('POST', {})),
  unhideAbout: () => request('/api/admin/about/unhide', json('POST', {})),

  // 草稿预览（数据来自需登录的管理接口）
  previewAbout: () => request('/api/admin/preview/about'),
  previewProject: (id) => request(`/api/admin/preview/projects/${id}`),
  previewExperience: (id) => request(`/api/admin/preview/experiences/${id}`),

  // 技能
  listAdminSkills: () => request('/api/admin/skills'),
  createCategory: (data) => request('/api/admin/skills/categories', json('POST', data)),
  updateCategory: (id, data) => request(`/api/admin/skills/categories/${id}`, json('PUT', data)),
  deleteCategory: (id) => request(`/api/admin/skills/categories/${id}`, { method: 'DELETE' }),
  createSkill: (data) => request('/api/admin/skills', json('POST', data)),
  updateSkill: (id, data) => request(`/api/admin/skills/${id}`, json('PUT', data)),
  deleteSkill: (id) => request(`/api/admin/skills/${id}`, { method: 'DELETE' }),

  // 经历
  listAdminExperiences: () => request('/api/admin/experiences'),
  createExperience: (data) => request('/api/admin/experiences', json('POST', data)),
  updateExperience: (id, data) => request(`/api/admin/experiences/${id}`, json('PUT', data)),
  deleteExperience: (id) => request(`/api/admin/experiences/${id}`, { method: 'DELETE' }),

  // 学习笔记
  listNotes: () => request('/api/admin/notes'),
  getNote: (id) => request(`/api/admin/notes/${id}`),
  createNote: (data) => request('/api/admin/notes', json('POST', data)),
  updateNote: (id, data) => request(`/api/admin/notes/${id}`, json('PUT', data)),
  deleteNote: (id) => request(`/api/admin/notes/${id}`, { method: 'DELETE' }),
  publishNote: (id) => request(`/api/admin/notes/${id}/publish`, json('POST', {})),
  hideNote: (id) => request(`/api/admin/notes/${id}/hide`, json('POST', {})),
  previewNote: (id) => request(`/api/admin/preview/notes/${id}`),

  // 网站设置与 SEO
  getSettings: () => request('/api/admin/settings'),
  saveSettings: (data) => request('/api/admin/settings', json('PUT', data)),

  // 概览统计
  stats: () => request('/api/admin/stats'),

  // 图片素材（第三阶段启用，接口先备好）
  listMedia: () => request('/api/admin/media'),
  deleteMedia: (id) => request(`/api/admin/media/${id}`, { method: 'DELETE' }),

  // 留言（第四阶段启用）
  listMessages: () => request('/api/admin/messages'),
  markMessageRead: (id, isRead) => request(`/api/admin/messages/${id}/read`, json('PATCH', { isRead })),
  deleteMessage: (id) => request(`/api/admin/messages/${id}`, { method: 'DELETE' }),

  // 备份与恢复
  listBackups: () => request('/api/admin/backups'),
  createBackup: (type = 'db') => request('/api/admin/backups', json('POST', { type })),
  restoreBackup: (filename) => request('/api/admin/backups/restore', json('POST', { filename, confirm: true })),
}
