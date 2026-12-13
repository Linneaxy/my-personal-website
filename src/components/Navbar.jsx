import { useEffect, useState } from 'react'
import { Menu, X, ArrowUpRight } from 'lucide-react'
import { navItems, profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'

export default function Navbar() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState('#home')
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24)
      const probe = window.scrollY + 140
      let current = '#home'
      navItems.forEach(({ href }) => {
        const el = document.querySelector(href)
        if (el && el.offsetTop <= probe) current = href
      })
      setActive(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  return (
    <header className={`navbar ${scrolled ? 'navbar--scrolled' : ''}`}>
      <div className="container navbar__inner">
        <a className="brand" href="#home" onClick={() => setMenuOpen(false)}>
          <span className="brand__mark">{profile.initials}</span>
          <span className="brand__text">
            <strong>{profile.name}</strong>
            <small>{profile.englishName}</small>
          </span>
        </a>

        <nav className={`nav ${menuOpen ? 'nav--open' : ''}`} aria-label="主导航">
          {navItems.map(({ label, href }) => (
            <a
              key={href}
              href={href}
              className={active === href ? 'nav__link nav__link--active' : 'nav__link'}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </a>
          ))}
          <a className="btn btn--sm btn--primary nav__cta" href="#contact" onClick={() => setMenuOpen(false)}>
            聊聊合作 <ArrowUpRight size={15} aria-hidden="true" />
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
