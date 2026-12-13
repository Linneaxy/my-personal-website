import { useEffect, useState } from 'react'
import { Globe, Search, Share2, Link2, Image as ImageIcon, Plus, Trash2, Eye, Save, Loader2 } from 'lucide-react'
import { adminApi } from '../api'
import { Field, PageHead, Toast, Loading, ErrorBox } from '../ui'

const ICONS = [
  { value: 'GitBranch', label: 'GitHub / 代码' },
  { value: 'BookOpen', label: '博客 / 文章' },
  { value: 'Bird', label: 'Twitter / X' },
  { value: 'Mail', label: '邮箱' },
  { value: 'Globe', label: '网站' },
  { value: 'Link2', label: '其他链接' },
]

const TABS = [
  { key: 'basic', label: '基本设置', icon: Globe },
  { key: 'seo', label: 'SEO 设置', icon: Search },
  { key: 'share', label: '社交分享', icon: Share2 },
  { key: 'social', label: '社交链接', icon: Link2 },
]

const emptyForm = () => ({
  basic: { siteName: '', subtitle: '', logo: '', description: '', footerCopyright: '', icp: '', contactEmail: '' },
  seo: { title: '', description: '', keywords: '', ogTitle: '', ogDescription: '', ogImage: '', canonical: '' },
  share: { title: '', description: '', image: '' },
  socialLinks: [],
})

