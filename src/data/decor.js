/**
 * 非人物装饰图片配置（Ins 极简 / 纯白浅灰 / 自然光）。
 *
 * 这些图片只作页面视觉辅助，不冒充个人照片，也不代表真实项目成果。
 * 图片以独立文件存放在 public/images/decor/，构建时自动复制到 dist，
 * 静态快照打包时会被内联成 data URI，双击 HTML 也能显示。
 *
 * 替换方法：用同主题图片覆盖同名文件即可（建议 jpg、统一浅色调、
 * 不含文字/水印/Logo、不要人物肖像），无需改动任何代码。
 */
export const decorImages = [
  {
    id: 'desk',
    path: '/images/decor/01-desk-laptop.jpg',
    alt: '阳光下的简洁桌面与笔记本电脑',
  },
  {
    id: 'workspace',
    path: '/images/decor/02-coding-workspace.jpg',
    alt: '整洁的编程工作环境',
  },
  {
    id: 'books',
    path: '/images/decor/03-books-light.jpg',
    alt: '自然光下的书籍',
  },
  {
    id: 'architecture',
    path: '/images/decor/04-architecture.jpg',
    alt: '极简建筑与几何光影',
  },
  {
    id: 'details',
    path: '/images/decor/05-keyboard.jpg',
    alt: '键盘与耳机的科技生活细节',
  },
]

// About 区域默认展示的装饰图
export const aboutDecor = decorImages[0]
