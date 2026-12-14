import { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import SectionHeading from '../components/SectionHeading'
import Reveal from '../components/Reveal'
import { useTitleSync } from '../hooks/useTitleSync'
import { collectCategories, formatDate, normalizeNotes } from '../lib/notesData'

/** 仅展示数据库里已发布的笔记；无文章时不生成任何示例内容 */
export default function NotesPage() {
  const [notes, setNotes] = useState([])
  const [category, setCategory] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useTitleSync('学习笔记')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/notes', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('api-error')
        return response.json()
      })
      .then((payload) => setNotes(normalizeNotes(payload)))
      .catch((err) => {
        if (err.name !== 'AbortError') setError('学习笔记暂时无法加载，请稍后再试')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  const categories = useMemo(() => collectCategories(notes), [notes])
  const visibleNotes = useMemo(
    () => (category ? notes.filter((note) => note.category === category) : notes),
    [notes, category],
  )

  return (
    <>
      <Navbar />
      <main className="notes-page">
        <section className="section notes-section">
          <div className="container">
            <SectionHeading
              eyebrow="Learning Notes"
              title="学习笔记"
              description="记录学习过程中遇到的问题、理解和实践。"
            />

            {categories.length > 0 && (
              <div className="notes-filters" role="group" aria-label="按分类筛选笔记">
                <button
                  type="button"
                  className={category === '' ? 'notes-filter notes-filter--active' : 'notes-filter'}
                  onClick={() => setCategory('')}
                >
                  全部
                </button>
                {categories.map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={category === item ? 'notes-filter notes-filter--active' : 'notes-filter'}
                    onClick={() => setCategory(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}

            {loading && <p className="notes-status">正在加载笔记…</p>}
            {!loading && error && <p className="notes-status notes-status--error">{error}</p>}

            {!loading && !error && visibleNotes.length === 0 && (
              <div className="notes-empty">
                <p>{category ? '该分类下暂时没有文章。' : '还没有发布的学习笔记。'}</p>
                <span>{category ? '换一个分类看看吧。' : '第一篇笔记发布后，会出现在这里。'}</span>
              </div>
            )}

            {!loading && !error && visibleNotes.length > 0 && (
              <div className="notes-list">
                {visibleNotes.map((note, index) => (
                  <Reveal key={note.id ?? note.slug} delay={(index % 5) * 60}>
                    <a className="notes-item" href={`/notes/${encodeURIComponent(note.slug)}`}>
                      <div className="notes-item__head">
                        {note.category && <span className="notes-item__cat">{note.category}</span>}
                        <time className="notes-item__date" dateTime={note.publishedAt || undefined}>
                          {formatDate(note.publishedAt)}
                        </time>
                      </div>
                      <h3 className="notes-item__title">{note.title}</h3>
                      {note.summary && <p className="notes-item__summary">{note.summary}</p>}
                      <div className="notes-item__foot">
                        {(note.tags || []).length > 0 && (
                          <div className="notes-item__tags">
                            {note.tags.map((tag) => <span key={tag}>{tag}</span>)}
                          </div>
                        )}
                        <span className="notes-item__more">
                          阅读 <ArrowUpRight size={14} aria-hidden="true" />
                        </span>
                      </div>
                    </a>
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
