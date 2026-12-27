import { useEffect, useState } from 'react'
import { rooms } from '../../dashboard.config'
import { ActivityProvider } from '../../ha/ActivityProvider'
import { CalendarProvider } from '../../ha/CalendarProvider'
import { useSnow } from '../../hooks/useSnow'
import { AlertBanners } from '../alerts/AlertBanners'
import { Snow } from '../common/Snow'
import { CalendarView } from '../views/CalendarView'
import { HomeView } from '../views/HomeView'
import { RoomView } from '../views/RoomView'
import { NavBar, type ViewId } from './NavBar'
import { OfflineBanner } from './OfflineBanner'
import { TopBar } from './TopBar'

function viewFromHash(): ViewId {
  const hash = decodeURIComponent(location.hash.replace(/^#/, ''))
  if (hash === 'calendar') return hash
  return rooms.some((room) => room.name === hash) ? hash : 'home'
}

export function Dashboard() {
  // The hash keeps the current view across a reload, which matters on a kiosk panel that
  // refreshes itself — and gives the browser back button something sensible to do.
  const [view, setView] = useState<ViewId>(viewFromHash)
  const { snow, setSnow } = useSnow()

  useEffect(() => {
    const onHashChange = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const navigate = (next: ViewId) => {
    location.hash = next === 'home' ? '' : encodeURIComponent(next)
    setView(next)
  }

  const room = rooms.find((candidate) => candidate.name === view)

  return (
    <ActivityProvider>
      <div className="app">
        <NavBar current={view} onNavigate={navigate} />
        <div className="app__main">
          {/* The room name lives in the room header, which also owns that room's actions —
              repeating it here would cost a line of vertical space on the panel for nothing. */}
          <TopBar title={import.meta.env.VITE_DASHBOARD_TITLE} snow={snow} onSnowChange={setSnow} />
          <OfflineBanner />
          <main className="app__content">
            <CalendarProvider>
              {room ? (
                <RoomView key={room.name} room={room} />
              ) : view === 'calendar' ? (
                <CalendarView />
              ) : (
                <HomeView onNavigate={navigate} />
              )}
            </CalendarProvider>
          </main>
        </div>
        {snow && <Snow />}
        <AlertBanners />
      </div>
    </ActivityProvider>
  )
}
