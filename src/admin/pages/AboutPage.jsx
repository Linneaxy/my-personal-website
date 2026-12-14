import { useEffect, useState } from 'react'
import { Plus, Trash2, Save, Loader2, Eye, EyeOff, Send } from 'lucide-react'
import { adminApi } from '../api'
import { Loading, ErrorBox, PageHead, Toast, Field } from '../ui'

const ICONS = ['Code2', 'Palette', 'Users', 'Sparkles', 'Cpu']

const STATUS_LABEL = { published: '已发布', draft: '草稿', hidden: '已隐藏' }

export default function AboutPage() {
  const [form, setForm] = useState(null)
  const [status, setStatus] = useState('published')
  const [hasDraft, setHasDraft] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    adminApi.getAboutAdmin().then((data) => {
      // 表单显示已发布内容作为基线；草稿存在时优先载入草稿供继续编辑
      const source = data.draft || data
      setForm({
        eyebrow: source.eyebrow ?? '', title: source.title ?? '', description: source.description ?? '',
        paragraphs: source.paragraphs ?? [], highlights: source.highlights ?? [],
      })
      setStatus(data.status || 'published')
      setHasDraft(Boolean(data.draft))
    }).catch((err) => setError(err.message))
  }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  // 提交前清理编辑器里的空行，避免后端严格校验导致整次保存失败
  const cleanForm = () => ({
    ...form,
    paragraphs: (form.paragraphs || []).map((p) => (typeof p === 'string' ? p.trim() : p)).filter(Boolean),
    highlights: (form.highlights || []).filter((h) => h && (String(h.title || '').trim() || String(h.desc || '').trim())),
  })
  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))
  const setAt = (key, index, field, value) => {
    const next = [...form[key]]
    next[index] = { ...next[index], [field]: value }
    set(key, next)
  }
  const removeAt = (key, index) => set(key, form[key].filter((_, i) => i !== index))

  const handleSaveDraft = async (e) => {
    if (e) e.preventDefault()
    setSaving(true); setFormError('')
    try {
      await adminApi.saveAboutDraft(cleanForm())
      setHasDraft(true)
      setToast({ type: 'success', message: '草稿已保存，线上内容不变，前台不可见' })
    } catch (err) { setFormError(err.message) } finally { setSaving(false) }
  }
  const handlePublish = async () => {
    setSaving(true); setFormError('')
    try {
      // 发布前先把当前表单存为草稿，确保发布的是用户看到的内容
      await adminApi.saveAboutDraft(cleanForm())
      const data = await adminApi.publishAbout()
      setStatus('published'); setHasDraft(false)
      setForm({ eyebrow: data.eyebrow, title: data.title, description: data.description, paragraphs: data.paragraphs, highlights: data.highlights })
      setToast({ type: 'success', message: '已发布，前台已同步' })
    } catch (err) { setFormError(err.message) } finally { setSaving(false) }
  }
  const handleHide = async () => {
    setSaving(true)
    try { await adminApi.hideAbout(); setStatus('hidden'); setToast({ type: 'success', message: '已隐藏，前台不再展示 About 正文' }) }
    catch (err) { setFormError(err.message) } finally { setSaving(false) }
  }
  const handleUnhide = async () => {
    setSaving(true)
    try { await adminApi.unhideAbout(); setStatus('published'); setToast({ type: 'success', message: '已恢复发布' }) }
    catch (err) { setFormError(err.message) } finally { setSaving(false) }
  }
  const handlePreview = () => window.open('/preview?type=about&preview=1', '_blank', 'noopener')

  if (error) return <><PageHead title="首页内容" description="管理关于我区域" /><ErrorBox message={error} onRetry={() => window.location.reload()} /></>
  if (!form) return <Loading text="正在读取首页内容…" />

  return (
    <>
      <PageHead title="首页内容" description="支持草稿与发布：编辑后先存草稿不影响线上，点发布才会更新前台。"
        action={
          <div className="admin-about-status">
            <span>当前状态：<strong>{STATUS_LABEL[status] || status}</strong>{hasDraft && ' · 有未发布草稿'}</span>
            {status === 'hidden'
              ? <button className="admin-btn admin-btn--ghost admin-btn--sm" onClick={handleUnhide} disabled={saving}><Eye size={14} /> 恢复发布</button>
              : <button className="admin-btn admin-btn--ghost admin-btn--sm" onClick={handleHide} disabled={saving}><EyeOff size={14} /> 隐藏</button>}
          </div>
        } />
      <form className="admin-form-card" onSubmit={handleSaveDraft}>
        <div className="admin-form section-fields">
          <Field label="小标题（眉题）"><input value={form.eyebrow} onChange={(e) => set('eyebrow', e.target.value)} maxLength={200} /></Field>
          <Field label="主标题"><input value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={200} /></Field>
          <Field label="副标题说明" wide><input value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={500} /></Field>
        </div>

        <div className="admin-subhead">介绍段落
          <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => set('paragraphs', [...form.paragraphs, ''])}><Plus size={14} /> 添加段落</button>
        </div>
        <div className="admin-repeat admin-repeat--stack">
          {form.paragraphs.map((p, i) => (
            <div className="admin-repeat__row" key={i}>
              <textarea rows={3} value={p} onChange={(e) => {
                const next = [...form.paragraphs]; next[i] = e.target.value; set('paragraphs', next)
              }} placeholder="一段自我介绍…" />
              <button type="button" className="admin-icon-btn" onClick={() => removeAt('paragraphs', i)} aria-label="删除"><Trash2 size={15} /></button>
            </div>
          ))}
          {!form.paragraphs.length && <p className="admin-hint">还没有段落，点「添加段落」开始。</p>}
        </div>

        <div className="admin-subhead">个人亮点卡片
          <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => set('highlights', [...form.highlights, { icon: 'Code2', title: '', desc: '' }])}><Plus size={14} /> 添加亮点</button>
        </div>
        <div className="admin-repeat admin-repeat--stack">
          {form.highlights.map((h, i) => (
            <div className="admin-repeat__row admin-highlight-row" key={i}>
              <select value={h.icon} onChange={(e) => setAt('highlights', i, 'icon', e.target.value)}>
                {ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
              </select>
              <input value={h.title} onChange={(e) => setAt('highlights', i, 'title', e.target.value)} placeholder="亮点标题" />
              <input value={h.desc} onChange={(e) => setAt('highlights', i, 'desc', e.target.value)} placeholder="亮点描述" />
              <button type="button" className="admin-icon-btn" onClick={() => removeAt('highlights', i)} aria-label="删除"><Trash2 size={15} /></button>
            </div>
          ))}
          {!form.highlights.length && <p className="admin-hint">还没有亮点卡片，点「添加亮点」开始。</p>}
        </div>

        {formError && <div className="admin-alert" role="alert">{formError}</div>}
        <div className="admin-form-actions">
          <button className="admin-btn admin-btn--ghost" type="button" onClick={handlePreview}><Eye size={15} /> 预览</button>
          <button className="admin-btn admin-btn--ghost" type="submit" disabled={saving}><Save size={15} /> 保存草稿</button>
          <button className="admin-btn admin-btn--primary" type="button" onClick={handlePublish} disabled={saving}>
            {saving ? <Loader2 className="admin-spin" size={16} /> : <Send size={16} />}
            {saving ? '处理中…' : '发布到前台'}
          </button>
        </div>
      </form>
      <Toast toast={toast} />
    </>
  )
}
