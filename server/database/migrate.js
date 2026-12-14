/**
 * 带版本记录的数据库迁移机制。
 * 每个迁移只执行一次，按版本号升序执行；绝不覆盖管理员已编辑的数据。
 * 种子数据只在对应表为空时写入一次。
 */
import { profile as seedProfile, about as seedAbout, skills as seedSkills, experience as seedExperience } from '../../src/data/profile.js'

function columnExists(db, table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column)
}

function tableEmpty(db, table) {
  return db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n === 0
}

const now = () => new Date().toISOString()

const migrations = [
  {
    version: 1,
    name: 'projects 增加详情字段',
    up(db) {
      if (!columnExists(db, 'projects', 'detail')) {
        db.exec("ALTER TABLE projects ADD COLUMN detail TEXT NOT NULL DEFAULT ''")
      }
    },
  },
  {
    version: 2,
    name: '个人资料表',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS site_profile (
          id             INTEGER PRIMARY KEY CHECK (id = 1),
          name           TEXT NOT NULL DEFAULT '',
          english_name   TEXT NOT NULL DEFAULT '',
          initials       TEXT NOT NULL DEFAULT '',
          greeting       TEXT NOT NULL DEFAULT '',
          hero_title_top TEXT NOT NULL DEFAULT '',
          hero_accent    TEXT NOT NULL DEFAULT '',
          description    TEXT NOT NULL DEFAULT '',
          location       TEXT NOT NULL DEFAULT '',
          email          TEXT NOT NULL DEFAULT '',
          availability   TEXT NOT NULL DEFAULT '',
          years          TEXT NOT NULL DEFAULT '',
          avatar         TEXT NOT NULL DEFAULT '',
          socials        TEXT NOT NULL DEFAULT '[]',
          stats          TEXT NOT NULL DEFAULT '[]',
          updated_at     TEXT NOT NULL
        );
      `)
      if (tableEmpty(db, 'site_profile')) {
        db.prepare(`
          INSERT INTO site_profile
            (id, name, english_name, initials, greeting, hero_title_top, hero_accent,
             description, location, email, availability, years, avatar, socials, stats, updated_at)
          VALUES
            (1, @name, @englishName, @initials, @greeting, @top, @accent,
             @description, @location, @email, @availability, @years, '', @socials, @stats, @now)
        `).run({
          name: seedProfile.name,
          englishName: seedProfile.englishName,
          initials: seedProfile.initials,
          greeting: seedProfile.greeting,
          top: seedProfile.heroTitle?.[0] || '',
          accent: seedProfile.heroTitle?.[1] || seedProfile.heroAccent || '',
          description: seedProfile.description,
          location: seedProfile.location,
          email: seedProfile.email,
          availability: seedProfile.availability,
          years: seedProfile.years,
          socials: JSON.stringify(seedProfile.socials || []),
          stats: JSON.stringify(seedProfile.stats || []),
          now: now(),
        })
      }
    },
  },
  {
    version: 3,
    name: '首页 About 内容表',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS about_contents (
          id          INTEGER PRIMARY KEY CHECK (id = 1),
          eyebrow     TEXT NOT NULL DEFAULT '',
          title       TEXT NOT NULL DEFAULT '',
          description TEXT NOT NULL DEFAULT '',
          paragraphs  TEXT NOT NULL DEFAULT '[]',
          highlights  TEXT NOT NULL DEFAULT '[]',
          updated_at  TEXT NOT NULL
        );
      `)
      if (tableEmpty(db, 'about_contents')) {
        db.prepare(`
          INSERT INTO about_contents
            (id, eyebrow, title, description, paragraphs, highlights, updated_at)
          VALUES (1, @eyebrow, @title, @description, @paragraphs, @highlights, @now)
        `).run({
          eyebrow: seedAbout.eyebrow,
          title: seedAbout.title,
          description: '一点点技术，一点点审美，以及对交付质量的坚持。',
          paragraphs: JSON.stringify(seedAbout.paragraphs || []),
          highlights: JSON.stringify(seedAbout.highlights || []),
          now: now(),
        })
      }
    },
  },
  {
    version: 4,
    name: '技能分类与技能表',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS skills_categories (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT NOT NULL,
          icon       TEXT NOT NULL DEFAULT 'LayoutGrid',
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_visible INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS skills (
          id          INTEGER PRIMARY KEY AUTOINCREMENT,
          category_id INTEGER NOT NULL REFERENCES skills_categories(id) ON DELETE CASCADE,
          name        TEXT NOT NULL,
          icon        TEXT NOT NULL DEFAULT '',
          level       INTEGER,
          status      TEXT NOT NULL DEFAULT '',
          display_mode TEXT NOT NULL DEFAULT 'percent',
          sort_order  INTEGER NOT NULL DEFAULT 0,
          is_visible  INTEGER NOT NULL DEFAULT 1,
          created_at  TEXT NOT NULL,
          updated_at  TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_skills_category ON skills(category_id, sort_order, id);
      `)
      if (tableEmpty(db, 'skills_categories')) {
        const insertCat = db.prepare(`
          INSERT INTO skills_categories (name, icon, sort_order, is_visible, created_at, updated_at)
          VALUES (@name, @icon, @sortOrder, 1, @now, @now)
        `)
        const insertSkill = db.prepare(`
          INSERT INTO skills
            (category_id, name, icon, level, status, display_mode, sort_order, is_visible, created_at, updated_at)
          VALUES (@categoryId, @name, '', @level, '', 'percent', @sortOrder, 1, @now, @now)
        `)
        db.transaction(() => {
          seedSkills.forEach((group, gi) => {
            const info = insertCat.run({ name: group.category, icon: group.icon, sortOrder: gi + 1, now: now() })
            group.items.forEach((item, si) => {
              insertSkill.run({
                categoryId: info.lastInsertRowid,
                name: item.name,
                level: Number.isFinite(item.level) ? Math.max(0, Math.min(100, item.level)) : 60,
                sortOrder: si + 1,
                now: now(),
              })
            })
          })
        })()
      }
    },
  },
  {
    version: 5,
    name: '经历表',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS experiences (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          role       TEXT NOT NULL,
          company    TEXT NOT NULL DEFAULT '',
          period     TEXT NOT NULL DEFAULT '',
          detail     TEXT NOT NULL DEFAULT '',
          tags       TEXT NOT NULL DEFAULT '[]',
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_public  INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
      `)
      if (tableEmpty(db, 'experiences')) {
        const insert = db.prepare(`
          INSERT INTO experiences (role, company, period, detail, tags, sort_order, is_public, created_at, updated_at)
          VALUES (@role, @company, @period, @detail, @tags, @sortOrder, 1, @now, @now)
        `)
        db.transaction(() => {
          seedExperience.forEach((item, index) => {
            insert.run({
              role: item.role,
              company: item.company,
              period: item.period,
              detail: item.desc,
              tags: JSON.stringify(item.tags || []),
              sortOrder: index + 1,
              now: now(),
            })
          })
        })()
      }
    },
  },
  {
    version: 6,
    name: '图片素材与留言表',
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS media (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          filename      TEXT NOT NULL,
          original_name TEXT NOT NULL DEFAULT '',
          path          TEXT NOT NULL,
          mime_type     TEXT NOT NULL DEFAULT '',
          size          INTEGER NOT NULL DEFAULT 0,
          created_at    TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS messages (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT NOT NULL,
          email      TEXT NOT NULL,
          content    TEXT NOT NULL,
          is_read    INTEGER NOT NULL DEFAULT 0,
          ip_hash    TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );
      `)
    },
  },
  {
    version: 7,
    name: '图片素材增加宽高信息',
    up(db) {
      // 旧图片没有尺寸信息，默认 0；不影响已有数据和迁移记录
      if (!columnExists(db, 'media', 'width')) {
        db.exec('ALTER TABLE media ADD COLUMN width INTEGER NOT NULL DEFAULT 0')
      }
      if (!columnExists(db, 'media', 'height')) {
        db.exec('ALTER TABLE media ADD COLUMN height INTEGER NOT NULL DEFAULT 0')
      }
    },
  },
  {
    version: 8,
    name: '网站设置表与内容状态字段',
    up(db) {
      // 网站全局配置：用 JSON 分组，后续加字段无需再改表结构
      db.exec(`
        CREATE TABLE IF NOT EXISTS site_settings (
          id           INTEGER PRIMARY KEY CHECK (id = 1),
          basic        TEXT NOT NULL DEFAULT '{}',
          seo          TEXT NOT NULL DEFAULT '{}',
          share        TEXT NOT NULL DEFAULT '{}',
          social_links TEXT NOT NULL DEFAULT '[]',
          updated_at   TEXT NOT NULL
        );
      `)
      if (tableEmpty(db, 'site_settings')) {
        const profile = db.prepare('SELECT name, english_name, description, email FROM site_profile WHERE id = 1').get() || {}
        db.prepare(`
          INSERT INTO site_settings (id, basic, seo, share, social_links, updated_at)
          VALUES (1, @basic, @seo, @share, '[]', @now)
        `).run({
          basic: JSON.stringify({
            siteName: profile.name || '', subtitle: profile.english_name || '', logo: '',
            description: profile.description || '', footerCopyright: '', icp: '',
            contactEmail: profile.email || '',
          }),
          // 默认值取自现有 index.html 的真实文案，不编造内容；canonical 留空表示未配置
          seo: JSON.stringify({
            title: 'liyaxin · 计算机专业大二学生',
            description: 'liyaxin — 浙大城市学院计算机专业大二本科生。在代码里持续成长。',
            keywords: '', ogTitle: '', ogDescription: '', ogImage: '', canonical: '',
          }),
          share: JSON.stringify({ title: '', description: '', image: '' }),
          now: now(),
        })
      }
      // 内容状态：旧公开数据迁移为 published，旧隐藏数据迁移为 hidden
      for (const table of ['projects', 'experiences']) {
        if (!columnExists(db, table, 'status')) {
          db.exec(`ALTER TABLE ${table} ADD COLUMN status TEXT NOT NULL DEFAULT 'published'`)
          db.exec(`UPDATE ${table} SET status = 'hidden' WHERE is_public = 0`)
        }
      }
      // About 是单例表：原字段保留已发布内容，草稿单独存，避免草稿覆盖线上
      if (!columnExists(db, 'about_contents', 'status')) {
        db.exec("ALTER TABLE about_contents ADD COLUMN status TEXT NOT NULL DEFAULT 'published'")
      }
      if (!columnExists(db, 'about_contents', 'draft_data')) {
        db.exec("ALTER TABLE about_contents ADD COLUMN draft_data TEXT NOT NULL DEFAULT ''")
      }
    },
  },
  {
    version: 9,
    name: '学习笔记表',
    up(db) {
      // 独立内容模块：不写任何种子文章，用户从后台自行添加
      db.exec(`
        CREATE TABLE IF NOT EXISTS notes (
          id           INTEGER PRIMARY KEY AUTOINCREMENT,
          title        TEXT NOT NULL,
          slug         TEXT NOT NULL UNIQUE,
          summary      TEXT NOT NULL DEFAULT '',
          content      TEXT NOT NULL DEFAULT '',
          category     TEXT NOT NULL DEFAULT '',
          tags         TEXT NOT NULL DEFAULT '[]',
          status       TEXT NOT NULL DEFAULT 'draft',
          published_at TEXT NOT NULL DEFAULT '',
          created_at   TEXT NOT NULL,
          updated_at   TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_notes_slug ON notes(slug);
        CREATE INDEX IF NOT EXISTS idx_notes_status_published ON notes(status, published_at DESC);
      `)
    },
  },
]

export function runMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version   INTEGER PRIMARY KEY,
      name      TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `)
  const applied = new Set(db.prepare('SELECT version FROM schema_migrations').all().map((r) => r.version))
  for (const migration of migrations) {
    if (applied.has(migration.version)) continue
    db.transaction(() => {
      migration.up(db)
      db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
        .run(migration.version, migration.name, now())
    })()
    console.log(`[db] 迁移 v${migration.version} 完成：${migration.name}`)
  }
}
