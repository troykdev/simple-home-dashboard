import { act, renderHook } from '@testing-library/react'
import type { HassEntity } from 'home-assistant-js-websocket'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { entity } from '../test/entity'
import { useClimateTarget } from './useClimateTarget'

const celsius = { min_temp: 7, max_temp: 30 }
const thermostat = (attributes: HassEntity['attributes']) =>
  entity('climate.living_room', 'heat', { ...celsius, ...attributes })

function setup(initial: HassEntity, commit = vi.fn(async (_payload: Record<string, number>) => true)) {
  const hook = renderHook(({ current }) => useClimateTarget(current, commit), { initialProps: { current: initial } })
  return {
    commit,
    target: () => hook.result.current,
    tap: (delta: number) => act(() => hook.result.current.nudge(delta)),
    report: (next: HassEntity) => hook.rerender({ current: next }),
    wait: (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms)),
  }
}

beforeEach(() => {
  vi.useFakeTimers()
})

describe('tapping', () => {
  it('adds up quick taps and sends them as one call', async () => {
    const { commit, target, tap, wait } = setup(thermostat({ temperature: 21 }))
    tap(0.5)
    tap(0.5)
    tap(0.5)

    expect(target().setpoints).toEqual([22.5])
    expect(target().unconfirmed).toBe(true)
    expect(commit).not.toHaveBeenCalled()

    await wait(500)
    expect(commit.mock.calls).toEqual([[{ temperature: 22.5 }]])
  })

  it('goes back to the real setpoint when the call fails', async () => {
    const { target, tap, wait } = setup(thermostat({ temperature: 21 }), vi.fn(async () => false))
    tap(1)
    await wait(500)
    expect(target()).toMatchObject({ setpoints: [21], unconfirmed: false })
  })

  it('holds the new value until Home Assistant has had time to report it', async () => {
    const { target, tap, report, wait } = setup(thermostat({ temperature: 21 }))
    tap(1)
    await wait(1000)
    expect(target().setpoints).toEqual([22])

    report(thermostat({ temperature: 22 }))
    await wait(3000)
    expect(target()).toMatchObject({ setpoints: [22], unconfirmed: false })
  })

  it('keeps a tap made while the previous call is still in flight', async () => {
    const finish: ((ok: boolean) => void)[] = []
    const commit = vi.fn((_payload: Record<string, number>) => new Promise<boolean>((resolve) => finish.push(resolve)))
    const { target, tap, wait } = setup(thermostat({ temperature: 21 }), commit)

    tap(1)
    await wait(500)
    tap(1)
    // Even a failure of the first call must not undo the newer tap.
    finish[0](false)
    await wait(500)

    expect(target().setpoints).toEqual([23])
    expect(commit.mock.calls).toEqual([[{ temperature: 22 }], [{ temperature: 23 }]])
  })
})

describe('limits', () => {
  it('stops at the top of the range', () => {
    const { target, tap } = setup(thermostat({ temperature: 29.5 }))
    tap(0.5)
    expect(target()).toMatchObject({ setpoints: [30], canIncrease: false, canDecrease: true })
    tap(0.5)
    expect(target().setpoints).toEqual([30])
  })

  it('moves a heat/cool pair together and stops when either end hits a limit', async () => {
    const { commit, target, tap, wait } = setup(thermostat({ target_temp_low: 20, target_temp_high: 29 }))
    tap(1)
    tap(1)
    expect(target()).toMatchObject({ mode: 'range', setpoints: [21, 30] })
    await wait(500)
    expect(commit.mock.calls).toEqual([[{ target_temp_low: 21, target_temp_high: 30 }]])
  })

  it('does nothing without a setpoint', async () => {
    const { commit, target, tap, wait } = setup(thermostat({}))
    tap(1)
    await wait(500)
    expect(target()).toMatchObject({ mode: 'none', setpoints: [], canIncrease: false, canDecrease: false })
    expect(commit).not.toHaveBeenCalled()
  })
})

describe('units', () => {
  const fahrenheit = { min_temp: 45, max_temp: 95 }

  it('steps by half a degree Celsius or a whole degree Fahrenheit, unless told otherwise', () => {
    expect(setup(thermostat({ temperature: 21 })).target().step).toBe(0.5)
    expect(setup(thermostat({ ...fahrenheit, temperature: 70 })).target().step).toBe(1)
    expect(setup(thermostat({ temperature: 21, target_temp_step: 0.1 })).target().step).toBe(0.1)
  })

  it('recovers the exact setpoint from a Celsius unit that Home Assistant rounded', () => {
    const { target } = setup(thermostat({ ...fahrenheit, temperature: 72, target_temperature: 22.5 }))
    expect(target().setpoints).toEqual([72.5])
  })

  it('ignores a native setpoint that disagrees with the reported one', () => {
    const { target } = setup(thermostat({ ...fahrenheit, temperature: 72, target_temperature: 18 }))
    expect(target().setpoints).toEqual([72])
  })
})
