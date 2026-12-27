import { useCallback, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'

type SliderProps = {
  value: number
  min?: number
  max?: number
  step?: number
  label: string
  valueText?: string
  disabled?: boolean
  tone?: 'warm' | 'cool' | 'accent' | 'temperature' | 'hue' | 'saturation'
  onChange: (value: number) => void
  onCommit?: () => void
}

/**
 * A thick, tap-anywhere slider rather than a native range input. On a wall panel the native
 * thumb is a ~26px target you have to hit precisely; here the whole bar is the target and a
 * tap jumps straight to the value. The readout sits outside the track so it never has to be
 * legible against the moving fill.
 */
export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  label,
  valueText,
  disabled = false,
  tone = 'accent',
  onChange,
  onCommit,
}: SliderProps) {
  const trackRef = useRef<HTMLDivElement>(null)

  const valueFromClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current
      if (!track) return value
      const rect = track.getBoundingClientRect()
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
      const raw = min + ratio * (max - min)
      return Math.min(max, Math.max(min, Math.round(raw / step) * step))
    },
    [max, min, step, value],
  )

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return
    event.currentTarget.setPointerCapture(event.pointerId)
    onChange(valueFromClientX(event.clientX))
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    onChange(valueFromClientX(event.clientX))
  }

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    onCommit?.()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return
    const page = Math.max(step, Math.round((max - min) / 10))
    const moves: Record<string, number> = {
      ArrowRight: value + step,
      ArrowUp: value + step,
      ArrowLeft: value - step,
      ArrowDown: value - step,
      PageUp: value + page,
      PageDown: value - page,
      Home: min,
      End: max,
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    onChange(Math.min(max, Math.max(min, moves[event.key])))
    onCommit?.()
  }

  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100

  return (
    <div className="slider-row">
      <div
        ref={trackRef}
        className="slider"
        data-tone={tone}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText}
        aria-disabled={disabled || undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
      >
        <div className="slider__fill" style={{ '--fill': `${pct}%` } as CSSProperties} />
      </div>
      <span className="slider__readout">{valueText ?? value}</span>
    </div>
  )
}
