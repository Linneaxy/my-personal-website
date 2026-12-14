import { profile as fallbackProfile } from '../data/profile'
import { normalizeAboutContent } from '../data/aboutContent'
import AnimatedLetters from './AnimatedLetters'
import WordsPullUpMultiStyle from './WordsPullUpMultiStyle'
import Reveal from './Reveal'

/**
 * About 正文的共享结构：正式发布页与管理员草稿预览页都渲染这里，
 * 保证两处使用完全相同的字段与顺序。footer 供预览页追加状态标签。
 * 所有 class 沿用现有样式，不改变视觉设计。
 */
export default function AboutContent({ about, profile = fallbackProfile, footer = null }) {
  const content = normalizeAboutContent(about, profile)
  const [firstParagraph, ...restParagraphs] = content.paragraphs

  return (
    <section className="section section--about" id="about">
      <div className="container">
        <div className="about__card">
          <span className="about__label">{content.eyebrow}</span>

          <h2 className="about__heading">
            <WordsPullUpMultiStyle segments={content.titleSegments} />
          </h2>

          {content.description && <p className="about__lead">{content.description}</p>}

          {firstParagraph && <AnimatedLetters text={firstParagraph} className="about__scroll-text" />}
          {restParagraphs.length > 0 && (
            <div className="about__paragraphs">
              {restParagraphs.map((text, index) => <p key={index}>{text}</p>)}
            </div>
          )}

          {content.highlights.length > 0 && (
            <div className="about__notes">
              {content.highlights.map((item, index) => (
                <div className="about__note" key={index}>
                  <strong>{item.title}</strong>
                  <span>{item.desc}</span>
                </div>
              ))}
            </div>
          )}

          <Reveal className="about__facts" delay={200}>
            <span><strong>现居</strong> {profile.location}</span>
            <span><strong>状态</strong> {profile.availability}</span>
          </Reveal>

          {footer}
        </div>
      </div>
    </section>
  )
}
