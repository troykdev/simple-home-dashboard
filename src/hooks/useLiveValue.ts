import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Keeps a control responsive while dragging without flooding Home Assistant.
 *
 * The displayed value is local while the user is interacting (so the bar tracks the finger
 * with no round-trip), commits are throttled during the drag, and the final value is always
 * sent on release. The local value is held for a short settle window afterwards so the
 * control doesn't visibly snap back to the old state while HA echoes the change.
 */
export function useLiveValue(remoteValue: number, commit: (value: number) => void, throttleMs = 200) {
  const [localValue, setLocalValue] = useState<number | null>(null)
  const lastSentAt = useRef(0)
  const pendingValue = useRef(remoteValue)
  const settleTimer = useRef<number | null>(null)

  useEffect(() => () => {
    if (settleTimer.current !== null) window.clearTimeout(settleTimer.current)
  }, [])

  const change = useCallback(
    (value: number) => {
      setLocalValue(value)
      pendingValue.current = value
      if (settleTimer.current !== null) {
        window.clearTimeout(settleTimer.current)
        settleTimer.current = null
      }
      const now = Date.now()
      if (now - lastSentAt.current >= throttleMs) {
        lastSentAt.current = now
        commit(value)
      }
    },
    [commit, throttleMs],
  )

  const release = useCallback(() => {
    lastSentAt.current = Date.now()
    commit(pendingValue.current)
    if (settleTimer.current !== null) window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(() => {
      settleTimer.current = null
      setLocalValue(null)
    }, 1200)
  }, [commit])

  return { value: localValue ?? remoteValue, change, release }
}
