import { useCallback, useState } from 'react'
import { Icon, type IconName } from '../../design/Icon'
import { freshnessChecks } from '../../dashboard.config'
import { accentForEntity, climateStatusLabel, friendlyName, iconForEntity, stateLabel } from '../../ha/entityInfo'
import { describeAge, isStale, staleMinutes } from '../../ha/health'
import { useEntityStatus } from '../../ha/useEntity'
import { useServiceCall } from '../../ha/useServiceCall'
import { useClimateTarget } from '../../hooks/useClimateTarget'
import { useClock } from '../../hooks/useClock'
import { Sheet } from '../common/Sheet'
import { EntityTile, TileSkeleton } from './EntityTile'
import { UnavailableCard } from './UnavailableCard'

const MODE_ICONS: Record<string, IconName> = {
  off: 'power',
  heat: 'sun',
  cool: 'moon',
  heat_cool: 'auto',
  auto: 'auto',
  dry: 'water',
  fan_only: 'auto',
}

/** No leaf in the icon set, and a tree is the nearest thing that reads as "eco" at a glance. */
const PRESET_ICONS: Record<string, IconName> = {
  none: 'power',
  eco: 'tree',
  away: 'door',
  home: 'home',
  sleep: 'moon',
  comfort: 'sun',
  boost: 'lightning',
}

export function ClimateCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)
  const { call } = useServiceCall()
  const [detailOpen, setDetailOpen] = useState(false)
  // Ticks on the minute, which is all the resolution a staleness threshold measured in hours needs.
  const now = useClock()

  const commit = useCallback(
    (payload: Record<string, number>) => call('climate', 'set_temperature', payload, { entity_id: entityId }),
    [call, entityId],
  )
  const target = useClimateTarget(entity, commit)

  if (loading) return <TileSkeleton />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const name = friendlyName(entity, entityId)
  const current = entity.attributes.current_temperature as number | undefined
  const unit = (entity.attributes.unit_of_measurement as string | undefined) ?? '°'
  const modes = (entity.attributes.hvac_modes as string[] | undefined) ?? []
  const presets = (entity.attributes.preset_modes as string[] | undefined) ?? []
  const activePreset = entity.attributes.preset_mode as string | undefined
  const humidity = entity.attributes.current_humidity as number | undefined
  const isOff = entity.state === 'off'
  const status = climateStatusLabel(entity)

  // A thermostat that stopped reporting keeps serving its last reading, so the tile would go on
  // stating a setpoint and a room temperature with total confidence. Say how old they are
  // instead — the numbers stay on screen, but they stop claiming to be current.
  const stale = isStale(entityId, entity, freshnessChecks, now)
  const staleAge = stale ? staleMinutes(entity, now) : undefined

  // Always one decimal: the setpoint lands on a half degree as often as a whole one, and a readout
  // that grows and shrinks a character wide makes the stepper jump under the buttons.
  const targetText =
    target.mode === 'none' ? '—' : target.setpoints.map((value) => `${value.toFixed(1)}${unit}`).join(' – ')

  // Humidity rides along in the sheet's subtitle rather than on the tile: it's context you want
  // once you've opened the thermostat, not a second number competing with the setpoint.
  const detailSubtitle =
    [
      current !== undefined ? `Currently ${current}${unit}` : undefined,
      typeof humidity === 'number' ? `${Math.round(humidity)}% humidity` : undefined,
    ]
      .filter(Boolean)
      .join(' · ') || undefined

  return (
    <>
      <EntityTile
        icon={iconForEntity(entityId, entity)}
        name={name}
        state={
          // Short enough to survive the tile's truncation — the Home banner carries the full
          // sentence, and in a room view this line is the only warning there is.
          staleAge !== undefined
            ? `Last seen ${describeAge(staleAge)} ago`
            : current !== undefined
              ? `${status} · now ${current}${unit}`
              : status
        }
        accent={accentForEntity(entityId, entity)}
        active={!isOff && !stale}
        // Dims the tile without disabling the stepper: the write path to a thermostat can be
        // alive while its reporting is dead, so trying is still worth allowing.
        unavailable={stale}
        onDetail={() => setDetailOpen(true)}
      >
        <div className="stepper" role="group" aria-label={`${name} target temperature`}>
          <button
            type="button"
            className="stepper__button"
            aria-label="Decrease target temperature"
            disabled={!target.canDecrease}
            onClick={() => target.nudge(-target.step)}
          >
            <Icon name="minus" size={22} />
          </button>
          <span className="stepper__value" data-unconfirmed={target.unconfirmed || undefined}>
            <span aria-live="polite">{targetText}</span>
            <span className="stepper__caption">
              {target.mode === 'none' ? 'no setpoint' : target.unconfirmed ? 'sending…' : 'target'}
            </span>
          </span>
          <button
            type="button"
            className="stepper__button"
            aria-label="Increase target temperature"
            disabled={!target.canIncrease}
            onClick={() => target.nudge(target.step)}
          >
            <Icon name="plus" size={22} />
          </button>
        </div>
      </EntityTile>

      {detailOpen && (
        <Sheet
          title={name}
          subtitle={detailSubtitle}
          onClose={() => setDetailOpen(false)}
        >
          <div className="detail-readout">
            <button
              type="button"
              className="round-button"
              aria-label="Decrease target temperature"
              disabled={!target.canDecrease}
              onClick={() => target.nudge(-target.step)}
            >
              <Icon name="minus" size={26} />
            </button>
            <div className="detail-readout__value" data-unconfirmed={target.unconfirmed || undefined}>
              <span aria-live="polite">{targetText}</span>
              <span className="detail-readout__caption">
                {target.mode === 'none' ? 'No setpoint' : target.unconfirmed ? 'Sending…' : 'Target'}
              </span>
            </div>
            <button
              type="button"
              className="round-button"
              aria-label="Increase target temperature"
              disabled={!target.canIncrease}
              onClick={() => target.nudge(target.step)}
            >
              <Icon name="plus" size={26} />
            </button>
          </div>

          {target.mode === 'none' && (
            <p className="detail-note">
              {isOff
                ? 'This thermostat is off, so it has no target temperature. Pick a mode below to set one.'
                : "This thermostat isn't reporting a target temperature in its current mode."}
            </p>
          )}

          {modes.length > 0 && (
            <div className="detail-field">
              <span className="detail-field__label">Mode</span>
              <div className="detail-actions detail-actions--wrap">
                {modes.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className="pill-button"
                    data-selected={entity.state === mode || undefined}
                    onClick={() => call('climate', 'set_hvac_mode', { hvac_mode: mode }, { entity_id: entityId })}
                  >
                    <Icon name={MODE_ICONS[mode] ?? 'thermostat'} size={20} />
                    {stateLabel(mode)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* A lone preset is nothing to choose between, so the row only earns its space at two. */}
          {presets.length > 1 && (
            <div className="detail-field">
              <span className="detail-field__label">Preset</span>
              <div className="detail-actions detail-actions--wrap">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className="pill-button"
                    data-selected={activePreset === preset || undefined}
                    onClick={() => call('climate', 'set_preset_mode', { preset_mode: preset }, { entity_id: entityId })}
                  >
                    <Icon name={PRESET_ICONS[preset] ?? 'auto'} size={20} />
                    {stateLabel(preset)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Sheet>
      )}
    </>
  )
}
