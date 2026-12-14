import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AdminApp from './admin/AdminApp.jsx'
import PreviewApp from './PreviewApp.jsx'
import NotesPage from './pages/NotesPage.jsx'
import NoteDetailPage from './pages/NoteDetailPage.jsx'
import { parseNotesPath } from './lib/notesRoute.js'

// 轻量路由：/admin 走独立后台，/preview 走草稿预览，/notes 走学习笔记，其余路径保持原有单页网站不变
const path = window.location.pathname.replace(/\/+$/, '')
const isAdmin = path === '/admin'
const isPreview = path === '/preview'
const notesRoute = parseNotesPath(path)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isAdmin ? <AdminApp /> : isPreview ? <PreviewApp /> : (
      notesRoute?.kind === 'list' ? <NotesPage />
        : notesRoute?.kind === 'detail' ? <NoteDetailPage slug={notesRoute.slug} />
          : <App />
    )}
  </StrictMode>,
)
