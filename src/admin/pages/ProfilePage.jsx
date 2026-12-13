import { useEffect, useState } from 'react'
import { Plus, Trash2, Save, Loader2, UserRound } from 'lucide-react'
import { adminApi } from '../api'
import { Loading, ErrorBox, PageHead, Toast, Field } from '../ui'

const ICONS = ['GitBranch', 'BookOpen', 'Globe', 'Mail', 'Link2']

export default function ProfilePage() {
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    adminApi.getProfile().then(setForm).catch((err) => setError(err.message))
  }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }))
  const setListItem = (key, index, field, value) => {
    const next = [...form[key]]
    next[index] = { ...next[index], [field]: value }
    set(key, next)
  }
  const addItem = (key, sample) => set(key, [...(form[key] || []), sample])
  const removeItem = (key, index) => set(key, form[key].filter((_, i) => i !== index))

  const handleSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    setFormError('')
    try {
      const saved = await adminApi.saveProfile(form)
      setForm(saved)
      setToast({ type: 'success', message: '个人资料已保存，前台已同步' })
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  if (error) return <><PageHead title="个人资料" description="管理姓名、简介、邮箱与社交链接" /><ErrorBox message={error} onRetry={() => window.location.reload()} /></>
  if (!form) return <Loading text="正在读取个人资料…" />

  return (
    <>
      <PageHead title="个人资料" description="这些信息会显示在前台首页、关于我和联系区。" />
      <form className="admin-form-card" onSubmit={handleSave}>
        <div className="admin-form section-fields">
          <Field label="姓名 *"><input value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={200} required /></Field>
          <Field label="英文名"><input value={form.englishName} onChange={(e) => set('englishName', e.target.value)} maxLength={200} /></Field>
          <Field label="名字缩写（头像展示）"><input value={form.initials} onChange={(e) => set('initials', e.target.value)} maxLength={20} /></Field>
          <Field label="首页问候语"><input value={form.greeting} onChange={(e) => set('greeting', e.target.value)} maxLength={200} /></Field>
          <Field label="简介 *" wide><textarea rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} required /></Field>
          <Field label="所在地"><input value={form.location} onChange={(e) => set('location', e.target.value)} maxLength={200} /></Field>
          <Field label="邮箱"><input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} maxLength={200} /></Field>
          <Field label="当前状态"><input value={form.availability} onChange={(e) => set('availability', e.target.value)} maxLength={200} /></Field>
          <Field label="经验年限"><input value={form.years} onChange={(e) => set('years', e.target.value)} maxLength={200} /></Field>
          <Field label="头图大标题（第一行）"><input value={form.heroTitleTop} onChange={(e) => set('heroTitleTop', e.target.value)} maxLength={200} /></Field>
          <Field label="头图强调标题（渐变色）"><input value={form.heroAccent} onChange={(e) => set('heroAccent', e.target.value)} maxLength={200} /></Field>
          <Field label="头像图片地址" wide><input type="url" value={form.avatar} onChange={(e) => set('avatar', e.target.value)} placeholder="留空则用文字头像" /></Field>
        </div>

        <div className="admin-subhead"><UserRound size={16} /> 社交链接
          <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => addItem('socials', { label: '', icon: 'Link2', url: 'https://' })}><Plus size={14} /> 添加</button>
        </div>
        <div className="admin-repeat">
          {(form.socials || []).map((item, i) => (
            <div className="admin-repeat__row" key={i}>
              <input value={item.label} onChange={(e) => setListItem('socials', i, 'label', e.target.value)} placeholder="名称，如 GitHub" />
              <select value={item.icon} onChange={(e) => setListItem('socials', i, 'icon', e.target.value)}>
                {ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
              </select>
              <input value={item.url} onChange={(e) => setListItem('socials', i, 'url', e.target.value)} placeholder="https://… 或 mailto:…" />
              <button type="button" className="admin-icon-btn" onClick={() => removeItem('socials', i)} aria-label="删除"><Trash2 size={15} /></button>
            </div>
          ))}
          {!form.socials?.length && <p className="admin-hint">还没有社交链接，点「添加」新增一条。</p>}
        </div>

        <div className="admin-subhead">首页统计数据
          <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => addItem('stats', { value: '', label: '' })}><Plus size={14} /> 添加</button>
        </div>
        <div className="admin-repeat">
          {(form.stats || []).map((item, i) => (
            <div className="admin-repeat__row" key={i}>
              <input value={item.value} onChange={(e) => setListItem('stats', i, 'value', e.target.value)} placeholder="数值，如 大二" />
              <input value={item.label} onChange={(e) => setListItem('stats', i, 'label', e.target.value)} placeholder="说明，如 全日制本科在读" />
              <button type="button" className="admin-icon-btn" onClick={() => removeItem('stats', i)} aria-label="删除"><Trash2 size={15} /></button>
            </div>
          ))}
          {!form.stats?.length && <p className="admin-hint">还没有统计数据，点「添加」新增一条。</p>}
        </div>

        {formError && <div className="admin-alert" role="alert">{formError}</div>}
        <div className="admin-form-actions">
          <button className="admin-btn admin-btn--primary" type="submit" disabled={saving}>
            {saving ? <Loader2 className="admin-spin" size={16} /> : <Save size={16} />}
            {saving ? '保存中…' : '保存资料'}
          </button>
        </div>
      </form>
      <Toast toast={toast} />
    </>
  )
}
