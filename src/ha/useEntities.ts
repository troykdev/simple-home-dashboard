import { useMemo } from 'react'
import type { HassEntity } from 'home-assistant-js-websocket'
import { useHomeAssistant } from './HomeAssistantProvider'
import { getDomain } from './types'

export function useEntitiesByDomain(domain: string): HassEntity[] {
  const { entities } = useHomeAssistant()
  return useMemo(
    () => Object.values(entities).filter((entity) => getDomain(entity.entity_id) === domain),
    [entities, domain],
  )
}
