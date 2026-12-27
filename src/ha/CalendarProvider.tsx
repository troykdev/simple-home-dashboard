import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CALENDAR_DAYS } from '../dashboard.config'
import { addDays, normaliseEvents, startOfDay, toServiceDateTime, type CalendarEvent } from './calendar'
import { useHomeAssistant } from './HomeAssistantProvider'
import { serviceErrorMessage } from './serviceError'
import { useCalendarIds } from './useCalendar'

/** Calendars change rarely; this is a backstop for edits made in the calendar app itself. */
const POLL_MS = 10 * 60 * 1000

/** `loading` means nothing has been answered yet; a refresh keeps the previous status. */
type CalendarStatus = 'loading' | 'ready' | 'error'

type CalendarContextValue = {
  events: CalendarEvent[]
  calendarIds: string[]
  status: CalendarStatus
  error: string | null
  refresh: () => void
}

const CalendarContext = createContext<CalendarContextValue | null>(null)

/**
 * Loads upcoming events for every calendar in a single `calendar.get_events` call.
 *
 * It sits above the views so the agenda outlives them: held inside Home, it was thrown away on
 * every trip to a room, and the page jumped when it was fetched again on the way back.
 *
 * This rides the websocket connection the dashboard already holds rather than Home Assistant's
 * REST API, which would need `cors_allowed_origins` configured on the HA side before a browser
 * on another origin could read it.
 */
export function CalendarProvider({ children }: { children: ReactNode }) {
  const { callService, entities, connectionState, error: connectionError } = useHomeAssistant()
  const calendarIds = useCalendarIds()

  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [fetchStatus, setFetchStatus] = useState<CalendarStatus>('loading')
  const [fetchError, setFetchError] = useState<string | null>(null)
  const [refreshCount, setRefreshCount] = useState(0)
  const requestId = useRef(0)

  const idKey = calendarIds.join(',')
  // A calendar entity flips on and off as events begin and end — the cheapest available signal
  // that its agenda is worth re-reading, without polling hard.
  const stateKey = calendarIds.map((id) => entities[id]?.state ?? '?').join(',')

  const load = useCallback(async () => {
    if (!idKey || connectionState !== 'connected') return
    const ids = idKey.split(',')
    const ticket = ++requestId.current

    const from = startOfDay(new Date())
    try {
      const result = await callService(
        'calendar',
        'get_events',
        {
          start_date_time: toServiceDateTime(from),
          end_date_time: toServiceDateTime(addDays(from, CALENDAR_DAYS)),
        },
        { entity_id: ids },
        true,
      )

      if (ticket !== requestId.current) return

      // A service call made with return_response resolves to { context, response }.
      const envelope = (result ?? {}) as { response?: unknown }
      const payload = (envelope.response ?? result ?? {}) as Record<string, { events?: unknown[] }>

      const collected: CalendarEvent[] = []
      for (const id of ids) {
        const raw = payload[id]?.events
        if (Array.isArray(raw)) collected.push(...normaliseEvents(id, raw))
      }
      collected.sort((a, b) => a.start.getTime() - b.start.getTime())

      setEvents(collected)
      setFetchError(null)
      setFetchStatus('ready')
    } catch (err) {
      if (ticket !== requestId.current) return
      setFetchError(serviceErrorMessage(err))
      setFetchStatus('error')
    }
  }, [callService, connectionState, idKey])

  // Reloads when the calendar set changes, on request, and when a calendar entity flips as an
  // event begins or ends — `stateKey` and `refreshCount` are triggers here, not inputs to `load`.
  useEffect(() => {
    void load()
  }, [load, stateKey, refreshCount])

  useEffect(() => {
    const timer = window.setInterval(() => void load(), POLL_MS)
    return () => window.clearInterval(timer)
  }, [load])

  const refresh = useCallback(() => setRefreshCount((count) => count + 1), [])

  // With no calendars there is nothing to fetch, but that is only an answer once states have
  // arrived. Until then it is still loading, or every cold start would briefly claim to be empty.
  const statesArrived = Object.keys(entities).length > 0
  const noCalendars = calendarIds.length === 0
  const emptyStatus = statesArrived ? 'ready' : connectionState === 'error' ? 'error' : 'loading'
  const status = noCalendars ? emptyStatus : fetchStatus
  const error = noCalendars ? connectionError : fetchError

  const value = useMemo(
    () => ({ events, calendarIds, status, error, refresh }),
    [events, calendarIds, status, error, refresh],
  )

  return <CalendarContext.Provider value={value}>{children}</CalendarContext.Provider>
}

/**
 * The shared agenda. Opening a view that uses it also asks for a quiet refresh, so an event just
 * added on a phone shows up without waiting for the next poll.
 */
export function useCalendarEvents(): CalendarContextValue {
  const ctx = useContext(CalendarContext)
  if (!ctx) throw new Error('useCalendarEvents must be used within a CalendarProvider')

  const { refresh } = ctx
  useEffect(() => refresh(), [refresh])

  return ctx
}
