/**
 * 网站所有内容集中在这里，修改本文件即可替换个人信息。
 * （All site content lives here — edit this one file to make the site yours.）
 *
 * 标记说明：带「示例」或 example.com 的内容为占位，请替换为真实信息。
 */

export const profile = {
  name: 'liyaxin',
  englishName: 'Li Yaxin',
  initials: 'LY',
  greeting: '你好，我是',
  heroTitle: ['计算机专业大二学生，', '在代码里持续成长'],
  heroAccent: '在代码里持续成长',
  description:
    '浙大城市学院计算机专业全日制本科二年级学生。正在系统学习程序设计、数据结构与计算机基础知识，喜欢动手把课堂上学到的东西做成真正能跑起来的项目。',
  location: '浙江 · 杭州',
  email: 'hello@example.com', // 示例占位邮箱，请替换
  availability: '专注学业与项目实践',
  years: '2+',
  avatar: '', // 个人照片地址，可在后台「资料」中填写；留空则显示干净占位
  socials: [
    { label: 'GitHub', icon: 'GitBranch', url: 'https://github.com' },
    { label: '掘金', icon: 'BookOpen', url: 'https://juejin.cn' },
    { label: '博客', icon: 'Globe', url: 'https://example.com' }, // 示例占位
    { label: '邮箱', icon: 'Mail', url: 'mailto:hello@example.com' }, // 示例占位
  ],
  stats: [
    { value: '大二', label: '全日制本科在读' },
    { value: '计算机', label: '专业方向' },
    { value: '2+', label: '年计算机学习' },
    { value: '∞', label: '求知热情' },
  ],
}

/**
 * 兼容两种 Hero 标题数据结构：
 * - 后端 /api/profile 返回 { heroTitleTop, heroAccent }
 * - 本地兜底数据使用 { heroTitle: [top, accent] }
 * 始终返回字符串，避免出现 undefined 导致运行时错误。
 */
export function resolveHeroTitle(profile = {}) {
  return {
    top: profile.heroTitleTop ?? profile.heroTitle?.[0] ?? '',
    accent: profile.heroAccent ?? profile.heroTitle?.[1] ?? '',
  }
}

/** 静态快照专用：由 scripts/build-snapshot.mjs 从数据库写入；实时版始终为空 */
export const notes = []

export const about = {
  eyebrow: '关于我',
  title: '在课堂内外，认真学计算机',
  paragraphs: [
    '我就读于浙大城市学院计算机专业，目前是全日制本科二年级学生。课堂之外，我把大部分时间花在写代码和做练习项目上，从最基础的程序设计到 Web 开发，一步一步补齐自己的知识版图。',
    '我相信计算机专业最好的学习方式就是动手实践。比起只把概念记在笔记里，我更喜欢亲手把一个小想法实现出来——哪怕只是一个课程设计的小系统，调试通过的那一刻也很让人满足。',
  ],
  highlights: [
    {
      icon: 'Code2',
      title: '扎实基础',
      desc: '重视程序设计、数据结构等基础课程，把原理理解清楚再上手实践。',
    },
    {
      icon: 'Palette',
      title: '动手实践',
      desc: '通过课程设计与个人练习，把课堂知识变成能运行、能演示的作品。',
    },
    {
      icon: 'Users',
      title: '持续学习',
      desc: '保持好奇，主动查资料、读文档，在小组作业中锻炼协作与沟通。',
    },
  ],
}

export const skills = [
  {
    category: '编程基础',
    icon: 'LayoutGrid',
    items: [
      { name: 'C / C++', level: 70 },
      { name: 'Python', level: 75 },
      { name: 'Java', level: 65 },
      { name: '数据结构与算法', level: 68 },
    ],
  },
  {
    category: 'Web 开发',
    icon: 'Wrench',
    items: [
      { name: 'HTML / CSS', level: 72 },
      { name: 'JavaScript', level: 68 },
      { name: 'React', level: 60 },
      { name: 'Git', level: 65 },
    ],
  },
  {
    category: '计算机课程',
    icon: 'Database',
    items: [
      { name: '数据库基础', level: 62 },
      { name: '计算机网络', level: 55 },
      { name: '操作系统', level: 55 },
      { name: '线性代数 / 离散数学', level: 60 },
    ],
  },
]

/**
 * 项目兜底数据：保持为空，不编造任何示例项目。
 * 前台只在后台存在公开项目时展示项目墙；否则展示 Learning & Exploration。
 * 真实项目由 SQLite 数据库通过 /api/projects 提供，后台新增并设为公开后自动同步。
 */
export const projects = []

export const experience = [
  {
    role: '计算机专业 · 本科在读',
    company: '浙大城市学院',
    period: '2025 — 至今',
    desc: '全日制本科二年级，系统学习程序设计、数据结构、计算机网络等课程，持续通过课程设计与个人项目巩固实践能力。',
    tags: ['全日制本科', '计算机专业', '大二'],
  },
  {
    role: '课程设计与项目实践',
    company: '在校期间',
    period: '持续进行',
    desc: '完成多项课程设计与练习项目，涵盖 Web 页面、数据库应用与基础算法实现，在实践中积累工程经验。',
    tags: ['课程设计', '小组协作', '项目实践'],
  },
]

export const navItems = [
  { label: '首页', href: '#home' },
  { label: '关于', href: '#about' },
  { label: '技能', href: '#skills' },
  { label: '探索', href: '#projects' },
  { label: '经历', href: '#experience' },
  { label: '学习笔记', href: '/notes' },
  { label: '联系', href: '#contact' },
]
