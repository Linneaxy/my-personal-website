import { GitBranch, BookOpen, Bird, Mail, Globe, Link2 } from 'lucide-react'

const iconMap = { GitBranch, BookOpen, Bird, Mail, Globe }

/** 社交链接组：数据里存图标名，这里统一映射成图标组件 */
export default function SocialLinks({ items, className = '' }) {
  return (
    <div className={`social-links ${className}`.trim()}>
      {items.map(({ label, icon, url }) => {
        const Icon = iconMap[icon] ?? Link2
        const isMail = url.startsWith('mailto:')
        return (
          <a
            key={label}
            href={url}
            aria-label={label}
            title={label}
            {...(isMail ? {} : { target: '_blank', rel: 'noreferrer' })}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          </a>
        )
      })}
    </div>
  )
}
