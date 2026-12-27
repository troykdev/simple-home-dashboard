import { describe, expect, it } from 'vitest'
import { entities, entity } from '../test/entity'
import {
  describeAge,
  isStale,
  mergeProblems,
  reauthProblems,
  repairProblems,
  staleProblems,
  updateProblems,
  type RepairIssue,
} from './health'

const issue = (overrides: Partial<RepairIssue>): RepairIssue => ({
  issue_id: 'issue-1',
  domain: 'nest',
  severity: 'error',
  ...overrides,
})

describe('expired logins', () => {
  const flows = [
    { handler: 'home_connect', context: { source: 'reauth', title_placeholders: { name: 'Oven' } } },
    { handler: 'hue', context: { source: 'zeroconf' } },
  ]

  it('reports integrations waiting for a login, not newly discovered devices', () => {
    expect(reauthProblems(flows)).toMatchObject([
      { label: 'Home connect needs re-authentication', detail: 'Oven', severity: 'error' },
    ])
  })

  it('says it once when Home Assistant raises both a login request and a repair', () => {
    const repairs = repairProblems([
      issue({ domain: 'homeassistant', issue_domain: 'home_connect', translation_key: 'config_entry_reauth' }),
    ])
    const merged = mergeProblems(reauthProblems(flows), repairs)
    expect(merged).toHaveLength(1)
    // The login request is kept because it carries the device name.
    expect(merged[0].detail).toBe('Oven')
  })
})

it('reports only repairs that are serious and not ignored', () => {
  const problems = repairProblems([
    issue({ issue_id: 'a', severity: 'warning' }),
    issue({ issue_id: 'b', ignored: true }),
    issue({ issue_id: 'c' }),
    issue({ issue_id: 'd', severity: 'critical' }),
  ])
  expect(problems.map((problem) => problem.key)).toEqual(['repair:c', 'repair:d'])
})

describe('devices that have gone quiet', () => {
  const now = new Date('2026-06-15T12:00:00Z')
  const checks = { 'climate.hall': 60 }
  const hall = (lastUpdated: string, state = 'heat') =>
    entity('climate.hall', state, { friendly_name: 'Hall' }, lastUpdated)

  it('reports one past its limit and leaves a recent one alone', () => {
    expect(staleProblems(entities(hall('2026-06-15T09:00:00Z')), checks, now)).toMatchObject([
      { label: 'Hall is not reporting', detail: 'Last update 3 hours ago' },
    ])
    expect(staleProblems(entities(hall('2026-06-15T11:30:00Z')), checks, now)).toEqual([])
  })

  it('stays silent when the device is missing or already shown as unavailable', () => {
    expect(staleProblems({}, checks, now)).toEqual([])
    expect(staleProblems(entities(hall('2026-06-01T00:00:00Z', 'unavailable')), checks, now)).toEqual([])
  })

  it('only judges entities it was asked to check', () => {
    const old = hall('2026-06-01T00:00:00Z')
    expect(isStale('climate.hall', old, checks, now)).toBe(true)
    expect(isStale('climate.hall', old, {}, now)).toBe(false)
  })

  it.each([
    [1, 'under a minute'],
    [20, '20 minutes'],
    [300, '5 hours'],
    [4320, '3 days'],
  ])('describes %i minutes as "%s"', (minutes, text) => {
    expect(describeAge(minutes)).toBe(text)
  })
})

describe('updates', () => {
  const states = entities(
    entity('update.core', 'on', { title: 'Home Assistant Core', installed_version: '1', latest_version: '2' }),
    entity('update.addon', 'on', { friendly_name: 'Backup Update' }),
    entity('update.current', 'off'),
    entity('update.bulb', 'on', { friendly_name: 'Bulb', device_class: 'firmware' }),
  )
  const labels = (configured: string[], includeFirmware: boolean) =>
    updateProblems(states, configured, includeFirmware).map((problem) => problem.label)

  it('lists what can be installed, without firmware', () => {
    expect(labels([], false)).toEqual(['Backup update available', 'Home Assistant Core update available'])
  })

  it('includes firmware when asked, or when it is named', () => {
    expect(labels([], true)).toContain('Bulb update available')
    expect(labels(['update.bulb'], false)).toEqual(['Bulb update available'])
  })
})

it('puts errors ahead of information', () => {
  const update = updateProblems(entities(entity('update.core', 'on')), [], false)
  const repair = repairProblems([issue({})])
  expect(mergeProblems(update, repair).map((problem) => problem.severity)).toEqual(['error', 'info'])
})
