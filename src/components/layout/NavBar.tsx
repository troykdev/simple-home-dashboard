import { Icon } from '../../design/Icon'
import { rooms } from '../../dashboard.config'
import { roomIcon } from '../../ha/entityInfo'
import { useCalendarIds } from '../../ha/useCalendar'

export type ViewId = string

/**
 * One nav component, two presentations: a left rail on anything wider than a phone (vertical
 * space is the scarce resource on a 1024x600 panel) and a bottom bar on phones, where the
 * bottom of the screen is the only comfortably reachable edge.
 */
export function NavBar({ current, onNavigate }: { current: ViewId; onNavigate: (view: ViewId) => void }) {
  // Hidden entirely when Home Assistant exposes no calendars, rather than leading to a dead view.
  const hasCalendars = useCalendarIds().length > 0

  const items = [
    { id: 'home', label: 'Home', icon: 'home' as const },
    ...(hasCalendars ? [{ id: 'calendar', label: 'Calendar', icon: 'calendar' as const }] : []),
    ...rooms.map((room) => ({ id: room.name, label: room.name, icon: room.icon ?? roomIcon(room.name) })),
  ]

  return (
    <nav className="nav" aria-label="Dashboard views">
      <ul className="nav__list">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="nav__item"
              aria-current={current === item.id ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <Icon name={item.icon} size={24} />
              <span className="nav__label">{item.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
