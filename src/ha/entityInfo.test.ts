import { describe, expect, it } from 'vitest'
import { entity } from '../test/entity'
import {
  brightnessPct,
  climateStatusLabel,
  friendlyName,
  isActive,
  roomIcon,
  stateLabel,
  supportsBrightness,
  supportsColor,
  weatherLabel,
} from './entityInfo'

describe('isActive', () => {
  it.each([
    ['light.a', 'on', true],
    ['light.a', 'off', false],
    ['light.a', 'unavailable', false],
    ['cover.a', 'closed', false],
    ['climate.a', 'heat', true],
    ['climate.a', 'off', false],
    ['vacuum.a', 'docked', false],
    ['vacuum.a', 'cleaning', true],
    // A vacuum stuck in the middle of the floor is worth showing.
    ['vacuum.a', 'error', true],
  ])('%s that is %s: %s', (id, state, expected) => {
    expect(isActive(entity(id, state))).toBe(expected)
  })

  it('treats a missing entity as inactive', () => {
    expect(isActive(undefined)).toBe(false)
  })
})

describe('names and labels', () => {
  it('falls back to a readable form of the entity id', () => {
    expect(friendlyName(entity('light.a', 'on', { friendly_name: 'Lamp' }), 'light.a')).toBe('Lamp')
    expect(friendlyName(undefined, 'light.living_room')).toBe('Living Room')
  })

  it('tidies up states it has no wording for', () => {
    expect(stateLabel('not_home')).toBe('Not Home')
    expect(weatherLabel('partlycloudy')).toBe('Partly cloudy')
  })

  it('guesses a room icon from its name', () => {
    expect(roomIcon('Main Bedroom')).toBe('bed')
    expect(roomIcon('Somewhere')).toBe('grid')
  })
})

describe('climateStatusLabel', () => {
  const status = (state: string, hvac_action?: string) =>
    climateStatusLabel(entity('climate.a', state, hvac_action ? { hvac_action } : {}))

  it('says what the equipment is doing, not just the mode it is set to', () => {
    expect(status('heat', 'heating')).toBe('Heating')
    expect(status('heat', 'idle')).toBe('Heat, idle')
    expect(status('heat_cool', 'cooling')).toBe('Cooling')
  })

  it('falls back to the mode when no action is reported', () => {
    expect(status('heat')).toBe('Heating')
    expect(status('off', 'idle')).toBe('Off')
  })
})

describe('lights', () => {
  const light = (attributes: object) => entity('light.a', 'on', attributes)

  it('never shows a lit light as 0%', () => {
    expect(brightnessPct(light({ brightness: 1 }))).toBe(1)
    expect(brightnessPct(light({ brightness: 255 }))).toBe(100)
  })

  it('offers only the controls the bulb has', () => {
    const plain = light({ supported_color_modes: ['onoff'] })
    const white = light({ supported_color_modes: ['color_temp'] })
    const colour = light({ supported_color_modes: ['color_temp', 'xy'] })
    expect([plain, white, colour].map(supportsBrightness)).toEqual([false, true, true])
    expect([plain, white, colour].map(supportsColor)).toEqual([false, false, true])
  })
})
