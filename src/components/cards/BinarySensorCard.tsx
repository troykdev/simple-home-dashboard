import { Icon } from '../../design/Icon'
import { friendlyName, iconForEntity } from '../../ha/entityInfo'
import { useEntityStatus } from '../../ha/useEntity'
import { UnavailableCard } from './UnavailableCard'

const ACTIVE_LABELS: Record<string, [string, string]> = {
  motion: ['Motion', 'Clear'],
  occupancy: ['Occupied', 'Empty'],
  presence: ['Home', 'Away'],
  door: ['Open', 'Closed'],
  window: ['Open', 'Closed'],
  opening: ['Open', 'Closed'],
  garage_door: ['Open', 'Closed'],
  moisture: ['Wet', 'Dry'],
  smoke: ['Smoke', 'Clear'],
  problem: ['Problem', 'OK'],
  battery: ['Low', 'OK'],
}

export function BinarySensorCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)

  if (loading) return <div className="stat stat--skeleton" aria-hidden="true" />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const deviceClass = entity.attributes.device_class as string | undefined
  const [onLabel, offLabel] = (deviceClass && ACTIVE_LABELS[deviceClass]) ?? ['Detected', 'Clear']
  const isActive = entity.state === 'on'

  return (
    <div className="stat" data-active={isActive || undefined}>
      <span className="stat__label">
        <Icon name={iconForEntity(entityId, entity)} size={16} />
        {friendlyName(entity, entityId)}
      </span>
      <span className="stat__value stat__value--text">{isActive ? onLabel : offLabel}</span>
    </div>
  )
}
