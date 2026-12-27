import { describe, expect, it } from 'vitest'
import { newYearCountdown } from './newYear'

describe('newYearCountdown', () => {
  it('counts in days, hours and minutes until the last day', () => {
    expect(newYearCountdown(new Date(2026, 11, 27, 10, 39, 0))).toEqual({
      year: 2027,
      remaining: '4d 13h 21m',
      step: 60_000,
    })
  })

  it('adds seconds on the last day', () => {
    expect(newYearCountdown(new Date(2026, 11, 31, 10, 39, 25))).toEqual({
      year: 2027,
      remaining: '13:20:35',
      step: 1000,
    })
  })

  it('rounds up, so it agrees with a clock showing whole minutes', () => {
    expect(newYearCountdown(new Date(2026, 11, 27, 23, 59, 30)).remaining).toBe('4d 0h 1m')
  })

  it('never reads zero before midnight', () => {
    expect(newYearCountdown(new Date(2026, 11, 31, 23, 59, 59, 900)).remaining).toBe('00:00:01')
  })

  it('stops for New Year’s Day, then starts on the next one', () => {
    expect(newYearCountdown(new Date(2027, 0, 1, 0, 0, 0)).remaining).toBeNull()
    expect(newYearCountdown(new Date(2027, 0, 1, 23, 59, 59)).remaining).toBeNull()
    expect(newYearCountdown(new Date(2027, 0, 2, 0, 0, 0))).toMatchObject({ year: 2028, remaining: '364d 0h 0m' })
  })
})
