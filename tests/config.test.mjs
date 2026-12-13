/** 第四阶段：生产环境配置强制校验与 Session 安全 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tempDirs = []
const STRONG_SECRET = 'K9mQ2vL7pR4nT8wZ1Y3hF6sA0bC5dE7gJ1kM3nP5qR7tV9xZ2'
const STRONG_PASSWORD = 'Str0ng!Passw0rd#2026'

async function runServer(env, waitMs = 5000) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-config-test-'))
  tempDirs.push(dataDir)
  const port = 42000 + Math.floor(Math.random() * 1000)
  const child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      ADMIN_USER: '',
      ADMIN_PASSWORD: '',
      ADMIN_PASSWORD_HASH: '',
      SESSION_SECRET: '',
      IP_HASH_SECRET: '',
      DATA_DIR: dataDir,
      PORT: String(port),
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout.on('data', (chunk) => { output += String(chunk) })
  child.stderr.on('data', (chunk) => { output += String(chunk) })

  const result = await new Promise((resolve) => {
    let done = false
    const finish = (value) => {
      if (done) return
      done = true
      // 启动日志后还有会话/账号日志，留一点时间收集完整输出
      setTimeout(() => resolve(value), value.started ? 300 : 0)
    }
    child.stdout.on('data', (chunk) => {
      if (String(chunk).includes('[server] 已启动')) finish({ started: true })
    })
    child.on('exit', (code) => finish({ started: false, code }))
    setTimeout(() => finish({ started: false, timeout: true }), waitMs)
  })

  if (child.exitCode === null) {
    child.kill('SIGTERM')
    await new Promise((resolve) => {
      child.once('exit', resolve)
      setTimeout(resolve, 1000)
    })
  }
  await new Promise((resolve) => setTimeout(resolve, 50))
  return { ...result, output }
}

test('生产配置校验：缺项、弱口令、强配置与开发环境', async (t) => {
  t.after(() => {
    for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true })
  })

  // 生产缺全部关键配置
  const missing = await runServer({ NODE_ENV: 'production' })
  assert.equal(missing.started, false)
  assert.match(missing.output, /生产环境配置错误/)
  assert.match(missing.output, /缺少 ADMIN_USER/)
  assert.match(missing.output, /缺少 SESSION_SECRET/)
  assert.match(missing.output, /缺少 ADMIN_PASSWORD/)

  // 生产弱密码（8 位历史密码）
  const weak = await runServer({
    NODE_ENV: 'production',
    ADMIN_USER: 'admin',
    ADMIN_PASSWORD: 'ab666888',
    SESSION_SECRET: STRONG_SECRET,
  })
  assert.equal(weak.started, false)
  assert.match(weak.output, /ADMIN_PASSWORD 长度至少 12 位/)

  // 生产弱会话密钥（单一重复字符）
  const weakSecret = await runServer({
    NODE_ENV: 'production',
    ADMIN_USER: 'admin',
    ADMIN_PASSWORD: STRONG_PASSWORD,
    SESSION_SECRET: 's'.repeat(48),
  })
  assert.equal(weakSecret.started, false)
  assert.match(weakSecret.output, /SESSION_SECRET 不能是占位符或单一重复字符/)

  // 生产合法明文密码 + 强密钥：启动成功，且不会打印临时账号
  const strong = await runServer({
    NODE_ENV: 'production',
    ADMIN_USER: 'prodadmin',
    ADMIN_PASSWORD: STRONG_PASSWORD,
    SESSION_SECRET: STRONG_SECRET,
  })
  assert.equal(strong.started, true, strong.output)
  assert.match(strong.output, /\[server\] 已启动/)
  assert.doesNotMatch(strong.output, /本次临时账号/)

  // 生产合法 bcrypt 哈希：启动成功
  const hash = bcrypt.hashSync(STRONG_PASSWORD, 10)
  const hashed = await runServer({
    NODE_ENV: 'production',
    ADMIN_USER: 'prodadmin',
    ADMIN_PASSWORD_HASH: hash,
    SESSION_SECRET: randomBytes(24).toString('hex'),
  })
  assert.equal(hashed.started, true, hashed.output)

  // 开发环境仍保留临时账号机制
  const dev = await runServer({ NODE_ENV: 'development' })
  assert.equal(dev.started, true, dev.output)
  assert.match(dev.output, /本次临时账号/)
}, { timeout: 60000 })
