import { useEffect, useState } from 'react'
import { ArrowUpRight, GitBranch, Blocks, PenTool, ChartNoAxesCombined, Camera } from 'lucide-react'
import { projects as fallbackProjects } from '../data/profile'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

const iconMap = { Blocks, PenTool, ChartNoAxesCombined, Camera }

export default function Projects() {
  const [projects, setProjects] = useState(fallbackProjects)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/projects', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('api-error')
        const payload = await response.json()
        if (payload?.ok && Array.isArray(payload.data)) {
          setProjects(payload.data)
        }
      })
      .catch((err) => {
        // 后端返回错误时明确提示；网络不可达（如直接打开静态 HTML）则静默用内置数据兜底
        if (err.message === 'api-error') setNotice('项目数据加载失败，当前展示内置内容')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [])

  return (
    <section className="section section--projects" id="projects">
      <div className="container">
        <SectionHeading
          eyebrow="精选作品"
          title="一些值得分享的项目"
          description="从概念到上线，每个项目都是一次完整的思考与打磨。"
          align="center"
        />

        {loading && <div className="projects__status">正在加载项目…</div>}
        {notice && <div className="projects__status projects__status--error">{notice}</div>}

        <div className="projects__grid">
          {projects.map((project, index) => {
            const Icon = iconMap[project.icon] ?? Blocks
            return (
              <Reveal className="project-card" key={project.id ?? project.title} delay={(index % 2) * 100}>
                <div className={`project-card__visual project-card__visual--${project.gradient}`}>
                  <span className="project-card__glow" aria-hidden="true" />
                  {project.coverImage ? (
                    <img className="project-card__cover" src={project.coverImage} alt="" />
                  ) : (
                    <Icon size={52} strokeWidth={1.1} className="project-card__icon" aria-hidden="true" />
                  )}
                  <span className="project-card__index">{String(index + 1).padStart(2, '0')}</span>
                  {project.demo && (
                    <a
                      className="project-card__preview"
                      href={project.demo}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`查看 ${project.title} 演示`}
                    >
                      <ArrowUpRight size={18} />
                    </a>
                  )}
                </div>
                <div className="project-card__body">
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <div className="project-card__tags">
                    {project.tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                  <div className="project-card__links">
                    {project.demo && (
                      <a href={project.demo} target="_blank" rel="noreferrer">
                        在线预览 <ArrowUpRight size={15} aria-hidden="true" />
                      </a>
                    )}
                    {project.github && (
                      <a href={project.github} target="_blank" rel="noreferrer">
                        <GitBranch size={15} aria-hidden="true" /> 源码
                      </a>
                    )}
                  </div>
                </div>
              </Reveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
