import type { CSSProperties } from 'react'

const FLAKE_COUNT = 40

const between = (min: number, max: number) => min + Math.random() * (max - min)

// Rolled once per page load, so turning snow off and on again doesn't reshuffle it.
const FLAKES = Array.from({ length: FLAKE_COUNT }, (_, index) => {
  // 0 is far away, 1 is close: near flakes are bigger, brighter and fall faster.
  const depth = Math.random()
  const fall = 18 - depth * 9 + between(-1, 1)
  return {
    // One flake per column, jittered, so chance never leaves a bare strip.
    left: `${((index + Math.random()) / FLAKE_COUNT) * 100}%`,
    '--size': `${3 + depth * 5}px`,
    '--opacity': 0.45 + depth * 0.45,
    '--fall': `${fall}s`,
    // Negative delays start each flake part-way down, so the screen is already full of snow.
    '--fall-delay': `${-Math.random() * fall}s`,
    '--sway': `${between(8, 26)}px`,
    '--sway-time': `${between(2.5, 5)}s`,
  } as CSSProperties
})

/**
 * Falling snow over the whole dashboard. Never takes a tap, and sits below sheets and alerts.
 *
 * Plain elements moved by CSS transforms rather than a canvas: a full-screen canvas is redrawn
 * and re-uploaded every frame, which is the kind of work the PF1007L's Mali-400 stutters on.
 */
export function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {FLAKES.map((style, index) => (
        <span key={index} className="snow__flake" style={style} />
      ))}
    </div>
  )
}
