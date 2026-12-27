import { Icon } from '../../design/Icon'
import { friendlyName, iconForEntity } from '../../ha/entityInfo'
import { useEntityStatus } from '../../ha/useEntity'
import { UnavailableCard } from './UnavailableCard'

/**
 * Sensors are readouts, not controls, so they deliberately get a different shape from the
 * control tiles — the value leads and there is nothing that looks tappable.
 */
export function SensorCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)

  if (loading) return <div className="stat stat--skeleton" aria-hidden="true" />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const unit = (entity.attributes.unit_of_measurement as string | undefined) ?? ''
  const numeric = Number(entity.state)
  const value = Number.isFinite(numeric) ? Math.round(numeric * 10) / 10 : entity.state

  return (
    <div className="stat">
      <span className="stat__label">
        <Icon name={iconForEntity(entityId, entity)} size={16} />
        {friendlyName(entity, entityId)}
      </span>
      <span className="stat__value">
        {value}
        {unit && <span className="stat__unit">{unit}</span>}
      </span>
    </div>
  )
}
