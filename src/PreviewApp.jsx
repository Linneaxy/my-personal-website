import { useEffect, useState } from 'react'
import { Loader2, ArrowLeft } from 'lucide-react'
import AboutContent from './components/AboutContent'
import { renderMarkdown } from './lib/markdown'

/**
 * 草稿预览页：仅管理员 Session 可访问，读取管理预览 API。
 * ?preview=1 只是模式标识，真正的权限由后端 Session 验证。
 * 页面渲染真实前台结构与样式；noindex 由后端响应头 X-Robots-Tag 提供。
 */
export default function PreviewApp() {
  const params = new URLSearchParams(window.location.search)
  const type = params.get('type') || ''
  const id = params.get('id') || ''
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const previewUrl = type === 'about' ? '/api/admin/preview/about'
    : type === 'project' && id ? `/api/admin/preview/projects/${id}`
      : type === 'experience' && id ? `/api/admin/preview/experiences/${id}`
        : type === 'note' && id ? `/api/admin/preview/notes/${id}` : ''

  useEffect(() => {
    document.title = '内容预览 · 仅管理员可见'
    if (!previewUrl) return undefined

    fetch(previewUrl, { credentials: 'same-origin' })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) throw new Error('请先登录管理员账号后再预览')
        const payload = await res.json().catch(() => null)
        if (!res.ok || !payload?.ok) throw new Error(payload?.error?.message || '预览加载失败')
        setData(payload.data)
      })
      .catch((err) => setError(err.message))
  }, [previewUrl])

  const invalidParams = !previewUrl
  return (
    <div className="preview-app">
      <div className="preview-bar">
        <a href="/admin" className="preview-bar__back"><ArrowLeft size={14} /> 返回后台</a>
        <span>草稿预览 · 仅管理员可见 · 不会改变发布状态</span>
      </div>
      <div className="preview-body">
        {(error || invalidParams) && <div className="preview-error">{error || '预览参数不正确'}</div>}
        {!error && !invalidParams && !data && <div className="preview-loading"><Loader2 className="admin-spin" size={24} /> 加载预览…</div>}
        {data && type === 'about' && <AboutPreview data={data} />}
        {data && type === 'project' && <ProjectPreview data={data} />}
        {data && type === 'experience' && <ExperiencePreview data={data} />}
        {data && type === 'note' && <NotePreview data={data} />}
      </div>
    </div>
  )
}

const statusLabel = (s) => ({ draft: '草稿', hidden: '已隐藏', published: '已发布' }[s] || s || '')

function PreviewTag({ item }) {
  if (!item?.status) return null
  return <span className="preview-status">当前状态：{statusLabel(item.status)}</span>
}

function AboutPreview({ data }) {
  // 与正式发布页复用同一内容结构，避免预览与线上显示不一致
  return <AboutContent about={data} footer={<PreviewTag item={data} />} />
}

function ProjectPreview({ data }) {
  return (
    <section className="section section--projects">
      <div className="container">
        <div className="project-tile preview-project">
          <div className="project-tile__media">
            <div className="project-tile__placeholder">
              <span>{data.title}</span>
              {data.coverImage && <img src={data.coverImage} alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
            </div>
          </div>
          <div className="preview-project__body">
            <h2>{data.title}</h2>
            <p>{data.description}</p>
            {data.detail && <p>{data.detail}</p>}
            <div className="project-detail__tags">
              {(data.tags || []).map((tag, i) => <span key={i}>{tag}</span>)}
            </div>
            <div className="preview-links">
              {data.githubUrl && <a href={data.githubUrl} target="_blank" rel="noreferrer">GitHub</a>}
              {data.demoUrl && <a href={data.demoUrl} target="_blank" rel="noreferrer">在线演示</a>}
            </div>
            <PreviewTag item={data} />
          </div>
        </div>
      </div>
    </section>
  )
}

function ExperiencePreview({ data }) {
  return (
    <section className="section section--experience">
      <div className="container">
        <div className="timeline__item preview-exp">
          <span className="timeline__period">{data.period}</span>
          <h3>{data.role}</h3>
          {data.company && <span className="timeline__company">{data.company}</span>}
          <p>{data.detail}</p>
          <div className="timeline__tags">
            {(data.tags || []).map((tag, i) => <span key={i}>{tag}</span>)}
          </div>
          <PreviewTag item={data} />
        </div>
      </div>
    </section>
  )
}

/**
 * 笔记草稿预览：与前台详情页共用字段与 .note-prose 暗色排版。
 * 正文统一走 renderMarkdown 消毒，预览只读，不会改变文章发布状态。
 */
function NotePreview({ data }) {
  return (
    <section className="notes-page">
      <div className="container notes-section">
        <div className="notes-item">
          <div className="notes-item__head">
            {data.category && <span className="notes-item__cat">{data.category}</span>}
            {data.slug && <code className="notes-item__date">/notes/{data.slug}</code>}
          </div>
          <h2 className="notes-item__title">{data.title}</h2>
          {data.summary && <p className="notes-item__summary">{data.summary}</p>}
          {(data.tags || []).length > 0 && (
            <div className="notes-item__tags">
              {data.tags.map((tag, i) => <span key={i}>{tag}</span>)}
            </div>
          )}
          <div className="note-prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(data.content || '') }} />
          <PreviewTag item={data} />
        </div>
      </div>
    </section>
  )
}
