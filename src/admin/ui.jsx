/** 后台通用 UI：弹窗、二次确认、提示、表单字段、状态占位 */
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react'

export function Modal({ title, onClose, children, footer, wide = false }) {
  return (
    <div className="admin-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <form className={`admin-modal ${wide ? 'admin-modal--wide' : ''}`} onSubmit={(e) => e.preventDefault()}>
        <div className="admin-modal__head">
          <h2>{title}</h2>
          <button type="button" className="admin-icon-btn" onClick={onClose} aria-label="关闭"><X size={19} /></button>
        </div>
        <div className="admin-form">{children}</div>
        {footer && <div className="admin-modal__foot">{footer}</div>}
      </form>
    </div>
  )
}

export function ConfirmDialog({ title, message, onCancel, onConfirm, danger = true, busy = false }) {
  return (
    <div className="admin-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel() }}>
      <div className="admin-modal admin-modal--confirm">
        <div className="admin-confirm">
          <div className="admin-confirm__icon"><AlertTriangle size={25} /></div>
          <h2>{title}</h2>
          <p>{message}</p>
        </div>
        <div className="admin-modal__foot">
          <button className="admin-btn admin-btn--ghost" onClick={onCancel}>取消</button>
          <button className={`admin-btn ${danger ? 'admin-btn--danger' : 'admin-btn--primary'}`} onClick={onConfirm} disabled={busy}>
            {busy ? <Loader2 className="admin-spin" size={16} /> : null}
            {busy ? '处理中…' : '确认'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function Toast({ toast }) {
  if (!toast) return null
  return (
    <div className={`admin-toast ${toast.type}`} role="status">
      {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
      {toast.message}
    </div>
  )
}

export function Field({ label, wide = false, hint, children }) {
  return (
    <label className={wide ? 'is-wide' : ''}>
      <span>{label}</span>
      {children}
      {hint && <small className="admin-field-hint">{hint}</small>}
    </label>
  )
}

export function Loading({ text = '正在加载…' }) {
  return <div className="admin-empty"><Loader2 className="admin-spin" size={26} /> {text}</div>
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="admin-alert" role="alert">
      {message}
      {onRetry && <button onClick={onRetry}>重试</button>}
    </div>
  )
}

export function Empty({ children }) {
  return <div className="admin-empty">{children}</div>
}

export function PageHead({ title, description, action }) {
  return (
    <div className="admin-page-head">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  )
}
