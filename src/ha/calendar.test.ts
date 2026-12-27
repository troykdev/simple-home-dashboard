import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  eventTimeLabel,
  groupByDay,
  hasEnded,
  isInProgress,
  nextEvent,
  normaliseEvents,
  toneForCalendar,
  toServiceDateTime,
} from './calendar'

const parse = (...raw: unknown[]) => normaliseEvents('calendar.family', raw)
const timed = (summary: string, start: string, end: string) => parse({ summary, start, end })[0]

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 5, 15, 12, 0) })
})

describe('normaliseEvents', () => {
  it('puts an all-day event on its own date, not the evening before', () => {
    // Guards the test itself: the bug only shows in a time zone behind UTC.
    expect(new Date().getTimezoneOffset()).toBeGreaterThan(0)

    const [event] = parse({ summary: 'Holiday', start: '2026-09-18', end: '2026-09-19' })

    expect(event.allDay).toBe(true)
    expect(event.start).toEqual(new Date(2026, 8, 18))
    expect(event.end).toEqual(new Date(2026, 8, 19))
  })

  it('skips entries it cannot place in time and keeps the rest', () => {
    const events = parse(
      null,
      { summary: 'No end', start: '2026-06-15T09:00:00' },
      { summary: 'Bad date', start: 'soon', end: 'later' },
      { summary: 'Fine', start: '2026-06-15T09:00:00', end: '2026-06-15T10:00:00' },
    )
    expect(events.map((event) => event.summary)).toEqual(['Fine'])
  })

  it('names an event that has no title', () => {
    expect(timed('  ', '2026-06-15T09:00:00', '2026-06-15T10:00:00').summary).toBe('(No title)')
  })
})

describe('groupByDay', () => {
  const today = new Date(2026, 5, 15)

  it('lists a multi-day event on every day it covers, and not on the day it ends', () => {
    const trip = parse({ summary: 'Trip', start: '2026-06-15', end: '2026-06-17' })
    expect(groupByDay(trip, today, 4).map((day) => day.events.length)).toEqual([1, 1, 0, 0])
  })

  it('puts all-day events first, then runs in clock order', () => {
    const events = parse(
      { summary: 'Late', start: '2026-06-15T18:00:00', end: '2026-06-15T19:00:00' },
      { summary: 'Early', start: '2026-06-15T08:00:00', end: '2026-06-15T09:00:00' },
      { summary: 'All day', start: '2026-06-15', end: '2026-06-16' },
    )
    expect(groupByDay(events, today, 1)[0].events.map((event) => event.summary)).toEqual(['All day', 'Early', 'Late'])
  })

  it.each([
    ['the 23-hour day in spring', new Date(2026, 2, 8)],
    ['the 25-hour day in autumn', new Date(2026, 10, 1)],
  ])('keeps days and labels straight across %s', (_name, date) => {
    vi.setSystemTime(new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12))
    const days = groupByDay([], date, 3)

    expect(days.map((day) => day.date.getDate())).toEqual([0, 1, 2].map((offset) => date.getDate() + offset))
    expect(days.map((day) => day.date.getHours())).toEqual([0, 0, 0])
    expect(days.slice(0, 2).map((day) => day.label)).toEqual(['Today', 'Tomorrow'])
    expect(days.map((day) => day.isToday)).toEqual([true, false, false])
  })
})

describe('eventTimeLabel', () => {
  const overnight = timed('Night shift', '2026-06-15T22:00:00', '2026-06-17T06:00:00')

  it('shows the start, then all day, then the end of an event that spans days', () => {
    expect(eventTimeLabel(overnight, new Date(2026, 5, 15))).toMatch(/^10:00\spm$/i)
    expect(eventTimeLabel(overnight, new Date(2026, 5, 16))).toBe('All day')
    expect(eventTimeLabel(overnight, new Date(2026, 5, 17))).toMatch(/^until 6:00\sam$/i)
  })
})

describe('what is on now and next', () => {
  const now = new Date(2026, 5, 15, 12, 0)
  const morning = timed('Morning', '2026-06-15T09:00:00', '2026-06-15T10:00:00')
  const current = timed('Current', '2026-06-15T11:30:00', '2026-06-15T12:30:00')
  const evening = timed('Evening', '2026-06-15T19:00:00', '2026-06-15T20:00:00')
  const [allDay] = parse({ summary: 'Bins', start: '2026-06-15', end: '2026-06-16' })

  it('marks a timed event as in progress, but never an all-day one', () => {
    expect(isInProgress(current, now)).toBe(true)
    expect(isInProgress(allDay, now)).toBe(false)
  })

  it('counts an event as over at the moment it ends', () => {
    expect(hasEnded(current, current.end)).toBe(true)
    expect(isInProgress(current, current.end)).toBe(false)
  })

  it('finds the earliest event that has not finished', () => {
    expect(nextEvent([evening, morning, current], now)?.summary).toBe('Current')
    expect(nextEvent([morning], now)).toBeUndefined()
  })
})

it('writes local date-times the way calendar.get_events expects', () => {
  expect(toServiceDateTime(new Date(2026, 0, 5, 7, 8, 9))).toBe('2026-01-05 07:08:09')
})

it('gives each calendar its own colour and reuses them after the last', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f']
  const tones = ids.map((id) => toneForCalendar(id, ids))
  expect(new Set(tones.slice(0, 5)).size).toBe(5)
  expect(tones[5]).toBe(tones[0])
})
