/** 第六阶段：内容管理测试（资料、About、技能双模式、经历、迁移后种子数据） */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-content-test-'))
const port = 44000 + Math.floor(Math.random() * 1000)
const base = `http://127.0.0.1:${port}`
const username = 'testadmin'
const password = 'testpass123456'
let cookie = ''
let child

async function api(url, options = {}) {
  const response = await fetch(base + url, {
    ...options,
    headers: { ...(options.headers || {}), ...(cookie ? { Cookie: cookie } : {}) },
  })
  const setCookie = response.headers.get('set-cookie')
  if (setCookie) cookie = setCookie.split(';')[0]
  const body = await response.json().catch(() => null)
  return { status: response.status, body }
}

const json = (method, data) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
})

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const response = await fetch(base + '/api/projects')
      if (response.ok) return
    } catch { /* 服务尚未就绪 */ }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('测试服务器启动超时')
}

test('内容管理：资料、About、技能双模式、经历与迁移数据', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: {
      ...process.env,
      DATA_DIR: tempDir,
      PORT: String(port),
      ADMIN_USER: username,
      ADMIN_PASSWORD: password,
      SESSION_SECRET: 'b'.repeat(48),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(async () => {
    if (child && !child.killed) child.kill('SIGTERM')
    if (child && child.exitCode === null) {
      await new Promise((resolve) => {
        const done = () => resolve()
        child.once('exit', done)
        setTimeout(done, 3000)
      })
    }
    fs.rmSync(tempDir, { recursive: true, force: true })
  })
  await waitForServer()

  // 迁移后的原有数据仍在（查数据库总数，公开 API 只返回 published 状态）
  const { default: Database } = await import('better-sqlite3')
  const probe = new Database(path.join(tempDir, 'site.db'), { readonly: true })
  assert.equal(probe.prepare('SELECT COUNT(*) AS n FROM projects').get().n, 4, '迁移不能丢失原有项目')
  assert.equal(probe.prepare('SELECT COUNT(*) AS n FROM experiences').get().n, 2, '迁移不能丢失原有经历')
  assert.equal(probe.prepare('SELECT COUNT(*) AS n FROM site_settings').get().n, 1, 'v8 应建立网站设置表')
  probe.close()
  const seedSkills = await api('/api/skills')
  assert.equal(seedSkills.body.data.reduce((sum, cat) => sum + cat.items.length, 0), 12, '迁移不能丢失原有技能')

  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200)

  // 概览统计字段
  const stats = await api('/api/admin/stats')
  assert.equal(stats.status, 200)
  assert.equal(typeof stats.body.data.unreadMessages, 'number')
  assert.equal(typeof stats.body.data.media, 'number')
  assert.ok('lastBackupAt' in stats.body.data)

  // 个人资料保存
  const savedProfile = await api('/api/admin/profile', json('PUT', {
    name: '测试姓名', email: 'test@example.com', avatar: '/uploads/avatar.png',
    socials: [{ label: 'GitHub', url: 'https://github.com/test', icon: 'Github' }],
    stats: [{ value: '10+', label: '项目' }],
  }))
  assert.equal(savedProfile.status, 200, JSON.stringify(savedProfile.body))
  const profile = (await api('/api/profile')).body.data
  assert.equal(profile.name, '测试姓名')
  assert.equal(profile.email, 'test@example.com')
  assert.equal(profile.socials[0].label, 'GitHub')
  assert.equal(profile.stats[0].value, '10+')
  const badEmail = await api('/api/admin/profile', json('PUT', { email: 'not-an-email' }))
  assert.equal(badEmail.status, 400)
  assert.equal(badEmail.body.error.code, 'VALIDATION_ERROR')

  // About 内容保存
  const savedAbout = await api('/api/admin/about', json('PUT', {
    eyebrow: '测试标签', title: '测试标题', description: '测试描述',
    paragraphs: ['段落一', '段落二'],
    highlights: [{ title: '亮点', desc: '描述', icon: 'Code2' }],
  }))
  assert.equal(savedAbout.status, 200, JSON.stringify(savedAbout.body))
  const about = (await api('/api/about')).body.data
  assert.equal(about.title, '测试标题')
  assert.deepEqual(about.paragraphs, ['段落一', '段落二'])
  assert.equal(about.highlights[0].title, '亮点')

  // 技能：百分比模式与文字状态模式都能保存
  const category = await api('/api/admin/skills/categories', json('POST', {
    name: '测试分类', icon: 'Code2', sortOrder: 99,
  }))
  assert.equal(category.status, 200, JSON.stringify(category.body))
  const categoryId = category.body.data.id
  const percentSkill = await api('/api/admin/skills', json('POST', {
    categoryId, name: '百分比技能', displayMode: 'percent', level: 75,
  }))
  assert.equal(percentSkill.status, 200, JSON.stringify(percentSkill.body))
  assert.equal(percentSkill.body.data.level, 75)
  const statusSkill = await api('/api/admin/skills', json('POST', {
    categoryId, name: '状态技能', displayMode: 'status', status: '熟练运用',
  }))
  assert.equal(statusSkill.status, 200, JSON.stringify(statusSkill.body))
  assert.equal(statusSkill.body.data.displayMode, 'status')
  assert.equal(statusSkill.body.data.status, '熟练运用')

  const publicSkills = (await api('/api/skills')).body.data
  const testCategory = publicSkills.find((c) => c.id === categoryId)
  assert.ok(testCategory, '新建分类应出现在公开技能列表')
  assert.equal(testCategory.items.find((s) => s.name === '百分比技能').level, 75)
  assert.equal(testCategory.items.find((s) => s.name === '状态技能').status, '熟练运用')

  // 状态技能切换到百分比模式，并拒绝非法状态值
  const switched = await api(`/api/admin/skills/${statusSkill.body.data.id}`, json('PUT', {
    displayMode: 'percent', level: 88,
  }))
  assert.equal(switched.status, 200)
  assert.equal(switched.body.data.displayMode, 'percent')
  assert.equal(switched.body.data.level, 88)
  const badStatus = await api(`/api/admin/skills/${percentSkill.body.data.id}`, json('PUT', { status: '随便写的状态' }))
  assert.equal(badStatus.status, 400)

  await api(`/api/admin/skills/${percentSkill.body.data.id}`, { method: 'DELETE' })
  await api(`/api/admin/skills/${statusSkill.body.data.id}`, { method: 'DELETE' })
  await api(`/api/admin/skills/categories/${categoryId}`, { method: 'DELETE' })
  assert.ok(!(await api('/api/skills')).body.data.some((c) => c.id === categoryId))

  // 经历增删改
  const experience = await api('/api/admin/experiences', json('POST', {
    role: '测试岗位', company: '测试公司', period: '2026', detail: '测试描述', tags: ['React'],
  }))
  assert.equal(experience.status, 200, JSON.stringify(experience.body))
  const expId = experience.body.data.id
  assert.ok((await api('/api/experiences')).body.data.some((e) => e.id === expId))
  const updatedExp = await api(`/api/admin/experiences/${expId}`, json('PUT', { role: '修改后的岗位' }))
  assert.equal(updatedExp.status, 200)
  assert.equal(updatedExp.body.data.role, '修改后的岗位')
  const deletedExp = await api(`/api/admin/experiences/${expId}`, { method: 'DELETE' })
  assert.equal(deletedExp.status, 200)
  assert.ok(!(await api('/api/experiences')).body.data.some((e) => e.id === expId))
}, { timeout: 90000 })
