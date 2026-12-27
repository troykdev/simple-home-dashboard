import { TIME_FORMAT } from '../dashboard.config'

/**
 * `hourCycle` rather than `hour12`, because `hour12: false` is the option with the famous
 * midnight bug — several engines resolve it to the h24 cycle and render 00:15 as "24:15".
 * Asking for the cycle directly has no such ambiguity.
 *
 * Left undefined for 'auto' so the device's locale keeps deciding.
 */
const HOUR_CYCLE = TIME_FORMAT === 'auto' ? undefined : TIME_FORMAT

/** What the locale actually settles on, which is the only way to know what 'auto' resolved to. */
const RESOLVED =
  HOUR_CYCLE ?? new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle ?? 'h12'

/**
 * 24-hour clocks are conventionally zero-padded ("09:00") and 12-hour ones are not
 * ("9:00 am"), so the hour field follows the cycle rather than being fixed either way.
 */
const HOUR_DIGITS = RESOLVED === 'h23' || RESOLVED === 'h24' ? '2-digit' : 'numeric'

/**
 * "9:00 am" / "09:00" — event times and the header clock, so the two never disagree.
 *
 * Only the clock cycle is forced; everything else stays in the device's own locale, so an
 * en-GB system writes "9:00 am" where an en-US one writes "9:00 AM".
 */
export function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: HOUR_DIGITS, minute: '2-digit', hourCycle: HOUR_CYCLE })
}

/** "9:42 am" today, "Oct 11, 9:42 am" before that — for things that happened, not things scheduled. */
export function formatEventTime(date: Date): string {
  const isToday = date.toDateString() === new Date().toDateString()
  if (isToday) return formatTime(date)
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${formatTime(date)}`
}
