import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolveHeroTitle } from '../src/data/profile.js'
import { resolveApiData } from '../src/hooks/useApiData.js'
import { normalizeAboutContent } from '../src/data/aboutContent.js'
import { validateAbout } from '../server/validation-content.js'

// ---- Hero 字段兼容：API 用 heroTitleTop/heroAccent，本地兜底用 heroTitle[] ----

test('Hero 字段兼容：读取后端 API 结构 heroTitleTop + heroAccent', () => {
  const result = resolveHeroTitle({ heroTitleTop: '计算机专业大二学生', heroAccent: '在代码里持续成长' })
  assert.equal(result.top, '计算机专业大二学生')
  assert.equal(result.accent, '在代码里持续成长')
})

test('Hero 字段兼容：读取本地兜底结构 heroTitle[0] + heroTitle[1]', () => {
  const result = resolveHeroTitle({ heroTitle: ['计算机专业大二学生，', '在代码里持续成长'] })
  assert.equal(result.top, '计算机专业大二学生，')
  assert.equal(result.accent, '在代码里持续成长')
})

test('Hero 字段兼容：缺失字段返回空字符串，不会出现 undefined', () => {
  assert.deepEqual(resolveHeroTitle({}), { top: '', accent: '' })
  assert.deepEqual(resolveHeroTitle(), { top: '', accent: '' })
  assert.deepEqual(resolveHeroTitle({ heroTitle: ['只有上半句'] }), { top: '只有上半句', accent: '' })
})

test('Hero 字段兼容：API 字段优先于兜底数组', () => {
  const result = resolveHeroTitle({
    heroTitleTop: 'API 上半句', heroAccent: 'API 强调',
    heroTitle: ['兜底上半句', '兜底强调'],
  })
  assert.equal(result.top, 'API 上半句')
  assert.equal(result.accent, 'API 强调')
})

// ---- About hidden：明确 data:null 时才隐藏，其他 API 兜底行为不变 ----

const fallbackAbout = { eyebrow: '关于我', paragraphs: ['兜底段落'] }

test('About hidden：acceptNull 时明确返回 null 会覆盖兜底（隐藏正文）', () => {
  const result = resolveApiData({ ok: true, data: null }, fallbackAbout, undefined, true)
  assert.equal(result, null, 'hidden 时前台应得到 null，从而不渲染 About')
})

test('About hidden：未开启 acceptNull 时 data:null 保留兜底（其他 API 行为不变）', () => {
  const result = resolveApiData({ ok: true, data: null }, fallbackAbout)
  assert.equal(result, fallbackAbout, '其他 API 不应被 hidden 逻辑影响')
})

test('About published：正常数据正确返回', () => {
  const apiData = { eyebrow: '关于我', paragraphs: ['真实段落'] }
  const result = resolveApiData({ ok: true, data: apiData }, fallbackAbout, undefined, true)
  assert.equal(result, apiData)
})

test('关于取数：网络不可达 / 错误响应时保留兜底', () => {
  assert.equal(resolveApiData(null, fallbackAbout, undefined, true), fallbackAbout, '网络不可达用兜底')
  assert.equal(resolveApiData({ ok: false, error: {} }, fallbackAbout, undefined, true), fallbackAbout, '错误响应用兜底')
})

test('关于取数：transform 仅作用于非空数据', () => {
  const double = (d) => d.paragraphs.length
  assert.equal(resolveApiData({ ok: true, data: fallbackAbout }, fallbackAbout, double), 1)
  assert.equal(resolveApiData({ ok: true, data: null }, fallbackAbout, double, true), null)
})

// ---- About 字段完整使用：eyebrow / title / description / paragraphs / highlights ----

const aboutApi = {
  eyebrow: '后台眉题',
  title: '后台主标题',
  description: '后台副标题说明',
  paragraphs: ['第一段', '第二段', '第三段'],
  highlights: [
    { icon: 'Code2', title: '亮点一', desc: '描述一' },
    { icon: 'Palette', title: '亮点二', desc: '描述二' },
  ],
}

test('About 字段：eyebrow 与 title 来自后台，不再写死标题文案', () => {
  const result = normalizeAboutContent(aboutApi, { name: 'liyaxin', heroAccent: '持续成长' })
  assert.equal(result.eyebrow, '后台眉题')
  assert.deepEqual(result.titleSegments, [
    { text: '我是 liyaxin，', className: 'seg-normal' },
    { text: '持续成长', className: 'seg-serif' },
    { text: '后台主标题', className: 'seg-normal' },
  ])
  assert.ok(!JSON.stringify(result.titleSegments).includes('认真把学到的东西做成作品'))
})

test('About 字段：description 被正确读取并保留原文', () => {
  const result = normalizeAboutContent(aboutApi, {})
  assert.equal(result.description, '后台副标题说明')
})

