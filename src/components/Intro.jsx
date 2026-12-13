import { useEffect, useState } from 'react'
import { profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'

const YEAR = new Date().getFullYear()

/** 开场动画：Logo 遮罩 → 上滑退出，退出后首页内容依次淡入 */
export default function Intro() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  const [phase, setPhase] = useState('enter') // enter -> exit -> done

  useEffect(() => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const originalOverflow = document.body.style.overflow
    document.body.classList.add('is-intro')
    document.body.style.overflow = 'hidden'

    const exitTimer = setTimeout(() => setPhase('exit'), reduceMotion ? 200 : 1700)
    const doneTimer = setTimeout(
      () => {
        setPhase('done')
        document.body.classList.remove('is-intro')
        document.body.style.overflow = originalOverflow
      },
      reduceMotion ? 320 : 2450,
    )

    return () => {
      clearTimeout(exitTimer)
      clearTimeout(doneTimer)
      document.body.classList.remove('is-intro')
      document.body.style.overflow = originalOverflow
    }
  }, [])

  if (phase === 'done') return null

  return (
    <div className={`intro intro--${phase}`} aria-hidden="true">
      <div className="intro__glow" />
      <div className="intro__inner">
        <div className="intro__mark">{profile.initials}</div>
        <div className="intro__name">{profile.name}</div>
        <div className="intro__bar"><span /></div>
        <div className="intro__caption">个人主页 · {YEAR}</div>
      </div>
    </div>
  )
}
