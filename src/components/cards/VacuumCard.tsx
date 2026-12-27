import { useState } from 'react'
import { Icon } from '../../design/Icon'
import { vacuumSensors } from '../../dashboard.config'
import { accentForEntity, friendlyName, iconForEntity, isUnavailable, stateLabel } from '../../ha/entityInfo'
import { useEntity, useEntityStatus } from '../../ha/useEntity'
import { useServiceCall } from '../../ha/useServiceCall'
import { Sheet } from '../common/Sheet'
import { EntityTile, TileSkeleton } from './EntityTile'
import { UnavailableCard } from './UnavailableCard'

/**
 * Start / Pause / Dock sit on the tile because those are the three things anyone walking past the
 * panel actually wants. Fan speed and Locate are one tap deeper — picking a suction level is a
 * decision, not a reflex, and Locate makes the robot shriek.
 */
export function VacuumCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)
  const { call, isPending } = useServiceCall()
  const [detailOpen, setDetailOpen] = useState(false)

  const sensors = vacuumSensors[entityId]
  const batteryEntity = useEntity(sensors?.battery ?? '')
  const statusEntity = useEntity(sensors?.status ?? '')

  if (loading) return <TileSkeleton />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const name = friendlyName(entity, entityId)
  const state = entity.state
  const isDocked = state === 'docked'

  // The status sensor is the better label where it exists: the vacuum entity only knows `docked`,
  // while the sensor distinguishes charging from a full battery sitting on the dock.
  const statusText = isUnavailable(statusEntity) ? stateLabel(state) : stateLabel(statusEntity!.state)
  const battery = isUnavailable(batteryEntity) ? undefined : Number(batteryEntity!.state)
  const batteryText = battery !== undefined && Number.isFinite(battery) ? `${Math.round(battery)}%` : undefined

  const fanSpeed = entity.attributes.fan_speed as string | undefined
  const fanSpeeds = (entity.attributes.fan_speed_list as string[] | undefined) ?? []

  // Shared by the tile's second line and the sheet's subtitle. Battery rides along here rather
  // than getting its own field in the sheet — a lone value inside `.detail-note` (a bordered
  // callout meant for prose) reads as a disabled text input.
  const summaryText = batteryText ? `${statusText} · ${batteryText}` : statusText

  const runService = (service: string) => call('vacuum', service, undefined, { entity_id: entityId })

  return (
    <>
      <EntityTile
        icon={iconForEntity(entityId, entity)}
        name={name}
        state={summaryText}
        accent={accentForEntity(entityId, entity)}
        active={!isDocked}
        pending={isPending}
        onDetail={() => setDetailOpen(true)}
      >
        <div className="segmented" role="group" aria-label={`${name} controls`}>
          <button type="button" disabled={isPending || state === 'cleaning'} onClick={() => runService('start')}>
            Start
          </button>
          <button type="button" disabled={isPending || state !== 'cleaning'} onClick={() => runService('pause')}>
            Pause
          </button>
          <button type="button" disabled={isPending || isDocked} onClick={() => runService('return_to_base')}>
            Dock
          </button>
        </div>
      </EntityTile>

      {detailOpen && (
        <Sheet title={name} subtitle={summaryText} onClose={() => setDetailOpen(false)}>
          <div className="detail-actions">
            <button type="button" className="pill-button" onClick={() => runService('locate')}>
              <Icon name="mapPin" size={20} /> Locate
            </button>
            <button type="button" className="pill-button" disabled={isDocked} onClick={() => runService('stop')}>
              <Icon name="stop" size={20} /> Stop
            </button>
            <button type="button" className="pill-button" disabled={isDocked} onClick={() => runService('return_to_base')}>
              <Icon name="home" size={20} /> Dock
            </button>
          </div>

          {fanSpeeds.length > 0 && (
            <div className="detail-field">
              <span className="detail-field__label">Suction</span>
              <div className="detail-actions detail-actions--wrap">
                {fanSpeeds.map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    className="pill-button"
                    data-selected={speed === fanSpeed || undefined}
                    onClick={() => call('vacuum', 'set_fan_speed', { fan_speed: speed }, { entity_id: entityId })}
                  >
                    {stateLabel(speed)}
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
