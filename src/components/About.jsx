import { about as fallbackAbout, profile as fallbackProfile } from '../data/profile'
import { useApiData } from '../hooks/useApiData'
import AboutContent from './AboutContent'

export default function About() {
  // acceptNull：后端 hidden 时公开 API 明确返回 data:null，此时应隐藏整块 About，
  // 而不是回退到本地兜底内容（网络不可达时 payload 非 ok，仍保留兜底）。
  const { data: about } = useApiData('/api/about', fallbackAbout, undefined, true)
  const { data: profile } = useApiData('/api/profile', fallbackProfile)

  // about 为 null 表示公开数据被隐藏，前台不渲染 About 正文
  if (about === null) return null

  // 与草稿预览共用同一渲染结构，仅数据来源不同
  return <AboutContent about={about} profile={profile} />
}
