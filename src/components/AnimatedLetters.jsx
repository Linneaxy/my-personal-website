import { useEffect, useRef, useState } from 'react'

/**
 * 滚动链接的字符揭示：整段文字逐字符包裹，随页面滚动从 opacity .2 渐变到 1。
 * 进度区间参考模板：从容器进入视口 80% 到 20%，每个字符按自身位置错开。
 */
export default function AnimatedLetters({ text, className = '' }) {
  const ref = useRef(null)
  const [progress, setProgress] = useState(0)
  const chars = String(text ?? '').split('')

  useEffect(() => {
    const node = ref.current
    if (!node) return undefined

    let frame = 0
    const update = () => {
      frame = 0
      const rect = node.getBoundingClientRect()
      const vh = window.innerHeight || 1
      // start：容器顶部到达视口 80%；end：到达视口 20%
      const start = vh * 0.8
      const end = vh * 0.2
      const raw = (start - rect.top) / (start - end)
      setProgress(Math.min(1, Math.max(0, raw)))
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [text])

  const total = Math.max(1, chars.length - 1)

  return (
    <p ref={ref} className={`animated-letters ${className}`.trim()}>
      {chars.map((char, index) => {
        const charProgress = index / total
        // 每个字符的渐显区间：[charProgress - 0.1, charProgress + 0.05]
        const from = Math.max(0, charProgress - 0.1)
        const to = Math.min(1, charProgress + 0.05)
        const span = Math.max(0.0001, to - from)
        const local = Math.min(1, Math.max(0, (progress - from) / span))
        const opacity = 0.2 + 0.8 * local
        return (
          <span className="char" style={{ opacity }} key={`${char}-${index}`}>
            {char === ' ' ? '\u00a0' : char}
          </span>
        )
      })}
    </p>
  )
}
