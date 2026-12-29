import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './app/theme.css'
import './app/library.css'
import './app/touch.css'
import './app/glass.css'
import './app/shell.css'

const mount = document.getElementById('root')
if (!mount) throw new Error('Missing application root')
createRoot(mount).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
