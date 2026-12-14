import { ArrowRight } from 'lucide-react'
import { profile as fallbackProfile, resolveHeroTitle } from '../data/profile'
import { heroMedia } from '../data/decor'
import { useApiData } from '../hooks/useApiData'
import { useSiteSettings, resolveSocialLinks } from '../hooks/useSiteSettings'
import SocialLinks from './SocialLinks'
import WordsPullUp from './WordsPullUp'
import Reveal from './Reveal'

export default function Hero() {
  const { data: profile } = useApiData('/api/profile', fallbackProfile)
  const settings = useSiteSettings()
  const socials = resolveSocialLinks(settings, profile.socials)
  const heroTitle = resolveHeroTitle(profile)

  return (
    <section className="hero" id="home">
      <div className="hero__frame">
        {/* 背景：优先本地装饰图；可在 decor.js 配置自有视频后自动切换 */}
        <div className="hero__bg" aria-hidden="true">
          {heroMedia.video ? (
            <video
              className="hero__video"
              src={heroMedia.video}
              poster={heroMedia.image}
              autoPlay
              loop
              muted
              playsInline
            />
          ) : (
            <img className="hero__img" src={heroMedia.image} alt="" />
          )}
        </div>
        <div className="noise-overlay hero__noise" aria-hidden="true" />
        <div className="hero__gradient" aria-hidden="true" />

        <div className="hero__content">
          <div className="hero__grid">
            <div className="hero__copy">
              <Reveal>
                <p className="hero__eyebrow">{profile.greeting}</p>
              </Reveal>

              <h1 className="hero__title">
                <span className="hero__name-outer">
                  <WordsPullUp text={profile.name} showAsterisk delay={120} />
                </span>
              </h1>

              <Reveal delay={380}>
                <p className="hero__subtitle">
                  {heroTitle.top}{heroTitle.accent}
                </p>
              </Reveal>
            </div>

            <div className="hero__aside">
              <Reveal delay={500}>
                <p className="hero__desc">{profile.description}</p>
              </Reveal>

              <Reveal delay={700}>
                <a className="hero__cta" href="#about">
                  了解我
                  <span className="hero__cta-circle">
                    <ArrowRight size={17} aria-hidden="true" />
                  </span>
                </a>
              </Reveal>

              <Reveal delay={820} className="hero__meta">
                <SocialLinks items={socials} />
                <span className="hero__location">{profile.location}</span>
              </Reveal>
            </div>
          </div>

          <Reveal className="hero__stats" delay={900}>
            {(profile.stats ?? []).map((stat) => (
              <div className="stat" key={stat.label}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </div>
            ))}
          </Reveal>
        </div>
      </div>
    </section>
  )
}
