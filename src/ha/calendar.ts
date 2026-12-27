import { formatTime } from '../format/time'

export type CalendarEvent = {
  key: string
  calendarId: string
  summary: string
  location?: string
  start: Date
  /** Exclusive: the instant the event stops. For all-day events this is the following midnight. */
  end: Date
  allDay: boolean
}

export type DayGroup = {
  date: Date
  label: string
  /** "18 September" — the secondary line under the label. */
  sublabel: string
  isToday: boolean
  events: CalendarEvent[]
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

/**
 * Home Assistant sends all-day events as bare `YYYY-MM-DD` strings. `new Date("2026-09-18")`
 * parses those as UTC midnight, which in any negative-offset timezone renders as the evening
 * of the 17th — an all-day event would sit on the wrong day for most of the Americas. Date-only
 * values are therefore built from parts so they land on local midnight.
 */
function parseBoundary(value: string): { date: Date; dateOnly: boolean } {
  if (DATE_ONLY.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    return { date: new Date(year, month - 1, day), dateOnly: true }
  }
  return { date: new Date(value), dateOnly: false }
}

type RawEvent = { start?: string; end?: string; summary?: string; location?: string }

export function normaliseEvents(calendarId: string, raw: unknown[]): CalendarEvent[] {
  const events: CalendarEvent[] = []

  for (const entry of raw) {
    const item = entry as RawEvent
    if (!item?.start || !item?.end) continue
    const start = parseBoundary(item.start)
    const end = parseBoundary(item.end)
    if (Number.isNaN(start.date.getTime()) || Number.isNaN(end.date.getTime())) continue

    events.push({
      key: `${calendarId}|${item.start}|${item.summary ?? ''}`,
      calendarId,
      summary: item.summary?.trim() || '(No title)',
      location: item.location?.trim() || undefined,
      start: start.date,
      end: end.date,
      allDay: start.dateOnly,
    })
  }

  return events
}

export const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
export const addDays = (date: Date, count: number) => {
  const next = startOfDay(date)
  next.setDate(next.getDate() + count)
  return next
}

/** Formats a Date the way `calendar.get_events` wants it: naive local "YYYY-MM-DD HH:MM:SS". */
export function toServiceDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  )
}

function dayLabel(date: Date, today: Date): string {
  const diff = Math.round((date.getTime() - today.getTime()) / 86_400_000)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  return date.toLocaleDateString([], { weekday: 'long' })
}

/**
 * Buckets events into consecutive days. An event lands in every day it actually covers, so a
 * multi-day trip shows up on each of those days rather than only the one it started on.
 */
export function groupByDay(events: CalendarEvent[], from: Date, days: number): DayGroup[] {
  const today = startOfDay(new Date())
  const groups: DayGroup[] = []

  for (let offset = 0; offset < days; offset++) {
    const date = addDays(from, offset)
    const nextDate = addDays(from, offset + 1)

    const dayEvents = events
      .filter((event) => event.start < nextDate && event.end > date)
      .sort((a, b) => {
        // All-day events head the list; the rest run in clock order.
        if (a.allDay !== b.allDay) return a.allDay ? -1 : 1
        return a.start.getTime() - b.start.getTime()
      })

    groups.push({
      date,
      label: dayLabel(date, today),
      sublabel: date.toLocaleDateString([], { day: 'numeric', month: 'long' }),
      isToday: date.getTime() === today.getTime(),
      events: dayEvents,
    })
  }

  return groups
}

/** The time column for an event as it appears on a particular day. */
export function eventTimeLabel(event: CalendarEvent, day: Date): string {
  if (event.allDay) return 'All day'
  const dayEnd = addDays(day, 1)
  const startsEarlier = event.start < day
  const endsLater = event.end > dayEnd
  if (startsEarlier && endsLater) return 'All day'
  if (startsEarlier) return `until ${formatTime(event.end)}`
  return formatTime(event.start)
}

/**
 * All-day events are excluded: every one of them technically spans the current moment, so
 * badging them "Now" would mark the bin collection as in progress all day and drain the badge
 * of the meaning it has on a timed event.
 */
export function isInProgress(event: CalendarEvent, now: Date): boolean {
  return !event.allDay && event.start <= now && event.end > now
}

export function hasEnded(event: CalendarEvent, now: Date): boolean {
  return event.end <= now
}

/** The next event that hasn't finished yet, across every calendar. */
export function nextEvent(events: CalendarEvent[], now: Date): CalendarEvent | undefined {
  return events
    .filter((event) => !hasEnded(event, now))
    .sort((a, b) => a.start.getTime() - b.start.getTime())[0]
}

/** A stable tone per calendar so several calendars stay tellable apart at a glance. */
const TONES = ['accent', 'green', 'cool', 'warm', 'heat'] as const
export type CalendarTone = (typeof TONES)[number]

export function toneForCalendar(calendarId: string, allIds: string[]): CalendarTone {
  const index = allIds.indexOf(calendarId)
  return TONES[(index < 0 ? 0 : index) % TONES.length]
}
