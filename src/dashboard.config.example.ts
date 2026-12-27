// Template for src/dashboard.config.ts, which `npm run dev` and `npm run build` create from this
// file when it's missing. Edit that copy, not this one: it's gitignored, so the details of your
// home stay out of version control.
//
// Find exact entity ids in Home Assistant under Settings -> Devices & Services -> Entities.

import type { IconName } from './design/Icon'

export type RoomConfig = {
  name: string
  entities: string[]
  /** Optional. Omit and an icon is guessed from the room name (see roomIcon in ha/entityInfo). */
  icon?: IconName
  /**
   * Scene entity ids belonging to this room, shown under its own heading in the Home view's
   * Scenes section. Home Assistant does know which area a scene's lights sit in, but the panel
   * only ever subscribes to entity states and never to the area registry — so which room a
   * scene belongs to is stated here rather than inferred.
   */
  scenes?: string[]
}

export const rooms: RoomConfig[] = [
  {
    name: 'Living Room',
    entities: [
      'light.living_room',
      // The Home hero and the room chip both take the first entity here that reports a
      // `current_temperature`, so list a thermostat ahead of anything else that measures the room.
      'climate.living_room',
      'media_player.living_room',
    ],
    scenes: ['scene.movie_night'],
  },
  {
    name: 'Bedroom',
    entities: ['light.bedroom', 'cover.bedroom_blinds'],
  },
  {
    name: 'Kitchen',
    // For several bulbs in one fixture, list a light group rather than each bulb.
    entities: ['light.kitchen', 'switch.coffee_machine', 'sensor.kitchen_temperature'],
  },
]

// Scene entity ids shown as one-tap buttons on the Home view that belong to no single room —
// "Movie night", "Goodnight", anything that reaches across the house. Scenes that do belong to
// one room go in that room's own `scenes` list above, and the Home view heads each group with
// the room's name. Create scenes in Home Assistant under Settings -> Automations & Scenes.
export const scenes: string[] = []

// Calendar entity ids shown on the Calendar view and summarised on Home.
// Leave this empty to use every calendar Home Assistant exposes, which is usually what you want.
// Find them under Settings -> Devices & Services -> Entities, filtered to the `calendar` domain.
export const calendars: string[] = []

/** How many days of agenda to load, counting today. */
export const CALENDAR_DAYS = 7

/**
 * How clock times are written, for calendar events and the header clock.
 *
 *   'h12'  -> 9:00 am   (default)
 *   'h23'  -> 09:00
 *   'auto' -> whatever this device's locale does, which is 24-hour in most of Europe
 *
 * Only the 12/24-hour cycle is forced; the rest of the formatting stays in the device's own
 * locale, so an en-GB system writes "9:00 am" where an en-US one writes "9:00 AM".
 */
export const TIME_FORMAT: 'h12' | 'h23' | 'auto' = 'h12'

/**
 * What the theme picker's "Auto" follows.
 *
 *   'sun'    -> dark from sunset to sunrise, read from Home Assistant's built-in `sun.sun`
 *               (default). Kiosk browsers have no OS dark-mode setting to follow, so this is
 *               what lets the wall panels switch over without anyone touching them.
 *   'device' -> the device's own light/dark setting, as phones and desktops expect.
 *
 * With 'sun', a device still follows its own setting until Home Assistant has reported the sun.
 */
export const THEME_AUTO: 'sun' | 'device' = 'sun'

// Entities pinned to the Home view whether or not they're doing anything. The "On right now"
// section only surfaces a device while it's running, which is no use for something you want to
// start from the panel — a vacuum spends nearly all its life docked.
// For example: ['vacuum.robot', 'climate.living_room']
export const homeEntities: string[] = []

/**
 * Battery and status for a vacuum. Modern integrations (Roborock among them) publish these as
 * separate sensor entities rather than attributes, and there's no reliable way to derive their
 * ids, so they're mapped by hand. Leave an entry out and the card simply omits that detail.
 */
export const vacuumSensors: Record<string, { battery?: string; status?: string }> = {
  // 'vacuum.robot': {
  //   battery: 'sensor.robot_battery',
  //   status: 'sensor.robot_status',
  // },
}

// Camera entity ids shown in their own section on the Home view, in this order.
// For example: ['camera.driveway']
export const cameras: string[] = []

