import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, Save, Loader2, Eye, EyeOff, Send, FileText, X } from 'lucide-react'
import { adminApi } from '../api'
import { Modal, ConfirmDialog, Toast, PageHead, ErrorBox, Loading, Field, Empty } from '../ui'
import { renderMarkdown } from '../../lib/markdown'
import { uniqueSlug } from '../../lib/slug'

const STATUS_META = {
  published: { label: '已发布', cls: 'is-public' },
  draft: { label: '草稿', cls: 'is-draft' },
  hidden: { label: '已隐藏', cls: 'is-hidden' },
}

const emptyForm = () => ({
  title: '', slug: '', summary: '', content: '', category: '', tags: '', status: 'draft', slugTouched: false,
})

const fmtTime = (value) => (value ? String(value).replace('T', ' ').slice(0, 16) : '—')

export default function NotesPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [form, setForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null)

  const load = () => {
    setLoading(true); setError('')
    adminApi.listNotes().then(setItems).catch((err) => setError(err.message)).finally(() => setLoading(false))
  }
  useEffect(() => {
    adminApi.listNotes().then(setItems).catch((err) => setError(err.message)).finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const contentSource = form?.content ?? ''
  const previewHtml = useMemo(() => renderMarkdown(contentSource), [contentSource])

  const open = (item) => {
    setFormError('')
    setForm(item
      ? { ...item, tags: (item.tags || []).join(', '), slugTouched: true }
      : { ...emptyForm() })
  }

  const takenSlugs = items.map((item) => item.slug)

  const set = (key, value) => {
    setForm((prev) => {
      if (key === 'title' && !prev.slugTouched) {
        // 自动生成时避开已有 slug；用户手动改过 slug 后不再覆盖
        return { ...prev, title: value, slug: uniqueSlug(value, takenSlugs) }
      }
      return { ...prev, [key]: value }
    })
  }

  const payload = () => ({
    title: form.title,
    slug: form.slug,
    summary: form.summary,
    content: form.content,
    category: form.category,
    tags: form.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean),
    status: form.status || 'draft',
  })

  const save = async (e, status) => {
    if (e) e.preventDefault()
    setBusy(true); setFormError('')
    const body = payload()
    if (status) body.status = status
    try {
      if (form.id) await adminApi.updateNote(form.id, body)
      else await adminApi.createNote(body)
      setToast({ type: 'success', message: status === 'published' ? '已发布，前台学习笔记可见' : '草稿已保存，前台不可见' })
      setForm(null); await load()
    } catch (err) { setFormError(err.message) } finally { setBusy(false) }
  }

  const quickStatus = async (item, status) => {
    setBusy(true)
    try {
      if (status === 'published') await adminApi.publishNote(item.id)
      else await adminApi.hideNote(item.id)
      setToast({ type: 'success', message: status === 'published' ? '已发布，前台已同步' : '已隐藏，前台不再展示' })
      await load()
    } catch (err) { setToast({ type: 'error', message: err.message }) } finally { setBusy(false) }
  }

  const preview = (item) => {
    if (!item.id) { setToast({ type: 'error', message: '请先保存后再预览' }); return }
    window.open(`/preview?type=note&id=${item.id}&preview=1`, '_blank', 'noopener')
  }

  const doDelete = async () => {
    setBusy(true)
    try {
      await adminApi.deleteNote(confirm.id)
      setToast({ type: 'success', message: '笔记已删除，前台同步移除' })
      setConfirm(null); await load()
    } catch (err) { setToast({ type: 'error', message: err.message }); setConfirm(null) } finally { setBusy(false) }
  }

  if (error) return <><PageHead title="学习笔记" description="记录学习过程中的理解与实践" /><ErrorBox message={error} onRetry={load} /></>

  const filtered = items.filter((it) => filter === 'all' || it.status === filter)

  return (
    <>
      <PageHead title="学习笔记" description="独立的内容栏目，支持草稿、发布与隐藏，只有「已发布」的文章会出现在前台。"
        action={<button className="admin-btn admin-btn--primary" onClick={() => open(null)}><Plus size={17} /> 新建笔记</button>} />

      <div className="admin-filter">
        {[['all', '全部'], ['published', '已发布'], ['draft', '草稿'], ['hidden', '已隐藏']].map(([key, label]) => (
          <button key={key} className={`admin-filter__btn ${filter === key ? 'is-active' : ''}`} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      {loading ? <Loading text="正在加载学习笔记…" /> : filtered.length === 0 ? (
        <Empty>此筛选下暂无文章，点「新建笔记」开始记录。</Empty>
      ) : (
        <section className="admin-panel">
          <div className="admin-panel__head"><h2>文章列表</h2><span>共 {filtered.length} 篇</span></div>
          {filtered.map((item) => {
            const meta = STATUS_META[item.status] || STATUS_META.draft
            return (
              <div className="admin-project" key={item.id}>
                <span className="admin-project__order"><FileText size={15} /></span>
                <div className="admin-project__body">
                  <div className="admin-project__title">
                    {item.title}
                    <span className={`admin-tag ${meta.cls}`}>{meta.label}</span>
                    {item.category && <span className="admin-tag">{item.category}</span>}
                  </div>
                  <p>{item.summary || '（无摘要）'}</p>
                  <p className="admin-project__meta">/notes/{item.slug} · 更新 {fmtTime(item.updatedAt)} · 发布 {fmtTime(item.publishedAt)}</p>
                  {item.tags?.length > 0 && <div className="admin-project__meta">{item.tags.map((t) => <span key={t}>{t}</span>)}</div>}
                </div>
                <div className="admin-project__actions">
                  <button title="预览" onClick={() => preview(item)}><Eye size={16} /></button>
                  {item.status === 'published'
                    ? <button title="隐藏" onClick={() => quickStatus(item, 'hidden')}><EyeOff size={16} /></button>
                    : <button title="发布" onClick={() => quickStatus(item, 'published')}><Send size={16} /></button>}
                  <button title="编辑" onClick={() => open(item)}><Pencil size={16} /></button>
                  <button title="删除" className="is-danger" onClick={() => setConfirm(item)}><Trash2 size={16} /></button>
                </div>
              </div>
            )
          })}
        </section>
      )}

      {form && (
        <Modal title={form.id ? '编辑笔记' : '新建笔记'} onClose={() => setForm(null)} wide
          footer={<>
            <button className="admin-btn admin-btn--ghost" onClick={() => setForm(null)}>取消</button>
            {form.id && <button className="admin-btn admin-btn--ghost" onClick={() => preview(form)}><Eye size={15} /> 预览</button>}
            <button className="admin-btn admin-btn--ghost" onClick={(e) => save(e, 'draft')} disabled={busy}><Save size={15} /> 保存草稿</button>
            <button className="admin-btn admin-btn--primary" onClick={(e) => save(e, 'published')} disabled={busy}>
              {busy ? <Loader2 className="admin-spin" size={16} /> : <Send size={16} />} 发布
            </button>
          </>}>
          <div className="admin-note-editor">
            <div className="admin-note-editor__fields">
              <Field label="文章标题 *" wide><input value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={200} required /></Field>
              <Field label="URL 标识 slug *" wide hint="小写字母、数字、连字符；留空将随标题自动生成">
                <input value={form.slug} onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value, slugTouched: true }))} maxLength={100} />
              </Field>
              <Field label="文章摘要" wide><input value={form.summary} onChange={(e) => set('summary', e.target.value)} maxLength={500} /></Field>
              <Field label="分类"><input value={form.category} onChange={(e) => set('category', e.target.value)} maxLength={60} placeholder="如 React、Node.js" /></Field>
              <Field label="标签" hint="用逗号分隔"><input value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="如 JavaScript, 算法" /></Field>
              <div className="admin-note-editor__status">当前状态：<strong>{STATUS_META[form.status]?.label || '草稿'}</strong></div>
              {formError && <div className="admin-alert" role="alert">{formError}</div>}
            </div>
            <div className="admin-note-editor__split">
              <div className="admin-note-editor__col">
                <div className="admin-note-editor__label"><span>正文（Markdown）</span></div>
                <textarea className="admin-note-editor__input" value={form.content}
                  onChange={(e) => set('content', e.target.value)} placeholder="# 标题&#10;&#10;开始记录你的学习笔记…（支持 Markdown）" spellCheck={false} />
              </div>
              <div className="admin-note-editor__col">
                <div className="admin-note-editor__label"><span>实时预览</span><button type="button" onClick={() => setForm((p) => ({ ...p, content: '' }))} title="清空正文"><X size={13} /></button></div>
                <div className="admin-note-editor__preview">
                  {previewHtml ? <div dangerouslySetInnerHTML={{ __html: previewHtml }} /> : <p className="admin-hint">预览区：在左侧输入 Markdown，这里实时显示经过安全过滤的效果。</p>}
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog title="确认删除这篇笔记？" message={`「${confirm.title}」将被删除，前台同步移除。`}
          onCancel={() => setConfirm(null)} onConfirm={doDelete} busy={busy} />
      )}
      <Toast toast={toast} />
    </>
  )
}
