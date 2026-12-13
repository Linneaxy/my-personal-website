import { useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, Save, Loader2, ChevronDown, ChevronUp, GripVertical } from 'lucide-react'
import { adminApi } from '../api'
import { Modal, ConfirmDialog, Toast, PageHead, ErrorBox, Loading, Field, Empty } from '../ui'

const CAT_ICONS = ['LayoutGrid', 'Wrench', 'Database', 'Code2', 'Palette', 'Users', 'Cpu', 'Layers', 'Globe', 'Blocks']
const STATUSES = ['正在学习', '已掌握基础', '熟悉使用', '熟练运用']
const EMPTY_CAT = { name: '', icon: 'LayoutGrid', sortOrder: '10', isVisible: true }
const EMPTY_SKILL = { categoryId: '', name: '', icon: '', displayMode: 'percent', level: '60', status: '正在学习', sortOrder: '10', isVisible: true }

export default function SkillsPage() {
  const [cats, setCats] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [catForm, setCatForm] = useState(null)
  const [skillForm, setSkillForm] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState(null)
  const [collapsed, setCollapsed] = useState({})

  const load = () => {
    setLoading(true); setError('')
    adminApi.listAdminSkills().then(setCats).catch((err) => setError(err.message)).finally(() => setLoading(false))
  }
  useEffect(() => { adminApi.listAdminSkills().then(setCats).catch((err) => setError(err.message)).finally(() => setLoading(false)) }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const openCat = (cat) => { setFormError(''); setCatForm(cat ? { ...cat, sortOrder: String(cat.sortOrder) } : { ...EMPTY_CAT }) }
  const openSkill = (skill, categoryId) => {
    setFormError('')
    setSkillForm(skill
      ? { ...skill, level: String(skill.level ?? 60), sortOrder: String(skill.sortOrder), categoryId: String(skill.categoryId) }
      : { ...EMPTY_SKILL, categoryId: String(categoryId) })
  }

  const saveCat = async (e) => {
    e.preventDefault(); setBusy(true); setFormError('')
    const payload = { ...catForm, sortOrder: Number(catForm.sortOrder) || 0 }
    try {
      if (catForm.id) await adminApi.updateCategory(catForm.id, payload)
      else await adminApi.createCategory(payload)
      setToast({ type: 'success', message: catForm.id ? '分类已更新' : '分类已新增' })
      setCatForm(null); await load()
    } catch (err) { setFormError(err.message) } finally { setBusy(false) }
  }
  const saveSkill = async (e) => {
    e.preventDefault(); setBusy(true); setFormError('')
    const payload = {
      ...skillForm,
      categoryId: Number(skillForm.categoryId),
      level: skillForm.displayMode === 'percent' ? Number(skillForm.level) || 0 : null,
      sortOrder: Number(skillForm.sortOrder) || 0,
    }
    try {
      if (skillForm.id) await adminApi.updateSkill(skillForm.id, payload)
      else await adminApi.createSkill(payload)
      setToast({ type: 'success', message: skillForm.id ? '技能已更新，前台已同步' : '技能已新增，前台已同步' })
      setSkillForm(null); await load()
    } catch (err) { setFormError(err.message) } finally { setBusy(false) }
  }
  const doDelete = async () => {
    setBusy(true)
    try {
      if (confirm.type === 'cat') await adminApi.deleteCategory(confirm.id)
      else await adminApi.deleteSkill(confirm.id)
      setToast({ type: 'success', message: '已删除，前台已同步' })
      setConfirm(null); await load()
    } catch (err) { setToast({ type: 'error', message: err.message }); setConfirm(null) } finally { setBusy(false) }
  }

  if (error) return <><PageHead title="技能管理" description="管理技能分类与技能" /><ErrorBox message={error} onRetry={load} /></>

  return (
    <>
      <PageHead title="技能管理" description="按分类管理技能，支持进度条与文字状态两种展示模式。"
        action={<button className="admin-btn admin-btn--primary" onClick={() => openCat(null)}><Plus size={17} /> 新增分类</button>} />

      {loading ? <Loading text="正在加载技能…" /> : cats.length === 0 ? (
        <Empty>还没有技能分类，点「新增分类」开始添加。</Empty>
      ) : (
        <div className="admin-skill-groups">
          {cats.map((cat) => (
            <section className="admin-panel admin-skill-cat" key={cat.id}>
              <div className="admin-panel__head">
                <div className="admin-skill-cat__title">
                  <button className="admin-icon-btn admin-icon-btn--plain" onClick={() => setCollapsed((c) => ({ ...c, [cat.id]: !c[cat.id] }))} aria-label="折叠">
                    {collapsed[cat.id] ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                  </button>
                  <strong>{cat.name}</strong>
                  <span className="admin-tag is-hidden">{cat.items.length} 项</span>
                  {!cat.isVisible && <span className="admin-tag is-hidden">分类已隐藏</span>}
                </div>
                <div className="admin-row-actions">
                  <button className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => openSkill(null, cat.id)}><Plus size={14} /> 添加技能</button>
                  <button className="admin-icon-btn" title="编辑分类" onClick={() => openCat(cat)}><Pencil size={15} /></button>
                  <button className="admin-icon-btn" title="删除分类" onClick={() => setConfirm({ type: 'cat', id: cat.id, name: cat.name })}><Trash2 size={15} /></button>
                </div>
              </div>
              {!collapsed[cat.id] && (
                <div className="admin-skill-list">
                  {cat.items.map((s) => (
                    <div className="admin-skill-item" key={s.id}>
                      <GripVertical size={14} className="admin-grip" />
                      <div className="admin-skill-item__body">
                        <strong>{s.name}</strong>
                        <span className="admin-tag is-public">
                          {s.displayMode === 'status' ? s.status : `${s.level}%`}
                        </span>
                        {!s.isVisible && <span className="admin-tag is-hidden">已隐藏</span>}
                      </div>
                      <div className="admin-row-actions">
                        <button className="admin-icon-btn" title="编辑" onClick={() => openSkill(s, cat.id)}><Pencil size={15} /></button>
                        <button className="admin-icon-btn" title="删除" onClick={() => setConfirm({ type: 'skill', id: s.id, name: s.name })}><Trash2 size={15} /></button>
                      </div>
                    </div>
                  ))}
                  {!cat.items.length && <p className="admin-hint" style={{ padding: '16px 22px' }}>这个分类下还没有技能。</p>}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {catForm && (
        <Modal title={catForm.id ? '编辑分类' : '新增分类'} onClose={() => setCatForm(null)}
          footer={<>
            <button className="admin-btn admin-btn--ghost" onClick={() => setCatForm(null)}>取消</button>
            <button className="admin-btn admin-btn--primary" onClick={saveCat} disabled={busy}>{busy ? <Loader2 className="admin-spin" size={16} /> : <Save size={16} />} 保存</button>
          </>}>
          <Field label="分类名称 *"><input value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} maxLength={60} required /></Field>
          <Field label="图标">
            <select value={catForm.icon} onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}>
              {CAT_ICONS.map((ic) => <option key={ic} value={ic}>{ic}</option>)}
            </select>
          </Field>
          <Field label="展示顺序"><input type="number" min={0} max={9999} value={catForm.sortOrder} onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })} /></Field>
          <label className="admin-check"><input type="checkbox" checked={catForm.isVisible} onChange={(e) => setCatForm({ ...catForm, isVisible: e.target.checked })} /><span>前台展示这个分类</span></label>
          {formError && <div className="admin-alert" style={{ gridColumn: '1 / -1' }}>{formError}</div>}
        </Modal>
      )}

      {skillForm && (
        <Modal title={skillForm.id ? '编辑技能' : '新增技能'} onClose={() => setSkillForm(null)}
          footer={<>
            <button className="admin-btn admin-btn--ghost" onClick={() => setSkillForm(null)}>取消</button>
            <button className="admin-btn admin-btn--primary" onClick={saveSkill} disabled={busy}>{busy ? <Loader2 className="admin-spin" size={16} /> : <Save size={16} />} 保存</button>
          </>}>
          <Field label="技能名称 *"><input value={skillForm.name} onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })} maxLength={60} required /></Field>
          <Field label="所属分类">
            <select value={skillForm.categoryId} onChange={(e) => setSkillForm({ ...skillForm, categoryId: e.target.value })}>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="展示模式">
            <select value={skillForm.displayMode} onChange={(e) => setSkillForm({ ...skillForm, displayMode: e.target.value })}>
              <option value="percent">百分比进度条</option>
              <option value="status">文字状态标签</option>
            </select>
          </Field>
          {skillForm.displayMode === 'percent' ? (
            <Field label={`熟练度：${skillForm.level}%`} wide>
              <input type="range" min={0} max={100} value={skillForm.level} onChange={(e) => setSkillForm({ ...skillForm, level: e.target.value })} />
            </Field>
          ) : (
            <Field label="学习状态" wide>
              <select value={skillForm.status} onChange={(e) => setSkillForm({ ...skillForm, status: e.target.value })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          )}
          <Field label="图标名（可选）"><input value={skillForm.icon} onChange={(e) => setSkillForm({ ...skillForm, icon: e.target.value })} placeholder="留空即可" maxLength={40} /></Field>
          <Field label="展示顺序"><input type="number" min={0} max={9999} value={skillForm.sortOrder} onChange={(e) => setSkillForm({ ...skillForm, sortOrder: e.target.value })} /></Field>
          <label className="admin-check"><input type="checkbox" checked={skillForm.isVisible} onChange={(e) => setSkillForm({ ...skillForm, isVisible: e.target.checked })} /><span>前台展示这个技能</span></label>
          {formError && <div className="admin-alert" style={{ gridColumn: '1 / -1' }}>{formError}</div>}
        </Modal>
      )}

      {confirm && (
        <ConfirmDialog
          title={`确认删除${confirm.type === 'cat' ? '分类' : '技能'}？`}
          message={confirm.type === 'cat'
            ? `「${confirm.name}」及其下所有技能都会被删除，此操作无法撤销。`
            : `「${confirm.name}」将被删除，前台同步移除。`}
          onCancel={() => setConfirm(null)} onConfirm={doDelete} busy={busy}
        />
      )}
      <Toast toast={toast} />
    </>
  )
}
