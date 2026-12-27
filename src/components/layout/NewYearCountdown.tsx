import { useEffect, useState } from 'react'
import { newYearCountdown } from '../../format/newYear'

/** Sits beside the header clock. Keeps its own time so its ticks re-render nothing else. */
export function NewYearCountdown() {
  const [now, setNow] = useState(() => Date.now())
  const { year, remaining, step } = newYearCountdown(new Date(now))

  useEffect(() => {
    // Re-aimed at the next boundary after every tick, so it never drifts from the clock.
    const timer = window.setTimeout(() => setNow(Date.now()), step - (Date.now() % step) + 10)
    return () => window.clearTimeout(timer)
  }, [now, step])

  return (
    <span className="topbar__countdown">{remaining === null ? 'Happy New Year!' : `${year} in ${remaining}`}</span>
  )
}
