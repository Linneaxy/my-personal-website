/**
 * 数据库首次初始化用的项目种子（4 条历史示例），仅供后台占位与自动化测试。
 *
 * 注意：
 * - 这些不是真实项目，只是让新库/测试库有可编辑的初始数据；
 * - 前台 src/data/profile.js 的 projects 兜底为空数组，不编造展示；
 * - 真实站点 server/data/site.db 中这 4 条已被设为非公开，前台不会显示；
 * - 后台可自由编辑、隐藏或删除它们，新增真实项目并设为公开后前台自动展示。
 */
export const seedProjects = [
  {
    title: '个人博客网站',
    description: '示例占位数据：用于演示项目字段结构，可在后台编辑为真实内容。',
    tags: ['HTML', 'CSS', 'JavaScript'],
    gradient: 'violet',
    icon: 'Blocks',
    github: '',
    demo: '',
  },
  {
    title: '图书管理系统',
    description: '示例占位数据：课程设计方向的字段演示，可在后台编辑或删除。',
    tags: ['Python', 'MySQL', '课程设计'],
    gradient: 'cyan',
    icon: 'PenTool',
    github: '',
    demo: '',
  },
  {
    title: '数据可视化小工具',
    description: '示例占位数据：仅作字段演示，不代表真实完成的项目。',
    tags: ['Python', 'ECharts', '练习'],
    gradient: 'amber',
    icon: 'ChartNoAxesCombined',
    github: '',
    demo: '',
  },
  {
    title: '记事本 App',
    description: '示例占位数据：仅作字段演示，可在后台替换为真实项目。',
    tags: ['JavaScript', 'LocalStorage'],
    gradient: 'rose',
    icon: 'Camera',
    github: '',
    demo: '',
  },
]
