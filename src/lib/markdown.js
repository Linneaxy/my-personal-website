/**
 * 共享 Markdown 安全渲染：marked 解析 + DOMPurify 消毒。
 * 浏览器端由 isomorphic-dompurify 使用原生 DOM，Node 端由它提供 jsdom，
 * 因此后台分栏预览、前台详情与服务端 SEO 直出可共用同一套过滤规则。
 */
import { marked } from 'marked'
import DOMPurify from 'isomorphic-dompurify'

// 关闭 async，parse 同步返回字符串
marked.setOptions({ gfm: true, breaks: false, async: false })

// 允许的链接/图片协议：http(s)、mailto，以及站内相对路径（/ 开头、# 锚点、./ 相对）
const SAFE_URI = /^(?:https?:\/\/|mailto:|\/|#|\.\/|\.\.\/)/i

// 一次性注册属性钩子，拦截危险协议（含大小写混淆与空白绕过）
let hookRegistered = false
function ensureHook() {
  if (hookRegistered) return
  hookRegistered = true
  DOMPurify.addHook('uponSanitizeAttribute', (node, data) => {
    if (data.attrName !== 'href' && data.attrName !== 'src') return
    const value = String(data.attrValue || '').trim()
    // 去掉控制字符与空白后判断协议，防止 java\nscript: 之类绕过
    const normalized = Array.from(value).filter((ch) => ch.charCodeAt(0) > 0x20).join('').toLowerCase()
    const isSafe = SAFE_URI.test(normalized)
      || /^[^:]+$/.test(normalized) // 无冒号的相对路径（如 images/a.png、Anchor）
    if (!isSafe) data.keepAttr = false
  })
}

/**
 * 把 Markdown 原文渲染成经过消毒的 HTML。
 * 过滤 <script>、onerror、javascript: 等；保留标题/列表/引用/代码块/链接/图片等常用元素。
 */
export function renderMarkdown(source) {
  ensureHook()
  const raw = typeof source === 'string' ? source : ''
  const html = marked.parse(raw, { async: false })
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'iframe', 'form', 'object', 'embed'],
    FORBID_ATTR: ['style'],
  })
}
