import { BriefcaseBusiness } from 'lucide-react'
import { experience as fallbackExperience } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

export default function Experience() {
  const { data: experience } = useApiData('/api/experiences', fallbackExperience)
  return (
    <section className="section section--experience" id="experience">
      <div className="container">
        <SectionHeading
          eyebrow="工作经历"
          title="一路走来的脚印"
          description="每一段经历，都让我对「好产品」有了更具体的理解。"
        />

        <div className="timeline">
          {experience.map((item, index) => (
            <Reveal className="timeline__item" key={`${item.company}-${item.period}`} delay={index * 90}>
              <div className="timeline__marker" aria-hidden="true">
                <span><BriefcaseBusiness size={16} /></span>
              </div>
              <div className="timeline__content">
                <div className="timeline__top">
                  <div>
                    <h3>{item.role}</h3>
                    <span className="timeline__company">{item.company}</span>
                  </div>
                  <span className="timeline__period">{item.period}</span>
                </div>
                <p>{item.desc}</p>
                <div className="timeline__tags">
                  {item.tags.map((tag) => <span key={tag}>{tag}</span>)}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
