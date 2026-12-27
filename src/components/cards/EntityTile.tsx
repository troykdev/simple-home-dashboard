import type { CSSProperties, ReactNode } from 'react'
import { Icon, type IconName } from '../../design/Icon'
import type { Accent } from '../../ha/entityInfo'
import { useLongPress } from '../../hooks/useLongPress'

type EntityTileProps = {
  icon: IconName
  name: string
  /** Secondary line: the current state in words. */
  state: string
  accent?: Accent
  active?: boolean
  /** 0-100 — paints a subtle level fill across the tile (brightness, position, volume). */
  fill?: number
  pending?: boolean
  unavailable?: boolean
  /** Primary action, fired by tapping anywhere on the tile. */
  onActivate?: () => void
  activateLabel?: string
  /**
   * Opens the detail sheet. With `onActivate` it gets its own wide target beside the toggle, plus
   * press-and-hold anywhere on the header. Without one, the whole header opens it.
   */
  onDetail?: () => void
  /** Inline controls rendered under the tile header (climate stepper, media transport). */
  children?: ReactNode
  span?: 'full'
}

/**
 * One consistent tile shape for every domain. Using a single primitive for ~80% of the
 * dashboard is what keeps a wall of entities scannable — the eye learns one layout and then
 * only has to read icon colour and the second line.
 */
export function EntityTile({
  icon,
  name,
  state,
  accent = 'neutral',
  active = false,
  fill,
  pending = false,
  unavailable = false,
  onActivate,
  activateLabel,
  onDetail,
  children,
  span,
}: EntityTileProps) {
  // A tile with nothing to toggle (thermostat, vacuum, cover) used to leave its whole header dead
  // and the settings behind a 48px chevron. On an imprecise panel that strip is easy to miss, so
  // there the header itself is the way in, chevron included.
  const headerOpensDetail = !onActivate && onDetail !== undefined
  const Primary = onActivate || headerOpensDetail ? 'button' : 'div'
  // Only where a tap already means something else; a header that opens the sheet needs no hold.
  const { holding, handlers } = useLongPress(onActivate ? onDetail : undefined)

  return (
    <div
      className="tile"
      data-accent={accent}
      data-active={active || undefined}
      data-unavailable={unavailable || undefined}
      data-pending={pending || undefined}
      data-holding={holding || undefined}
      data-span={span}
    >
      {fill !== undefined && fill > 0 && <div className="tile__fill" style={{ '--fill': `${fill}%` } as CSSProperties} aria-hidden="true" />}
      <div className="tile__row" {...handlers}>
        <Primary
          type={Primary === 'button' ? 'button' : undefined}
          className="tile__primary"
          disabled={onActivate ? pending || unavailable : undefined}
          aria-pressed={onActivate ? active : undefined}
          aria-label={headerOpensDetail ? `${name} settings` : activateLabel}
          onClick={onActivate ?? onDetail}
        >
          <span className="tile__puck">
            <Icon name={icon} size={24} />
          </span>
          <span className="tile__text">
            <span className="tile__name">{name}</span>
            <span className="tile__state">{state}</span>
          </span>
          {headerOpensDetail && (
            <span className="tile__chevron" aria-hidden="true">
              <Icon name="chevronRight" size={20} />
            </span>
          )}
        </Primary>
        {onActivate && onDetail && (
          <button type="button" className="tile__detail" aria-label={`${name} settings`} onClick={onDetail}>
            <span className="tile__detail-pill">
              <Icon name="chevronRight" size={20} />
            </span>
          </button>
        )}
      </div>
      {children && <div className="tile__controls">{children}</div>}
    </div>
  )
}

/** Shown while the initial entity subscription is still in flight. */
export function TileSkeleton() {
  return (
    <div className="tile tile--skeleton" aria-hidden="true">
      <div className="tile__row">
        <div className="tile__primary">
          <span className="tile__puck" />
          <span className="tile__text">
            <span className="skeleton skeleton--name" />
            <span className="skeleton skeleton--state" />
          </span>
        </div>
      </div>
    </div>
  )
}
