import { Code2, Palette, Users, Quote } from 'lucide-react'
import { about as fallbackAbout, profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

const iconMap = { Code2, Palette, Users }

export default function About() {
  const { data: about } = useApiData('/api/about', fallbackAbout)
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  return (
    <section className="section section--about" id="about">
      <div className="container">
        <SectionHeading
          eyebrow={about.eyebrow}
          title={about.title}
          description="一点点技术，一点点审美，以及对交付质量的坚持。"
        />

        <div className="about__grid">
          <Reveal className="about__text">
            {about.paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
            <div className="about__quote">
              <Quote size={22} aria-hidden="true" />
              <p>把复杂留给自己，把简单交给用户。</p>
            </div>
            <div className="about__facts">
              <span><strong>现居</strong> {profile.location}</span>
              <span><strong>经验</strong> {profile.years} 年前端开发</span>
              <span><strong>状态</strong> {profile.availability}</span>
            </div>
          </Reveal>

          <div className="about__cards">
            {about.highlights.map(({ icon, title, desc }, index) => {
              const Icon = iconMap[icon] ?? Code2
              return (
                <Reveal className="about-card" key={title} delay={index * 100}>
                  <span className="about-card__icon"><Icon size={20} aria-hidden="true" /></span>
                  <div>
                    <h3>{title}</h3>
                    <p>{desc}</p>
                  </div>
                </Reveal>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
