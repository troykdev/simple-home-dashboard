import { Icon } from '../../design/Icon'
import { friendlyName } from '../../ha/entityInfo'
import { useEntity } from '../../ha/useEntity'

export function UnavailableCard({ entityId }: { entityId: string }) {
  const entity = useEntity(entityId)

  return (
    <div className="tile" data-unavailable="true" data-accent="neutral">
      <div className="tile__row">
        <div className="tile__primary">
          <span className="tile__puck">
            <Icon name="offline" size={24} />
          </span>
          <span className="tile__text">
            <span className="tile__name">{friendlyName(entity, entityId)}</span>
            <span className="tile__state">Unavailable</span>
          </span>
        </div>
      </div>
    </div>
  )
}
