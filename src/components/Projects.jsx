import { useEffect, useState } from 'react'
import { ArrowUpRight, GitBranch, X } from 'lucide-react'
import { projects as fallbackProjects, skills as fallbackSkills } from '../data/profile'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

export default function Projects() {
  const [projects, setProjects] = useState(fallbackProjects)
  const [skillGroups, setSkillGroups] = useState(fallbackSkills)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    // 项目与学习方向都来自同一套公开 API，后台改数据库前台自动同步
    Promise.all([
      fetch('/api/projects', { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/skills', { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([projectPayload, skillPayload]) => {
        if (projectPayload?.ok && Array.isArray(projectPayload.data)) setProjects(projectPayload.data)
        if (skillPayload?.ok && Array.isArray(skillPayload.data)) setSkillGroups(skillPayload.data)
      })
      .catch(() => {
        // 网络不可达（如直接打开静态 HTML）时静默使用内置真实兜底数据
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!loading) return undefined
    const timer = setTimeout(() => setLoading(false), 1200)
    return () => clearTimeout(timer)
  }, [loading])

  const [active, setActive] = useState(null)
  useEffect(() => {
    if (!active) return undefined
    const onKey = (event) => { if (event.key === 'Escape') setActive(null) }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [active])

  // 只有数据库中确实存在的公开项目才进入项目墙；否则展示学习探索
  const hasProjects = Array.isArray(projects) && projects.length > 0

  if (!hasProjects) {
    return (
      <section className="section section--projects" id="projects">
        <div className="container">
          <SectionHeading
            eyebrow="学习与探索"
            title="Learning & Exploration"
            description="目前还在学习积累阶段，暂时没有正式发布的项目。这里记录我正在系统学习和探索的技术方向。"
          />
          <div className="explore__list">
            {(skillGroups ?? []).map((group) => (
              <Reveal className="explore__row" key={group.category ?? group.name}>
                <div className="explore__head">
                  <h3>{group.category ?? group.name}</h3>
                  <span className="explore__count">{(group.items ?? []).length} 个方向</span>
                </div>
                <div className="explore__tags">
                  {(group.items ?? []).map((item) => (
                    <span className="explore__tag" key={item.name}>
                      {item.name}
                      {item.status ? <small>{item.status}</small> : null}
                    </span>
                  ))}
                </div>
              </Reveal>
            ))}
          </div>
          <p className="explore__note">以上方向来自资料库中的真实技能记录，会随后台更新自动同步。</p>
        </div>
      </section>
    )
  }

  return (
    <section className="section section--projects" id="projects">
      <div className="container">
        <SectionHeading
          eyebrow="项目作品"
          title="Projects"
          description="以下项目来自资料库，仅在后台设置为公开后展示。"
          align="center"
        />

        {loading && <div className="projects__status">正在加载项目…</div>}

        <div className="projects__grid">
          {projects.map((project, index) => (
            <Reveal key={project.id ?? project.title} delay={(index % 3) * 80}>
              <button
                type="button"
                className="project-tile"
                onClick={() => setActive(project)}
                aria-label={`查看项目 ${project.title} 详情`}
              >
                {project.coverImage ? (
                  <img className="project-tile__img" src={project.coverImage} alt="" loading="lazy" />
                ) : (
                  <span className="project-tile__placeholder">
                    <strong>{project.title}</strong>
                    <span>项目详情</span>
                  </span>
                )}
                <span className="project-tile__index">{String(index + 1).padStart(2, '0')}</span>
                <span className="project-tile__overlay">
                  <strong>{project.title}</strong>
                  <span>查看详情</span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      </div>

      {active && (
        <div className="modal-overlay" onClick={() => setActive(null)} role="presentation">
          <div className="modal" role="dialog" aria-modal="true" aria-label={active.title} onClick={(e) => e.stopPropagation()}>
            <button className="modal__close" type="button" onClick={() => setActive(null)} aria-label="关闭详情">
              <X size={18} />
            </button>
            <div className="project-detail__media">
              {active.coverImage ? (
                <img className="project-detail__img" src={active.coverImage} alt={active.title} />
              ) : (
                <span className="project-detail__placeholder">项目封面待上传</span>
              )}
            </div>
            <h3 className="project-detail__title">{active.title}</h3>
            <p className="project-detail__desc">{active.description}</p>
            {active.tags?.length > 0 && (
              <div className="project-detail__tags">
                {active.tags.map((tag) => <span key={tag}>{tag}</span>)}
              </div>
            )}
            <div className="project-detail__links">
              {active.demo && (
                <a href={active.demo} target="_blank" rel="noreferrer">
                  在线演示 <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
              {active.github && (
                <a href={active.github} target="_blank" rel="noreferrer">
                  <GitBranch size={15} aria-hidden="true" /> GitHub
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
