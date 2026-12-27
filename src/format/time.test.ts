import { afterEach, describe, expect, it, vi } from 'vitest'

const justAfterMidnight = new Date(2026, 5, 15, 0, 15)

/** The format is read once when the module loads, so each setting needs a fresh copy of it. */
async function loadWith(TIME_FORMAT: 'h12' | 'h23') {
  vi.resetModules()
  vi.doMock('../dashboard.config', () => ({ TIME_FORMAT }))
  return import('./time')
}

afterEach(() => vi.doUnmock('../dashboard.config'))

describe('formatTime', () => {
  it('writes 12-hour times without a leading zero', async () => {
    const { formatTime } = await loadWith('h12')
    expect(formatTime(new Date(2026, 5, 15, 9, 5))).toMatch(/^9:05\sam$/i)
    expect(formatTime(justAfterMidnight)).toMatch(/^12:15\sam$/i)
  })

  it('writes 24-hour times with one, and midnight as 00 rather than 24', async () => {
    const { formatTime } = await loadWith('h23')
    expect(formatTime(new Date(2026, 5, 15, 9, 5))).toBe('09:05')
    expect(formatTime(justAfterMidnight)).toBe('00:15')
  })
})

it('adds the date to a time from another day', async () => {
  vi.useFakeTimers({ now: new Date(2026, 5, 15, 12, 0) })
  const { formatEventTime } = await loadWith('h23')
  expect(formatEventTime(justAfterMidnight)).toBe('00:15')
  expect(formatEventTime(new Date(2026, 5, 14, 23, 50))).toMatch(/14.*, 23:50$/)
})
