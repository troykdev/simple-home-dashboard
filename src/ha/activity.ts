import { alertSources, type AlertSource } from '../dashboard.config'

/** One state change of an alert source, as Home Assistant's logbook recorded it. */
export type ActivityEvent = {
  entityId: string
  state: string
  /** Epoch milliseconds. */
  when: number
}

export function eventKey(event: ActivityEvent): string {
  return `${event.entityId}@${event.when}`
}

/** One line of the Activity list: an alert firing, with what's known about how it ended. */
export type ActivityEntry = {
  key: string
  event: ActivityEvent
  source: AlertSource
  /** For a door: how long it stayed open, or undefined while it's still open. */
  openForMs?: number
}

/** "Opened", "Person detected" — the second half of an alert, after its label. */
export function alertVerb(source: AlertSource): string {
  return source.kind === 'door' ? 'Opened' : 'Person detected'
}

/**
 * Newest first. Only the moments an alert fired are listed; a door closing becomes the
 * duration on its opening line instead of a line of its own, which halves the list without
 * losing anything.
 */
export function buildEntries(events: ActivityEvent[]): ActivityEntry[] {
  const entries: ActivityEntry[] = []
  for (let i = 0; i < events.length; i++) {
    const event = events[i]
    const source = alertSources[event.entityId]
    if (!source || event.state !== 'on') continue
    let openForMs: number | undefined
    if (source.kind === 'door') {
      const closed = events.slice(i + 1).find((later) => later.entityId === event.entityId && later.state !== 'on')
      if (closed) openForMs = closed.when - event.when
    }
    entries.push({ key: eventKey(event), event, source, openForMs })
  }
  return entries.reverse()
}

/** "9s", "4 min", "1 h 5 min". */
export function formatDuration(ms: number): string {
  const seconds = Math.max(1, Math.round(ms / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest > 0 ? `${hours} h ${rest} min` : `${hours} h`
}

/**
 * Whether a camera's current event picture belongs to an alert. Only the latest picture is
 * kept, so an older alert must not borrow a newer event's image. Eufy delivers the picture a
 * few seconds either side of the person sensor tripping, hence the window rather than equality.
 */
export function pictureMatchesEvent(pictureTime: number, eventTime: number): boolean {
  return Math.abs(pictureTime - eventTime) <= 60_000
}
