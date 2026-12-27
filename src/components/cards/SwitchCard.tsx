import { useEntityStatus } from '../../ha/useEntity'
import { useServiceCall } from '../../ha/useServiceCall'
import { friendlyName, iconForEntity } from '../../ha/entityInfo'
import { EntityTile, TileSkeleton } from './EntityTile'
import { UnavailableCard } from './UnavailableCard'

export function SwitchCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)
  const { call, isPending } = useServiceCall()

  if (loading) return <TileSkeleton />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const isOn = entity.state === 'on'
  const name = friendlyName(entity, entityId)

  return (
    <EntityTile
      icon={iconForEntity(entityId, entity)}
      name={name}
      state={isOn ? 'On' : 'Off'}
      accent={isOn ? 'green' : 'neutral'}
      active={isOn}
      pending={isPending}
      activateLabel={`Turn ${isOn ? 'off' : 'on'} ${name}`}
      onActivate={() => call('switch', isOn ? 'turn_off' : 'turn_on', undefined, { entity_id: entityId })}
    />
  )
}
