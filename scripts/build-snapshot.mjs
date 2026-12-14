/**
 * 从当前数据库导出全部公开内容，重新生成静态快照 个人网站-最终版.html。
 *
 * 原理：
 *  1. 读取 src/data/profile.js 原始内容并备份
 *  2. 用数据库当前内容临时覆盖该文件（作为打包兜底数据）
 *  3. 运行 vite build + build-single 生成自包含 HTML
 *  4. 无论成功失败，都在 finally 中恢复原始 profile.js
 *
 * 这样静态快照反映数据库最新数据，而源码兜底/测试种子数据保持不变。
 * 用法：node scripts/build-snapshot.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { getProfile, getAbout } from '../server/database/content.js'
import { listPublicSkills } from '../server/database/skills.js'
import { listPublicExperiences } from '../server/database/experiences.js'
import { listPublicProjects } from '../server/database/projects.js'
import { listPublicNotes } from '../server/database/notes.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dataFile = path.join(root, 'src', 'data', 'profile.js')
const original = fs.readFileSync(dataFile, 'utf8')

const p = getProfile() || {}
const profile = {
  name: p.name ?? '',
  englishName: p.englishName ?? '',
  initials: p.initials ?? '',
  greeting: p.greeting ?? '',
  heroTitle: [p.heroTitleTop ?? '', p.heroAccent ?? ''],
  heroAccent: p.heroAccent ?? '',
  description: p.description ?? '',
  location: p.location ?? '',
  email: p.email ?? '',
  availability: p.availability ?? '',
  years: p.years ?? '',
  avatar: p.avatar ?? '',
  socials: p.socials ?? [],
  stats: p.stats ?? [],
}

const a = getAbout() || {}
const about = {
  eyebrow: a.eyebrow ?? '',
  title: a.title ?? '',
  description: a.description ?? '',
  paragraphs: a.paragraphs ?? [],
  highlights: a.highlights ?? [],
}

const skills = listPublicSkills().map((cat) => ({
  category: cat.category,
  icon: cat.icon,
  items: cat.items.map((it) => ({
    name: it.name,
    level: it.level,
    status: it.status ?? '',
    displayMode: it.displayMode ?? 'percent',
  })),
}))

const projects = listPublicProjects().map((pr) => ({
  title: pr.title,
  description: pr.description,
  tags: pr.tags,
  gradient: pr.gradient,
  icon: pr.icon,
  github: pr.github ?? '',
  demo: pr.demo ?? '',
  ...(pr.coverImage ? { coverImage: pr.coverImage } : {}),
}))

const experience = listPublicExperiences().map((ex) => ({
  role: ex.role,
  company: ex.company,
  period: ex.period,
  desc: ex.desc,
  tags: ex.tags,
}))

// 静态快照没有后台接口：把已发布笔记（含正文）写入兜底数据，供 NotesArchive 在 file:// 下展示
const notes = listPublicNotes().map((note) => ({
  id: note.id,
  title: note.title,
  slug: note.slug,
  summary: note.summary ?? '',
  content: note.content ?? '',
  category: note.category ?? '',
  tags: note.tags ?? [],
  publishedAt: note.publishedAt ?? '',
}))

const navItems = [
  { label: '首页', href: '#home' },
  { label: '关于', href: '#about' },
  { label: '技能', href: '#skills' },
  { label: '探索', href: '#projects' },
  { label: '经历', href: '#experience' },
  { label: '学习笔记', href: '/notes' },
  { label: '联系', href: '#contact' },
]

const generated = `/**
 * 由 scripts/build-snapshot.mjs 从数据库自动同步生成，仅用于静态快照打包。
 * 请勿手动编辑；源文件在版本控制中保持示例兜底数据。
 */
export const profile = ${JSON.stringify(profile, null, 2)}

export const about = ${JSON.stringify(about, null, 2)}

export const skills = ${JSON.stringify(skills, null, 2)}

export const projects = ${JSON.stringify(projects, null, 2)}

export const experience = ${JSON.stringify(experience, null, 2)}

export const notes = ${JSON.stringify(notes, null, 2)}

export const navItems = ${JSON.stringify(navItems, null, 2)}

// 与源码一致：兼容 API 的 heroTitleTop/heroAccent 与兜底的 heroTitle[]
export function resolveHeroTitle(profile = {}) {
  return {
    top: profile.heroTitleTop ?? profile.heroTitle?.[0] ?? '',
    accent: profile.heroAccent ?? profile.heroTitle?.[1] ?? '',
  }
}
`

function run(command, args) {
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const result = spawnSync(command === 'npm' ? npmCmd : command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (result.status !== 0) throw new Error(`命令执行失败：${command} ${args.join(' ')}`)
}

try {
  fs.writeFileSync(dataFile, generated, 'utf8')
  console.log(`已从数据库同步：项目 ${projects.length} 个，技能分类 ${skills.length} 组，经历 ${experience.length} 段，笔记 ${notes.length} 篇，邮箱 ${profile.email}`)
  run('npm', ['run', 'build'])
  run(process.execPath, [path.join(root, 'scripts', 'build-single.mjs')])
  console.log('静态快照已重新生成')
} finally {
  fs.writeFileSync(dataFile, original, 'utf8')
  console.log('已恢复原始 src/data/profile.js')
}