function ImagePicker({ value, onChange, media }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="admin-img-picker">
      <div className="admin-img-picker__row">
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="留空则使用默认值，或点击右侧从素材库选择" />
        <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => setOpen((v) => !v)}>
          <ImageIcon size={14} /> 素材库
        </button>
      </div>
      {value && <img className="admin-img-preview" src={value} alt="预览" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
      {open && (
        <div className="admin-picker-list">
          {media.length === 0 ? <p className="admin-picker-empty">素材库还没有图片，请先在「图片素材」上传。</p> : media.map((item) => (
            <button type="button" key={item.id} onClick={() => { onChange(item.path); setOpen(false) }}>
              <img src={item.path} alt="" />
              <span>{item.originalName || item.filename}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function WebsiteSettingsPage() {
  const [form, setForm] = useState(emptyForm())
  const [media, setMedia] = useState([])
  const [tab, setTab] = useState('basic')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState(null)

  useEffect(() => {
    Promise.all([adminApi.getSettings(), adminApi.listMedia()])
      .then(([settings, images]) => {
        setForm({
          basic: { ...emptyForm().basic, ...(settings.basic || {}) },
          seo: { ...emptyForm().seo, ...(settings.seo || {}) },
          share: { ...emptyForm().share, ...(settings.share || {}) },
          socialLinks: Array.isArray(settings.socialLinks) ? settings.socialLinks : [],
        })
        setMedia(images || [])
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  const setField = (group, key, value) => setForm((prev) => ({ ...prev, [group]: { ...prev[group], [key]: value } }))
  const setLink = (index, key, value) => setForm((prev) => ({
    ...prev,
    socialLinks: prev.socialLinks.map((item, i) => (i === index ? { ...item, [key]: value } : item)),
  }))
  const addLink = () => setForm((prev) => ({
    ...prev,
    socialLinks: [...prev.socialLinks, { label: '', icon: 'Link2', url: '', enabled: true }],
  }))
  const removeLink = (index) => setForm((prev) => ({
    ...prev, socialLinks: prev.socialLinks.filter((_, i) => i !== index),
  }))

  const save = async () => {
    setSaving(true)
    try {
      await adminApi.saveSettings(form)
      setToast({ type: 'success', message: '网站设置已保存，前台刷新后即可看到更新' })
    } catch (err) {
      setToast({ type: 'error', message: err.message })
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <><PageHead title="网站设置" description="管理网站名称、SEO 与社交分享配置。" /><Loading /></>
  if (error) return <><PageHead title="网站设置" description="管理网站名称、SEO 与社交分享配置。" /><ErrorBox message={error} /></>

  return (
    <>
      <PageHead title="网站设置" description="配置全局信息与 SEO，保存后前台刷新即生效。留空的字段会自动使用默认值。"
        action={
          <button className="admin-btn admin-btn--primary" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="admin-spin" size={16} /> : <Save size={16} />} 保存设置
          </button>
        } />

      <div className="admin-tabs">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} className={`admin-tab ${tab === key ? 'is-active' : ''}`} onClick={() => setTab(key)}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === 'basic' && (
        <div className="admin-form-card">
          <div className="admin-form">
            <Field label="网站名称"><input value={form.basic.siteName} onChange={(e) => setField('basic', 'siteName', e.target.value)} maxLength={80} /></Field>
            <Field label="网站副标题"><input value={form.basic.subtitle} onChange={(e) => setField('basic', 'subtitle', e.target.value)} maxLength={120} /></Field>
            <Field label="网站 Logo" wide hint="支持 http(s) 地址或素材库图片路径；留空则显示文字名称。">
              <ImagePicker value={form.basic.logo} onChange={(v) => setField('basic', 'logo', v)} media={media} />
            </Field>
            <Field label="网站描述" wide><textarea rows={3} value={form.basic.description} onChange={(e) => setField('basic', 'description', e.target.value)} maxLength={500} /></Field>
            <Field label="页脚版权文字"><input value={form.basic.footerCopyright} onChange={(e) => setField('basic', 'footerCopyright', e.target.value)} maxLength={200} placeholder="留空则显示默认版权" /></Field>
            <Field label="联系邮箱"><input value={form.basic.contactEmail} onChange={(e) => setField('basic', 'contactEmail', e.target.value)} maxLength={120} /></Field>
            <Field label="网站备案号" wide hint="可选，留空则前台不显示。"><input value={form.basic.icp} onChange={(e) => setField('basic', 'icp', e.target.value)} maxLength={100} /></Field>
          </div>
        </div>
      )}

      {tab === 'seo' && (
        <div className="admin-form-card">
          <div className="admin-form">
            <Field label="网页标题 Title" wide hint="浏览器标签页与搜索结果标题。"><input value={form.seo.title} onChange={(e) => setField('seo', 'title', e.target.value)} maxLength={200} /></Field>
            <Field label="网页描述 Description" wide><textarea rows={3} value={form.seo.description} onChange={(e) => setField('seo', 'description', e.target.value)} maxLength={500} /></Field>
            <Field label="关键词 Keywords" wide hint="可选，仅作为补充信息，不是搜索排名核心。"><input value={form.seo.keywords} onChange={(e) => setField('seo', 'keywords', e.target.value)} maxLength={500} /></Field>
            <Field label="OG 标题" wide hint="留空则沿用网页标题。"><input value={form.seo.ogTitle} onChange={(e) => setField('seo', 'ogTitle', e.target.value)} maxLength={200} /></Field>
            <Field label="OG 描述" wide hint="留空则沿用网页描述。"><textarea rows={2} value={form.seo.ogDescription} onChange={(e) => setField('seo', 'ogDescription', e.target.value)} maxLength={500} /></Field>
            <Field label="OG 预览图片" wide hint="分享链接时显示的图片，建议竖版或正方形。">
              <ImagePicker value={form.seo.ogImage} onChange={(v) => setField('seo', 'ogImage', v)} media={media} />
            </Field>
            <Field label="Canonical URL" wide hint="必须是完整 http(s) 地址。未配置时不会生成 canonical 标签。">
              <input type="url" value={form.seo.canonical} onChange={(e) => setField('seo', 'canonical', e.target.value)} placeholder="https://你的正式域名.com" />
            </Field>
          </div>
        </div>
      )}

      {tab === 'share' && (
        <div className="admin-form-card">
          <div className="admin-form">
            <Field label="分享标题" wide hint="留空则沿用 SEO / OG 标题。"><input value={form.share.title} onChange={(e) => setField('share', 'title', e.target.value)} maxLength={200} /></Field>
            <Field label="分享描述" wide><textarea rows={3} value={form.share.description} onChange={(e) => setField('share', 'description', e.target.value)} maxLength={500} /></Field>
            <Field label="分享预览图片" wide>
              <ImagePicker value={form.share.image} onChange={(v) => setField('share', 'image', v)} media={media} />
            </Field>
          </div>
          <div className="admin-backup-warning" role="note">
            <Eye size={18} />
            <div><strong>分享效果说明</strong><p>这些信息会由服务器写入网页 HTML 的 Open Graph / Twitter Card 标签。微信、X 等平台抓取时无需执行 JS 即可读取；正式部署后可用各平台的调试工具验证。</p></div>
          </div>
        </div>
      )}

      {tab === 'social' && (
        <div className="admin-form-card">
          <div className="admin-social-head">
            <span>社交链接（只显示已启用且填写了地址的项）</span>
            <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={addLink}><Plus size={14} /> 添加链接</button>
          </div>
          {form.socialLinks.length === 0 ? (
            <div className="admin-empty">还没有配置社交链接。留空时前台会兼容使用个人资料里已有的链接。</div>
          ) : (
            <div className="admin-social-list">
              {form.socialLinks.map((item, index) => (
                <div className="admin-social-row" key={index}>
                  <input value={item.label} onChange={(e) => setLink(index, 'label', e.target.value)} placeholder="名称，如 GitHub" maxLength={40} />
                  <select value={item.icon} onChange={(e) => setLink(index, 'icon', e.target.value)}>
                    {ICONS.map((icon) => <option key={icon.value} value={icon.value}>{icon.label}</option>)}
                  </select>
                  <input value={item.url} onChange={(e) => setLink(index, 'url', e.target.value)} placeholder="https://… 或 mailto:" />
                  <label className="admin-social-enabled">
                    <input type="checkbox" checked={item.enabled !== false} onChange={(e) => setLink(index, 'enabled', e.target.checked)} /> 显示
                  </label>
                  <button type="button" className="admin-icon-btn" onClick={() => removeLink(index)} aria-label="删除"><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Toast toast={toast} />
    </>
  )
}
