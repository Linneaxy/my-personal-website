import { ArrowUp } from 'lucide-react'
import { navItems, profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import SocialLinks from './SocialLinks'

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <a className="brand" href="#home">
            <span className="brand__mark">{profile.initials}</span>
            <span className="brand__text">
              <strong>{profile.name}</strong>
              <small>{profile.englishName}</small>
            </span>
          </a>
          <p>用代码与设计，做有温度的产品。</p>
        </div>

        <nav className="footer__nav" aria-label="页脚导航">
          {navItems.map(({ label, href }) => (
            <a key={href} href={href}>{label}</a>
          ))}
        </nav>

        <SocialLinks items={profile.socials} className="footer__socials" />
      </div>

      <div className="container footer__bottom">
        <span>© {CURRENT_YEAR} {profile.name}. 保留所有权利。</span>
        <span>用 React + 一点热爱构建</span>
        <a href="#home" aria-label="返回顶部">
          返回顶部 <ArrowUp size={14} aria-hidden="true" />
        </a>
      </div>
    </footer>
  )
}
