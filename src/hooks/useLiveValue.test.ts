import { act, renderHook } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { useLiveValue } from './useLiveValue'

beforeEach(() => {
  vi.useFakeTimers()
})

it('follows the finger, limits calls while dragging, and always sends the final value', () => {
  const commit = vi.fn()
  const { result, rerender } = renderHook(({ remote }) => useLiveValue(remote, commit), {
    initialProps: { remote: 10 },
  })

  act(() => result.current.change(20))
  act(() => result.current.change(30))
  act(() => result.current.change(40))
  expect(result.current.value).toBe(40)
  expect(commit.mock.calls).toEqual([[20]])

  act(() => result.current.release())
  expect(commit.mock.calls).toEqual([[20], [40]])

  // A late report of an earlier value must not make the slider jump back.
  rerender({ remote: 20 })
  expect(result.current.value).toBe(40)

  rerender({ remote: 40 })
  act(() => vi.advanceTimersByTime(1500))
  rerender({ remote: 55 })
  expect(result.current.value).toBe(55)
})
