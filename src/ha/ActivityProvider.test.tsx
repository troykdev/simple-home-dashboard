import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ActivityProvider, useActivity } from './ActivityProvider'

type Raw = { entity_id: string; state: string; when: number }
type Message = { events: Raw[]; start_time?: number }

const DOOR = 'binary_sensor.door'
const NOW = Date.parse('2026-06-15T12:00:00Z')
const HOUR = 60 * 60 * 1000

/** Stands in for the Home Assistant connection, so a test can restart it at will. */
function fakeConnection() {
  const listeners: Record<string, Set<() => void>> = { ready: new Set(), disconnected: new Set() }
  const subscriptions: { onMessage: (message: Message) => void; unsubscribe: ReturnType<typeof vi.fn> }[] = []
  const state = { failNext: 0 }
  return {
    state,
    subscriptions,
    addEventListener: (name: string, listener: () => void) => listeners[name].add(listener),
    removeEventListener: (name: string, listener: () => void) => listeners[name].delete(listener),
    subscribeMessage: vi.fn(async (onMessage: (message: Message) => void) => {
      if (state.failNext > 0) {
        state.failNext -= 1
        throw { code: 'unknown_command' }
      }
      const unsubscribe = vi.fn()
      subscriptions.push({ onMessage, unsubscribe })
      return unsubscribe
    }),
    fire: (name: 'ready' | 'disconnected') => act(async () => listeners[name].forEach((listener) => listener())),
    send: (message: Message) => act(async () => subscriptions.at(-1)!.onMessage(message)),
  }
}

const mocks = vi.hoisted(() => ({ connection: null as unknown }))

vi.mock('./HomeAssistantProvider', () => ({ useHomeAssistant: () => ({ connection: mocks.connection }) }))
vi.mock('../dashboard.config', () => ({
  alertSources: { 'binary_sensor.door': { label: 'Front door', kind: 'door' } },
}))

const event = (state: string, at: number): Raw => ({ entity_id: DOOR, state, when: at / 1000 })
const history = (...events: Raw[]): Message => ({ events, start_time: (NOW - 24 * HOUR) / 1000 })
const live = (...events: Raw[]): Message => ({ events })

let connection: ReturnType<typeof fakeConnection>

async function start() {
  const hook = renderHook(() => useActivity(), { wrapper: ActivityProvider })
  await act(async () => {})
  return hook
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  connection = fakeConnection()
  mocks.connection = connection
})

describe('banners', () => {
  it('appear for a live alert but not for replayed history', async () => {
    const { result } = await start()
    await connection.send(history(event('on', NOW - HOUR)))
    expect(result.current.events).toHaveLength(1)
    expect(result.current.banners).toHaveLength(0)

    await connection.send(live(event('on', NOW)))
    expect(result.current.banners).toHaveLength(1)
  })

  it('are replaced by a newer alert from the same source, and can be dismissed', async () => {
    const { result } = await start()
    await connection.send(live(event('on', NOW - 2000)))
    await connection.send(live(event('on', NOW - 1000)))
    expect(result.current.banners.map((banner) => banner.when)).toEqual([NOW - 1000])

    act(() => result.current.dismiss(result.current.banners[0]))
    expect(result.current.banners).toEqual([])
    expect(result.current.events).toHaveLength(2)
  })
})

describe('when Home Assistant restarts', () => {
  it('subscribes again without repeating what it already had', async () => {
    const { result } = await start()
    await connection.send(history(event('on', NOW - HOUR)))

    await connection.fire('disconnected')
    await connection.fire('ready')
    expect(connection.subscriptions).toHaveLength(2)
    // Ids restart on the new socket, so the old unsubscribe could cancel something else.
    expect(connection.subscriptions[0].unsubscribe).not.toHaveBeenCalled()

    await connection.send(history(event('on', NOW - HOUR), event('off', NOW - HOUR / 2)))
    expect(result.current.events.map((item) => item.state)).toEqual(['on', 'off'])
  })

  it('keeps trying while the logbook is still loading', async () => {
    const { result } = await start()
    await connection.fire('disconnected')
    connection.state.failNext = 2
    await connection.fire('ready')
    expect(connection.subscriptions).toHaveLength(1)

    await act(() => vi.advanceTimersByTimeAsync(20_000))
    expect(connection.subscriptions).toHaveLength(2)

    await connection.send(live(event('on', Date.now())))
    expect(result.current.banners).toHaveLength(1)
  })
})

it('drops events once they are a day old, even if nothing new arrives', async () => {
  const { result } = await start()
  await connection.send(history(event('on', NOW - 23 * HOUR)))
  expect(result.current.events).toHaveLength(1)
  await act(() => vi.advanceTimersByTimeAsync(2 * HOUR))
  expect(result.current.events).toEqual([])
})

it('unsubscribes when it goes away', async () => {
  const { unmount } = await start()
  unmount()
  expect(connection.subscriptions[0].unsubscribe).toHaveBeenCalledOnce()
})
