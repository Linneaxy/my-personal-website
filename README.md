# liyaxin 的个人网站 · 全站内容管理系统（CMS）

React + Vite 暗色极简风格个人网站，配套 Express + SQLite 后台管理系统。登录 `/admin` 后可管理**整个网站的动态内容**——个人资料、首页介绍、项目、技能、经历、学习笔记、图片素材、访客留言、网站设置（含 SEO 与社交分享）、内容草稿/发布/预览和数据库备份，保存后立即同步到前台，数据重启不丢失。

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置管理员账号

把 `.env.example` 复制为 `.env`，修改：

```env
PORT=3001
NODE_ENV=development
ADMIN_USER=你的账号
ADMIN_PASSWORD=你的密码
SESSION_SECRET=一段随机长字符串
```

- 密码首次启动时用 bcryptjs 哈希，明文不留在代码中；也可填 `ADMIN_PASSWORD_HASH` 直接用哈希。
- 不建 `.env` 也能启动，控制台会打印一个**本次有效**的随机临时账号（重启即失效）。

### 3. 启动

**方式 A：一条命令同时启动前后端（推荐）**

```bash
npm run dev:full
```

- 前台：<http://localhost:5173>
- 后台：<http://localhost:5173/admin>
- `/api` 由 Vite 代理到后端 3001

**方式 B：分别启动**

```bash
npm run server      # 终端 1：后端
npm run dev:web     # 终端 2：前端
```

**方式 C：生产模式单端口**

```bash
npm run build && npm run start
```

访问 <http://localhost:3001> 同时提供前台、后台和 API。生产请设 `NODE_ENV=production` 并用 HTTPS 反向代理（Cookie 自动加 `secure`）。

**生产模式强制校验**：设置 `NODE_ENV=production` 后，必须配置以下项，否则服务拒绝启动并列出缺项：

- `ADMIN_USER`：管理员账号。
- `ADMIN_PASSWORD`（至少 12 位且非弱密码）或 `ADMIN_PASSWORD_HASH`（有效 bcrypt 哈希）。
- `SESSION_SECRET`：至少 32 位随机字符串，不能是占位符或单一重复字符。
- 生产环境不会生成临时账号；开发环境仍保留一次性随机账号方便本地测试。
- HTTPS 反向代理建议只信任一层（`trust proxy = 1`），Session 数据库 `sessions.db` 位于非静态目录，不会被公开下载。

### 自动化测试

```bash
npm test        # 16 个测试文件，使用独立临时数据目录，不触碰真实数据库
npm run lint
npm run build
```

覆盖范围：备份与恢复（含回滚、外键、保留策略）、生产配置校验、留言限流与 HMAC、图片解码与失败清理、登录权限与项目 CRUD、内容管理（资料/About/技能双模式/经历）、服务重启后的数据与 Session 持久化、网站设置权限与 SEO 直出、草稿/隐藏/发布与预览鉴权、前台字段兼容与 About 隐藏逻辑、学习笔记 CRUD 与状态过滤、slug 唯一性与中文备用规则、Markdown XSS 过滤、笔记草稿预览权限与只读行为、笔记 SEO 与快照、前台列表/详情路由。

### 4. 使用后台

访问 `/admin` 登录，左侧 11 个模块：

| 模块 | 能做什么 |
|---|---|
| 数据概览 | 项目/技能/经历/留言数量统计 |
| 个人资料 | 姓名、简介、邮箱、社交链接、首页统计 |
| 首页内容 | 关于我标题、介绍段落、亮点卡片；支持保存草稿、预览、发布/隐藏 |
| 项目管理 | 项目卡片增删改查、排序、草稿/发布/隐藏状态筛选、预览、素材库选图 |
| 技能管理 | 分类与技能增删改查，支持**百分比进度条**和**文字状态标签**两种模式 |
| 经历管理 | 教育/项目/比赛经历增删改查、排序、草稿/发布/隐藏、预览 |
| 学习笔记 | Markdown 文章增删改查，标题/slug/摘要/分类/标签/正文，左右分栏实时预览，草稿/发布/隐藏 |
| 图片素材 | 上传/预览/替换/删除图片，复制路径，删除前检查引用 |
| 留言管理 | 查看访客留言、已读/未读、删除 |
| 网站设置 | 基本设置（名称/副标题/Logo/描述/页脚/备案/邮箱）、SEO（Title/Description/Keywords/OG/Canonical）、社交分享、社交链接（增删启用） |
| 备份恢复 | 数据库备份与恢复 |

