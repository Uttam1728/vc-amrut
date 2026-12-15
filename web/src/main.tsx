import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import './index.css'
import App from './App.tsx'
import { useBook } from './lib/store'

/** A switch of book (Vachanamrut ⇄ Swamini Vato) starts the app afresh with the other book's data. */
function Root() {
  return <App key={useBook()} />
}

// Offline + installable. Production only: a caching worker would fight Vite's hot reload in dev.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const wasControlled = !!navigator.serviceWorker.controller
  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (wasControlled && !reloading) {
      reloading = true
      location.reload()
    }
  })
  // The worker saves every file of the app on install (see public/sw.js), so offline works from the first visit.
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
  // Ask the browser not to clear the saved app when the phone runs low on space.
  navigator.storage?.persist?.().catch(() => {})
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* every Motion animation follows the phone's "reduce motion" setting */}
    <MotionConfig reducedMotion="user">
      <Root />
    </MotionConfig>
  </StrictMode>,
)
