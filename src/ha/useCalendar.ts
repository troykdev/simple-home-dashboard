import { useMemo } from 'react'
import { calendars as configuredCalendars } from '../dashboard.config'
import { useHomeAssistant } from './HomeAssistantProvider'
import { friendlyName } from './entityInfo'
import { getDomain } from './types'

/**
 * The calendar entities to show: whatever the config names, or — when it names none — every
 * calendar entity Home Assistant exposes, so the feature works with no configuration at all.
 */
export function useCalendarIds(): string[] {
  const { entities } = useHomeAssistant()
  const present = Object.keys(entities)
    .filter((id) => getDomain(id) === 'calendar')
    .sort()
    .join(',')

  return useMemo(() => {
    const available = present ? present.split(',') : []
    if (configuredCalendars.length === 0) return available
    return configuredCalendars.filter((id) => available.includes(id))
  }, [present])
}

/** Display names for the calendars, resolved from live entity state. */
export function useCalendarNames(calendarIds: string[]): Record<string, string> {
  const { entities } = useHomeAssistant()
  const names: Record<string, string> = {}
  for (const id of calendarIds) names[id] = friendlyName(entities[id], id)
  return names
}
