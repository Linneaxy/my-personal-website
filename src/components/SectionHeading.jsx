import Reveal from './Reveal'

export default function SectionHeading({ eyebrow, title, description, align = 'left' }) {
  return (
    <Reveal className={`section-heading section-heading--${align}`}>
      <span className="eyebrow">
        <span className="eyebrow-line" aria-hidden="true" />
        {eyebrow}
      </span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </Reveal>
  )
}
