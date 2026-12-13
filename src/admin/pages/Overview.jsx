import { useEffect, useState } from 'react'
import { FolderOpen, Sparkles, BriefcaseBusiness, MessageSquare, Image as ImageIcon, Eye, EyeOff, History } from 'lucide-react'
import { adminApi } from '../api'
import { Loading, ErrorBox, PageHead } from '../ui'

const fmtDateTime = (iso) => { try { return new Date(iso).toLocaleString('zh-CN') } catch { return iso } }

export default function Overview({ onNavigate }) {
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  const load = () => {
    adminApi.stats().then(setStats).catch((err) => setError(err.message))
  }
  useEffect(load, [])

  if (error) return <><PageHead title="数据概览" description="网站内容的整体情况" /><ErrorBox message={error} onRetry={load} /></>
  if (!stats) return <Loading text="正在统计数据…" />

  const cards = [
    { icon: FolderOpen, label: '项目总数', value: stats.projects, to: 'projects' },
    { icon: Eye, label: '公开项目', value: stats.publicProjects, to: 'projects' },
    { icon: EyeOff, label: '隐藏项目', value: stats.hiddenProjects, to: 'projects' },
    { icon: Sparkles, label: '技能数量', value: stats.skills, to: 'skills' },
    { icon: BriefcaseBusiness, label: '经历数量', value: stats.experiences, to: 'experiences' },
    { icon: MessageSquare, label: '访客留言', value: stats.messages, to: 'messages' },
    { icon: MessageSquare, label: '未读留言', value: stats.unreadMessages, to: 'messages' },
    { icon: ImageIcon, label: '图片素材', value: stats.media, to: 'media' },
  ]

  return (
    <>
      <PageHead title="数据概览" description="网站内容的整体情况，改动内容后前台会同步更新。" />
      <div className="admin-stats">
        {cards.map(({ icon: Icon, label, value, to }) => (
          <button className="admin-stat admin-stat--link" key={label} onClick={() => onNavigate(to)}>
            <span><Icon size={15} /> {label}</span>
            <strong>{value}</strong>
          </button>
        ))}
      </div>
      <section className="admin-panel">
        <div className="admin-panel__head"><h2><ImageIcon size={18} /> 快速开始</h2><span>常用操作</span></div>
        <div className="admin-quick">
          <button onClick={() => onNavigate('profile')}>修改个人资料</button>
          <button onClick={() => onNavigate('about')}>编辑首页介绍</button>
          <button onClick={() => onNavigate('projects')}>管理项目卡片</button>
          <button onClick={() => onNavigate('skills')}>添加新技能</button>
        </div>
      </section>
      <section className="admin-panel" style={{ marginTop: 16 }}>
        <div className="admin-panel__head"><h2><History size={18} /> 备份状态</h2><span>数据安全</span></div>
        <div className="admin-quick">
          <span className="admin-backup-summary">
            {stats.lastBackupAt ? `最近一次成功备份：${fmtDateTime(stats.lastBackupAt)}` : '暂无成功备份记录，建议尽快创建一份。'}
          </span>
          <button onClick={() => onNavigate('settings')}>管理备份</button>
        </div>
      </section>
    </>
  )
}
