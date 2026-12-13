/**
 * 数据操作串行锁：备份/恢复与图片写操作必须互斥，
 * 避免备份期间 uploads 目录被上传、删除或替换，导致数据库记录与图片文件不一致。
 */
let tail = Promise.resolve()

export function withDataLock(task) {
  const result = tail.then(task, task)
  tail = result.then(() => {}, () => {})
  return result
}
