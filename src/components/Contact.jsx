import { useState } from 'react'
import { Mail, MapPin, Send, Copy, Check, CircleCheck } from 'lucide-react'
import { profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import { useSiteSettings, resolveSocialLinks } from '../hooks/useSiteSettings'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'
import SocialLinks from './SocialLinks'

export default function Contact() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  const settings = useSiteSettings()
  const socials = resolveSocialLinks(settings, profile.socials)
  const [copied, setCopied] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', message: '', website: '' })
  const [status, setStatus] = useState('idle') // idle | sending | success | error
  const [hint, setHint] = useState('')

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(profile.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.location.href = `mailto:${profile.email}`
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setStatus('sending')
    setHint('')
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name, email: form.email, content: form.message, website: form.website }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload?.ok) throw new Error(payload?.error?.message || '提交失败')
      setStatus('success')
      setHint('留言已发送，我会尽快回复你。')
      setForm({ name: '', email: '', message: '', website: '' })
    } catch (err) {
      setStatus('error')
      setHint(err.message === 'Failed to fetch' ? '当前无法连接服务器，请稍后重试或直接发邮件给我。' : `提交失败：${err.message}`)
    }
  }

  return (
    <section className="section section--contact" id="contact">
      <div className="container">
        <SectionHeading
          eyebrow="联系我"
          title="聊聊你的下一个想法"
          description="无论是项目合作、技术交流，还是简单打个招呼，都欢迎来信。"
          align="center"
        />

        <div className="contact__grid">
          <Reveal className="contact__info">
            <h3>很高兴认识你</h3>
            <p>
              我通常会在 24 小时内回复。如果你有具体的需求，提前告诉我背景与目标，
              能让我们的第一次沟通更高效。
            </p>

            <div className="contact__detail">
              <span className="contact__detail-icon"><Mail size={19} aria-hidden="true" /></span>
              <div>
                <small>邮箱</small>
                <strong>{profile.email}</strong>
              </div>
              <button className="copy-btn" type="button" onClick={copyEmail} aria-label="复制邮箱地址">
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? '已复制' : '复制'}
              </button>
            </div>

            <div className="contact__detail">
              <span className="contact__detail-icon"><MapPin size={19} aria-hidden="true" /></span>
              <div>
                <small>所在地</small>
                <strong>{profile.location}</strong>
              </div>
            </div>

            <div className="contact__detail">
              <span className="contact__detail-icon"><CircleCheck size={19} aria-hidden="true" /></span>
              <div>
                <small>当前状态</small>
                <strong>{profile.availability}</strong>
              </div>
            </div>

            <SocialLinks items={socials} className="contact__socials" />
          </Reveal>

          <Reveal className="contact__form-wrap" delay={120}>
            <form className="contact__form" onSubmit={handleSubmit}>
              <div className="form-row">
                <label>
                  <span>你的名字</span>
                  <input
                    type="text"
                    required
                    placeholder="怎么称呼你？"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </label>
                <label>
                  <span>邮箱地址</span>
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </label>
              </div>
              <label>
                <span>想聊些什么？</span>
                <textarea
                  required
                  rows={5}
                  placeholder="简单描述一下你的项目或想法…"
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                />
              </label>
              {/* 蜜罐字段：对真人隐藏，机器人常会填写 */}
              <label className="contact__honeypot" aria-hidden="true">
                <span>请留空</span>
                <input type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
              </label>
              <button className="btn btn--primary btn--block" type="submit" disabled={status === 'sending'}>
                {status === 'sending' ? '发送中…' : '发送消息'} <Send size={16} aria-hidden="true" />
              </button>
              {hint && <p className={`form-note ${status === 'error' ? 'form-note--error' : status === 'success' ? 'form-note--success' : ''}`}>{hint}</p>}
              {!hint && <p className="form-note">留言会直接发送到我的后台，我会在 24 小时内回复。</p>}
            </form>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
