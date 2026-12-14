import { useEffect, useState } from 'react'
import {
  LayoutDashboard, UserRound, Home, FolderOpen, Sparkles, BriefcaseBusiness, BookOpenText,
  Image as ImageIcon, MessageSquare, Settings, Globe2, LogOut, ExternalLink, Menu, X,
} from 'lucide-react'
import { adminApi } from './api'
import Overview from './pages/Overview'
import ProfilePage from './pages/ProfilePage'
import AboutPage from './pages/AboutPage'
import ProjectsPage from './pages/ProjectsPage'
import SkillsPage from './pages/SkillsPage'
import ExperiencesPage from './pages/ExperiencesPage'
import NotesPage from './pages/NotesPage'
import MessagesPage from './pages/MessagesPage'
import MediaPage from './pages/MediaPage'
import SettingsPage from './pages/SettingsPage'
import WebsiteSettingsPage from './pages/WebsiteSettingsPage'
import { Toast } from './ui'

const NAV = [
  { key: 'overview', label: '数据概览', icon: LayoutDashboard, group: '总览' },
  { key: 'profile', label: '个人资料', icon: UserRound, group: '内容管理' },
  { key: 'about', label: '首页内容', icon: Home, group: '内容管理' },
  { key: 'projects', label: '项目管理', icon: FolderOpen, group: '内容管理' },
  { key: 'skills', label: '技能管理', icon: Sparkles, group: '内容管理' },
  { key: 'experiences', label: '经历管理', icon: BriefcaseBusiness, group: '内容管理' },
  { key: 'notes', label: '学习笔记', icon: BookOpenText, group: '内容管理' },
  { key: 'media', label: '图片素材', icon: ImageIcon, group: '资源' },
  { key: 'messages', label: '留言管理', icon: MessageSquare, group: '资源' },
  { key: 'website', label: '网站设置', icon: Globe2, group: '系统' },
  { key: 'settings', label: '备份恢复', icon: Settings, group: '系统' },
]

const TITLES = {
  overview: '数据概览 / 内容管理', profile: '内容管理 / 个人资料', about: '内容管理 / 首页内容',
  projects: '内容管理 / 项目卡片', skills: '内容管理 / 技能', experiences: '内容管理 / 经历',
  notes: '内容管理 / 学习笔记',
  media: '资源 / 图片素材', messages: '资源 / 留言', website: '系统 / 网站设置', settings: '系统 / 备份恢复',
}

export default function Dashboard({ username, onLogout }) {
  const initialPage = new URLSearchParams(window.location.search).get('page')
  const [page, setPage] = useState(NAV.some((n) => n.key === initialPage) ? initialPage : 'overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const navigate = (key) => { setPage(key); setMobileOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const handleLogout = async () => {
    try { await adminApi.logout() } catch { /* 忽略退出接口错误 */ }
    onLogout()
  }

  const renderPage = () => {
    switch (page) {
      case 'overview': return <Overview onNavigate={navigate} />
      case 'profile': return <ProfilePage />
      case 'about': return <AboutPage />
      case 'projects': return <ProjectsPage />
      case 'skills': return <SkillsPage />
      case 'experiences': return <ExperiencesPage />
      case 'notes': return <NotesPage />
      case 'media': return <MediaPage />
      case 'messages': return <MessagesPage />
      case 'website': return <WebsiteSettingsPage />
      case 'settings': return <SettingsPage />
      default: return <Overview onNavigate={navigate} />
    }
  }

  const groupStarts = new Set()
  NAV.forEach((item, index) => {
    if (index === 0 || NAV[index - 1].group !== item.group) groupStarts.add(item.key)
  })
  return (
    <div className="admin-app">
      <aside className={`admin-side ${mobileOpen ? 'is-open' : ''}`}>
        <div className="admin-brand">
          <span className="admin-brand__mark">LY</span>
          <div>
            <strong>内容管理后台</strong>
            <span>liyaxin 的个人网站</span>
          </div>
          <button className="admin-mobile-close" onClick={() => setMobileOpen(false)} aria-label="关闭菜单"><X size={20} /></button>
        </div>
        <nav className="admin-nav">
          {NAV.map((item) => {
            const showGroup = groupStarts.has(item.key)
            const Icon = item.icon
            return (
              <div key={item.key}>
                {showGroup && <span className="admin-nav__label">{item.group}</span>}
                <button className={`admin-nav__item ${page === item.key ? 'is-active' : ''}`} onClick={() => navigate(item.key)}>
                  <Icon size={17} /> {item.label}
                </button>
              </div>
            )
          })}
        </nav>
        <div className="admin-side__foot">
          <div className="admin-user"><span>{username?.[0]?.toUpperCase() || 'A'}</span>{username}</div>
          <button className="admin-btn admin-btn--ghost" onClick={handleLogout}><LogOut size={16} /> 退出登录</button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__left">
            <button className="admin-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="打开菜单"><Menu size={20} /></button>
            <span>{TITLES[page]}</span>
          </div>
          <div className="admin-topbar__right">
            <a href="/" target="_blank" rel="noreferrer" className="admin-topbar__link">打开网站 <ExternalLink size={13} /></a>
            <span className="admin-topbar__status"><span /> 运行正常</span>
          </div>
        </header>
        <div className="admin-content">{renderPage()}</div>
      </main>

      {mobileOpen && <div className="admin-side-backdrop" onClick={() => setMobileOpen(false)} />}
      <Toast toast={toast} />
    </div>
  )
}
