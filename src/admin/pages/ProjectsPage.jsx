import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Save, Loader2, Eye, EyeOff, GripVertical, Image as ImageIcon, Link as LinkIcon } from 'lucide-react'
import { adminApi } from '../api'
import { Modal, ConfirmDialog, Toast, PageHead, ErrorBox, Loading, Field, Empty } from '../ui'

const GRADIENTS = ['violet', 'cyan', 'amber', 'rose']
const ICONS = ['Blocks', 'PenTool', 'ChartNoAxesCombined', 'Camera']
const EMPTY = {
  title: '', description: '', detail: '', coverImage: '', demoUrl: '', githubUrl: '',
  tags: '', gradient: 'violet', icon: 'Blocks', sortOrder: '10', isPublic: true, status: 'draft',
}
const STATUS_META = {
  published: { label: '已发布', cls: 'is-public' },
  draft: { label: '草稿', cls: 'is-draft' },
  hidden: { label: '已隐藏', cls: 'is-hidden' },
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null)
  const [media, setMedia] = useState([])
  const [filter, setFilter] = useState('all')

  const load = () => {
    setLoading(true); setError('')
    adminApi.listProjects().then(setProjects).catch((err) => setError(err.message)).finally(() => setLoading(false))
  }
  useEffect(() => {
    adminApi.listProjects().then(setProjects).catch((err) => setError(err.message)).finally(() => setLoading(false))
    adminApi.listMedia().then(setMedia).catch(() => {})
  }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const open = (p) => {
    setFormError('')
    setForm(p
      ? { ...p, tags: p.tags.join(', '), sortOrder: String(p.sortOrder) }
      : { ...EMPTY, sortOrder: String(projects.length + 1) })
  }
  const save = async (e, status) => {
    if (e) e.preventDefault()
    setBusy(true); setFormError('')
    const targetStatus = status || form.status || 'draft'
    const payload = {
      ...form,
      status: targetStatus,
      isPublic: targetStatus === 'published',
      tags: form.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean),
      sortOrder: Number(form.sortOrder) || 0,
    }
    try {
      if (form.id) await adminApi.updateProject(form.id, payload)
      else await adminApi.createProject(payload)
      const msg = targetStatus === 'published' ? '已发布，前台已同步'
        : targetStatus === 'hidden' ? '已隐藏，前台不再展示' : '草稿已保存，前台不可见'
      setToast({ type: 'success', message: msg })
      setForm(null); await load()
    } catch (err) { setFormError(err.message) } finally { setBusy(false) }
  }
  const quickStatus = async (p, status) => {
    setBusy(true)
    try {
      await adminApi.updateProject(p.id, { status })
      setToast({ type: 'success', message: status === 'published' ? '已发布，前台已同步' : '已隐藏，前台不再展示' })
      await load()
    } catch (err) { setToast({ type: 'error', message: err.message }) } finally { setBusy(false) }
  }
  const preview = (p) => {
    // 未保存的新项目无法预览；已保存项目用真实 ID 走登录态预览接口
    if (!p.id) { setToast({ type: 'error', message: '请先保存项目后再预览' }); return }
    window.open(`/preview?type=project&id=${p.id}&preview=1`, '_blank', 'noopener')
  }
  const doDelete = async () => {
    setBusy(true)
    try {
      await adminApi.deleteProject(confirm.id)
      setToast({ type: 'success', message: '项目已删除，前台已同步' })
      setConfirm(null); await load()
    } catch (err) { setToast({ type: 'error', message: err.message }); setConfirm(null) } finally { setBusy(false) }
  }

  if (error) return <><PageHead title="项目管理" description="管理前台作品卡片" /><ErrorBox message={error} onRetry={load} /></>

  return (
    <>
      <PageHead title="项目管理" description="支持草稿、发布与隐藏。只有「已发布」的项目会出现在前台。"
        action={<button className="admin-btn admin-btn--primary" onClick={() => open(null)}><Plus size={17} /> 新增项目</button>} />

      <div className="admin-filter">
        {[['all', '全部'], ['published', '已发布'], ['draft', '草稿'], ['hidden', '已隐藏']].map(([key, label]) => (
          <button key={key} className={`admin-filter__btn ${filter === key ? 'is-active' : ''}`} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      {loading ? <Loading text="正在加载项目…" /> : projects.filter((p) => filter === 'all' || (p.status || (p.isPublic ? 'published' : 'hidden')) === filter).length === 0 ? (
        <Empty>此筛选下暂无内容，点「新增项目」开始添加。</Empty>
      ) : (
        <section className="admin-panel">
          <div className="admin-panel__head"><h2>项目卡片</h2><span>按展示顺序排列</span></div>
          {projects.filter((p) => filter === 'all' || (p.status || (p.isPublic ? 'published' : 'hidden')) === filter).map((p) => {
            const st = p.status || (p.isPublic ? 'published' : 'hidden')
            const meta = STATUS_META[st] || STATUS_META.draft
            return (
              <div className="admin-project" key={p.id}>
                <span className="admin-project__order"><GripVertical size={15} /> {p.sortOrder}</span>
                <div className="admin-project__body">
                  <div className="admin-project__title">
                    {p.title}
                    <span className={`admin-tag ${meta.cls}`}>{meta.label}</span>
                  </div>
                  <p>{p.description || '（暂无描述）'}</p>
                  <div className="admin-project__meta">{p.tags.slice(0, 5).map((t) => <span key={t}>{t}</span>)}</div>
                </div>
                <div className="admin-project__actions">
                  <button title="预览" onClick={() => preview(p)}><Eye size={16} /></button>
                  <button title="发布" onClick={() => quickStatus(p, 'published')}><Eye size={16} /></button>
                  <button title="隐藏" onClick={() => quickStatus(p, 'hidden')}><EyeOff size={16} /></button>
                  <button title="编辑" onClick={() => open(p)}><Pencil size={16} /></button>
                  <button title="删除" className="is-danger" onClick={() => setConfirm(p)}><Trash2 size={16} /></button>
                </div>
              </div>
            )
          })}
        </section>
      )}

      {form && (
        <Modal title={form.id ? '编辑项目' : '新增项目'} onClose={() => setForm(null)} wide
          footer={<>
            <button className="admin-btn admin-btn--ghost" onClick={() => setForm(null)}>取消</button>
            {form.id && <button className="admin-btn admin-btn--ghost" onClick={() => preview(form)}><Eye size={15} /> 预览</button>}
            <button className="admin-btn admin-btn--ghost" onClick={(e) => save(e, 'draft')} disabled={busy}><Save size={15} /> 保存草稿</button>
            <button className="admin-btn admin-btn--primary" onClick={(e) => save(e, 'published')} disabled={busy}>{busy ? <Loader2 className="admin-spin" size={16} /> : <Save size={16} />} 发布</button>
          </>}>
          <Field label="项目名称 *"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={120} required /></Field>
          <Field label="展示顺序"><input type="number" min={0} max={9999} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
          <Field label="项目描述" wide><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="简单介绍项目做了什么、用到了什么" maxLength={1000} /></Field>
          <Field label="项目详情（预留）" wide hint="为将来的项目详情页预留，当前前台不展示">
            <textarea rows={3} value={form.detail || ''} onChange={(e) => setForm({ ...form, detail: e.target.value })} placeholder="更详细的项目介绍（可选）" maxLength={8000} />
          </Field>
          <Field label={<><ImageIcon size={14} /> 封面图片</>} hint="可手动填地址，或从素材库选择">
            <input value={form.coverImage} onChange={(e) => setForm({ ...form, coverImage: e.target.value })} placeholder="/uploads/… 或 https://…" />
          </Field>
          {media.length > 0 && (
            <Field label="从素材库选择" wide>
              <select value="" onChange={(e) => { if (e.target.value) setForm({ ...form, coverImage: e.target.value }) }}>
                <option value="">— 选择一张已上传的图片 —</option>
                {media.map((m) => <option key={m.id} value={m.path}>{m.originalName}</option>)}
              </select>
            </Field>
          )}
          <Field label={<><LinkIcon size={14} /> 标签 / 技术栈</>}>
            <input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="用逗号分隔，如 React, Python" />
          </Field>
          <Field label="在线预览链接"><input type="url" value={form.demoUrl} onChange={(e) => setForm({ ...form, demoUrl: e.target.value })} placeholder="https://…" /></Field>
          <Field label="源码链接"><input type="url" value={form.githubUrl} onChange={(e) => setForm({ ...form, githubUrl: e.target.value })} placeholder="https://…" /></Field>
          <Field label="卡片配色">
            <select value={form.gradient} onChange={(e) => setForm({ ...form, gradient: e.target.value })}>
              {GRADIENTS.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </Field>
          <Field label="卡片图标">
            <select value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })}>
              {ICONS.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </Field>
          <div className="admin-form-hint-wide">
            当前状态：<strong>{STATUS_META[form.status]?.label || '草稿'}</strong>。点「保存草稿」前台不可见；点「发布」后前台才会展示；也可在列表里快速隐藏。
          </div>
          {formError && <div className="admin-alert" style={{ gridColumn: '1 / -1' }}>{formError}</div>}
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog title="确认删除这个项目？" message={`「${confirm.title}」将从数据库和前台移除，此操作无法撤销。`}
          onCancel={() => setConfirm(null)} onConfirm={doDelete} busy={busy} />
      )}
      <Toast toast={toast} />
    </>
  )
}