### 网站设置与 SEO

- 网站名称、副标题、Logo、页脚版权与备案号、联系邮箱等全局配置存于 `site_settings` 表，前台 Navbar / Footer / Hero / Contact 从公开 API 读取，改完即同步，无需改前端代码。
- SEO 元数据由 Express 在返回 HTML 时直接写入 `<head>`（title、description、og:title/description/image/url/type、Twitter Card），分享爬虫无需执行 JS 即可读取；**Canonical URL 未配置时不生成**。静态快照在构建时写入同样的 meta。
- 社交链接优先用网站设置中的新配置（支持启用开关）；新配置为空时兼容旧 `site_profile.socials`，旧数据不丢失。
- 未配置 Open Graph 图片时回退到 Logo 或合理默认值；Keywords 仅作可选配置，不作为排名核心手段。

### 草稿、发布与预览

- 项目 / 经历 / 关于我支持三态：`draft`（草稿，前台不可见）、`published`（已发布）、`hidden`（已隐藏，前台不可见）。后台列表显示状态并可筛选。
- 关于我采用「已发布字段 + 草稿字段分离」：编辑草稿不会覆盖线上内容，只有点「发布」才把草稿写入正式内容。
- 公开 API 只返回 `published` 内容；后端 `hidden` 时 `/api/about` 明确返回 `data:null`，前台据此隐藏 About 正文，不会回退显示本地旧兜底内容。
- 草稿预览走管理员 Session 鉴权的 `/api/admin/preview/*`，URL 的 `?preview=1` 仅为模式标识；未登录无法读取草稿，预览响应带 `noindex, nofollow` 与 `no-store`，且不会改变发布状态。

### 学习笔记

- 独立栏目，前台 `/notes` 列表（分类筛选、空状态）、`/notes/:slug` 详情；数据全部存于 `notes` 表，不在前端写死文章。
- 后台编辑器支持 Markdown（标题/列表/引用/链接/图片/行内代码/代码块），左右分栏实时预览；渲染用 `marked` + `isomorphic-dompurify` 消毒，过滤 `<script>`、事件属性与 `javascript:` / `data:` 等危险协议。
- 状态同样为 `draft` / `published` / `hidden`；公开 API 只返回 `published`，草稿预览需管理员 Session。文章 slug 强制小写连字符格式且唯一，重复或非法会被拒绝。
- 已发布文章在服务端直出独立 title/description/OG meta；草稿、隐藏、不存在的 slug 一律 `noindex`。笔记数据纳入备份/恢复，旧备份缺 `notes` 表时由迁移补建。

## API 接口

统一返回 `{ "ok": true, "data": ... }` 或 `{ "ok": false, "error": { "code", "message" } }`。管理接口全部要求登录（未登录返回 401）。

**认证**：`POST /api/auth/login`、`POST /api/auth/logout`、`GET /api/auth/me`

**公开读**：`GET /api/profile`、`/api/about`（hidden 时返回 `data:null`）、`/api/settings/public`（仅公开配置白名单）、`/api/skills`、`/api/experiences`、`/api/projects`（均只返回 `published`）、`GET /api/notes`（已发布笔记列表，支持 `?category=`）、`GET /api/notes/:slug`（已发布文章详情）、`POST /api/messages`（提交留言）

**管理写 / 读**（均需登录）：
- `GET /api/admin/stats`
- `PUT /api/admin/profile`
- `GET /api/admin/about-admin`、`PUT /api/admin/about`（直接更新已发布内容）
- `PUT /api/admin/about/draft`（保存草稿，不影响线上）、`POST /api/admin/about/publish`、`/api/admin/about/hide`、`/api/admin/about/unhide`
- `GET /api/admin/settings`、`PUT /api/admin/settings`（网站设置完整读写，含校验）
- `GET /api/admin/preview/about`、`/api/admin/preview/projects/:id`、`/api/admin/preview/experiences/:id`（草稿预览，noindex + 禁止缓存）
- `GET/POST/PUT/DELETE /api/admin/notes`、`POST /api/admin/notes/:id/publish`、`/api/admin/notes/:id/hide`、`GET /api/admin/preview/notes/:id`（学习笔记管理，需登录）
- `GET/POST/PUT/DELETE /api/admin/skills`、`/api/admin/skills/categories`
- `GET/POST/PUT/DELETE /api/admin/experiences`（status 三态）
- `GET/POST/PUT/DELETE /api/admin/projects`（status 三态）
- `GET/POST/DELETE /api/admin/media`（图片上传）
- `GET/PATCH/DELETE /api/admin/messages`
- `GET/POST /api/admin/backups`、`POST /api/admin/backups/restore`

