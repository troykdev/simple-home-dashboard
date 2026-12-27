import { useMemo } from 'react'
import { alertSources, allEntityIds, homeEntities, rooms, type RoomConfig } from '../dashboard.config'
import { useHomeAssistant } from './HomeAssistantProvider'
import { isActive, isUnavailable } from './entityInfo'
import { getDomain } from './types'

/** Binary sensors worth promoting to the top of the Home view when they trip. */
const ALERTING_CLASSES = new Set(['door', 'window', 'opening', 'garage_door', 'moisture', 'smoke', 'gas', 'problem'])

export type RoomSummary = {
  room: RoomConfig
  lightsOn: number
  totalControls: number
  temperature: number | undefined
  unit: string
}

export type HomeSummary = {
  lightsOn: string[]
  activeControls: string[]
  alerts: { entityId: string; name: string }[]
  unavailableCount: number
  indoorTemperature: { value: number; unit: string } | undefined
  roomSummaries: RoomSummary[]
}

export function useHomeSummary(): HomeSummary {
  const { entities } = useHomeAssistant()

  return useMemo(() => {
    const lightsOn: string[] = []
    const activeControls: string[] = []
    const alerts: { entityId: string; name: string }[] = []
    let unavailableCount = 0
    let indoorTemperature: { value: number; unit: string } | undefined

    for (const entityId of allEntityIds) {
      const entity = entities[entityId]
      const domain = getDomain(entityId)

      if (Object.keys(entities).length > 0 && isUnavailable(entity)) {
        unavailableCount += 1
        continue
      }

      if ((domain === 'light' || domain === 'switch') && entity?.state === 'on') {
        lightsOn.push(entityId)
      }

      // A pinned entity already has a permanent card on Home, so it's excluded here rather than
      // in the view: "On right now" reports this list's length, and a card the section doesn't
      // render must not pad its count either.
      if (
        ['light', 'switch', 'climate', 'cover', 'media_player', 'vacuum'].includes(domain) &&
        isActive(entity) &&
        !homeEntities.includes(entityId)
      ) {
        activeControls.push(entityId)
      }

      if (domain === 'binary_sensor' && entity?.state === 'on') {
        const deviceClass = entity.attributes.device_class as string | undefined
        if (deviceClass && ALERTING_CLASSES.has(deviceClass)) {
          alerts.push({ entityId, name: (entity.attributes.friendly_name as string) ?? entityId })
        }
      }

      if (!indoorTemperature) {
        const current = entity?.attributes.current_temperature
        if (domain === 'climate' && typeof current === 'number') {
          indoorTemperature = {
            value: current,
            unit: (entity?.attributes.unit_of_measurement as string) ?? '°',
          }
        }
      }
    }

    // Doors are alert sources rather than room entities, so the loop above never sees them. An
    // open one belongs in the strip for as long as it stays open — the banner only marks the
    // moment it opened.
    for (const [entityId, source] of Object.entries(alertSources)) {
      if (source.kind !== 'door' || entities[entityId]?.state !== 'on') continue
      if (alerts.some((alert) => alert.entityId === entityId)) continue
      alerts.push({ entityId, name: `${source.label} open` })
    }

    const roomSummaries: RoomSummary[] = rooms.map((room) => {
      let roomLightsOn = 0
      let totalControls = 0
      let temperature: number | undefined
      let unit = '°'

      for (const entityId of room.entities) {
        const entity = entities[entityId]
        const domain = getDomain(entityId)
        if (['light', 'switch', 'climate', 'cover', 'media_player', 'vacuum'].includes(domain)) totalControls += 1
        if ((domain === 'light' || domain === 'switch') && entity?.state === 'on') roomLightsOn += 1
        if (temperature === undefined) {
          const current = entity?.attributes.current_temperature ?? (domain === 'sensor' && entity?.attributes.device_class === 'temperature' ? Number(entity.state) : undefined)
          if (typeof current === 'number' && Number.isFinite(current)) {
            temperature = current
            unit = (entity?.attributes.unit_of_measurement as string) ?? '°'
          }
        }
      }

      return { room, lightsOn: roomLightsOn, totalControls, temperature, unit }
    })

    return { lightsOn, activeControls, alerts, unavailableCount, indoorTemperature, roomSummaries }
  }, [entities])
}