test('About 字段：paragraphs 全部遍历且顺序不变', () => {
  const result = normalizeAboutContent({ ...aboutApi, paragraphs: ['A', 'B', 'C', 'D'] }, {})
  assert.deepEqual(result.paragraphs, ['A', 'B', 'C', 'D'])
  assert.equal(result.paragraphs.length, 4)
})

test('About 字段：兼容 { text } 形式的旧段落，过滤空段落', () => {
  const result = normalizeAboutContent({ paragraphs: [{ text: '旧结构段落' }, '', '  ', null, '新段落'] }, {})
  assert.deepEqual(result.paragraphs, ['旧结构段落', '新段落'])
})

test('About 字段：highlights 全部规范化并过滤无效项', () => {
  const result = normalizeAboutContent({
    highlights: [
      { icon: 'Code2', title: '一', desc: '说明一' },
      { icon: 'Palette', title: '', desc: '仅有描述' },
      { title: '无图标', desc: '说明三' },
      null,
      '非法项',
    ],
  }, {})
  assert.deepEqual(result.highlights, [
    { icon: 'Code2', title: '一', desc: '说明一' },
    { icon: 'Palette', title: '', desc: '仅有描述' },
    { icon: '', title: '无图标', desc: '说明三' },
  ])
})

test('About 字段：缺失异常数据不抛错，eyebrow 有安全兜底', () => {
  assert.deepEqual(normalizeAboutContent(null, null), {
    eyebrow: '关于我', titleSegments: [], description: '', paragraphs: [], highlights: [],
  })
  assert.equal(normalizeAboutContent({}, {}).eyebrow, '关于我')
})

// ---- 正式页与草稿预览页共用结构，且权限逻辑保留 ----

const readSource = (relative) => readFileSync(new URL(relative, import.meta.url), 'utf8')

test('About 结构：正式页与草稿预览页都复用 AboutContent 共享组件', () => {
  const published = readSource('../src/components/About.jsx')
  const preview = readSource('../src/PreviewApp.jsx')
  assert.match(published, /import AboutContent from ['"]\.\/AboutContent['"]/)
  assert.match(published, /<AboutContent\b/)
  assert.match(preview, /import AboutContent from ['"]\.\/components\/AboutContent['"]/)
  assert.match(preview, /<AboutContent\b/)
  assert.doesNotMatch(preview, /about__title|about__desc/, '预览不应再使用与正式页不一致的 class')
})

test('About 结构：共享组件渲染 eyebrow/title/description/paragraphs/highlights', () => {
  const shared = readSource('../src/components/AboutContent.jsx')
  for (const token of ['about__label', 'titleSegments', 'about__lead', 'about__paragraphs', 'about__notes']) {
    assert.ok(shared.includes(token), `共享组件缺少 ${token}`)
  }
})

test('About 权限：正式页保留 hidden 隐藏逻辑，草稿预览保留管理员 Session 校验', () => {
  const published = readSource('../src/components/About.jsx')
  const preview = readSource('../src/PreviewApp.jsx')
  assert.match(published, /undefined, true\)/, '保留 acceptNull: true')
  assert.match(published, /about === null\) return null/, 'hidden 时不渲染正文')
  assert.match(preview, /credentials: 'same-origin'/, '预览请求携带管理员 Session')
  assert.match(preview, /res\.status === 401 \|\| res\.status === 403/, '未登录预览被拦截')
})

test('静态快照：导出的 about 数据包含 description 字段', () => {
  const snapshot = readSource('../scripts/build-snapshot.mjs')
  assert.match(snapshot, /description: a\.description \?\? ''/)
})

// ---- About 保存：编辑器空行不应导致整次保存失败 ----

test('About 保存：空段落与空亮点被忽略，有效内容保留', () => {
  const result = validateAbout({
    eyebrow: '关于我', title: '标题', description: '说明',
    paragraphs: ['有效段落', '', '   '],
    highlights: [
      { icon: 'Code2', title: '', desc: '' },
      { icon: 'Palette', title: '亮点', desc: '描述' },
    ],
  })
  assert.deepEqual(result.paragraphs, ['有效段落'])
  assert.deepEqual(result.highlights, [{ icon: 'Palette', title: '亮点', desc: '描述' }])
})

test('About 保存：全空内容不会报错，但超限内容仍被拒绝', () => {
  assert.deepEqual(validateAbout({ paragraphs: [''], highlights: [{ title: '', desc: '' }] }), {
    paragraphs: [], highlights: [],
  })
  assert.throws(() => validateAbout({ paragraphs: Array(21).fill('段落') }), /最多 20 项/)
})

test('About 保存：后台编辑器提交前清理空行', () => {
  const page = readSource('../src/admin/pages/AboutPage.jsx')
  assert.match(page, /const cleanForm = \(\) =>/, '应有统一的提交清理函数')
  assert.match(page, /saveAboutDraft\(cleanForm\(\)\)/)
})
