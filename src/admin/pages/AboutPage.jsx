import { useEffect, useState } from 'react'
import { Plus, Trash2, Save, Loader2 } from 'lucide-react'
import { adminApi } from '../api'
import { Loading, ErrorBox, PageHead, Toast, Field } from '../ui'

const ICONS = ['Code2', 'Palette', 'Users', 'Sparkles', 'Cpu']

export default function AboutPage() {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    adminApi.getAbout().then(setForm).catch((err) => setError(err.message))
  }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))
  const setAt = (key, index, field, value) => {
    const next = [...form[key]]
    next[index] = { ...next[index], [field]: value }
    set(key, next)
  }
  const removeAt = (key, index) => set(key, form[key].filter((_, i) => i !== index))

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true); setFormError('')
    try {
      const saved = await adminApi.saveAbout(form)
      setForm(saved)
      setToast({ type: 'success', message: '首页内容已保存，前台已同步' })
    } catch (err) { setFormError(err.message) } finally { setSaving(false) }
  }

  if (error) return <><PageHead title="首页内容" description="管理关于我区域" /><ErrorBox message={error} onRetry={() => window.location.reload()} /></>
  if (!form) return <Loading text="正在读取首页内容…" />

  return (
    <>
      <PageHead title="首页内容" description="编辑「关于我」区块的标题、介绍段落和个人亮点。" />
      <form className="admin-form-card" onSubmit={handleSave}>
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
          <button className="admin-btn admin-btn--primary" type="submit" disabled={saving}>
            {saving ? <Loader2 className="admin-spin" size={16} /> : <Save size={16} />}
            {saving ? '保存中…' : '保存内容'}
          </button>
        </div>
      </form>
      <Toast toast={toast} />
    </>
  )
}
