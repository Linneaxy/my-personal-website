import { ArrowUp } from 'lucide-react'
import { navItems, profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import { useSiteSettings, resolveSocialLinks } from '../hooks/useSiteSettings'
import SocialLinks from './SocialLinks'

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  const settings = useSiteSettings()
  const { basic = {} } = settings
  const siteName = basic.siteName || profile.name
  const socials = resolveSocialLinks(settings, profile.socials)
  const copyright = basic.footerCopyright || `© ${CURRENT_YEAR} ${siteName}. 保留所有权利。`

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <a className="brand" href="#home">
            {basic.logo ? (
              <img className="brand__logo" src={basic.logo} alt={siteName} />
            ) : (
              <span className="brand__name">{siteName}</span>
            )}
          </a>
          <p>{basic.description || '用代码与设计，做有温度的产品。'}</p>
        </div>

        <nav className="footer__nav" aria-label="页脚导航">
          {navItems.map(({ label, href }) => (
            <a key={href} href={href}>{label}</a>
          ))}
        </nav>

        <SocialLinks items={socials} className="footer__socials" />
      </div>

      <div className="container footer__bottom">
        <span>{copyright}{basic.icp ? ` · ${basic.icp}` : ''}</span>
        <a href="#home" aria-label="返回顶部">
          返回顶部 <ArrowUp size={14} aria-hidden="true" />
        </a>
      </div>
    </footer>
  )
}
