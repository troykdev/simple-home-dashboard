import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'

export const LONG_PRESS_MS = 450

/**
 * How far a finger may wander before the press counts as the start of a scroll instead. Generous
 * on purpose: the frame's panel jitters by several pixels even under a finger held still.
 */
const SLOP_PX = 12

/**
 * Press-and-hold on any element. Pointer events rather than separate mouse/touch handlers: touch
 * devices fire both, which would start two timers for a single press.
 *
 * Once the hold has fired, the click that follows when the finger lifts is swallowed, so holding a
 * light's tile opens its settings without also toggling the light. `holding` is true from the
 * press until the hold fires or is abandoned, for visual feedback.
 */
export function useLongPress(onLongPress: (() => void) | undefined, delay = LONG_PRESS_MS) {
  const timer = useRef<number | null>(null)
  const origin = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const [holding, setHolding] = useState(false)

  const cancel = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = null
    origin.current = null
    setHolding(false)
  }, [])

  useEffect(() => cancel, [cancel])

  const onPointerDown = (event: PointerEvent) => {
    if (!onLongPress || event.button !== 0) return
    cancel()
    fired.current = false
    origin.current = { x: event.clientX, y: event.clientY }
    setHolding(true)
    timer.current = window.setTimeout(() => {
      timer.current = null
      origin.current = null
      fired.current = true
      setHolding(false)
      onLongPress()
    }, delay)
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!origin.current) return
    if (Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y) > SLOP_PX) cancel()
  }

  const onClickCapture = (event: MouseEvent) => {
    if (!fired.current) return
    fired.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  return {
    holding,
    handlers: onLongPress
      ? {
          onPointerDown,
          onPointerMove,
          onPointerUp: cancel,
          onPointerLeave: cancel,
          onPointerCancel: cancel,
          onClickCapture,
          // A held finger otherwise opens the browser's context menu or starts a text selection.
          onContextMenu: (event: MouseEvent) => event.preventDefault(),
        }
      : {},
  }
}
