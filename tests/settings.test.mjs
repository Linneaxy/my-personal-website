/** 第八阶段：网站设置、SEO 服务端直出与社交链接兼容测试 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-settings-test-'))
const port = 45000 + Math.floor(Math.random() * 1000)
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
  return { status: response.status, body, headers: response.headers }
}

const json = (method, data) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    try { const r = await fetch(base + '/api/settings/public'); if (r.ok) return } catch { /* 未就绪 */ }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error('测试服务器启动超时')
}

test('网站设置：公开只读、管理鉴权、SEO 直出与社交兼容', async (t) => {
  child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: { ...process.env, DATA_DIR: tempDir, PORT: String(port), ADMIN_USER: username, ADMIN_PASSWORD: password, SESSION_SECRET: 'c'.repeat(48) },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  t.after(async () => {
    if (child && !child.killed) child.kill('SIGTERM')
    if (child && child.exitCode === null) {
      await new Promise((resolve) => { const done = () => resolve(); child.once('exit', done); setTimeout(done, 3000) })
    }
    fs.rmSync(tempDir, { recursive: true, force: true })
  })
  await waitForServer()

  // 公开配置只读，且不含敏感字段
  const pub = await api('/api/settings/public')
  assert.equal(pub.status, 200)
  assert.ok(pub.body.data.basic && pub.body.data.seo && Array.isArray(pub.body.data.socialLinks))
  assert.ok(!('password' in pub.body.data) && !('sessionSecret' in pub.body.data))

  // 未登录无法改设置
  assert.equal((await api('/api/admin/settings', json('PUT', { seo: { title: 'hacked' } }))).status, 401)
  assert.equal((await api('/api/admin/settings')).status, 401)

  const login = await api('/api/auth/login', json('POST', { username, password }))
  assert.equal(login.status, 200)

  // SEO meta 从服务端 HTML 直出，爬虫无需 JS 可读
  const page = await fetch(base + '/')
  const html = await page.text()
  assert.match(html, /<title>[^<]+<\/title>/)
  assert.match(html, /<meta property="og:title"/)
  assert.match(html, /<meta property="og:description"/)
  assert.match(html, /<meta property="og:type" content="website">/)
  assert.match(html, /<meta name="twitter:card"/)
  // canonical 未配置时不应生成
  assert.ok(!/rel="canonical"/.test(html), '未配置 canonical 不应生成该标签')

  // 修改 SEO 后，服务器返回的 HTML 立即更新
  const saved = await api('/api/admin/settings', json('PUT', {
    seo: { title: 'SEO测试标题', description: 'SEO测试描述', ogTitle: '分享标题', canonical: 'https://example.com/canonical' },
  }))
  assert.equal(saved.status, 200)
  assert.equal(saved.body.data.seo.title, 'SEO测试标题')
  const html2 = await (await fetch(base + '/')).text()
  assert.match(html2, /<title>SEO测试标题<\/title>/)
  assert.match(html2, /<meta property="og:title" content="分享标题">/)
  assert.match(html2, /rel="canonical" href="https:\/\/example.com\/canonical"/)

  // 非法输入被拦截
  const bad1 = await api('/api/admin/settings', json('PUT', { basic: { siteName: '<script>x</script>' } }))
  assert.equal(bad1.status, 400)
  const bad2 = await api('/api/admin/settings', json('PUT', { seo: { canonical: 'javascript:alert(1)' } }))
  assert.equal(bad2.status, 400)

  // 社交链接：新增（含启用/禁用）后，公开 API 返回配置；新配置为空时兼容旧 socials
  await api('/api/admin/settings', json('PUT', {
    socialLinks: [
      { label: 'GitHub', icon: 'GitBranch', url: 'https://github.com/test', enabled: true },
      { label: '隐藏链接', icon: 'Link2', url: 'https://hidden.example', enabled: false },
    ],
  }))
  const pub2 = await api('/api/settings/public')
  assert.equal(pub2.body.data.socialLinks.length, 2, '公开接口返回全部配置项供前端过滤')
  assert.equal(pub2.body.data.socialLinks.find((x) => x.label === 'GitHub').enabled, true)

  // 清空新配置后，公开接口 socialLinks 为空（前端会回退到 profile.socials）
  await api('/api/admin/settings', json('PUT', { socialLinks: [] }))
  const pub3 = await api('/api/settings/public')
  assert.equal(pub3.body.data.socialLinks.length, 0)
  const profile = await api('/api/profile')
  assert.ok(Array.isArray(profile.body.data.socials) && profile.body.data.socials.length > 0, '旧 socials 仍保留用于兼容')
}, { timeout: 90000 })
