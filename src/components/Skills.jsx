import { Check, ArrowRight, LayoutGrid, Code2, Database } from 'lucide-react'
import { skills as fallbackSkills } from '../data/profile'
import { decorImages } from '../data/decor'
import { useApiData } from '../hooks/useApiData'
import { useReveal } from '../hooks/useReveal'
import WordsPullUpMultiStyle from './WordsPullUpMultiStyle'

const categoryIcons = [Code2, LayoutGrid, Database]

/** 单张卡片：进入视口后 scale+fade 入场，错开 0.15s */
function FeatureCard({ children, index, media = false }) {
  const [ref, visible] = useReveal()
  return (
    <article
      ref={ref}
      className={`feature-card${media ? ' feature-card--media' : ''}${visible ? ' is-visible' : ''}`}
      style={{ '--card-delay': `${index * 150}ms` }}
    >
      {children}
    </article>
  )
}

export default function Skills() {
  const { data: skills } = useApiData('/api/skills', fallbackSkills)
  const groups = skills ?? []

  return (
    <section className="section section--skills" id="skills">
      <div className="bg-noise features__noise" aria-hidden="true" />
      <div className="container features__inner">
        <div className="features__head">
          <h2>
            <WordsPullUpMultiStyle
              className="features__lines"
              segments={[
                { text: '扎实基础，持续构建。', className: 'features__line features__line--cream' },
                { text: '把课堂所学，变成真实作品。', className: 'features__line features__line--muted' },
              ]}
            />
          </h2>
        </div>

        <div className="feature-grid">
          {/* 卡片 1：本地装饰图作视觉封面，不用失效视频，不冒充真实项目 */}
          <FeatureCard index={0} media>
            <div className="feature-card__media" aria-hidden="true">
              <img src={decorImages[1].path} alt="" loading="lazy" />
            </div>
            <p className="feature-card__media-text">你的创意画布。</p>
          </FeatureCard>

          {/* 其余卡片：来自数据库 / 兜底的真实技能分类，不编造功能 */}
          {groups.map((group, groupIndex) => {
            const Icon = categoryIcons[groupIndex % categoryIcons.length]
            const items = group.items ?? []
            return (
              <FeatureCard index={groupIndex + 1} key={group.category ?? groupIndex}>
                <span className="feature-card__num">{String(groupIndex + 1).padStart(2, '0')}</span>
                <Icon size={22} strokeWidth={1.4} aria-hidden="true" style={{ color: 'var(--primary)', marginTop: 14 }} />
                <h3 className="feature-card__title">{group.category}</h3>
                <ul className="feature-card__list">
                  {items.map((item) => (
                    <li key={item.name}>
                      <Check className="feature-card__check" size={15} strokeWidth={2} aria-hidden="true" />
                      <span>{item.name}</span>
                    </li>
                  ))}
                </ul>
                <a className="feature-card__link" href="#projects">
                  了解我的学习方向
                  <ArrowRight className="feature-card__arrow" size={15} aria-hidden="true" />
                </a>
              </FeatureCard>
            )
          })}
        </div>
      </div>
    </section>
  )
}
