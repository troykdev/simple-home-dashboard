import { useState } from 'react'
import { Icon } from '../../design/Icon'
import { accentForEntity, friendlyName, iconForEntity, stateLabel } from '../../ha/entityInfo'
import { useEntityStatus } from '../../ha/useEntity'
import { useServiceCall } from '../../ha/useServiceCall'
import { useLiveValue } from '../../hooks/useLiveValue'
import { Sheet } from '../common/Sheet'
import { Slider } from '../common/Slider'
import { EntityTile, TileSkeleton } from './EntityTile'
import { UnavailableCard } from './UnavailableCard'

export function CoverCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)
  const { call, isPending } = useServiceCall()
  const [detailOpen, setDetailOpen] = useState(false)

  const rawPosition = entity?.attributes.current_position as number | undefined
  const position = useLiveValue(rawPosition ?? 0, (value) =>
    call('cover', 'set_cover_position', { position: value }, { entity_id: entityId }),
  )

  if (loading) return <TileSkeleton />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const name = friendlyName(entity, entityId)
  const isOpen = entity.state !== 'closed'
  const runService = (service: string) => call('cover', service, undefined, { entity_id: entityId })

  return (
    <>
      <EntityTile
        icon={iconForEntity(entityId, entity)}
        name={name}
        state={rawPosition !== undefined ? `${stateLabel(entity.state)} · ${rawPosition}%` : stateLabel(entity.state)}
        accent={accentForEntity(entityId, entity)}
        active={isOpen}
        fill={rawPosition}
        pending={isPending}
        onDetail={rawPosition !== undefined ? () => setDetailOpen(true) : undefined}
      >
        <div className="segmented" role="group" aria-label={`${name} controls`}>
          <button type="button" disabled={isPending} onClick={() => runService('open_cover')}>
            Open
          </button>
          <button type="button" disabled={isPending} onClick={() => runService('stop_cover')}>
            Stop
          </button>
          <button type="button" disabled={isPending} onClick={() => runService('close_cover')}>
            Close
          </button>
        </div>
      </EntityTile>

      {detailOpen && (
        <Sheet title={name} subtitle={stateLabel(entity.state)} onClose={() => setDetailOpen(false)}>
          <label className="detail-field">
            <span className="detail-field__label">
              <Icon name="blinds" size={18} /> Position
            </span>
            <Slider
              label={`${name} position`}
              value={position.value}
              valueText={`${position.value}% open`}
              onChange={position.change}
              onCommit={position.release}
            />
          </label>
          <div className="detail-actions">
            <button type="button" className="pill-button" onClick={() => runService('close_cover')}>
              Close
            </button>
            <button type="button" className="pill-button" onClick={() => runService('stop_cover')}>
              Stop
            </button>
            <button type="button" className="pill-button" onClick={() => runService('open_cover')}>
              Open
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}
