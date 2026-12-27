import { useEffect, useState } from 'react'
import { Icon } from '../../design/Icon'
import {
  eventTimeLabel,
  groupByDay,
  hasEnded,
  isInProgress,
  startOfDay,
  toneForCalendar,
  type CalendarEvent,
} from '../../ha/calendar'
import { useCalendarEvents } from '../../ha/CalendarProvider'
import { useCalendarNames } from '../../ha/useCalendar'
import { useClock } from '../../hooks/useClock'

const MAX_ROWS = 4
const SIZE_KEY = 'simple-home-dashboard:upnext-size'

/**
 * How many rows the section last took up, so a cold start can hold that much space while the
 * agenda loads. MAX_ROWS + 1 stands for a full list plus its "more today" button, and 0 for a
 * home with no calendars, which should hold nothing.
 */
function readStoredSize(): number {
  try {
    const size = Number.parseInt(localStorage.getItem(SIZE_KEY) ?? '', 10)
    return size >= 0 && size <= MAX_ROWS + 1 ? size : 1
  } catch {
    return 1
  }
}

function storeSize(size: number) {
  try {
    localStorage.setItem(SIZE_KEY, String(size))
  } catch {
    // Private mode or blocked storage: the next cold start holds one row instead.
  }
}

/**
 * The Home view's slice of the calendar: what is still to come today, or — once the day is
 * done — the next thing whenever it falls. Finished events are dropped rather than dimmed;
 * on a wall panel the top of the screen is worth more than a record of the morning.
 */
export function UpNext({ onOpenCalendar }: { onOpenCalendar: () => void }) {
  const now = useClock()
  const { events, calendarIds, status } = useCalendarEvents()
  const calendarNames = useCalendarNames(calendarIds)
  const [placeholderSize] = useState(readStoredSize)

  const today = startOfDay(now)
  const todayGroup = groupByDay(events, today, 1)[0]
  const remaining = todayGroup.events.filter((event) => !hasEnded(event, now))

  const upcoming = events.filter((event) => !hasEnded(event, now))
  const isToday = remaining.length > 0
  const rows = isToday ? remaining : upcoming.slice(0, 1)

  // The "nothing scheduled" line is as tall as a row, so an empty agenda still counts as one.
  const size = calendarIds.length === 0 ? 0 : Math.min(Math.max(rows.length, 1), MAX_ROWS + 1)
  useEffect(() => {
    if (status === 'ready') storeSize(size)
  }, [status, size])

  const loading = status === 'loading'
  if (loading ? placeholderSize === 0 : calendarIds.length === 0) return null

  return (
    <section className="section" aria-busy={loading}>
      <h2 className="section__title">
        {isToday ? 'Today' : 'Up next'}
        {isToday && <span className="section__count">{remaining.length}</span>}
        <button type="button" className="section__action" onClick={onOpenCalendar}>
          Calendar <Icon name="chevronRight" size={16} />
        </button>
      </h2>

      {loading ? (
        <UpNextPlaceholder size={placeholderSize} />
      ) : rows.length === 0 ? (
        <p className="upnext-empty">
          <Icon name="calendar" size={18} />
          {status === 'error' ? 'Couldn’t load the calendar.' : 'Nothing scheduled for the next week.'}
        </p>
      ) : (
        <ul className="upnext">
          {rows.slice(0, MAX_ROWS).map((event) => (
            <UpNextRow
              key={event.key}
              event={event}
              now={now}
              day={isToday ? today : startOfDay(event.start)}
              calendarIds={calendarIds}
              calendarName={calendarNames[event.calendarId]}
              showDay={!isToday}
              showCalendar={calendarIds.length > 1}
            />
          ))}
          {rows.length > MAX_ROWS && (
            <li className="upnext__more">
              <button type="button" className="pill-button pill-button--compact" onClick={onOpenCalendar}>
                {rows.length - MAX_ROWS} more today
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  )
}

/** Built from the real rows' own classes, so it stays the same height as what replaces it. */
function UpNextPlaceholder({ size }: { size: number }) {
  return (
    <ul className="upnext" aria-hidden="true">
      {Array.from({ length: Math.min(size, MAX_ROWS) }, (_, index) => (
        <li key={index} className="upnext__row upnext__row--skeleton">
          <span className="upnext__time">
            <span className="skeleton skeleton--state" />
          </span>
          <span className="skeleton skeleton--name" />
        </li>
      ))}
      {size > MAX_ROWS && (
        <li className="upnext__more upnext__more--skeleton">
          <span className="pill-button pill-button--compact">&nbsp;</span>
        </li>
      )}
    </ul>
  )
}

function UpNextRow({
  event,
  now,
  day,
  calendarIds,
  calendarName,
  showDay,
  showCalendar,
}: {
  event: CalendarEvent
  now: Date
  day: Date
  calendarIds: string[]
  calendarName: string
  showDay: boolean
  showCalendar: boolean
}) {
  const live = isInProgress(event, now)
  const dayPrefix = showDay ? `${event.start.toLocaleDateString([], { weekday: 'short' })} · ` : ''

  return (
    <li className="upnext__row" data-tone={toneForCalendar(event.calendarId, calendarIds)} data-live={live || undefined}>
      <span className="upnext__time">
        {dayPrefix}
        {eventTimeLabel(event, day)}
      </span>
      <span className="upnext__summary">{event.summary}</span>
      {live ? (
        <span className="event__now">Now</span>
      ) : (
        showCalendar && <span className="upnext__calendar">{calendarName}</span>
      )}
    </li>
  )
}
