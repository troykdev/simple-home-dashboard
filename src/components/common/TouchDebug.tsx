import { useState, type PointerEvent as ReactPointerEvent } from 'react'
import { touchModeSource } from '../../design/touchMode'

type Tap = { x: number; y: number; target: number; type: string }

/** Where the crosshairs sit, as fractions of the viewport: four corners and the middle. */
const TARGETS = [
  [0.12, 0.15],
  [0.88, 0.15],
  [0.5, 0.5],
  [0.12, 0.85],
  [0.88, 0.85],
] as const

const MEDIA = ['(pointer: coarse)', '(pointer: fine)', '(any-pointer: coarse)', '(hover: hover)']

function mean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function spread(values: number[]) {
  const centre = mean(values)
  return Math.sqrt(mean(values.map((value) => (value - centre) ** 2)))
}

const px = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(0)}px`

/**
 * `?touchdebug`: a full-screen calibration page for the panels. Tap the middle of each crosshair a
 * few times and it reports how far off the screen registers. A steady offset in one direction is a
 * calibration problem, fixed once on the device with a libinput calibration matrix. A wide spread
 * around the right spot is just an imprecise panel, and needs bigger targets instead.
 */
export function TouchDebug() {
  const [taps, setTaps] = useState<Tap[]>([])
  const [open, setOpen] = useState(true)

  if (!open) return null

  const record = (event: ReactPointerEvent) => {
    const { clientX: x, clientY: y } = event
    const distances = TARGETS.map(([fx, fy]) => Math.hypot(fx * innerWidth - x, fy * innerHeight - y))
    const target = distances.indexOf(Math.min(...distances))
    setTaps((current) => [...current, { x, y, target, type: event.pointerType }])
  }

  const close = () => {
    const url = new URL(location.href)
    url.searchParams.delete('touchdebug')
    history.replaceState(null, '', url)
    setOpen(false)
  }

  const offsets = taps.map((tap) => ({
    dx: tap.x - TARGETS[tap.target][0] * innerWidth,
    dy: tap.y - TARGETS[tap.target][1] * innerHeight,
  }))
  const last = taps.at(-1)

  return (
    <div className="touch-debug" onPointerDown={record}>
      {TARGETS.map(([fx, fy], index) => (
        <span key={index} className="touch-debug__target" style={{ left: `${fx * 100}%`, top: `${fy * 100}%` }} />
      ))}
      {taps.map((tap, index) => (
        <span key={index} className="touch-debug__dot" style={{ left: tap.x, top: tap.y }} />
      ))}

      <div className="touch-debug__panel" onPointerDown={(event) => event.stopPropagation()}>
        <strong>Touch check</strong>
        <span>Touch mode: {document.documentElement.hasAttribute('data-touch') ? 'on' : 'off'} ({touchModeSource()})</span>
        {MEDIA.map((query) => (
          <span key={query}>
            {query}: {matchMedia(query).matches ? 'yes' : 'no'}
          </span>
        ))}
        <span>
          Viewport {innerWidth}×{innerHeight} @ {devicePixelRatio}x
        </span>
        {last && <span>Last tap: {last.type}</span>}
        {offsets.length > 0 && (
          <>
            <span>Taps: {offsets.length}</span>
            <span>
              Average offset: {px(mean(offsets.map((o) => o.dx)))} across, {px(mean(offsets.map((o) => o.dy)))} down
            </span>
            <span>
              Spread: ±{spread(offsets.map((o) => o.dx)).toFixed(0)}px across, ±{spread(offsets.map((o) => o.dy)).toFixed(0)}px down
            </span>
          </>
        )}
        <div className="touch-debug__actions">
          <button type="button" className="pill-button" onClick={() => setTaps([])}>
            Clear
          </button>
          <button type="button" className="pill-button" onClick={close}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