## 数据库

SQLite 位于 `server/data/site.db`（不在静态目录，浏览器无法下载）。采用**版本化迁移**，`schema_migrations` 记录已执行版本，升级不会重复写种子数据、不会覆盖你的编辑。

当前业务表（11 张，另含 `schema_migrations` 与 SQLite 内部的 `sqlite_sequence`）：

| 表 | 用途 |
|---|---|
| `site_profile` | 个人资料、社交链接（旧结构，保留兼容） |
| `about_contents` | 关于我正文；含 `status`（published/hidden）+ `draft_data`（草稿 JSON） |
| `projects` | 项目卡片；含 `status`（draft/published/hidden）与兼容字段 `is_public` |
| `skills_categories` / `skills` | 技能分类与技能项，技能支持 `display_mode`（percent/status） |
| `experiences` | 经历；含 `status` 与兼容字段 `is_public` |
| `media` | 图片素材（含宽高 v7） |
| `messages` | 访客留言 |
| `notes` | 学习笔记：title / slug（唯一）/ summary / content（Markdown）/ category / tags / status / published_at / created_at / updated_at |
| `site_settings` | 网站设置：`basic` / `seo` / `share` / `social_links`（JSON 分组，单行 id=1） |
| `schema_migrations` | 迁移版本记录（当前 v9） |

迁移 v8：新增 `site_settings`，并为 `projects` / `experiences` / `about_contents` 增加状态字段；旧数据按 `is_public` 安全转换，不丢失原有内容。管理员配置只在管理 API 中返回，`/api/settings/public` 仅提供公开白名单字段。

迁移 v9：新增 `notes` 表与索引，不写入任何示例文章。恢复旧备份时仅对该表放宽校验，其他表与完整性检查不放宽；恢复后由迁移补建，失败则回滚到恢复前快照。

持久化目录（均已 gitignore）：
- `server/data/site.db` — 主数据库
- `server/data/sessions.db` — 持久化会话（重启后登录状态保留）
- `server/data/uploads/` — 上传的图片
- `server/data/backups/` — 备份目录（数据库备份、完整备份、恢复前安全备份、备份索引）

## 备份与恢复

后台「系统设置」提供两种备份，均需管理员登录：

| 类型 | 内容 | 形式 |
| --- | --- | --- |
| 数据库备份 | SQLite 一致性快照 | `backup-db-<时间>.db` |
| 完整备份 | 数据库快照 + `uploads/` 全部有效图片 + `manifest.json`（创建时间、迁移版本、文件清单与 SHA-256） | `backup-full-<时间>/` 目录 |

- 默认保留最近 20 份；新备份成功创建后才删除旧备份。
- 恢复需二次确认；恢复前自动把当前数据库与图片复制到 `safety-*` 安全备份。
- 恢复时先在暂存目录校验备份格式、数据库完整性/外键和图片哈希，再覆盖数据；外键开关在事务外执行，恢复后运行 `foreign_key_check`、`integrity_check` 并检查 `sqlite_sequence`。任一步失败都会回滚数据库与图片，回滚后再次执行完整性与外键检查，不会留下半完成状态。
- 恢复全程写入 `restore-state.json` 状态记录（安全快照、原图片目录、暂存目录和当前阶段）。若服务在恢复中被强制退出，下次启动会按状态自动回滚到操作前状态；若现场文件缺失无法安全判断，则保留全部相关文件并在日志中告警，不自动删除。
- 备份时间、类型、大小、图片数量和恢复状态记录在 `backup-index.json`，后台列表可见。
- 备份/恢复与图片上传/删除通过 `withDataLock()` 串行化，**该锁仅适用于单个 Node.js 进程**；多实例/多进程部署需另配跨进程文件锁或数据库锁。

**异地保存完整备份**：完整备份是自包含目录，可把整个 `backup-full-<时间>/` 文件夹复制到移动硬盘、U 盘或云盘；需要恢复时把它放回 `server/data/backups/`，重启服务后在后台选择它恢复。不要只复制 `database.db`，否则图片会丢失。

