import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { useTitleSync } from '../hooks/useTitleSync'
import { formatDate } from '../lib/notesData'
import { renderMarkdown } from '../lib/markdown'

/** 详情只读取公开接口（后端仅返回 published），正文经共享安全渲染模块消毒 */
export default function NoteDetailPage({ slug }) {
  const [note, setNote] = useState(null)
  const [loading, setLoading] = useState(Boolean(slug))
  const [error, setError] = useState('')
  useTitleSync(note?.title ? `${note.title} - 学习笔记` : '学习笔记')

  useEffect(() => {
    if (!slug) return undefined
    const controller = new AbortController()
    fetch(`/api/notes/${encodeURIComponent(slug)}`, { signal: controller.signal })
      .then((response) => {
        if (response.status === 404) return { ok: false, data: null }
        if (!response.ok) throw new Error('api-error')
        return response.json()
      })
      .then((payload) => {
        if (payload?.ok && payload.data) setNote(payload.data)
        else setError('文章不存在或未发布')
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError('文章加载失败，请稍后再试')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [slug])

  return (
    <>
      <Navbar />
      <main className="notes-page">
        <article className="section note-detail">
          <div className="container note-detail__inner">
            <a className="note-detail__back" href="/notes">
              <ArrowLeft size={14} aria-hidden="true" /> 返回学习笔记
            </a>

            {loading && <p className="notes-status">正在加载文章…</p>}
            {!loading && (error || !note) && (
              <div className="notes-empty">
                <p>{error || '文章不存在或未发布'}</p>
                <span>返回列表看看其他笔记。</span>
              </div>
            )}

            {!loading && note && (
              <>
                <header className="note-detail__header">
                  {note.category && <span className="notes-item__cat">{note.category}</span>}
                  <h1 className="note-detail__title">{note.title}</h1>
                  {note.summary && <p className="note-detail__summary">{note.summary}</p>}
                  <div className="note-detail__meta">
                    <time dateTime={note.publishedAt || undefined}>
                      发布于 {formatDate(note.publishedAt)}
                    </time>
                    {(note.tags || []).length > 0 && (
                      <div className="note-detail__tags">
                        {note.tags.map((tag) => <span key={tag}>{tag}</span>)}
                      </div>
                    )}
                  </div>
                </header>

                <div
                  className="note-prose"
                  dangerouslySetInnerHTML={{ __html: renderMarkdown(note.content || '') }}
                />

                <div className="note-detail__footer">
                  <a href="/notes"><ArrowLeft size={14} aria-hidden="true" /> 返回列表</a>
                </div>
              </>
            )}
          </div>
        </article>
      </main>
      <Footer />
    </>
  )
}