/**
 * What a camera tile shows. The tile is the camera's last event picture rather than a live
 * snapshot: Eufy battery cameras wake (and drain) for every snapshot, while the event image
 * arrives with the motion notification for free. The eufy-sdk integration publishes these as
 * separate entities, so they're mapped by hand like the vacuum's sensors. Leave a sensor out
 * and the tile simply never shows that badge.
 *
 * `detection` is the camera's event entity, whose state is when the last event happened. The
 * picture's own timestamp can't stand in for it: the bridge stamps a picture with the time it
 * fetched it, which after a restart is the restart, not the event.
 */
export const cameraEntities: Record<
  string,
  { eventImage: string; detection?: string; motion?: string; person?: string }
> = {
  // 'camera.driveway': {
  //   eventImage: 'image.driveway_last_event',
  //   detection: 'event.driveway_detection',
  //   motion: 'binary_sensor.driveway_motion',
  //   person: 'binary_sensor.driveway_person',
  // },
}

/**
 * What raises an alert on the panel: a banner when it fires, and an entry in the Home view's
 * Activity list. Doors alert on opening; cameras alert on a person, not plain motion — motion
 * trips on cars and branches several times a day, a person is worth looking up for.
 *
 * Labels are set here rather than read from Home Assistant because the integrations' own
 * names ("entry_sensor Door") don't read well in a sentence. `camera` links a person sensor to
 * the camera whose event picture the alert should show.
 */
export type AlertSource = { label: string; kind: 'door' | 'person'; camera?: string }

export const alertSources: Record<string, AlertSource> = {
  // 'binary_sensor.entry_contact': { label: 'Entry door', kind: 'door' },
  // 'binary_sensor.driveway_person': { label: 'Driveway camera', kind: 'person', camera: 'camera.driveway' },
}

/** How long an alert banner stays up before dismissing itself. */
export const ALERT_BANNER_SECONDS = 30

/**
 * Entities that ought to be reporting continuously, and how many minutes of silence makes that
 * suspicious.
 *
 * This is opt-in by hand because nothing in Home Assistant distinguishes the two cases: a lamp
 * nobody has touched since yesterday is perfectly healthy, a thermostat that hasn't spoken since
 * yesterday is broken. Only you know which is which.
 *
 * It matters most for cloud integrations such as Nest. When the login expires, the integration can
 * keep serving the last values it saw instead of going `unavailable`, so the panel would show
 * days-old numbers as if they were live. Pick a threshold longer than the longest gap a healthy
 * device leaves between updates.
 */
export const freshnessChecks: Record<string, number> = {
  // 'climate.living_room': 480,
}

/**
 * Update entities to report on the Home view. Leave empty to use every `update` entity Home
 * Assistant exposes — HA only switches one to `on` when there is genuinely something to install.
 * Naming entities here overrides the filtering below and reports exactly what you list.
 */
export const updateEntities: string[] = []

/**
 * Whether device firmware updates count.
 *
 * Off, because they drown out everything else. Home Assistant marks them `device_class:
 * 'firmware'`, and the zigbee bulbs report versions as raw build integers — four lines of
 * "Bulb 3 update available 16787456 → 16787968" above the one that says Home
 * Assistant Core is out of date. Software updates (core, OS, supervisor, add-ons, HACS
 * integrations) carry no device class, so excluding firmware leaves exactly the ones worth
 * walking over to the panel for.
 */
export const UPDATE_INCLUDE_FIRMWARE = false

/**
 * Every entity placed in a room, deduplicated. `homeEntities` is deliberately not folded in:
 * the Home view filters this list for its "On right now" section, and a pinned entity would
 * then render a second, identical tile the moment it switched on.
 *
 * A pinned entity may still be listed in a room, so useHomeSummary drops
 * anything pinned from "On right now" for the same reason.
 */
export const allEntityIds: string[] = [...new Set(rooms.flatMap((room) => room.entities))]

/** Domains that represent something you act on, as opposed to something you read. */
export const CONTROL_DOMAINS = ['light', 'switch', 'climate', 'cover', 'media_player', 'scene', 'vacuum']

/** Domains that are pure readouts and belong in the compact stat row, not the tile grid. */
export const READOUT_DOMAINS = ['sensor', 'binary_sensor']

// Weather entity shown in the Home view header.
// Leave empty to use the first weather entity Home Assistant exposes, which is usually what
// you want. Find it under Settings -> Devices & Services -> Entities, filtered to `weather`.
export const weatherEntity = ''
