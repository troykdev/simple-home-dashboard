import { Icon } from '../../design/Icon'
import {
  eventTimeLabel,
  hasEnded,
  isInProgress,
  toneForCalendar,
  type CalendarEvent,
  type DayGroup as DayGroupData,
} from '../../ha/calendar'

type EventRowProps = {
  event: CalendarEvent
  day: Date
  now: Date
  calendarIds: string[]
  calendarNames: Record<string, string>
  /** Several calendars in play — worth naming which one each event came from. */
  showCalendar: boolean
}

export function EventRow({ event, day, now, calendarIds, calendarNames, showCalendar }: EventRowProps) {
  const live = isInProgress(event, now)
  const done = hasEnded(event, now)

  return (
    <li
      className="event"
      data-tone={toneForCalendar(event.calendarId, calendarIds)}
      data-live={live || undefined}
      data-done={done || undefined}
    >
      <span className="event__time">{eventTimeLabel(event, day)}</span>
      <span className="event__body">
        <span className="event__summary">{event.summary}</span>
        {(event.location || showCalendar) && (
          <span className="event__meta">
            {event.location && (
              <span className="event__meta-item">
                <Icon name="mapPin" size={13} />
                {event.location}
              </span>
            )}
            {showCalendar && <span className="event__meta-item">{calendarNames[event.calendarId]}</span>}
          </span>
        )}
      </span>
      {live && <span className="event__now">Now</span>}
    </li>
  )
}

type DayGroupProps = {
  group: DayGroupData
  now: Date
  calendarIds: string[]
  calendarNames: Record<string, string>
  showCalendar: boolean
}

export function DayGroup({ group, now, calendarIds, calendarNames, showCalendar }: DayGroupProps) {
  return (
    <section className="day-card" data-today={group.isToday || undefined}>
      <header className="day-card__header">
        <h3 className="day-card__label">{group.label}</h3>
        <span className="day-card__date">{group.sublabel}</span>
      </header>
      {group.events.length === 0 ? (
        <p className="day-card__empty">Nothing scheduled</p>
      ) : (
        <ul className="day-card__events">
          {group.events.map((event) => (
            <EventRow
              key={event.key}
              event={event}
              day={group.date}
              now={now}
              calendarIds={calendarIds}
              calendarNames={calendarNames}
              showCalendar={showCalendar}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
