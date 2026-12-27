import { renderHook } from '@testing-library/react'
import type { HassEntities } from 'home-assistant-js-websocket'
import { expect, it, vi } from 'vitest'
import { entities, entity } from '../test/entity'
import { useHomeSummary } from './useHomeSummary'

const mocks = vi.hoisted(() => ({ entities: {} as HassEntities }))

vi.mock('./HomeAssistantProvider', () => ({ useHomeAssistant: () => ({ entities: mocks.entities }) }))
vi.mock('../dashboard.config', () => {
  const rooms = [
    { name: 'Lounge', entities: ['light.lounge', 'switch.lamp', 'climate.lounge', 'vacuum.robot'] },
    { name: 'Kitchen', entities: ['light.kitchen', 'sensor.kitchen_temperature', 'binary_sensor.leak'] },
  ]
  return {
    rooms,
    allEntityIds: rooms.flatMap((room) => room.entities),
    homeEntities: ['vacuum.robot'],
    alertSources: {
      'binary_sensor.door': { label: 'Front door', kind: 'door' },
      'binary_sensor.person': { label: 'Driveway', kind: 'person' },
    },
  }
})

function summarise(states: HassEntities) {
  mocks.entities = states
  return renderHook(() => useHomeSummary()).result.current
}

const home = entities(
  entity('light.lounge', 'on'),
  entity('switch.lamp', 'on'),
  entity('climate.lounge', 'heat', { current_temperature: 20.5 }),
  entity('vacuum.robot', 'cleaning'),
  entity('light.kitchen', 'unavailable'),
  entity('sensor.kitchen_temperature', '19.2', { device_class: 'temperature', unit_of_measurement: '°C' }),
  entity('binary_sensor.leak', 'on', { device_class: 'moisture', friendly_name: 'Leak' }),
  entity('binary_sensor.door', 'on'),
  entity('binary_sensor.person', 'on'),
)

it('sums up what is on, unavailable and warm', () => {
  const summary = summarise(home)
  expect(summary.lightsOn).toEqual(['light.lounge', 'switch.lamp'])
  expect(summary.unavailableCount).toBe(1)
  expect(summary.indoorTemperature).toEqual({ value: 20.5, unit: '°' })
  expect(summary.roomSummaries).toMatchObject([
    { lightsOn: 2, totalControls: 4, temperature: 20.5 },
    { lightsOn: 0, totalControls: 1, temperature: 19.2, unit: '°C' },
  ])
})

it('leaves pinned devices out of "On right now", since they already have a card', () => {
  expect(summarise(home).activeControls).toEqual(['light.lounge', 'switch.lamp', 'climate.lounge'])
})

it('alerts on leaks and open doors, but not on a person', () => {
  expect(summarise(home).alerts.map((alert) => alert.name)).toEqual(['Leak', 'Front door open'])
})

it('does not call everything unavailable before the first states arrive', () => {
  expect(summarise({}).unavailableCount).toBe(0)
})
