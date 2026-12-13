import { useEffect, useState } from 'react'
import { Database, Images, RotateCcw, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react'
import { adminApi } from '../api'
import { ConfirmDialog, Toast, PageHead, ErrorBox, Loading, Empty } from '../ui'

const fmtDate = (iso) => { try { return new Date(iso).toLocaleString('zh-CN') } catch { return iso } }
const fmtSize = (n) => n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`

export default function SettingsPage() {
  const [backups, setBackups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [toast, setToast] = useState(null)
  const [actionError, setActionError] = useState('')

  const load = () => {
    setLoading(true); setError('')
    adminApi.listBackups()
      .then(setBackups)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }
  useEffect(() => {
    adminApi.listBackups()
      .then(setBackups)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 3600)
    return () => clearTimeout(timer)
  }, [toast])

  const doBackup = async (type) => {
    setBusy(type)
    try {
      const item = await adminApi.createBackup(type)
      setToast({ type: 'success', message: type === 'full' ? '完整备份已创建（数据库 + 全部图片）' : '数据库备份已创建' })
      setActionError('')
      await load()
      return item
    } catch (err) {
      setToast({ type: 'error', message: err.message })
      setActionError(err.message)
      return null
    } finally {
      setBusy('')
    }
  }

  const doRestore = async () => {
    setBusy('restore')
    try {
      await adminApi.restoreBackup(confirm.filename)
      setToast({ type: 'success', message: '恢复完成，数据库与图片已同步' })
      setActionError('')
      setConfirm(null)
      await load()
    } catch (err) {
      setToast({ type: 'error', message: err.message })
      setActionError(err.message)
      setConfirm(null)
    } finally {
      setBusy('')
    }
  }

  if (error) return <><PageHead title="系统设置" description="备份与恢复" /><ErrorBox message={error} onRetry={load} /></>

  return (
    <>
      <PageHead title="系统设置" description="数据库备份可单独创建；完整备份会同时保存全部上传图片。"
        action={
          <div className="admin-backup-actions">
            <button className="admin-btn admin-btn--primary" onClick={() => doBackup('db')} disabled={Boolean(busy)}>
              {busy === 'db' ? <Loader2 className="admin-spin" size={16} /> : <Database size={16} />} 数据库备份
            </button>
            <button className="admin-btn admin-btn--ghost" onClick={() => doBackup('full')} disabled={Boolean(busy)}>
              {busy === 'full' ? <Loader2 className="admin-spin" size={16} /> : <Images size={16} />} 完整备份
            </button>
          </div>
        } />

      {actionError && (
        <div className="admin-alert admin-backup-error" role="alert">
          操作失败：{actionError}
          <button onClick={() => setActionError('')}>知道了</button>
        </div>
      )}

      <div className="admin-panel">
        <div className="admin-panel__head"><h2><ShieldCheck size={18} /> 备份记录</h2><span>保存在服务器安全目录，最多保留 20 份</span></div>
        {loading ? <Loading text="正在读取备份列表…" /> : backups.length === 0 ? (
          <Empty>还没有备份，点上方按钮创建第一个快照。</Empty>
        ) : (
          <div className="admin-backup-list">
            {backups.map((item) => (
              <div className="admin-backup-row" key={item.filename}>
                <div>
                  <strong>
                    <span className={`admin-backup-tag admin-backup-tag--${item.type}`}>
                      {item.type === 'full' ? '完整备份' : '数据库备份'}
                    </span>
                    {item.filename}
                  </strong>
                  <span>
                    {fmtDate(item.createdAt)} · {fmtSize(item.size)}
                    {item.type === 'full' ? ` · ${item.files} 张图片` : ''}
                    {item.restoreStatus ? ` · 恢复状态：${item.restoreStatus === 'success' ? '成功' : '失败'}` : ''}
                  </span>
                </div>
                <button className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => setConfirm(item)} disabled={Boolean(busy)}>
                  <RotateCcw size={14} /> 恢复到此备份
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="admin-backup-warning" role="note">
        <AlertTriangle size={18} />
        <div>
          <strong>恢复属于高风险操作，请先看清影响范围</strong>
          <p>所选备份会完全覆盖当前数据库；完整备份还会替换整个上传图片目录。备份之后新增或修改的内容都会丢失。系统会先自动创建安全备份，任一步失败都会回滚，但建议在恢复前先手动创建一份当前状态的备份。</p>
        </div>
      </div>

      {confirm && (
        <ConfirmDialog
          title="确认恢复到此备份？"
          message={`「${confirm.filename}」${confirm.type === 'full' ? '中的数据库和全部图片' : '中的全部数据'}将覆盖当前内容。此操作不可直接撤销，恢复后新产生的内容会丢失；系统会自动创建安全备份，失败时自动回滚。确认你已经了解风险吗？`}
          onCancel={() => setConfirm(null)}
          onConfirm={doRestore}
          busy={busy === 'restore'}
        />
      )}
      <Toast toast={toast} />
    </>
  )
}
