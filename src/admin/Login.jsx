import { useState } from 'react'
import { ArrowRight, LockKeyhole, UserRound, Sparkles } from 'lucide-react'
import { adminApi } from './api'

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = await adminApi.login(username, password)
      onLogin(data.username)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="admin-login">
      <div className="admin-login__card">
        <a className="admin-login__back" href="/">← 返回个人网站</a>
        <div className="admin-login__mark"><Sparkles size={26} /></div>
        <h1>欢迎回来</h1>
        <p>登录后台管理系统，管理网站内容</p>

        <form onSubmit={handleSubmit}>
          <label>
            <span>管理员账号</span>
            <div className="admin-input">
              <UserRound size={17} aria-hidden="true" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="请输入账号"
                autoComplete="username"
                required
              />
            </div>
          </label>
          <label>
            <span>密码</span>
            <div className="admin-input">
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="请输入密码"
                autoComplete="current-password"
                required
              />
            </div>
          </label>

          {error && <div className="admin-alert" role="alert">{error}</div>}

          <button className="admin-btn admin-btn--primary" type="submit" disabled={loading}>
            {loading ? '正在登录…' : '登录'}
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>
        <div className="admin-login__hint">仅限管理员访问 · 账号密码在项目 .env 中配置</div>
      </div>
    </div>
  )
}
