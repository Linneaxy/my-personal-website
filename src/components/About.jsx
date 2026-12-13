import { useState } from 'react'
import { about as fallbackAbout, profile as fallbackProfile } from '../data/profile'
import { aboutDecor } from '../data/decor'
import { useApiData } from '../hooks/useApiData'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

export default function About() {
  const { data: about } = useApiData('/api/about', fallbackAbout)
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  const [imageOk, setImageOk] = useState(true)
  const paragraphs = about.paragraphs ?? []
  const highlights = about.highlights ?? []
  const hasImage = Boolean(aboutDecor?.path) && imageOk

  return (
    <section className="section section--about" id="about">
      <div className="container">
        <SectionHeading eyebrow={about.eyebrow} title={about.title} />

        <div className={`about__grid${hasImage ? '' : ' about__grid--wide'}`}>
          <Reveal className="about__text">
            {paragraphs[0] && <p className="about__lead">{paragraphs[0]}</p>}
            {paragraphs.slice(1).map((paragraph, index) => (
              <div className="about__paragraphs" key={index}>
                <p>{paragraph}</p>
              </div>
            ))}
            <div className="about__notes">
              {highlights.map((item) => (
                <div className="about__note" key={item.title}>
                  <strong>{item.title}</strong>
                  <span>{item.desc}</span>
                </div>
              ))}
            </div>
            <div className="about__facts">
              <span><strong>现居</strong> {profile.location}</span>
              <span><strong>状态</strong> {profile.availability}</span>
            </div>
          </Reveal>

          {hasImage && (
            <Reveal className="about__visual" delay={120}>
              <div className="about__media">
                <img
                  className="about__img"
                  src={aboutDecor.path}
                  alt={aboutDecor.alt}
                  loading="lazy"
                  onError={() => setImageOk(false)}
                />
              </div>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  )
}
