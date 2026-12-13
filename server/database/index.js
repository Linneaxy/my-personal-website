/**
 * SQLite 初始化与连接。数据库文件放在 server/data/ 下，不经过任何静态资源目录。
 * 仅在表为空时写入种子数据，绝不覆盖管理员已编辑的内容。
 */
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import config from '../config.js'
import { projects as seedProjects } from '../../src/data/profile.js'
import { runMigrations } from './migrate.js'

const dataDir = config.dataDir
fs.mkdirSync(dataDir, { recursive: true })

const dbPath = path.join(dataDir, 'site.db')
const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    title       TEXT    NOT NULL,
    description TEXT    NOT NULL DEFAULT '',
    cover_image TEXT    NOT NULL DEFAULT '',
    demo_url    TEXT    NOT NULL DEFAULT '',
    github_url  TEXT    NOT NULL DEFAULT '',
    tags        TEXT    NOT NULL DEFAULT '[]',
    gradient    TEXT    NOT NULL DEFAULT 'violet',
    icon        TEXT    NOT NULL DEFAULT 'Blocks',
    sort_order  INTEGER NOT NULL DEFAULT 0,
    is_public   INTEGER NOT NULL DEFAULT 1,
    created_at  TEXT    NOT NULL,
    updated_at  TEXT    NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_projects_order ON projects(sort_order, id);
`)

// 执行版本化迁移（建新表 + 种子数据），必须在项目种子逻辑之前完成
runMigrations(db)

const count = db.prepare('SELECT COUNT(*) AS n FROM projects').get().n
if (count === 0 && Array.isArray(seedProjects) && seedProjects.length > 0) {
  const insert = db.prepare(`
    INSERT INTO projects
      (title, description, cover_image, demo_url, github_url, tags, gradient, icon, sort_order, is_public, created_at, updated_at)
    VALUES
      (@title, @description, '', @demo_url, @github_url, @tags, @gradient, @icon, @sort_order, 1, @now, @now)
  `)
  const seed = db.transaction((rows) => {
    rows.forEach((project, index) => {
      insert.run({
        title: project.title,
        description: project.description || '',
        demo_url: project.demo || '',
        github_url: project.github || '',
        tags: JSON.stringify(Array.isArray(project.tags) ? project.tags : []),
        gradient: project.gradient || 'violet',
        icon: project.icon || 'Blocks',
        sort_order: index + 1,
        now: new Date().toISOString(),
      })
    })
  })
  seed(seedProjects)
  console.log(`[db] 已写入 ${seedProjects.length} 条初始项目数据`)
}

export default db
