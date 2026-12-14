import { useEffect, useState } from 'react'
import { Menu, X, ArrowUpRight } from 'lucide-react'
import { navItems, profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import { useSiteSettings } from '../hooks/useSiteSettings'
import { parseNotesPath } from '../lib/notesRoute'
import { resolveNavHref } from '../lib/nav'

export default function Navbar() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  const { basic = {} } = useSiteSettings()
  const siteName = basic.siteName || profile.name
  const subtitle = basic.subtitle || profile.englishName
  const { pathname, protocol } = window.location
  const onNotesPage = Boolean(parseNotesPath(pathname))
  const navHref = (href) => resolveNavHref(href, pathname, protocol)
  const [active, setActive] = useState(onNotesPage ? '/notes' : '#home')
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    // 独立笔记页没有首页锚点，跳过滚动探测，避免 querySelector 收到非选择器字符串
    if (onNotesPage) return undefined
    const onScroll = () => {
      const probe = window.scrollY + 140
      let current = '#home'
      navItems.forEach(({ href }) => {
        if (!href.startsWith('#')) return
        const el = document.querySelector(href)
        if (el && el.offsetTop <= probe) current = href
      })
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [onNotesPage])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [menuOpen])

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <a className="brand" href={navHref('#home')} onClick={() => setMenuOpen(false)}>
          {basic.logo ? (
            <img className="brand__logo" src={basic.logo} alt={siteName} />
          ) : (
            <span className="brand__name">{siteName}</span>
          )}
          {subtitle && <span className="brand__sub">{subtitle}</span>}
        </a>

        <nav className={`nav ${menuOpen ? 'nav--open' : ''}`} aria-label="主导航">
          {navItems.map(({ label, href }) => (
            <a
              key={href}
              href={navHref(href)}
              className={active === href ? 'nav__link nav__link--active' : 'nav__link'}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </a>
          ))}
          <a className="btn btn--primary btn--sm nav__cta" href={navHref('#contact')} onClick={() => setMenuOpen(false)}>
            聊聊合作 <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </nav>

        <button
          className="nav__toggle"
          type="button"
          aria-label={menuOpen ? '关闭菜单' : '打开菜单'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </header>
  )
}
