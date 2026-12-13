import { useReveal } from '../hooks/useReveal'

/**
 * 多段样式逐词上滑：接收 [{ text, className }] 段落，逐词拆分并保留每段样式。
 * 用于 About 的三段标题（普通体 / Instrument Serif 斜体 / 普通体）。
 */
export default function WordsPullUpMultiStyle({ segments = [], className = '' }) {
  const [ref, visible] = useReveal()

  // 先把所有段落拆成带样式的单词，保证全篇统一错开节奏
  const words = []
  segments.forEach((segment) => {
    String(segment.text ?? '')
      .split(' ')
      .filter(Boolean)
      .forEach((word) => words.push({ word, className: segment.className ?? '' }))
  })

  return (
    <span
      ref={ref}
      className={`words-pull ${visible ? 'is-visible' : ''} ${className}`.trim()}
    >
      {words.map(({ word, className: segClass }, index) => (
        <span className="words-pull__mask" key={`${word}-${index}`}>
          <span
            className={`words-pull__word ${segClass}`.trim()}
            style={{ '--word-delay': `${index * 80}ms` }}
          >
            {word}
          </span>
          {index < words.length - 1 && <span className="words-pull__space" aria-hidden="true" />}
        </span>
      ))}
    </span>
  )
}
