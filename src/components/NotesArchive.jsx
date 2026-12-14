import { notes } from '../data/profile'
import { formatDate } from '../lib/notesData'
import { renderMarkdown } from '../lib/markdown'

/**
 * 静态快照专用：file:// 打开时没有 /notes 路由与后台接口，
 * 由构建脚本把已发布笔记写入 profile.notes，这里以内嵌存档形式展示，
 * 保证导航「学习笔记」(#notes) 与文章锚点可用。实时网站不渲染此区块。
 */
export default function NotesArchive() {
  if (window.location.protocol !== 'file:') return null
  const items = Array.isArray(notes) ? notes : []

  return (
    <section className="section notes-section" id="notes">
      <div className="container">
        <span className="eyebrow">
          <span className="eyebrow-line" aria-hidden="true" />
          Learning Notes
        </span>
        <h2>学习笔记</h2>
        <p className="notes-section__intro">记录学习过程中遇到的问题、理解和实践。</p>

        {items.length === 0 ? (
          <div className="notes-empty">
            <p>还没有发布的学习笔记。</p>
            <span>第一篇笔记发布并重新生成快照后，会出现在这里。</span>
          </div>
        ) : (
          <div className="notes-list">
            {items.map((note) => (
              <article className="notes-item notes-item--archive" id={`note-${note.slug}`} key={note.slug}>
                <div className="notes-item__head">
                  {note.category && <span className="notes-item__cat">{note.category}</span>}
                  <time className="notes-item__date" dateTime={note.publishedAt || undefined}>
                    {formatDate(note.publishedAt)}
                  </time>
                </div>
                <h3 className="notes-item__title">{note.title}</h3>
                {note.summary && <p className="notes-item__summary">{note.summary}</p>}
                {(note.tags || []).length > 0 && (
                  <div className="notes-item__tags">
                    {note.tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                )}
                <div
                  className="note-prose"
                  dangerouslySetInnerHTML={{ __html: renderMarkdown(note.content || '') }}
                />
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
