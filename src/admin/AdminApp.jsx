import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { adminApi } from './api'
import Login from './Login'
import Dashboard from './Dashboard'
import './admin.css'

export default function AdminApp() {
  const [state, setState] = useState({ loading: true, authenticated: false, username: '' })

  useEffect(() => {
    document.body.classList.add('admin-body')
    adminApi.me()
      .then((data) => setState({
        loading: false,
        authenticated: Boolean(data.authenticated),
        username: data.username || '',
      }))
      .catch(() => setState({ loading: false, authenticated: false, username: '' }))
    return () => document.body.classList.remove('admin-body')
  }, [])

  if (state.loading) {
    return <div className="admin-boot"><Loader2 className="admin-spin" size={28} /> 正在加载后台…</div>
  }

  if (!state.authenticated) {
    return <Login onLogin={(username) => setState({ loading: false, authenticated: true, username })} />
  }

  return (
    <Dashboard
      username={state.username}
      onLogout={() => setState({ loading: false, authenticated: false, username: '' })}
    />
  )
}
