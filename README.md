# liyaxin 的个人网站 · 全站内容管理系统（CMS）

React + Vite 浅色个人网站，配 Express + SQLite 私人后台。登录 `/admin` 后可管理**整个网站的动态内容**——个人资料、首页介绍、项目、技能、经历、图片素材、访客留言和数据库备份，保存后立即同步到前台，数据重启不丢失。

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
npm test        # 7 个测试文件，使用独立临时数据目录，不触碰真实数据库
npm run lint
npm run build
```

覆盖范围：备份与恢复（含回滚、外键、保留策略）、生产配置校验、留言限流与 HMAC、图片解码与失败清理、登录权限与项目 CRUD、内容管理（资料/About/技能双模式/经历）、服务重启后的数据与 Session 持久化。

### 4. 使用后台

访问 `/admin` 登录，左侧 9 个模块：

| 模块 | 能做什么 |
|---|---|
| 数据概览 | 项目/技能/经历/留言数量统计 |
| 个人资料 | 姓名、简介、邮箱、社交链接、首页统计 |
| 首页内容 | 关于我标题、介绍段落、亮点卡片 |
| 项目管理 | 项目卡片增删改查、排序、发布/隐藏、详情预留、素材库选图 |
| 技能管理 | 分类与技能增删改查，支持**百分比进度条**和**文字状态标签**两种模式 |
| 经历管理 | 教育/项目/比赛经历增删改查、排序、公开控制 |
| 图片素材 | 上传/预览/替换/删除图片，复制路径，删除前检查引用 |
| 留言管理 | 查看访客留言、已读/未读、删除 |
| 系统设置 | 数据库备份与恢复 |

## API 接口

统一返回 `{ "ok": true, "data": ... }` 或 `{ "ok": false, "error": { "code", "message" } }`。管理接口全部要求登录（未登录返回 401）。

**认证**：`POST /api/auth/login`、`POST /api/auth/logout`、`GET /api/auth/me`

**公开读**：`GET /api/profile`、`/api/about`、`/api/skills`、`/api/experiences`、`/api/projects`、`/api/messages`(POST 提交留言)

**管理写**（均需登录）：
- `GET /api/admin/stats`
- `PUT /api/admin/profile`、`PUT /api/admin/about`
- `GET/POST/PUT/DELETE /api/admin/skills`、`/api/admin/skills/categories`
- `GET/POST/PUT/DELETE /api/admin/experiences`
- `GET/POST/DELETE /api/admin/projects`
- `GET/POST/DELETE /api/admin/media`（图片上传）
- `GET/PATCH/DELETE /api/admin/messages`
- `GET/POST /api/admin/backups`、`POST /api/admin/backups/restore`

## 数据库

SQLite 位于 `server/data/site.db`（不在静态目录，浏览器无法下载）。采用**版本化迁移**，`schema_migrations` 记录已执行版本，升级不会重复写种子数据、不会覆盖你的编辑。

表：`projects`、`site_profile`、`about_contents`、`skills_categories`、`skills`、`experiences`、`media`、`messages`、`schema_migrations`。技能支持 `display_mode`（percent/status）。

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
  components/       页面区块（均改为 API 取数，保留原视觉/动画）
  admin/            后台（登录、侧边栏容器、9 个模块页面、通用 UI、样式）
  hooks/useApiData  前台统一取数 hook（静态兜底 + 加载/错误状态）
  data/profile.js   前台兜底数据
server/
  database/         迁移、各模块数据操作、备份恢复
  routes/           认证/项目/内容/媒体/留言/备份 API
  middleware/       登录鉴权
  upload.js         图片上传与魔数校验
  data/             持久化数据（gitignore）
scripts/            单文件打包、同时启动脚本
```

## 安全说明

- 密码 bcryptjs 哈希；登录接口限速（15 分钟最多 8 次）；所有管理接口 Session 鉴权。
- Session 持久化到 SQLite，Cookie 设 `HttpOnly`/`SameSite=Lax`，生产环境 `secure`；登录成功后重建 Session，退出后销毁；生产关键配置缺失直接拒绝启动，不使用临时弱密码。
- 图片上传：格式白名单（JPG/PNG/GIF/WebP）+ 魔数真实格式校验 + 随机文件名 + 5MB 限制；使用 `sharp` 真正解码全部内容，检查单边尺寸（默认 ≤8000px）与总像素（默认 ≤4000 万），JPEG/PNG/WebP 重编码去掉 EXIF 等元数据，GIF 保留动画不重编码；解码失败、超限或数据库写入失败都会清理未登记文件。素材记录宽高（v7 迁移，旧数据为 0）。站内 `/uploads/` 只读访问并防路径遍历；删除前检查引用。
- 图片限制可用环境变量调整：`MAX_IMAGE_DIMENSION`（单边像素）、`MAX_IMAGE_PIXELS`（总像素）、`MAX_ANIMATED_FRAMES`（动图帧数上限，默认 60）。
- 留言：服务端校验 + 蜜罐字段反垃圾 + 同一 IP 15 分钟最多 5 次 + 5 分钟内相同内容拦截；IP 使用服务端密钥 HMAC 摘要（`IP_HASH_SECRET`，未配置时派生自 `SESSION_SECRET`），不明文保存。生产环境通过 `trust proxy` 仅信任一层反向代理，不盲信客户端伪造的转发头。
- 完整备份/恢复含数据库与图片，恢复前自动安全备份，失败自动回滚；备份文件名严格白名单校验，备份目录不对外公开。`.env`、数据库、上传、备份文件全部 gitignore。

## 关于静态单文件

`个人网站-最终版.html` 是**静态快照**，双击即可打开、零依赖，但不含动态数据联动。需要后台实时同步请用启动后的网站。重新生成快照：

```bash
npm run build && node scripts/build-single.mjs
```

## 检查

```bash
npm run lint
npm run build
```
