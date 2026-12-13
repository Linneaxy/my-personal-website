/**
 * 数据操作串行锁：备份/恢复与图片写操作必须互斥，
 * 避免备份期间 uploads 目录被上传、删除或替换，导致数据库记录与图片文件不一致。
 *
 * 适用范围：这是一个**单 Node.js 进程内**的 Promise 队列锁，只能串行化同一进程内的任务。
 * 若将来采用多实例/多进程部署（如 PM2 cluster、多个容器），此锁无法跨进程互斥，
 * 需要改用跨进程锁（文件锁或数据库锁）。当前个人网站为单进程部署，保持此简单实现即可。
 */
let tail = Promise.resolve()

export function withDataLock(task) {
  const result = tail.then(task, task)
  tail = result.then(() => {}, () => {})
  return result
}
