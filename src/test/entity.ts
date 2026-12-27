import type { HassEntities, HassEntity } from 'home-assistant-js-websocket'

/** A Home Assistant entity with only the parts a test cares about spelled out. */
export function entity(
  entityId: string,
  state: string,
  attributes: HassEntity['attributes'] = {},
  lastUpdated = '2026-06-15T12:00:00Z',
): HassEntity {
  return {
    entity_id: entityId,
    state,
    attributes,
    last_changed: lastUpdated,
    last_updated: lastUpdated,
    context: { id: '', user_id: null, parent_id: null },
  }
}

export function entities(...list: HassEntity[]): HassEntities {
  return Object.fromEntries(list.map((item) => [item.entity_id, item]))
}
