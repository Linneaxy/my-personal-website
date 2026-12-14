import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveHeroTitle } from '../src/data/profile.js'
import { resolveApiData } from '../src/hooks/useApiData.js'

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
