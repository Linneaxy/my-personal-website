import { useEffect, useState } from 'react'

/**
 * 根据 API 响应决定采用的数据。抽成纯函数便于测试，hook 与其他调用者行为保持一致。
 * - 成功且 data 非空：采用 API 数据（可选 transform）
 * - 成功但 data 为 null：仅当 acceptNull 为 true 时采用 null（用于 About hidden），否则保留 fallback
 * - 失败或非 ok：保留 fallback
 */
export function resolveApiData(payload, fallback, transform, acceptNull = false) {
  if (!payload?.ok) return fallback
  if (payload.data != null) return transform ? transform(payload.data) : payload.data
  if (acceptNull) return null
  return fallback
}

/**
 * 从公开 API 取数的通用 hook，保留静态数据兜底。
 * - 网络不可达（如双击静态 HTML 打开）时静默使用 fallback
 * - 后端返回错误时通过 notice 提示
 * - transform 应为模块级稳定函数，避免重复请求
 * - acceptNull：仅对明确返回 data:null 的接口生效（About hidden），让 null 覆盖兜底
 * 返回 { data, loading, notice }
 */
export function useApiData(path, fallback, transform, acceptNull = false) {
  const [data, setData] = useState(fallback)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('api-error')
        const payload = await response.json()
        // 网络不可达时 payload 为 null，保留 fallback；明确 data:null 时按 acceptNull 决定
        setData(resolveApiData(payload, fallback, transform, acceptNull))
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        if (err.message === 'api-error') setNotice('内容加载失败，当前展示内置内容')
        // 网络不可达时静默使用兜底数据
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [path, fallback, transform, acceptNull])

  return { data, loading, notice }
}