## 目录结构

```
src/
  components/       页面区块（API 取数 + 本地兜底，保留原视觉/动画）
  PreviewApp.jsx    草稿预览入口（/preview，管理员 Session 鉴权）
  admin/            后台（登录、侧边栏容器、11 个模块页面、通用 UI、样式）
  pages/            前台独立页（/notes 列表与 /notes/:slug 详情）
  lib/              纯函数模块（Markdown 安全渲染、slug、路由解析、导航适配）
  hooks/
    useApiData      前台取数 hook（静态兜底 + 加载/错误状态 + acceptNull）
    useSiteSettings 网站设置读取与社交链接兼容
    useTitleSync    客户端标题同步
  data/profile.js   前台兜底数据 + resolveHeroTitle 字段兼容函数
server/
  database/         迁移、各模块数据操作、备份恢复、settings 读写
  routes/           认证/项目/内容/笔记/媒体/留言/设置/备份 API
  seo.js            服务端直出 SEO/OG meta 生成与注入
  validation-settings.js  网站设置输入校验（URL/HTML/长度白名单）
  middleware/       登录鉴权
  upload.js         图片上传与魔数校验
  data/             持久化数据（gitignore）
scripts/            单文件打包、静态快照、安全源码打包、同时启动脚本
```

## 安全说明

- 密码 bcryptjs 哈希；登录接口限速（15 分钟最多 8 次）；所有管理接口 Session 鉴权。
- Session 持久化到 SQLite，Cookie 设 `HttpOnly`/`SameSite=Lax`，生产环境 `secure`；登录成功后重建 Session，退出后销毁；生产关键配置缺失直接拒绝启动，不使用临时弱密码。
- 图片上传：格式白名单（JPG/PNG/GIF/WebP）+ 魔数真实格式校验 + 随机文件名 + 5MB 限制；使用 `sharp` 真正解码全部内容，检查单边尺寸（默认 ≤8000px）与总像素（默认 ≤4000 万），JPEG/PNG/WebP 重编码去掉 EXIF 等元数据，GIF 保留动画不重编码；解码失败、超限或数据库写入失败都会清理未登记文件。素材记录宽高（v7 迁移，旧数据为 0）。站内 `/uploads/` 只读访问并防路径遍历；删除前检查引用。
- 图片限制可用环境变量调整：`MAX_IMAGE_DIMENSION`（单边像素）、`MAX_IMAGE_PIXELS`（总像素）、`MAX_ANIMATED_FRAMES`（动图帧数上限，默认 60）。
- 留言：服务端校验 + 蜜罐字段反垃圾 + 同一 IP 15 分钟最多 5 次 + 5 分钟内相同内容拦截；IP 使用服务端密钥 HMAC 摘要（`IP_HASH_SECRET`，未配置时派生自 `SESSION_SECRET`），不明文保存。生产环境通过 `trust proxy` 仅信任一层反向代理，不盲信客户端伪造的转发头。
- 完整备份/恢复含数据库与图片（含 `notes`），恢复前自动安全备份，失败自动回滚；备份文件名严格白名单校验，备份目录不对外公开。`.env`、数据库、上传、备份文件全部 gitignore。
- Markdown 渲染统一走 DOMPurify 消毒并限制链接协议；前台详情、后台预览与静态快照共用同一渲染函数，未消毒的正文不会写入页面。
- **源码分享包**：需要把源码发给他人时，用 `python scripts/pack-source.py` 生成 zip。该脚本采用白名单，默认排除真实 `.env`、`.env.*`、`server/data/`（真实数据库 / Session / 上传 / 备份 / WAL）、`node_modules`、`.git` 与临时目录，仅保留 `.env.example` 模板；全程不读取也不打印密钥，不改动本地真实数据。切勿直接压缩整个项目目录分享。

## 关于静态单文件

`个人网站-最终版.html` 是**静态快照**，双击即可打开、零依赖，但不含动态数据联动。需要后台实时同步请用启动后的网站（双击 `个人网站-最终版-实时版.bat` 或 `启动后台管理系统.bat`）。重新生成快照（会自动把数据库当前数据写入，并在结束后还原源码兜底数据）：

```bash
node scripts/build-snapshot.mjs
```

快照中已发布的学习笔记会以页内 `#notes` 存档区块呈现；新发布笔记后需重新生成快照才能看到。

## 检查

```bash
npm run lint
npm run build
```
