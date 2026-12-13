/**
 * 把 dist 构建产物打包成一个完全自包含的 HTML 文件，双击即可打开。
 * 用法：npm run build && node scripts/build-single.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const assets = path.join(dist, 'assets')

let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')

const jsFile = fs.readdirSync(assets).find((f) => f.endsWith('.js'))
const cssFile = fs.readdirSync(assets).find((f) => f.endsWith('.css'))
if (!jsFile || !cssFile) throw new Error('未找到构建产物，请先运行 npm run build')

const js = fs.readFileSync(path.join(assets, jsFile), 'utf8')
const css = fs.readFileSync(path.join(assets, cssFile), 'utf8')

// 图标内联为 data URI，避免外部文件请求
const favicon = fs.readFileSync(path.join(dist, 'favicon.svg'), 'utf8')
const faviconUri = `data:image/svg+xml;base64,${Buffer.from(favicon).toString('base64')}`

// 装饰图片内联为 data URI：public/images/decor 下的图片在构建时复制到 dist，
// 这里把 JS 中的 /images/decor/*.jpg 路径替换为内嵌 base64，保证单文件离线可见。
let inlinedJs = js
const decorDir = path.join(dist, 'images', 'decor')
if (fs.existsSync(decorDir)) {
  for (const file of fs.readdirSync(decorDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f))) {
    const buf = fs.readFileSync(path.join(decorDir, file))
    const mime = file.toLowerCase().endsWith('.png') ? 'image/png'
      : file.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg'
    const uri = `data:${mime};base64,${buf.toString('base64')}`
    const needle = `/images/decor/${file}`
    inlinedJs = inlinedJs.split(needle).join(uri)
  }
}

// 防止 JS 中出现 </script> 提前结束脚本标签
const safeJs = inlinedJs.replace(/<\/script/gi, '<\\/script')

// SEO meta：把数据库中的网站设置写进静态 HTML head，爬虫无需 JS 也能读取
try {
  const { getPublicSettings } = await import('../server/database/settings.js')
  const { injectMeta } = await import('../server/seo.js')
  html = injectMeta(html, { headers: {}, path: '/' }, getPublicSettings())
} catch {
  // 数据库不可用时保留 index.html 的默认 meta，不影响打包
}

// 关键：先替换 CSS link，再内联 JS。
// 因为 JS 代码字符串里本身含有 "<link rel=...>" 文本，若先内联 JS，
// 后面的 link 替换会把 JS 里的字符串也误替换，破坏脚本导致白屏。
// 均使用函数形式替换，避免内容中的 $& 等序列被当作替换语法解析。
html = html
  .replace(/<link rel="icon"[^>]*>/, () => `<link rel="icon" type="image/svg+xml" href="${faviconUri}" />`)
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<script type="module"[^>]*><\/script>/, () => `<script type="module">${safeJs}</script>`)

const output = path.join(root, '个人网站-最终版.html')
fs.writeFileSync(output, html, 'utf8')
console.log(`已生成：${output}（${(Buffer.byteLength(html) / 1024).toFixed(0)} KB，无外部依赖）`)
