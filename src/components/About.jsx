import { about as fallbackAbout, profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import AnimatedLetters from './AnimatedLetters'
import WordsPullUpMultiStyle from './WordsPullUpMultiStyle'
import Reveal from './Reveal'

export default function About() {
  const { data: about } = useApiData('/api/about', fallbackAbout)
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  const paragraphs = about.paragraphs ?? []

  // 三段标题全部来自真实资料：姓名 / 真实身份定位 / 真实发展方向
  const segments = [
    { text: `我是 ${profile.name}，`, className: 'seg-normal' },
    { text: profile.heroTitle?.[1] ?? '在代码里持续成长', className: 'seg-serif' },
    { text: paragraphs[0] ? '在课堂内外，认真把学到的东西做成作品。' : '把课堂所学，做成真正能跑起来的作品。', className: 'seg-normal' },
  ]

  return (
    <section className="section section--about" id="about">
      <div className="container">
        <div className="about__card">
          <span className="about__label">{about.eyebrow ?? '关于我'}</span>

          <h2 className="about__heading">
            <WordsPullUpMultiStyle segments={segments} />
          </h2>

          {paragraphs[0] && <AnimatedLetters text={paragraphs[0]} className="about__scroll-text" />}

          <Reveal className="about__facts" delay={200}>
            <span><strong>现居</strong> {profile.location}</span>
            <span><strong>状态</strong> {profile.availability}</span>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
