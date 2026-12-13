/** 一条命令同时启动后端 API 与前端 Vite（零额外依赖） */
import { spawn } from 'node:child_process'

const children = []
const start = (command, args) => {
  const child = spawn(command, args, { stdio: 'inherit', shell: true })
  children.push(child)
  child.on('exit', (code) => {
    if (code && code !== 0) {
      children.forEach((other) => other.kill())
      process.exit(code)
    }
  })
}

start(process.execPath, ['--watch', 'server/index.js'])
start('npm', ['run', 'dev:web'])

const shutdown = () => {
  children.forEach((child) => child.kill())
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
