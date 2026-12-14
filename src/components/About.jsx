import { about as fallbackAbout, profile as fallbackProfile, resolveHeroTitle } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import AnimatedLetters from './AnimatedLetters'
import WordsPullUpMultiStyle from './WordsPullUpMultiStyle'
import Reveal from './Reveal'

export default function About() {
  // acceptNull：后端 hidden 时公开 API 明确返回 data:null，此时应隐藏整块 About，
  // 而不是回退到本地兜底内容（网络不可达时 payload 非 ok，仍保留兜底）。
  const { data: about } = useApiData('/api/about', fallbackAbout, undefined, true)
  const { data: profile } = useApiData('/api/profile', fallbackProfile)

  // about 为 null 表示公开数据被隐藏，前台不渲染 About 正文
  if (about === null) return null

  const paragraphs = about?.paragraphs ?? []
  const heroAccent = resolveHeroTitle(profile).accent || '在代码里持续成长'

  // 三段标题全部来自真实资料：姓名 / 真实身份定位 / 真实发展方向
  const segments = [
    { text: `我是 ${profile.name}，`, className: 'seg-normal' },
    { text: heroAccent, className: 'seg-serif' },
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
