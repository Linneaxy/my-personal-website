import { ArrowRight, ArrowUpRight, MapPin, Sparkles, CircleCheck } from 'lucide-react'
import { profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import SocialLinks from './SocialLinks'
import Reveal from './Reveal'

const toHeroProfile = (data) => ({ ...data, heroTitle: [data.heroTitleTop, data.heroAccent] })

export default function Hero() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile, toHeroProfile)
  return (
    <section className="hero" id="home">
      <div className="hero__glow hero__glow--one" aria-hidden="true" />
      <div className="hero__glow hero__glow--two" aria-hidden="true" />
      <div className="container hero__inner">
        <div className="hero__copy">
          <Reveal className="availability" as="span">
            <span className="availability__dot" aria-hidden="true" />
            {profile.availability}
          </Reveal>

          <Reveal delay={80}>
            <h1 className="hero__title">
              <span className="hero__greeting">{profile.greeting}</span>
              <span className="hero__name">{profile.name}</span>
              <span className="hero__headline">
                {profile.heroTitle[0]}
                <br />
                <span className="gradient-text">{profile.heroTitle[1]}</span>
              </span>
            </h1>
          </Reveal>

          <Reveal delay={160}>
            <p className="hero__desc">{profile.description}</p>
          </Reveal>

          <Reveal delay={240} className="hero__actions">
            <a className="btn btn--primary" href="#projects">
              查看我的作品 <ArrowRight size={17} aria-hidden="true" />
            </a>
            <a className="btn btn--ghost" href="#contact">
              联系我 <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          </Reveal>

          <Reveal delay={320} className="hero__meta">
            <SocialLinks items={profile.socials} />
            <span className="hero__location">
              <MapPin size={15} aria-hidden="true" /> {profile.location}
            </span>
          </Reveal>
        </div>

        <Reveal delay={180} className="hero__visual" aria-hidden="true">
          <div className="portrait">
            <div className="portrait__ring" />
            <div className="portrait__ring portrait__ring--inner" />
            <div className="portrait__core">
              <span>{profile.initials}</span>
              <small>{profile.englishName}</small>
            </div>
            <div className="portrait__chip portrait__chip--top">
              <Sparkles size={15} /> Keep Learning
            </div>
            <div className="portrait__chip portrait__chip--right">
              <CircleCheck size={15} /> 计算机专业
            </div>
            <div className="portrait__chip portrait__chip--bottom">
              <MapPin size={15} /> 杭州
            </div>
          </div>
        </Reveal>
      </div>

      <Reveal className="container hero__stats" delay={120}>
        {profile.stats.map((stat) => (
          <div className="stat" key={stat.label}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </div>
        ))}
      </Reveal>

      <a className="hero__scroll" href="#about" aria-label="向下浏览">
        <span className="hero__scroll-line" />
        SCROLL DOWN
      </a>
    </section>
  )
}
