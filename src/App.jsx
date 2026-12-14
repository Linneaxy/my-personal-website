import Navbar from './components/Navbar'
import Hero from './components/Hero'
import About from './components/About'
import Skills from './components/Skills'
import Projects from './components/Projects'
import Experience from './components/Experience'
import Contact from './components/Contact'
import NotesArchive from './components/NotesArchive'
import Footer from './components/Footer'
import { useSiteSettings } from './hooks/useSiteSettings'
import { useTitleSync } from './hooks/useTitleSync'

/** 页面按区块拆分为独立组件，内容与样式分别集中管理 */
export default function App() {
  const { seo = {} } = useSiteSettings()
  useTitleSync(seo.title)
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <About />
        <Skills />
        <Projects />
        <Experience />
        <Contact />
        <NotesArchive />
      </main>
      <Footer />
    </>
  )
}
