import { ArrowRight } from 'lucide-react'
import { profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import SocialLinks from './SocialLinks'
import Reveal from './Reveal'

const toHeroProfile = (data) => ({ ...data, heroTitle: [data.heroTitleTop, data.heroAccent] })

export default function Hero() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile, toHeroProfile)

  return (
    <section className="hero" id="home">
      <div className="container hero__inner">
        <div className="hero__copy">
          <Reveal>
            <p className="hero__eyebrow">{profile.availability}</p>
          </Reveal>

          <Reveal delay={60}>
            <h1 className="hero__title">
              <span className="hero__greeting">{profile.greeting}</span>
              <span className="hero__name">{profile.name}</span>
              <span className="hero__headline">
                {profile.heroTitle[0]}
                <br />
                {profile.heroTitle[1]}
              </span>
            </h1>
          </Reveal>

          <Reveal delay={120}>
            <p className="hero__desc">{profile.description}</p>
          </Reveal>

          <Reveal delay={180} className="hero__actions">
            <a className="hero__link" href="#about">
              关于我 <ArrowRight size={16} aria-hidden="true" />
            </a>
            <a className="hero__link" href="#projects">
              学习与探索 <ArrowRight size={16} aria-hidden="true" />
            </a>
            <a className="hero__link" href="#contact">
              联系我 <ArrowRight size={16} aria-hidden="true" />
            </a>
          </Reveal>

          <Reveal delay={240} className="hero__meta">
            <SocialLinks items={profile.socials} />
            <span className="hero__location">{profile.location}</span>
          </Reveal>
        </div>
      </div>

      <Reveal className="container hero__stats" delay={120}>
        {profile.stats.map((stat) => (
          <div className="stat" key={stat.label}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </div>
        ))}
      </Reveal>
    </section>
  )
}
