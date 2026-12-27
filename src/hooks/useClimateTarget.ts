import { useCallback, useEffect, useRef, useState } from 'react'
import type { HassEntity } from 'home-assistant-js-websocket'

/** How long to collect taps before sending one service call. */
const COMMIT_DEBOUNCE_MS = 450
/** How long to keep showing our value after a successful call, while HA echoes it back. */
const SETTLE_MS = 2000

type Commit = (payload: Record<string, number>) => Promise<boolean>

export type ClimateTarget = {
  /** 'single' uses `temperature`; 'range' uses target_temp_low/high; 'none' has no setpoint. */
  mode: 'single' | 'range' | 'none'
  /** Setpoints to display: [value] for single, [low, high] for range. */
  setpoints: number[]
  step: number
  nudge: (delta: number) => void
  canDecrease: boolean
  canIncrease: boolean
  /** True while showing a value we've sent but HA hasn't confirmed yet. */
  unconfirmed: boolean
}

const round1 = (value: number) => Math.round(value * 10) / 10
const sameValues = (a: number[] | null, b: number[] | null) =>
  a !== null && b !== null && a.length === b.length && a.every((value, i) => value === b[i])

/**
 * The most a whole-degree rounding can move a value, with room for the C-to-F conversion on top.
 * Wide enough to recognise a rounded echo, far narrower than the gap between a Celsius reading and
 * its Fahrenheit equivalent, so the two can never be confused for one another.
 */
const ROUNDING_SLACK = 0.75

/**
 * Recovers the setpoint the equipment is actually holding.
 *
 * Home Assistant rounds `temperature` to the entity's display precision, which is whole degrees on
 * a Fahrenheit system. The air conditioners here step in 0.5 degC, so 22.0 degC and 22.5 degC both
 * arrive as 72 and a half-degree change is invisible in the card even though the unit moved.
 *
 * Integrations that work natively in Celsius also publish the unrounded value as
 * `target_temperature`. When that value - or its Fahrenheit equivalent - lands on what HA reported,
 * it is the same setpoint at full precision, so it is safe to prefer. Anything else (no native
 * attribute, or one that disagrees) falls back to the reported value untouched.
 *
 * The result is deliberately left unsnapped. Rounding it to a tidy half degree would re-break the
 * thing this exists to fix: on a Fahrenheit readout the equipment's 0.5 degC grid is ~0.9 degF, so
 * snapping to half degrees can land a step back on the setpoint the unit is already holding.
 */
function nativeSetpoint(native: unknown, reported: number): number {
  if (typeof native !== 'number' || !Number.isFinite(native)) return reported
  if (Math.abs(native - reported) <= ROUNDING_SLACK) return native
  const asFahrenheit = native * 1.8 + 32
  return Math.abs(asFahrenheit - reported) <= ROUNDING_SLACK ? asFahrenheit : reported
}

/**
 * Makes the thermostat stepper reliable under rapid taps.
 *
 * The old stepper computed each new target from `entity.attributes.temperature`, which only
 * updates after a round trip to Home Assistant. Tapping "+" three times quickly therefore
 * computed 21.5 three times and sent it three times — two taps silently vanished. Worse, the
 * buttons were disabled while a call was in flight, so fast taps landed on a dead control.
 *
 * Here taps accumulate against a local value, the buttons never go dead, and the burst is sent
 * as a single service call. On failure the displayed value reverts so the revert itself is
 * visible feedback, alongside the toast the service call raises.
 */
