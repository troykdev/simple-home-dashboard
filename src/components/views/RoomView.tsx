import { Icon } from '../../design/Icon'
import { READOUT_DOMAINS, type RoomConfig } from '../../dashboard.config'
import { roomIcon } from '../../ha/entityInfo'
import { getDomain } from '../../ha/types'
import { useHomeAssistant } from '../../ha/HomeAssistantProvider'
import { useServiceCall } from '../../ha/useServiceCall'
import { EntityCard } from '../layout/EntityCard'

/**
 * Controls and readouts are separated on purpose: giving a thermometer the same visual weight
 * as a light switch is the "data dump" failure mode. Controls lead, readings sit underneath.
 */
export function RoomView({ room }: { room: RoomConfig }) {
  const { entities } = useHomeAssistant()
  const { call, isPending } = useServiceCall()

  const controls = room.entities.filter((id) => !READOUT_DOMAINS.includes(getDomain(id)))
  const readouts = room.entities.filter((id) => READOUT_DOMAINS.includes(getDomain(id)))

  const switchable = room.entities.filter((id) => ['light', 'switch'].includes(getDomain(id)))
  const anyOn = switchable.some((id) => entities[id]?.state === 'on')

  const setAll = (on: boolean) => {
    if (switchable.length === 0) return
    call('homeassistant', on ? 'turn_on' : 'turn_off', undefined, { entity_id: switchable })
  }

  return (
    <div className="view">
      <section className="room-header">
        <span className="room-header__icon" data-active={anyOn || undefined}>
          <Icon name={room.icon ?? roomIcon(room.name)} size={26} />
        </span>
        <h2 className="room-header__title">{room.name}</h2>
        {switchable.length > 0 && (
          <div className="room-header__actions">
            <button type="button" className="pill-button pill-button--compact" disabled={isPending} onClick={() => setAll(true)}>
              <Icon name="bulb" size={16} /> All on
            </button>
            <button type="button" className="pill-button pill-button--compact" disabled={isPending || !anyOn} onClick={() => setAll(false)}>
              <Icon name="power" size={16} /> All off
            </button>
          </div>
        )}
      </section>

      {controls.length > 0 && (
        <div className="tile-grid">
          {controls.map((entityId) => (
            <EntityCard key={entityId} entityId={entityId} />
          ))}
        </div>
      )}

      {readouts.length > 0 && (
        <section className="section">
          <h3 className="section__title">Readings</h3>
          <div className="stat-grid">
            {readouts.map((entityId) => (
              <EntityCard key={entityId} entityId={entityId} />
            ))}
          </div>
        </section>
      )}

      {room.entities.length === 0 && <p className="empty-state">No entities configured for this room yet.</p>}
    </div>
  )
}
