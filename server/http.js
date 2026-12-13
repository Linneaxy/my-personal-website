/** 统一 API 响应与错误处理 */

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const ok = (res, data, extra = {}) =>
  res.status(200).json({ ok: true, data, ...extra })

export const created = (res, data) =>
  res.status(201).json({ ok: true, data })

export const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } })

export const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next)
