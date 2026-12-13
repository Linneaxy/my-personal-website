import { useEffect, useState } from 'react'

/** 网站公开配置；网络不可达时返回空配置，调用方各自兜底 */
export function useSiteSettings() {
  const [settings, setSettings] = useState({ basic: {}, socialLinks: [] })
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/settings/public', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.ok && payload.data) setSettings(payload.data)
      })
      .catch(() => { /* 静态快照离线打开时用调用方兜底 */ })
    return () => controller.abort()
  }, [])
  return settings
}

/**
 * 社交链接兼容：新配置有启用的链接就用新的，否则回退到个人资料的旧 socials。
 * 只返回填写了地址且启用的项。
 */
export function resolveSocialLinks(settings, profileSocials = []) {
  const configured = (settings.socialLinks || []).filter((item) => item.url && item.enabled !== false)
  if (configured.length) {
    return configured.map((item) => ({ label: item.label || '链接', icon: item.icon || 'Link2', url: item.url }))
  }
  return (profileSocials || []).filter((item) => item && item.url)
}
