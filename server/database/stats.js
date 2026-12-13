/** 后台概览统计 */
import db from './index.js'

export function getStats() {
  const count = (table, where = '') => db.prepare(`SELECT COUNT(*) AS n FROM ${table} ${where}`).get().n
  return {
    projects: count('projects'),
    publicProjects: count('projects', 'WHERE is_public = 1'),
    hiddenProjects: count('projects', 'WHERE is_public = 0'),
    skills: count('skills'),
    categories: count('skills_categories'),
    experiences: count('experiences'),
    messages: count('messages'),
    unreadMessages: count('messages', 'WHERE is_read = 0'),
    media: count('media'),
  }
}
