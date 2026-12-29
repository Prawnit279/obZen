import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { watchPageShortfall } from '@/lib/viewport'
import App from './App'
import './styles/globals.css'
import './styles/design-systems.css' // after globals: it wins on order
import { applyStoredTheme } from './store/useThemeStore'
import { requestPersistentStorage } from './lib/storage'
import { watchForUpdates } from './lib/appUpdate'
import { moveLateSessions } from './lib/lateDates'
import { removeEmptyDays } from './lib/emptyDays'

// Apply saved theme before first paint — prevents flash
applyStoredTheme()
watchPageShortfall()

// Ask the browser not to evict our IndexedDB/localStorage. Fire-and-forget:
// nothing blocks on the answer, and the app works either way.
void requestPersistentStorage()

// Pick up a new build rather than going on running the old one. The service
// worker takes control on its own; nothing was reloading the page to match.
watchForUpdates()

// Put sessions the UTC date filed a day late back on their day, and clear out days
// that were opened and never logged. A failure costs
// nothing but the wait: it tries again next launch.
moveLateSessions().catch(err => console.error('Late sessions not moved', err))
removeEmptyDays().catch(err => console.error('Empty days not removed', err))

const root = document.getElementById('root')
if (!root) throw new Error('Root element not found')

createRoot(root).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>
)
