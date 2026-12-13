import { LayoutGrid, Wrench, Database } from 'lucide-react'
import { skills as fallbackSkills } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

const iconMap = { LayoutGrid, Wrench, Database }

export default function Skills() {
  const { data: skills } = useApiData('/api/skills', fallbackSkills)
  return (
    <section className="section section--skills" id="skills">
      <div className="container">
        <SectionHeading
          eyebrow="技能栈"
          title="用合适的工具，做正确的事"
          description="技术只是手段，持续学习与灵活选型才是关键。"
          align="center"
        />

        <div className="skills__grid">
          {skills.map(({ category, icon, items }, index) => {
            const Icon = iconMap[icon] ?? LayoutGrid
            return (
              <Reveal className="skill-card" key={category} delay={index * 100}>
                <div className="skill-card__head">
                  <span className="skill-card__icon"><Icon size={20} aria-hidden="true" /></span>
                  <h3>{category}</h3>
                  <span className="skill-card__count">{items.length} 项</span>
                </div>
                <div className="skill-card__list">
                  {items.map((item) => {
                    const isStatus = item.displayMode === 'status'
                    return (
                      <div className="skill" key={item.name}>
                        <div className="skill__label">
                          <span>{item.name}</span>
                          <span className={isStatus ? 'skill__status' : 'skill__level'}>
                            {isStatus ? (item.status || '学习中') : `${item.level ?? 0}%`}
                          </span>
                        </div>
                        {isStatus ? (
                          <div className="skill__status-track"><span className="skill__status-dot" /></div>
                        ) : (
                          <div className="skill__track">
                            <div className="skill__bar" style={{ '--level': `${item.level ?? 0}%` }} />
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
