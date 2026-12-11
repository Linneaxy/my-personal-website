import { LayoutGrid, Wrench, Database } from 'lucide-react'
import { skills } from '../data/profile'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

const iconMap = { LayoutGrid, Wrench, Database }

export default function Skills() {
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
                  {items.map(({ name, level }) => (
                    <div className="skill" key={name}>
                      <div className="skill__label">
                        <span>{name}</span>
                        <span className="skill__level">{level}%</span>
                      </div>
                      <div className="skill__track">
                        <div className="skill__bar" style={{ '--level': `${level}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
