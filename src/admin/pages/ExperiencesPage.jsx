import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Save, Loader2, GripVertical } from 'lucide-react'
import { adminApi } from '../api'
import { Modal, ConfirmDialog, Toast, PageHead, ErrorBox, Loading, Field, Empty } from '../ui'

const EMPTY = { role: '', company: '', period: '', detail: '', tags: '', sortOrder: '10', isPublic: true }

export default function ExperiencesPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null)

  const load = () => {
    setLoading(true); setError('')
    adminApi.listAdminExperiences().then(setItems).catch((err) => setError(err.message)).finally(() => setLoading(false))
  }
  useEffect(() => { adminApi.listAdminExperiences().then(setItems).catch((err) => setError(err.message)).finally(() => setLoading(false)) }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const open = (item) => {
    setFormError('')
    setForm(item
      ? { ...item, tags: item.tags.join(', '), sortOrder: String(item.sortOrder) }
      : { ...EMPTY })
  }
  const save = async (e) => {
    e.preventDefault(); setBusy(true); setFormError('')
    const payload = {
      ...form,
      tags: form.tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean),
      sortOrder: Number(form.sortOrder) || 0,
    }
    try {
      if (form.id) await adminApi.updateExperience(form.id, payload)
      else await adminApi.createExperience(payload)
      setToast({ type: 'success', message: form.id ? '经历已更新，前台已同步' : '经历已新增，前台已同步' })
      setForm(null); await load()
    } catch (err) { setFormError(err.message) } finally { setBusy(false) }
  }
  const doDelete = async () => {
    setBusy(true)
    try {
      await adminApi.deleteExperience(confirm.id)
      setToast({ type: 'success', message: '经历已删除，前台已同步' })
      setConfirm(null); await load()
    } catch (err) { setToast({ type: 'error', message: err.message }); setConfirm(null) } finally { setBusy(false) }
  }

  if (error) return <><PageHead title="经历管理" description="管理教育与项目经历" /><ErrorBox message={error} onRetry={load} /></>

  return (
    <>
      <PageHead title="经历管理" description="管理教育背景、课程项目、比赛与实践经历。"
        action={<button className="admin-btn admin-btn--primary" onClick={() => open(null)}><Plus size={17} /> 新增经历</button>} />

      {loading ? <Loading text="正在加载经历…" /> : items.length === 0 ? <Empty>还没有经历，点「新增经历」开始添加。</Empty> : (
        <section className="admin-panel">
          <div className="admin-panel__head"><h2>经历列表</h2><span>按展示顺序排列</span></div>
          {items.map((item) => (
            <div className="admin-project" key={item.id}>
              <span className="admin-project__order"><GripVertical size={15} /> {item.sortOrder}</span>
              <div className="admin-project__body">
                <div className="admin-project__title">
                  {item.role}
                  <span className={`admin-tag ${item.isPublic ? 'is-public' : 'is-hidden'}`}>{item.isPublic ? '公开' : '隐藏'}</span>
                </div>
                <p>{item.company} · {item.period}</p>
                <p>{item.detail}</p>
                <div className="admin-project__meta">{item.tags.map((t) => <span key={t}>{t}</span>)}</div>
              </div>
              <div className="admin-project__actions">
                <button title="编辑" onClick={() => open(item)}><Pencil size={16} /></button>
                <button title="删除" className="is-danger" onClick={() => setConfirm(item)}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </section>
      )}

      {form && (
        <Modal title={form.id ? '编辑经历' : '新增经历'} onClose={() => setForm(null)}
          footer={<>
            <button className="admin-btn admin-btn--ghost" onClick={() => setForm(null)}>取消</button>
            <button className="admin-btn admin-btn--primary" onClick={save} disabled={busy}>{busy ? <Loader2 className="admin-spin" size={16} /> : <Save size={16} />} 保存</button>
          </>}>
          <Field label="经历标题 *" wide><input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} maxLength={200} required /></Field>
          <Field label="组织 / 学校"><input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} maxLength={200} /></Field>
          <Field label="起止时间"><input value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} maxLength={200} placeholder="如 2025 — 至今" /></Field>
          <Field label="经历描述" wide><textarea rows={4} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} maxLength={4000} /></Field>
          <Field label="标签" wide><input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="用逗号分隔，如 课程设计, 小组协作" /></Field>
          <Field label="展示顺序"><input type="number" min={0} max={9999} value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></Field>
          <label className="admin-check"><input type="checkbox" checked={form.isPublic} onChange={(e) => setForm({ ...form, isPublic: e.target.checked })} /><span>前台公开显示</span></label>
          {formError && <div className="admin-alert" style={{ gridColumn: '1 / -1' }}>{formError}</div>}
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog title="确认删除这段经历？" message={`「${confirm.role}」将被删除，前台同步移除。`}
          onCancel={() => setConfirm(null)} onConfirm={doDelete} busy={busy} />
      )}
      <Toast toast={toast} />
    </>
  )
}
