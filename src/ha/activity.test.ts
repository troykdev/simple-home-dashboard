import { describe, expect, it, vi } from 'vitest'
import { alertVerb, buildEntries, formatDuration, pictureMatchesEvent } from './activity'

vi.mock('../dashboard.config', () => ({
  alertSources: {
    'binary_sensor.door': { label: 'Front door', kind: 'door' },
    'binary_sensor.person': { label: 'Driveway', kind: 'person' },
  },
}))

const door = (state: string, when: number) => ({ entityId: 'binary_sensor.door', state, when })
const person = (state: string, when: number) => ({ entityId: 'binary_sensor.person', state, when })

describe('buildEntries', () => {
  it('lists alerts newest first, with how long each door stayed open', () => {
    const entries = buildEntries([
      door('on', 1000),
      person('on', 2000),
      person('off', 3000),
      door('off', 6000),
      door('on', 9000),
    ])
    expect(entries.map((entry) => [entry.source.label, entry.event.when, entry.openForMs])).toEqual([
      ['Front door', 9000, undefined],
      ['Driveway', 2000, undefined],
      ['Front door', 1000, 5000],
    ])
    expect(entries.map((entry) => alertVerb(entry.source))).toEqual(['Opened', 'Person detected', 'Opened'])
  })

  it('ignores entities that are not alert sources', () => {
    expect(buildEntries([{ entityId: 'binary_sensor.other', state: 'on', when: 1 }])).toEqual([])
  })
})

it.each([
  [200, '1s'],
  [9_000, '9s'],
  [240_000, '4 min'],
  [3_600_000, '1 h'],
  [3_900_000, '1 h 5 min'],
])('writes %i ms as "%s"', (ms, text) => {
  expect(formatDuration(ms)).toBe(text)
})

it('only matches a picture to an alert from about the same moment', () => {
  expect(pictureMatchesEvent(100_000, 105_000)).toBe(true)
  expect(pictureMatchesEvent(105_000, 100_000)).toBe(true)
  expect(pictureMatchesEvent(200_000, 100_000)).toBe(false)
})
