import type { HassEntity } from 'home-assistant-js-websocket'
import type { IconName } from '../design/Icon'
import { getDomain } from './types'

/** Accent hue used for the tile icon puck. Colour signals state, never decoration. */
export type Accent = 'warm' | 'cool' | 'heat' | 'green' | 'neutral' | 'alert'

export function friendlyName(entity: HassEntity | undefined, entityId: string): string {
  const name = entity?.attributes.friendly_name
  if (typeof name === 'string' && name.trim()) return name
  // Fall back to a readable form of the object id: light.living_room -> Living Room
  return entityId
    .split('.')
    .slice(1)
    .join('.')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

/** HA reports these when a device is offline or hasn't reported yet. */
export function isUnavailable(entity: HassEntity | undefined): boolean {
  return !entity || entity.state === 'unavailable' || entity.state === 'unknown'
}

export function isActive(entity: HassEntity | undefined): boolean {
  if (!entity || isUnavailable(entity)) return false
  const state = entity.state
  if (state === 'off' || state === 'closed' || state === 'idle' || state === 'standby') return false
  if (getDomain(entity.entity_id) === 'climate') return state !== 'off'
  // A docked vacuum is resting, not running — without this it would sit permanently lit, and
  // pad the "On right now" count for as long as it's on its charger. `error` counts as active
  // on purpose: a vacuum stalled mid-floor is exactly what you want the panel to show you.
  if (getDomain(entity.entity_id) === 'vacuum') return state !== 'docked'
  return state !== 'unavailable' && state !== 'unknown'
}

export function brightnessPct(entity: HassEntity | undefined): number {
  const raw = entity?.attributes.brightness
  return typeof raw === 'number' ? Math.max(1, Math.round((raw / 255) * 100)) : 0
}

export function supportsBrightness(entity: HassEntity | undefined): boolean {
  const modes = entity?.attributes.supported_color_modes
  return Array.isArray(modes) && modes.some((mode) => mode !== 'onoff')
}

/**
 * Colour modes that carry a hue, as opposed to a point on the warm-to-cool white scale.
 * `color_temp` is deliberately absent: a bulb that only does colour temperature can be made
 * warmer or cooler but never actually green, and offering it a hue wheel would be a lie.
 */
const HUE_COLOR_MODES = ['hs', 'xy', 'rgb', 'rgbw', 'rgbww', 'rgbwww']

export function supportsColor(entity: HassEntity | undefined): boolean {
  const modes = entity?.attributes.supported_color_modes
  return Array.isArray(modes) && modes.some((mode) => HUE_COLOR_MODES.includes(mode))
}

const DEVICE_CLASS_ICONS: Record<string, IconName> = {
  motion: 'motion',
  occupancy: 'motion',
  presence: 'motion',
  door: 'door',
  garage_door: 'car',
  window: 'window',
  opening: 'window',
  lock: 'lock',
  moisture: 'water',
  humidity: 'water',
  battery: 'battery',
  temperature: 'thermostat',
  illuminance: 'sun',
  power: 'power',
  energy: 'power',
}

const DOMAIN_ICONS: Record<string, IconName> = {
  light: 'bulb',
  switch: 'power',
  climate: 'thermostat',
  sensor: 'gauge',
  binary_sensor: 'motion',
  cover: 'blinds',
  media_player: 'speaker',
  scene: 'scene',
  vacuum: 'vacuum',
  camera: 'camera',
}

export function iconForEntity(entityId: string, entity?: HassEntity): IconName {
  // A weather entity's state *is* its condition, so it picks its own icon.
  if (getDomain(entityId) === 'weather' && entity) return weatherIcon(entity.state)
  const deviceClass = entity?.attributes.device_class
  if (typeof deviceClass === 'string' && DEVICE_CLASS_ICONS[deviceClass]) {
    return DEVICE_CLASS_ICONS[deviceClass]
  }
  return DOMAIN_ICONS[getDomain(entityId)] ?? 'grid'
}

export function accentForEntity(entityId: string, entity?: HassEntity): Accent {
  if (!isActive(entity)) return 'neutral'
  switch (getDomain(entityId)) {
    case 'light':
      return 'warm'
    case 'climate':
      return entity?.state === 'cool' || entity?.state === 'fan_only' ? 'cool' : 'heat'
    case 'binary_sensor':
      return 'alert'
    case 'media_player':
    case 'cover':
      return 'cool'
    case 'vacuum':
      if (entity?.state === 'error') return 'alert'
      return entity?.state === 'returning' ? 'cool' : 'green'
    default:
      return 'green'
  }
}

/** Room icons are guessed from the room name so no extra config is required. */
const ROOM_ICON_HINTS: [RegExp, IconName][] = [
  [/living|lounge|family|den/i, 'sofa'],
  [/bed|nursery/i, 'bed'],
  [/kitchen|pantry|dining/i, 'kitchen'],
  [/bath|shower|ensuite|wc|toilet/i, 'bath'],
  [/office|study|desk|work/i, 'desk'],
  [/garage|car|drive/i, 'car'],
  [/garden|outside|outdoor|patio|yard|deck/i, 'tree'],
  [/hall|entry|porch|front door/i, 'door'],
]

export function roomIcon(name: string): IconName {
  for (const [pattern, icon] of ROOM_ICON_HINTS) {
    if (pattern.test(name)) return icon
  }
  return 'grid'
}

const STATE_LABELS: Record<string, string> = {
  on: 'On',
  off: 'Off',
  open: 'Open',
  opening: 'Opening',
  closed: 'Closed',
  closing: 'Closing',
  playing: 'Playing',
  paused: 'Paused',
  idle: 'Idle',
  standby: 'Standby',
  docked: 'Docked',
  cleaning: 'Cleaning',
  returning: 'Returning',
  error: 'Error',
  heat: 'Heating',
  cool: 'Cooling',
  heat_cool: 'Auto',
  auto: 'Auto',
  dry: 'Drying',
  fan_only: 'Fan',
  unavailable: 'Unavailable',
  unknown: 'Unknown',
}

export function stateLabel(state: string): string {
  return STATE_LABELS[state] ?? state.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * Climate modes written as the setting rather than the activity. STATE_LABELS renders `heat` as
 * "Heating" because for an entity with no `hvac_action` that genuinely is the best reading, but
 * pairing it with an action gives "Heating, idle" — a contradiction.
 */
const CLIMATE_MODE_LABELS: Record<string, string> = {
  heat: 'Heat',
  cool: 'Cool',
  heat_cool: 'Auto',
  auto: 'Auto',
  dry: 'Dry',
  fan_only: 'Fan',
  off: 'Off',
}

/** What the equipment is doing right now, as opposed to the mode it's set to. */
const ACTION_LABELS: Record<string, string> = {
  heating: 'Heating',
  cooling: 'Cooling',
  drying: 'Drying',
  fan: 'Fan running',
  preheating: 'Preheating',
  defrosting: 'Defrosting',
  off: 'Off',
}

/**
 * A thermostat's `state` is the mode it's set to, not what it's doing — a Nest sitting at
 * temperature reports `heat` while its `hvac_action` is `idle`, and rendering the state alone
 * puts "Heating" on a tile whose burner is off.
 *
 * Integrations that don't publish `hvac_action` at all (the air conditioners here) fall through
 * to the mode word unchanged, which is the best available answer for them.
 */
export function climateStatusLabel(entity: HassEntity | undefined): string {
  if (!entity) return stateLabel('unknown')
  const action = entity.attributes.hvac_action
  if (entity.state === 'off' || typeof action !== 'string') return stateLabel(entity.state)
  // Idle is the one case where the action alone isn't enough: "Idle" loses which way the
  // thermostat will move when the room drifts, which is half of what you came to the tile for.
  if (action === 'idle') return `${CLIMATE_MODE_LABELS[entity.state] ?? stateLabel(entity.state)}, idle`
  return ACTION_LABELS[action] ?? stateLabel(action)
}

/**
 * Home Assistant's weather conditions are a fixed vocabulary, so they get an explicit table
 * rather than going through stateLabel — which would render `partlycloudy` as "Partlycloudy"
 * and `clear-night` as "Clear-night".
 */
const WEATHER_CONDITIONS: Record<string, { icon: IconName; label: string }> = {
  'sunny': { icon: 'sun', label: 'Sunny' },
  'clear-night': { icon: 'moon', label: 'Clear' },
  'partlycloudy': { icon: 'cloudSun', label: 'Partly cloudy' },
  'cloudy': { icon: 'cloud', label: 'Cloudy' },
  'fog': { icon: 'fog', label: 'Fog' },
  'rainy': { icon: 'rain', label: 'Rain' },
  'pouring': { icon: 'rain', label: 'Heavy rain' },
  'snowy': { icon: 'snow', label: 'Snow' },
  'snowy-rainy': { icon: 'snow', label: 'Sleet' },
  'hail': { icon: 'snow', label: 'Hail' },
  'lightning': { icon: 'lightning', label: 'Thunderstorms' },
  'lightning-rainy': { icon: 'lightning', label: 'Thunderstorms' },
  'windy': { icon: 'wind', label: 'Windy' },
  'windy-variant': { icon: 'wind', label: 'Windy' },
  'exceptional': { icon: 'alert', label: 'Severe' },
}

export function weatherIcon(condition: string): IconName {
  return WEATHER_CONDITIONS[condition]?.icon ?? 'cloud'
}

export function weatherLabel(condition: string): string {
  return WEATHER_CONDITIONS[condition]?.label ?? stateLabel(condition)
}
