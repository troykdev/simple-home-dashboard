import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { alertSources } from '../dashboard.config'
import { eventKey, type ActivityEvent } from './activity'
import { useHomeAssistant } from './HomeAssistantProvider'

type ActivityContextValue = {
  /** The last day of state changes for every alert source, oldest first. */
  events: ActivityEvent[]
  /** Alerts that fired while the dashboard was open and haven't been dismissed, oldest first. */
  banners: ActivityEvent[]
  dismiss: (event: ActivityEvent) => void
}

const HISTORY_MS = 24 * 60 * 60 * 1000
/** How long to wait before retrying a failed logbook subscription. */
const RETRY_MS = 10_000
/** How often to drop events that have aged past HISTORY_MS. */
const PRUNE_MS = 60_000

type LogbookMessage = {
  events: { entity_id?: string; state?: string; when?: number }[]
  /** Present only on the history the stream replays when it (re)starts; live batches omit it. */
  start_time?: number
}

const ActivityContext = createContext<ActivityContextValue | null>(null)

/**
 * One logbook subscription feeds both the Activity list and the alert banners. The stream
 * replays the last day from Home Assistant's database and then pushes new changes live, so the
 * list survives a reload and every screen shows the same history.
 *
 * Banners only come from live batches. Telling them apart by message shape rather than by
 * timestamp means a reload never replays an old alert, and a panel whose clock disagrees with
 * Home Assistant's still raises new ones.
 */
export function ActivityProvider({ children }: { children: ReactNode }) {
  const { connection } = useHomeAssistant()
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [banners, setBanners] = useState<ActivityEvent[]>([])

  useEffect(() => {
    const entityIds = Object.keys(alertSources)
    if (!connection || entityIds.length === 0) return

    let cancelled = false
    let unsubscribe: (() => void) | undefined
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    // Bumped on every (re)subscribe so a stale attempt that resolves late is thrown away.
    let generation = 0
    // Every resubscribe replays the history again, so everything already seen is skipped by key.
    const seen = new Set<string>()

    /*
     * The subscription is re-established here rather than by the library's own resubscribe.
     * After Home Assistant restarts, its websocket accepts connections before the logbook
     * integration has loaded, so the library's resend is answered "unknown command" — and the
     * library then drops the subscription for good, silently, which freezes the list until the
     * page is reloaded. Owning it lets a failure retry, and lets each resubscribe ask for the
     * last day as of now rather than as of when the page loaded.
     */
    const subscribe = () => {
      clearTimeout(retryTimer)
      const attempt = ++generation
      connection
        .subscribeMessage<LogbookMessage>(handleMessage, {
          type: 'logbook/event_stream',
          entity_ids: entityIds,
          start_time: new Date(Date.now() - HISTORY_MS).toISOString(),
        }, { resubscribe: false })
        .then((unsub) => {
          if (cancelled || attempt !== generation) unsub()
          else unsubscribe = unsub
        })
        .catch(() => {
          // Most likely HA is still starting up. A failed subscription only costs the Activity
          // list and banners, so keep trying quietly rather than interrupting anyone.
          if (!cancelled && attempt === generation) retryTimer = setTimeout(subscribe, RETRY_MS)
        })
    }

    // The old subscription died with the old socket. Its unsubscribe must not be called on the
    // new one: command ids restart after a reconnect, so it could cancel some other subscription.
    const onDisconnected = () => {
      unsubscribe = undefined
      clearTimeout(retryTimer)
    }

    const handleMessage = (message: LogbookMessage) => {
      const added: ActivityEvent[] = []
      for (const raw of message.events) {
        if (!raw.entity_id || !raw.state || typeof raw.when !== 'number') continue
        const event = { entityId: raw.entity_id, state: raw.state, when: raw.when * 1000 }
        const key = eventKey(event)
        if (seen.has(key)) continue
        seen.add(key)
        added.push(event)
      }
      if (added.length === 0) return

      const cutoff = Date.now() - HISTORY_MS
      setEvents((current) => [...current, ...added].filter((event) => event.when >= cutoff).sort((a, b) => a.when - b.when))

      if (message.start_time !== undefined) return
      const fired = added.filter((event) => event.state === 'on')
      if (fired.length === 0) return
      // A newer alert from the same source replaces its banner rather than stacking a copy.
      setBanners((current) => [
        ...current.filter((banner) => !fired.some((event) => event.entityId === banner.entityId)),
        ...fired,
      ])
    }

    connection.addEventListener('disconnected', onDisconnected)
    connection.addEventListener('ready', subscribe)
    subscribe()

    // Events otherwise only age out when a new one arrives, so a quiet day would leave
    // yesterday's alerts in a list headed "the last 24 hours".
    const pruneTimer = setInterval(() => {
      const cutoff = Date.now() - HISTORY_MS
      setEvents((current) => (current.some((event) => event.when < cutoff) ? current.filter((event) => event.when >= cutoff) : current))
    }, PRUNE_MS)

    return () => {
      cancelled = true
      clearTimeout(retryTimer)
      clearInterval(pruneTimer)
      connection.removeEventListener('disconnected', onDisconnected)
      connection.removeEventListener('ready', subscribe)
      unsubscribe?.()
      setEvents([])
      setBanners([])
    }
  }, [connection])

  const dismiss = useCallback((event: ActivityEvent) => {
    const key = eventKey(event)
    setBanners((current) => current.filter((banner) => eventKey(banner) !== key))
  }, [])

  const value = useMemo(() => ({ events, banners, dismiss }), [events, banners, dismiss])

  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>
}

export function useActivity(): ActivityContextValue {
  const ctx = useContext(ActivityContext)
  if (!ctx) throw new Error('useActivity must be used within an ActivityProvider')
  return ctx
}
