# Simple Home Dashboard

A custom Home Assistant dashboard, built as a responsive React + TypeScript web app. Connects directly to your
Home Assistant instance over your local network — no backend, no cloud relay.

Designed for three screens at once: a phone, a desktop browser, and a wall-mounted 10" 1024x600 touch panel.

![The Home view on a 1024x600 wall panel, with weather, calendar, scenes, a robot vacuum and a thermostat](docs/images/home.png)

| A room, in the dark theme | Brightness and colour for a light |
|---|---|
| ![The Living Room view in the dark theme, with lights, a thermostat, blinds and a speaker](docs/images/room-dark.png) | ![A sheet with sliders for a lamp's brightness, colour temperature and colour](docs/images/light-settings.png) |

<p align="center">
  <img src="docs/images/phone-home.png" width="260" alt="The Home view on a phone">
  &nbsp;&nbsp;
  <img src="docs/images/phone-room-dark.png" width="260" alt="The Living Room view on a phone, in the dark theme">
</p>

<p align="center"><em>Shown with an invented demo home.</em></p>

## Prerequisites

- Node.js 20.19+ or 22.12+
- A running Home Assistant instance reachable on your LAN
- A Home Assistant **long-lived access token**: in HA, go to your profile (click your name in the sidebar) →
  Security → "Long-lived access tokens" → Create Token. Read [Security](#security) before choosing which user
  creates it

## Getting started

```bash
npm install
npm run dev
```

Open the printed local URL in a browser. On first load you'll see a setup screen — enter your Home Assistant
URL (e.g. `http://homeassistant.local:8123`) and the access token, click **Test Connection**, then **Save & Continue**.

The first run also creates `src/dashboard.config.ts` from the example. It lists placeholder rooms, so most tiles
read "Unavailable" until you [add your own entities](#configuring-your-rooms-and-entities).

### Skipping the setup screen (optional)

For a personal, LAN-only deployment, you can bake your HA URL and token in as build-time defaults instead of
typing them in every time. Anyone who can open the dashboard can then read the token; see [Security](#security). Create a `.env.local` file (already covered by `.gitignore`, so it's never committed):

```
VITE_HA_URL=http://homeassistant.local:8123
VITE_HA_TOKEN=your-long-lived-access-token
```

Restart `npm run dev` (Vite only reads env files at startup) and the dashboard connects automatically, no setup
screen. It's still overridable: tap and hold the connection status badge to reopen settings and point at a
different instance — that choice is remembered until you clear browser storage. **Use built-in connection** on the
setup screen goes back to the values from `.env.local`.

## The interface

**Navigation.** A Home overview plus one view per room. On a phone the views are a bottom tab bar (the only
edge a thumb reaches); from 768px up it becomes a left rail, because on a 1024x600 panel vertical space is the
scarce resource and a top nav would eat 10% of the screen. The current view is kept in the URL hash, so a kiosk
that reloads itself comes back where it was.

**Home** answers three questions in order: is anything wrong (alerts appear only when something has actually
tripped), what's on right now, and which room do I want. Everything else lives in a room view — putting every
entity on one page is what turns a dashboard into a wall of noise.

**Tiles.** Almost every control uses one tile shape: a state-coloured icon, a name, and the state in words.
Tapping anywhere on the tile performs the obvious action (toggle the light); the chevron on the right opens a
detail sheet for brightness, colour temperature, HVAC mode, cover position or volume. Those are separate targets
so "adjust" can never be mistaken for "toggle". Brightness, cover position and volume also paint a level band
across the tile, readable from across the room without reading the number.

Sensors deliberately get a *different* shape — a compact readout with no tappable affordance — so a thermometer
never competes visually with a light switch.

**Touch.** In touch mode everything interactive is at least 48px, and the main targets 56px. Sliders are thick tap-anywhere
bars rather than native range inputs, whose ~26px thumb is a poor target on a wall panel. Dragging one commits
at most every 200ms instead of on every pixel of movement. Press and hold a light's tile to open its settings;
on a thermostat, vacuum or blind the whole header opens them.

Touch mode switches on when the browser reports a coarse pointer or the first time a real touch arrives. Kiosk
browsers don't always report touch screens honestly, so `?touch=1` (or `?touch=0`) in the URL forces it. Put it
in the kiosk's start URL, which also survives an `--incognito` browser forgetting everything on restart.

`?touchdebug` opens a calibration page: tap the middle of each crosshair a few times and it reports the average
offset and spread. A steady offset means the panel needs a libinput calibration matrix; a wide spread just means
an imprecise panel.

**Offline.** If Home Assistant becomes unreachable the dashboard keeps the last known states on screen and says
so in a banner, rather than blanking or turning every card into an error.

**Theme.** Auto, light or dark, picked from the Display sheet (tap the clock in the header) and remembered per
device — useful when the wall panel and the phone want different things. Auto goes dark from sunset to sunrise
using Home Assistant's `sun.sun`, since a kiosk browser has no OS setting to follow; set `THEME_AUTO` to
`'device'` in `dashboard.config.ts` to follow the device's own setting instead.

**Snow.** The Display sheet also turns falling snow on or off. It's off to begin with, remembered per device, never
gets in the way of a tap, and stays hidden on devices set to reduce motion.

**New Year countdown.** Beside the clock: days, hours and minutes, switching to seconds for the last 24 hours, then
"Happy New Year!" for the whole of January 1st.

## Running it on a wall panel

The layout switches to a denser "panel" profile on short, wide screens (`min-width: 768px` and
`max-height: 720px`), which covers the 1024x600 display. Point a kiosk-mode browser at the built site:

```bash
chromium-browser --kiosk --incognito http://<server-ip>:8080
```

For a full walkthrough with nginx and autostart, see [Raspberry Pi kiosk with nginx](docs/raspberry-pi.md).

The shell never scrolls as a whole — only the content area does — so there is no address-bar bounce or
rubber-banding to fight on a touch panel.

## Configuring your rooms and entities

Edit `src/dashboard.config.ts` — it's a plain list of rooms, each with a list of entity IDs, plus optional
settings for cameras, alerts, calendars and the theme. `npm run dev` and `npm run build` create it from
[`src/dashboard.config.example.ts`](src/dashboard.config.example.ts) if it's missing. It's gitignored, because a list
of your doors, cameras and rooms isn't something to publish. Find exact entity IDs in Home Assistant under **Settings → Devices & Services → Entities**.

Each room may also take an optional `icon`; omit it and one is guessed from the room name (living room, bedroom,
kitchen, bathroom, office, garage, garden, hallway).

Supported entity domains (each gets its own card type): `light`, `switch`, `climate`, `sensor`, `binary_sensor`,
`cover`, `media_player`, `scene`, `vacuum`, `camera`. Anything else, or an entity ID that doesn't exist in your HA instance, renders
as an "Unavailable" placeholder instead of breaking the page.

### Changing the title

The name in the header, the browser tab and the installed app is "Simple Home Dashboard" by default. To use your own,
set it in `.env.local`, then restart `npm run dev` or rebuild:

```
VITE_DASHBOARD_TITLE=Our House
```

A dashboard already added to a home screen may keep its old name until you remove it and add it again.

### Scenes (quick-access buttons)

1. In Home Assistant, go to **Settings → Automations & Scenes → Scenes → Add Scene**. Set the lights (and any
   other entities) to how you want them, name the scene, and save — HA captures those exact states.
2. Find the new scene's entity ID (e.g. `scene.movie_night`) under **Settings → Devices & Services → Entities**.
3. Add it to the `scenes` array in `src/dashboard.config.ts`:

   ```ts
   export const scenes: string[] = ['scene.movie_night', 'scene.good_morning', 'scene.bedtime']
   ```

Scenes render as one-tap buttons in a "Scenes" section on the Home view — tapping one instantly recalls that
saved lighting state and briefly confirms with "Activated", since a scene leaves no state of its own to check.

## Building & hosting

```bash
npm run build
```

This produces a static `dist/` folder — plain HTML/JS/CSS, no server runtime required. Serve it from any
always-on device on your LAN so it's reachable from your phone/iPad at any time — for example, the same
machine that runs Home Assistant, a NAS, or a home server:

```bash
npx serve -s dist -l 8080
```

Then open `http://<that-device-ip>:8080` on your phone and iPad, and bookmark it or add it to your home screen
(Safari → Share → Add to Home Screen) for an app-like, full-screen experience.

## Tests

```bash
npm test
```

This needs Node 22.13 or newer. The tests always use the example config, ignore your `.env.local` and never contact
Home Assistant or a server, so they are safe to run on a configured copy.

## Security

This dashboard is meant for a trusted home network. Don't expose it to the internet.

- **Use a separate Home Assistant user.** A long-lived token can do everything the user who created it can, and lasts
  for years. Create the token from a dedicated non-administrator user. Some integration warnings on the Home view may
  be missing without administrator rights.
- **A token in `.env.local` ends up in the build.** `VITE_HA_TOKEN` is compiled into the JavaScript in `dist/`, where
  anyone who can open the dashboard can read it. Never publish a `dist/` built this way, including in a release, a
  container image or a static host.
- **Without `.env.local`, the token is kept in the browser's `localStorage`**, readable through devtools. Don't use the
  dashboard on a shared or public device.
- **Over plain `http://`, the token and everything on screen cross your network unencrypted.** Use HTTPS for both the
  dashboard and Home Assistant on any network you don't fully trust.
- **If a token may have leaked**, delete it from your Home Assistant profile under Security. It stops working at once.

## Known limitations

- **Mixed content**: if this dashboard is ever served over `https://` while Home Assistant is plain `http://`,
  browsers will block the connection. Keep both on plain `http://` on your LAN, or put both behind HTTPS.
- To change the HA URL or rotate the token later, press and hold the connection status dot in the dashboard header for about a second.

## Scope

**Included**: lights, switches, climate, sensors, binary sensors, covers, media players, vacuums,
calendars, weather and camera event pictures; door and person alerts; manually configured rooms; live state sync and control; connection status with automatic reconnect; responsive layout for phone,
desktop and a 1024x600 wall panel; light/dark theming; installable as a home-screen PWA.

**Not included (by design, for now)**: live camera video, automation/scene authoring, energy/history graphing,
multi-user support, voice control, and automatic discovery of rooms/entities from Home Assistant's area registry.

## License

[MIT](LICENSE)
