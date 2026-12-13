import { useReveal } from '../hooks/useReveal'

/**
 * 逐词上滑动画：把文本按空格拆成单词，每个词错开 0.08s 从下方滑入。
 * 用 IntersectionObserver 触发一次，尊重 prefers-reduced-motion（由 CSS 处理）。
 * showAsterisk 会在最后一个词后加一个绝对定位的上标星号。
 */
export default function WordsPullUp({ text, className = '', delay = 0, showAsterisk = false, asterisk = '*' }) {
  const [ref, visible] = useReveal()
  const words = String(text).split(' ').filter(Boolean)

  return (
    <span
      ref={ref}
      className={`words-pull ${visible ? 'is-visible' : ''} ${className}`.trim()}
      style={{ '--reveal-delay': `${delay}ms` }}
    >
      {words.map((word, index) => (
        <span className="words-pull__mask" key={`${word}-${index}`}>
          <span className="words-pull__word" style={{ '--word-delay': `${index * 80}ms` }}>
            {word}
            {showAsterisk && index === words.length - 1 && (
              <sup className="hero__asterisk" aria-hidden="true">{asterisk}</sup>
            )}
          </span>
          {index < words.length - 1 && <span className="words-pull__space" aria-hidden="true" />}
        </span>
      ))}
    </span>
  )
}
