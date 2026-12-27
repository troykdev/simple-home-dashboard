import { useMemo } from 'react'
import { weatherEntity as configuredWeather } from '../dashboard.config'
import type { IconName } from '../design/Icon'
import { useHomeAssistant } from './HomeAssistantProvider'
import { isUnavailable, weatherIcon, weatherLabel } from './entityInfo'
import { getDomain } from './types'

export type CurrentWeather = {
  temperature: number
  /** From the entity's `temperature_unit` attribute, e.g. "°F". */
  unit: string
  /** Human-readable condition, e.g. "Partly cloudy". */
  label: string
  icon: IconName
}

/**
 * Current conditions from a single weather entity: the one named in the config, or — when it
 * names none — the first weather entity Home Assistant exposes, so the feature works with no
 * configuration at all (the same rule useCalendarIds applies to calendars).
 *
 * Returns undefined whenever there is nothing trustworthy to show, so the caller can render
 * nothing rather than a placeholder: no weather entity, still connecting, or the entity is
 * unavailable or hasn't reported a temperature.
 */
export function useCurrentWeather(): CurrentWeather | undefined {
  const { entities } = useHomeAssistant()

  const entityId =
    configuredWeather || Object.keys(entities).filter((id) => getDomain(id) === 'weather').sort()[0]
  const entity = entityId ? entities[entityId] : undefined

  return useMemo(() => {
    if (!entity || isUnavailable(entity)) return undefined

    const temperature = entity.attributes.temperature
    if (typeof temperature !== 'number' || !Number.isFinite(temperature)) return undefined

    return {
      // Rounded because not every provider reports whole degrees — met.no does, others don't,
      // and a stray decimal in the hero row is noise at a glance.
      temperature: Math.round(temperature),
      // Weather entities carry `temperature_unit`; they have no `unit_of_measurement`.
      unit: (entity.attributes.temperature_unit as string) ?? '°',
      label: weatherLabel(entity.state),
      icon: weatherIcon(entity.state),
    }
  }, [entity])
}
