/**
 * Home Assistant rejects websocket commands with a plain `{ code, message }` object, not an
 * Error, so the usual `err instanceof Error` check throws away the only useful information
 * HA gave us — which is why failures used to surface as "unknown" if they surfaced at all.
 */
export function serviceErrorMessage(err: unknown): string {
  if (err instanceof Error) return humanise(err.message)
  if (typeof err === 'string') return humanise(err)
  if (err && typeof err === 'object') {
    const { message, code } = err as { message?: unknown; code?: unknown }
    if (typeof message === 'string' && message.trim()) return humanise(message)
    if (typeof code === 'string' && code.trim()) return humanise(code)
  }
  return 'Home Assistant rejected the command.'
}

const CODE_MESSAGES: Record<string, string> = {
  not_connected: 'not connected to Home Assistant',
  not_found: 'Home Assistant does not know that entity',
  unauthorized: 'this access token is not allowed to do that',
  invalid_format: 'Home Assistant rejected those values',
}

function humanise(message: string): string {
  return CODE_MESSAGES[message] ?? message
}

/** Turns a domain/service pair into something worth putting in front of a person. */
const ACTION_LABELS: Record<string, string> = {
  turn_on: 'turn on',
  turn_off: 'turn off',
  toggle: 'toggle',
  set_temperature: 'set the temperature for',
  set_hvac_mode: 'change the mode for',
  set_cover_position: 'move',
  open_cover: 'open',
  close_cover: 'close',
  stop_cover: 'stop',
  volume_set: 'set the volume for',
  media_play_pause: 'play/pause',
  media_next_track: 'skip forward on',
  media_previous_track: 'skip back on',
  start: 'start',
  pause: 'pause',
  stop: 'stop',
  return_to_base: 'send to its dock',
  locate: 'locate',
  set_fan_speed: 'set the fan speed for',
}

export function actionLabel(domain: string, service: string): string {
  if (domain === 'scene' && service === 'turn_on') return 'run'
  return ACTION_LABELS[service] ?? `${service.replace(/_/g, ' ')} on`
}
