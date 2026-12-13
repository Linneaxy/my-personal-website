import { useEffect, useState } from 'react'

/**
 * 从公开 API 取数的通用 hook，保留静态数据兜底。
 * - 网络不可达（如双击静态 HTML 打开）时静默使用 fallback
 * - 后端返回错误时通过 notice 提示
 * - transform 应为模块级稳定函数，避免重复请求
 * 返回 { data, loading, notice }
 */
export function useApiData(path, fallback, transform) {
  const [data, setData] = useState(fallback)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetch(path, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('api-error')
        const payload = await response.json()
        if (payload?.ok && payload.data != null) {
          setData(transform ? transform(payload.data) : payload.data)
        }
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
  }, [path, transform])

  return { data, loading, notice }
}
