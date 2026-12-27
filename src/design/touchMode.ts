/**
 * Touch mode: the larger hit targets for finger-driven screens, switched on by `data-touch` on
 * the root element.
 *
 * `pointer: coarse` alone can't be trusted to find the panels. WPE WebKit on the PF1007L frame and
 * Chromium under labwc both decide it from what the platform reports, and a touchscreen that
 * arrives as an emulated mouse reads as `fine`. So there are three ways in, checked in order:
 *
 *   1. `?touch=1` / `?touch=0` in the URL — an explicit override, remembered from then on, so a
 *      kiosk's start URL can settle it once.
 *   2. Any pointer the browser reports as coarse.
 *   3. The first real touch event — remembered too, so the next boot starts at full size instead
 *      of growing under the first tap.
 */

const STORAGE_KEY = 'simple-home-dashboard:touch'

type Stored = 'on' | 'off' | 'seen'

function readStored(): Stored | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'on' || value === 'off' || value === 'seen' ? value : null
  } catch {
    return null
  }
}

function store(value: Stored) {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Private mode or blocked storage: touch mode still applies for this page load.
  }
}

export type TouchModeSource = 'url' | 'stored' | 'media' | 'touch-event' | 'none'

let source: TouchModeSource = 'none'

/** Why touch mode is (or isn't) on — shown by the `?touchdebug` overlay. */
export function touchModeSource() {
  return source
}

function enable(why: TouchModeSource) {
  source = why
  document.documentElement.setAttribute('data-touch', '')
}

export function initTouchMode() {
  const param = new URLSearchParams(location.search).get('touch')
  if (param === '1' || param === '0') store(param === '1' ? 'on' : 'off')

  const stored = readStored()
  if (stored === 'off') {
    source = param === '0' ? 'url' : 'stored'
    return
  }
  if (stored === 'on') return enable(param === '1' ? 'url' : 'stored')
  if (stored === 'seen') return enable('stored')
  if (matchMedia('(any-pointer: coarse)').matches) return enable('media')

  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return
    window.removeEventListener('pointerdown', onPointerDown, true)
    store('seen')
    enable('touch-event')
  }
  window.addEventListener('pointerdown', onPointerDown, true)
}
