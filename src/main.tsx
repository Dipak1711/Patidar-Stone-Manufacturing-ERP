import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { UiProvider } from './components/ui'
import { AuthProvider } from './lib/auth'
import { ensureSeed } from './lib/seed'

ensureSeed().then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode><HashRouter><UiProvider><AuthProvider><App /></AuthProvider></UiProvider></HashRouter></StrictMode>
))
