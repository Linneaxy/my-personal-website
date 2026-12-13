import { useEffect, useState } from 'react'
import { MessageSquare, Trash2, Mail, Check } from 'lucide-react'
import { adminApi } from '../api'
import { ConfirmDialog, Toast, PageHead, ErrorBox, Loading, Empty } from '../ui'

const fmt = (iso) => {
  try {
    const d = new Date(iso)
    return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
  } catch { return iso }
}

export default function MessagesPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [toast, setToast] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = () => {
    setLoading(true); setError('')
    adminApi.listMessages().then(setItems).catch((err) => setError(err.message)).finally(() => setLoading(false))
  }
  useEffect(() => { adminApi.listMessages().then(setItems).catch((err) => setError(err.message)).finally(() => setLoading(false)) }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const toggleRead = async (msg) => {
    try {
      await adminApi.markMessageRead(msg.id, !msg.isRead)
      setItems((prev) => prev.map((m) => m.id === msg.id ? { ...m, isRead: !m.isRead } : m))
      if (selected?.id === msg.id) setSelected({ ...selected, isRead: !selected.isRead })
    } catch (err) { setToast({ type: 'error', message: err.message }) }
  }
  const doDelete = async () => {
    setBusy(true)
    try {
      await adminApi.deleteMessage(confirm.id)
      setToast({ type: 'success', message: '留言已删除' })
      if (selected?.id === confirm.id) setSelected(null)
      setConfirm(null)
      await load()
    } catch (err) { setToast({ type: 'error', message: err.message }); setConfirm(null) } finally { setBusy(false) }
  }

  if (error) return <><PageHead title="留言管理" description="查看访客留言" /><ErrorBox message={error} onRetry={load} /></>

  const unread = items.filter((m) => !m.isRead).length

  return (
    <>
      <PageHead title="留言管理" description={`共 ${items.length} 条留言，${unread} 条未读。邮箱与内容不会在前台公开展示。`} />
      {loading ? <Loading text="正在加载留言…" /> : items.length === 0 ? <Empty>还没有访客留言。</Empty> : (
        <div className="admin-message-layout">
          <section className="admin-panel admin-message-list">
            <div className="admin-panel__head"><h2><MessageSquare size={18} /> 留言列表</h2><span>{items.length} 条</span></div>
            {items.map((msg) => (
              <button
                className={`admin-message-row ${selected?.id === msg.id ? 'is-selected' : ''} ${msg.isRead ? '' : 'is-unread'}`}
                key={msg.id}
                onClick={() => { setSelected(msg); if (!msg.isRead) toggleRead(msg) }}
              >
                <div className="admin-message-row__top">
                  <strong>{msg.name}</strong>
                  <span>{fmt(msg.createdAt)}</span>
                </div>
                <p>{msg.content}</p>
                {!msg.isRead && <span className="admin-tag is-hidden">未读</span>}
              </button>
            ))}
          </section>
          <section className="admin-panel admin-message-detail">
            <div className="admin-panel__head"><h2>留言详情</h2></div>
            {selected ? (
              <div className="admin-message-detail__body">
                <div className="admin-message-detail__meta">
                  <span><Mail size={14} /> {selected.email}</span>
                  <span>{fmt(selected.createdAt)}</span>
                </div>
                <h3>{selected.name}</h3>
                <p className="admin-message-detail__content">{selected.content}</p>
                <div className="admin-row-actions">
                  <button className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => toggleRead(selected)}>
                    <Check size={14} /> {selected.isRead ? '标记未读' : '标记已读'}
                  </button>
                  <button className="admin-btn admin-btn--ghost admin-btn--sm is-danger-text" onClick={() => setConfirm(selected)}>
                    <Trash2 size={14} /> 删除
                  </button>
                </div>
              </div>
            ) : <Empty>选择左侧留言查看详情</Empty>}
          </section>
        </div>
      )}
      {confirm && (
        <ConfirmDialog title="确认删除这条留言？" message={`来自「${confirm.name}」的留言将被永久删除。`}
          onCancel={() => setConfirm(null)} onConfirm={doDelete} busy={busy} />
      )}
      <Toast toast={toast} />
    </>
  )
}
