import { expect, it } from 'vitest'
import { actionLabel, serviceErrorMessage } from './serviceError'

it.each([
  [{ code: 'x', message: 'Entity is offline' }, 'Entity is offline'],
  [{ code: 'not_found' }, 'Home Assistant does not know that entity'],
  [new Error('not_connected'), 'not connected to Home Assistant'],
  [undefined, 'Home Assistant rejected the command.'],
  [{}, 'Home Assistant rejected the command.'],
])('explains %o', (error, message) => {
  expect(serviceErrorMessage(error)).toBe(message)
})

it('names actions in plain words', () => {
  expect(actionLabel('light', 'turn_on')).toBe('turn on')
  expect(actionLabel('scene', 'turn_on')).toBe('run')
  expect(actionLabel('fan', 'set_direction')).toBe('set direction on')
})
