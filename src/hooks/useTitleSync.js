import { useEffect } from 'react'

/** 客户端标题同步：服务端 HTML 已直出 title，这里仅在设置加载后补齐 SPA 内的标题 */
export function useTitleSync(title) {
  useEffect(() => {
    if (title) document.title = title
  }, [title])
}
