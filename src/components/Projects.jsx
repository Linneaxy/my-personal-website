import { ArrowUpRight, GitBranch, Blocks, PenTool, ChartNoAxesCombined, Camera } from 'lucide-react'
import { projects } from '../data/profile'
import Reveal from './Reveal'
import SectionHeading from './SectionHeading'

const iconMap = { Blocks, PenTool, ChartNoAxesCombined, Camera }

export default function Projects() {
  return (
    <section className="section section--projects" id="projects">
      <div className="container">
        <SectionHeading
          eyebrow="精选作品"
          title="一些值得分享的项目"
          description="从概念到上线，每个项目都是一次完整的思考与打磨。"
          align="center"
        />

        <div className="projects__grid">
          {projects.map((project, index) => {
            const Icon = iconMap[project.icon] ?? Blocks
            return (
              <Reveal className="project-card" key={project.title} delay={(index % 2) * 100}>
                <div className={`project-card__visual project-card__visual--${project.gradient}`}>
                  <span className="project-card__glow" aria-hidden="true" />
                  <Icon size={52} strokeWidth={1.1} className="project-card__icon" aria-hidden="true" />
                  <span className="project-card__index">0{index + 1}</span>
                  <a
                    className="project-card__preview"
                    href={project.demo}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`查看 ${project.title} 演示`}
                  >
                    <ArrowUpRight size={18} />
                  </a>
                </div>
                <div className="project-card__body">
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  <div className="project-card__tags">
                    {project.tags.map((tag) => <span key={tag}>{tag}</span>)}
                  </div>
                  <div className="project-card__links">
                    <a href={project.demo} target="_blank" rel="noreferrer">
                      在线预览 <ArrowUpRight size={15} aria-hidden="true" />
                    </a>
                    <a href={project.github} target="_blank" rel="noreferrer">
                      <GitBranch size={15} aria-hidden="true" /> 源码
                    </a>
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
