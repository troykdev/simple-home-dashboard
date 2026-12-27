import { CALENDAR_DAYS } from '../../dashboard.config'
import { Icon } from '../../design/Icon'
import { groupByDay, startOfDay } from '../../ha/calendar'
import { useCalendarEvents } from '../../ha/CalendarProvider'
import { useCalendarNames } from '../../ha/useCalendar'
import { useClock } from '../../hooks/useClock'
import { DayGroup } from '../calendar/Agenda'

/**
 * An agenda rather than a month grid. A month grid needs height to say anything, and height is
 * exactly what a 1024x600 panel and a phone both lack — an agenda answers "what's happening"
 * in the same shape at every width, with the day cards reflowing from three columns to one.
 */
export function CalendarView() {
  const now = useClock()
  const { events, calendarIds, status, error, refresh } = useCalendarEvents()
  const calendarNames = useCalendarNames(calendarIds)

  const groups = groupByDay(events, startOfDay(now), CALENDAR_DAYS)
  const showCalendar = calendarIds.length > 1
  const total = events.length

  return (
    <div className="view">
      <section className="room-header">
        <span className="room-header__icon" data-active={total > 0 || undefined}>
          <Icon name="calendar" size={26} />
        </span>
        <h2 className="room-header__title">Calendar</h2>
        <div className="room-header__actions">
          <button type="button" className="pill-button pill-button--compact" onClick={refresh}>
            <Icon name="refresh" size={16} /> Refresh
          </button>
        </div>
      </section>

      {status === 'error' && calendarIds.length > 0 && (
        <p className="detail-note">
          Couldn&apos;t load the agenda — {error?.replace(/\.$/, '')}. Home Assistant 2023.6 or newer is
          needed for <code>calendar.get_events</code>.
        </p>
      )}

      {calendarIds.length === 0 && status === 'ready' && (
        <p className="empty-state">
          No calendar entities found in Home Assistant. Add a calendar integration, or list specific
          entity ids in <code>src/dashboard.config.ts</code>.
        </p>
      )}

      {status === 'loading' ? (
        <div className="agenda-grid">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="day-card day-card--skeleton" aria-hidden="true" />
          ))}
        </div>
      ) : (
        calendarIds.length > 0 &&
        !(status === 'error' && total === 0) && (
          <div className="agenda-grid">
            {groups.map((group) => (
              <DayGroup
                key={group.date.toISOString()}
                group={group}
                now={now}
                calendarIds={calendarIds}
                calendarNames={calendarNames}
                showCalendar={showCalendar}
              />
            ))}
          </div>
        )
      )}
    </div>
  )
}
