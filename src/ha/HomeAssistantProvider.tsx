import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  callService as haCallService,
  subscribeEntities,
  type Connection,
  type HassEntities,
  type HassServiceTarget,
} from 'home-assistant-js-websocket'
import { connectToHomeAssistant } from './connection'

export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'error'

type HomeAssistantContextValue = {
  connection: Connection | null
  /** Base URL, used to resolve relative asset paths such as media artwork. */
  hassUrl: string
  entities: HassEntities
  connectionState: ConnectionState
  error: string | null
  callService: (
    domain: string,
    service: string,
    serviceData?: object,
    target?: HassServiceTarget,
    /** Set for services that reply with data, such as `calendar.get_events`. */
    returnResponse?: boolean,
  ) => Promise<unknown>
  /**
   * A raw websocket command, for the things Home Assistant exposes as commands rather than
   * services — `repairs/list_issues`, `config_entries/flow/progress`. Rides the connection the
   * dashboard already holds, for the same reason `useCalendar` does: the REST API would need
   * `cors_allowed_origins` configured on the HA side before a browser on another origin could
   * read it.
   */
  sendMessage: <T>(message: { type: string } & Record<string, unknown>) => Promise<T>
}

const HomeAssistantContext = createContext<HomeAssistantContextValue | null>(null)

export function HomeAssistantProvider({
  hassUrl,
  accessToken,
  children,
}: {
  hassUrl: string
  accessToken: string
  children: ReactNode
}) {
  const [connection, setConnection] = useState<Connection | null>(null)
  const [entities, setEntities] = useState<HassEntities>({})
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let unsubscribeEntities: (() => void) | undefined
    let activeConnection: Connection | undefined

    setConnection(null)
    setEntities({})
    setConnectionState('connecting')
    setError(null)

    connectToHomeAssistant(hassUrl, accessToken)
      .then((conn) => {
        if (cancelled) {
          conn.close()
          return
        }

        activeConnection = conn
        setConnection(conn)
        setConnectionState('connected')

        conn.addEventListener('ready', () => setConnectionState('connected'))
        conn.addEventListener('disconnected', () => setConnectionState('disconnected'))

        unsubscribeEntities = subscribeEntities(conn, (state) => setEntities(state))
      })
      .catch((err) => {
        if (cancelled) return
        setConnectionState('error')
        setError(err instanceof Error ? err.message : 'unknown')
      })

    return () => {
      cancelled = true
      unsubscribeEntities?.()
      activeConnection?.close()
    }
  }, [hassUrl, accessToken])

  const callService = useMemo(
    () =>
      (
        domain: string,
        service: string,
        serviceData?: object,
        target?: HassServiceTarget,
        returnResponse?: boolean,
      ) => {
        if (!connection) return Promise.reject(new Error('not_connected'))
        return haCallService(connection, domain, service, serviceData, target, returnResponse)
      },
    [connection],
  )

  const sendMessage = useMemo(
    () =>
      <T,>(message: { type: string } & Record<string, unknown>): Promise<T> => {
        if (!connection) return Promise.reject(new Error('not_connected'))
        return connection.sendMessagePromise<T>(message)
      },
    [connection],
  )

  const value = useMemo<HomeAssistantContextValue>(
    () => ({ connection, hassUrl, entities, connectionState, error, callService, sendMessage }),
    [connection, hassUrl, entities, connectionState, error, callService, sendMessage],
  )

  return <HomeAssistantContext.Provider value={value}>{children}</HomeAssistantContext.Provider>
}

export function useHomeAssistant(): HomeAssistantContextValue {
  const ctx = useContext(HomeAssistantContext)
  if (!ctx) throw new Error('useHomeAssistant must be used within a HomeAssistantProvider')
  return ctx
}
