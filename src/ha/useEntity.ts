import type { HassEntity } from 'home-assistant-js-websocket'
import { useHomeAssistant } from './HomeAssistantProvider'
import { isUnavailable } from './entityInfo'

export function useEntity(entityId: string): HassEntity | undefined {
  const { entities } = useHomeAssistant()
  return entities[entityId]
}

export type EntityStatus = {
  entity: HassEntity | undefined
  /** True only once we know the entity really is missing or offline — not while connecting. */
  unavailable: boolean
  /** True while the first state subscription is still in flight. */
  loading: boolean
}

/**
 * Distinguishes "still connecting" from "this entity is genuinely unavailable" so a reconnect
 * shows skeletons instead of turning the whole dashboard into a wall of error cards.
 */
export function useEntityStatus(entityId: string): EntityStatus {
  const { entities, connectionState } = useHomeAssistant()
  const entity = entities[entityId]
  const noStatesYet = Object.keys(entities).length === 0

  return {
    entity,
    unavailable: !noStatesYet && isUnavailable(entity),
    loading: noStatesYet && connectionState !== 'error',
  }
}
