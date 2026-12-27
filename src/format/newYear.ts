const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

export type NewYearCountdown = {
  /** The year being counted down to. */
  year: number
  /** "4d 13h 21m", or "13:20:35" once it is under a day away. Null on New Year's Day itself. */
  remaining: string | null
  /** How often the text changes, so the caller only ticks as often as it needs to. */
  step: number
}

/**
 * Time left until midnight on the next January 1st, in the device's own time zone.
 *
 * Seconds only appear in the last 24 hours: a number changing every second all year round is a
 * distraction on a wall panel, and it's the last day when they're worth watching.
 */
export function newYearCountdown(now: Date): NewYearCountdown {
  const year = now.getFullYear() + 1
  if (now.getMonth() === 0 && now.getDate() === 1) return { year, remaining: null, step: MINUTE }

  const ms = new Date(year, 0, 1).getTime() - now.getTime()
  const step = ms > DAY ? MINUTE : SECOND
  // Rounded up so it agrees with the clock beside it: at 11:59 pm there is 1 minute to go, not 0.
  const left = Math.ceil(ms / step) * step

  const days = Math.floor(left / DAY)
  const hours = Math.floor((left % DAY) / HOUR)
  const minutes = Math.floor((left % HOUR) / MINUTE)
  if (step === MINUTE) return { year, remaining: `${days}d ${hours}h ${minutes}m`, step }

  const seconds = Math.floor((left % MINUTE) / SECOND)
  const pad = (value: number) => String(value).padStart(2, '0')
  return { year, remaining: `${pad(days * 24 + hours)}:${pad(minutes)}:${pad(seconds)}`, step }
}
