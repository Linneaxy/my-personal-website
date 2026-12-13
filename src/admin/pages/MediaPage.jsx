import { useEffect, useState } from 'react'
import { Upload, Trash2, Loader2, Check, Copy, Search } from 'lucide-react'
import { adminApi } from '../api'
import { ConfirmDialog, Toast, PageHead, ErrorBox, Loading, Empty } from '../ui'

const fmtSize = (n) => n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`
const fmtDate = (iso) => { try { return new Date(iso).toLocaleDateString('zh-CN') } catch { return iso } }

export default function MediaPage() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [toast, setToast] = useState(null)
  const [copied, setCopied] = useState('')
  const [query, setQuery] = useState('')

  const load = () => {
    setLoading(true); setError('')
    adminApi.listMedia().then(setItems).catch((err) => setError(err.message)).finally(() => setLoading(false))
  }
  useEffect(() => { adminApi.listMedia().then(setItems).catch((err) => setError(err.message)).finally(() => setLoading(false)) }, [])
  useEffect(() => {
    if (!toast) return undefined
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toast])

  const handleUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('image', file)
      const response = await fetch('/api/admin/media', { method: 'POST', credentials: 'same-origin', body: formData })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || '上传失败')
      setToast({ type: 'success', message: '图片已上传到素材库' })
      await load()
    } catch (err) { setToast({ type: 'error', message: err.message }) } finally { setUploading(false) }
  }

  const doDelete = async () => {
    try {
      await adminApi.deleteMedia(confirm.id)
      setToast({ type: 'success', message: '图片已删除' })
      setConfirm(null)
      await load()
    } catch (err) { setToast({ type: 'error', message: err.message }); setConfirm(null) }
  }

  const copyPath = async (path) => {
    try {
      await navigator.clipboard.writeText(path)
      setCopied(path)
      setTimeout(() => setCopied(''), 2000)
    } catch { setToast({ type: 'error', message: '复制失败，请手动复制' }) }
  }

  if (error) return <><PageHead title="图片素材" description="上传与管理图片" /><ErrorBox message={error} onRetry={load} /></>

  const keyword = query.trim().toLowerCase()
  const visible = keyword
    ? items.filter((item) => [item.originalName, item.filename, item.path].some((value) => String(value || '').toLowerCase().includes(keyword)))
    : items

  return (
    <>
      <PageHead title="图片素材" description="上传图片后可复制路径，在项目表单中用作封面。"
        action={
          <div className="admin-media-tools">
            <label className="admin-media-search">
              <Search size={15} />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索文件名或路径" aria-label="搜索图片" />
            </label>
            <label className="admin-btn admin-btn--primary admin-upload-btn">
              {uploading ? <Loader2 className="admin-spin" size={16} /> : <Upload size={16} />}
              {uploading ? '上传中…' : '上传图片'}
              <input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={handleUpload} hidden />
            </label>
          </div>
        } />
      <p className="admin-hint" style={{ marginBottom: 16 }}>支持 JPG、PNG、GIF、WebP，单张不超过 5MB。上传后会真实解码并记录宽高；文件安全存储，数据库只保存路径。</p>

      {loading ? <Loading text="正在加载素材…" /> : visible.length === 0 ? (
        <Empty>{keyword ? '没有匹配的图片，试试其他关键词。' : '素材库还是空的，点「上传图片」添加第一张。'}</Empty>
      ) : (
        <div className="admin-media-grid">
          {visible.map((item) => (
            <div className="admin-media-card" key={item.id}>
              <div className="admin-media-card__preview">
                <img src={item.path} alt={item.originalName} loading="lazy" />
              </div>
              <div className="admin-media-card__body">
                <strong title={item.originalName}>{item.originalName}</strong>
                <span>{item.width > 0 && item.height > 0 ? `${item.width}×${item.height} · ` : ''}{fmtSize(item.size)} · {fmtDate(item.createdAt)}</span>
                <div className="admin-media-card__actions">
                  <button className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => copyPath(item.path)}>
                    {copied === item.path ? <Check size={13} /> : <Copy size={13} />}
                    {copied === item.path ? '已复制' : '复制路径'}
                  </button>
                  <button className="admin-icon-btn" title="删除" onClick={() => setConfirm(item)}><Trash2 size={15} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {confirm && (
        <ConfirmDialog title="确认删除这张图片？"
          message={`「${confirm.originalName}」将被删除。如果它仍被项目封面或头像使用，删除会被阻止。`}
          onCancel={() => setConfirm(null)} onConfirm={doDelete} />
      )}
      <Toast toast={toast} />
    </>
  )
}
