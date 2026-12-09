import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { registerSW } from 'virtual:pwa-register'
import App from './App.tsx'
import { requestPersistence } from './db/db.ts'
import './theme.css'

// Asks the browser not to evict the diary under storage pressure. It may well
// say no, and there is nothing further to do about that.
void requestPersistence()

// Takes the new version on the next launch rather than interrupting a session.
registerSW({ immediate: true })

const container = document.getElementById('root')
if (!container) throw new Error('No #root element')

createRoot(container).render(
  <StrictMode>
    {/* Hash routing, because GitHub Pages serves static files and knows
        nothing about client-side routes. */}
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
)