export function useClimateTarget(entity: HassEntity | undefined, commit: Commit): ClimateTarget {
  const [pending, setPending] = useState<number[] | null>(null)
  const pendingRef = useRef<number[] | null>(null)
  const commitTimer = useRef<number | null>(null)
  const settleTimer = useRef<number | null>(null)

  const attributes = entity?.attributes ?? {}
  const min = (attributes.min_temp as number | undefined) ?? 7
  const max = (attributes.max_temp as number | undefined) ?? 35

  // Home Assistant's own frontend steps by 1 on a Fahrenheit system and 0.5 on a Celsius one, but
  // climate entities publish no `unit_of_measurement` and the provider doesn't expose
  // `hass.config.unit_system`, so the scale is inferred from the entity's own range: no Celsius
  // thermostat tops out above 40. Getting this wrong is not cosmetic — half a degree Fahrenheit
  // is below what most equipment resolves, so the setpoint is rounded away and the tap silently
  // reverts when the settle timer expires. (Plumbing the unit system through
  // HomeAssistantProvider would be the exact fix, if this heuristic ever meets a device it can't
  // read.)
  const step = (attributes.target_temp_step as number | undefined) ?? (max > 40 ? 1 : 0.5)

  const single = attributes.temperature as number | undefined
  const low = attributes.target_temp_low as number | undefined
  const high = attributes.target_temp_high as number | undefined

  const mode: ClimateTarget['mode'] =
    typeof single === 'number' ? 'single' : typeof low === 'number' && typeof high === 'number' ? 'range' : 'none'

  // The resolved setpoint is the one number this hook works in: it is displayed, stepped from, and
  // bounds-checked. Displaying one value while stepping from another is what made a tap look — and
  // behave — like a no-op: with the unit on 22.5 degC, HA reports 72, so the card showed the
  // resolved 72.5 while a tap computed 72 + 0.5 and sent 72.5, which is the setpoint the equipment
  // was already holding. Nothing moved, on screen or on the wall.
  const resolvedSingle =
    typeof single === 'number' ? round1(nativeSetpoint(attributes.target_temperature, single)) : undefined

  const remote =
    mode === 'single' ? [resolvedSingle as number] : mode === 'range' ? [low as number, high as number] : []
  const setpoints = pending ?? remote

  const clearTimers = useCallback(() => {
    if (commitTimer.current !== null) window.clearTimeout(commitTimer.current)
    if (settleTimer.current !== null) window.clearTimeout(settleTimer.current)
    commitTimer.current = null
    settleTimer.current = null
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const send = useCallback(async () => {
    const values = pendingRef.current
    if (values === null) return

    const payload: Record<string, number> =
      values.length === 2
        ? { target_temp_low: values[0], target_temp_high: values[1] }
        : { temperature: values[0] }

    const ok = await commit(payload)

    // A tap during the round trip already queued a newer value — leave it alone.
    if (!sameValues(pendingRef.current, values)) return

    if (!ok) {
      pendingRef.current = null
      setPending(null)
      return
    }

    settleTimer.current = window.setTimeout(() => {
      settleTimer.current = null
      if (!sameValues(pendingRef.current, values)) return
      pendingRef.current = null
      setPending(null)
    }, SETTLE_MS)
  }, [commit])

  const nudge = useCallback(
    (delta: number) => {
      if (mode === 'none') return
      const base =
        pendingRef.current ?? (mode === 'single' ? [resolvedSingle as number] : [low as number, high as number])
      const next = base.map((value) => round1(value + delta))
      // Range setpoints move together, so the window stops as soon as either end hits a limit.
      if (next.some((value) => value < min || value > max)) return

      pendingRef.current = next
      setPending(next)

      if (settleTimer.current !== null) {
        window.clearTimeout(settleTimer.current)
        settleTimer.current = null
      }
      if (commitTimer.current !== null) window.clearTimeout(commitTimer.current)
      commitTimer.current = window.setTimeout(() => {
        commitTimer.current = null
        void send()
      }, COMMIT_DEBOUNCE_MS)
    },
    [high, low, max, min, mode, resolvedSingle, send],
  )

  return {
    mode,
    setpoints,
    step,
    nudge,
    canDecrease: mode !== 'none' && setpoints.every((value) => round1(value - step) >= min),
    canIncrease: mode !== 'none' && setpoints.every((value) => round1(value + step) <= max),
    unconfirmed: pending !== null,
  }
}
