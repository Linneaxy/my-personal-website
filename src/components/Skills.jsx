import { skills as fallbackSkills } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

export default function Skills() {
  const { data: skills } = useApiData('/api/skills', fallbackSkills)
  return (
    <section className="section section--skills" id="skills">
      <div className="container">
        <SectionHeading
          eyebrow="技能栈"
          title="用合适的工具，做正确的事"
          description="技术只是手段，持续学习与灵活选型才是关键。"
        />

        <div className="skills__grid">
          {skills.map(({ category, items }, index) => (
            <Reveal className="skill-group" key={category} delay={index * 80}>
              <div className="skill-group__head">
                <h3>{category}</h3>
                <span className="skill-group__count">{items.length} 项</span>
              </div>
              <div className="skill-tags">
                {items.map((item) => {
                  const isStatus = item.displayMode === 'status'
                  return (
                    <span className="skill-tag" key={item.name}>
                      {isStatus && <i className="skill-tag__status" aria-hidden="true" />}
                      {item.name}
                      <small>{isStatus ? (item.status || '学习中') : `${item.level ?? 0}%`}</small>
                    </span>
                  )
                })}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
