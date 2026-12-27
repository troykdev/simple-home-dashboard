import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { connectToHomeAssistant } from '../ha/connection'
import { SettingsProvider, useSettings } from './SettingsProvider'
import { SetupScreen } from './SetupScreen'

vi.mock('../ha/connection', () => ({ connectToHomeAssistant: vi.fn() }))

const connect = vi.mocked(connectToHomeAssistant)
const BUILT_IN = { hassUrl: 'http://built-in.test:8123', accessToken: 'built-in-token' }

/** The app's own switch: the setup screen shows whenever there are no settings. */
function App() {
  const { settings, clearSettings } = useSettings()
  if (!settings) return <SetupScreen />
  return <button onClick={clearSettings}>Connected to {settings.hassUrl}</button>
}

const open = () =>
  render(
    <SettingsProvider>
      <App />
    </SettingsProvider>,
  )

const url = () => screen.getByLabelText<HTMLInputElement>('Home Assistant URL')
const token = () => screen.getByLabelText<HTMLInputElement>('Long-Lived Access Token')
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
const type = (input: HTMLInputElement, value: string) => fireEvent.change(input, { target: { value } })
const click = (name: string | RegExp) => act(async () => fireEvent.click(button(name)))

afterEach(() => localStorage.clear())

describe('with a connection built in', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_HA_URL', BUILT_IN.hassUrl)
    vi.stubEnv('VITE_HA_TOKEN', BUILT_IN.accessToken)
  })

  it('connects without asking', () => {
    open()
    expect(button(/Connected to http:\/\/built-in/)).toBeTruthy()
  })

  it('never puts the built-in token on the setup screen', async () => {
    const { container } = open()
    await click(/Connected/)
    expect(url().value).toBe(BUILT_IN.hassUrl)
    expect(token().value).toBe('')
    expect(container.innerHTML).not.toContain(BUILT_IN.accessToken)

    // The attack this prevents: point the URL at another server and have the token sent there.
    type(url(), 'http://elsewhere.test')
    expect(button('Test Connection').disabled).toBe(true)
    expect(connect).not.toHaveBeenCalled()
  })

  it('stays on the setup screen after a reload, until the built-in connection is chosen again', async () => {
    const first = open()
    await click(/Connected/)
    first.unmount()
    open()
    await click('Use built-in connection')
    expect(button(/Connected to http:\/\/built-in/)).toBeTruthy()
    // Not saved, or it would outrank the token in the next build.
    expect(localStorage).toHaveLength(0)
  })
})

describe('without one', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_HA_URL', '')
    vi.stubEnv('VITE_HA_TOKEN', '')
  })

  it('saves details only after they have been tested', async () => {
    connect.mockResolvedValue({ close: vi.fn() } as never)
    const first = open()
    expect(screen.queryByText('Use built-in connection')).toBeNull()

    type(url(), 'http://ha.test:8123/')
    type(token(), ' my-token ')
    expect(button(/Save/).disabled).toBe(true)

    await click('Test Connection')
    expect(connect).toHaveBeenCalledWith('http://ha.test:8123', 'my-token')
    expect(button(/Save/).disabled).toBe(false)

    // Changing anything means testing again.
    type(url(), 'http://ha.test:8124')
    expect(button(/Save/).disabled).toBe(true)

    await click('Test Connection')
    await click(/Save/)
    first.unmount()
    open()
    expect(button('Connected to http://ha.test:8124')).toBeTruthy()
  })

  it('explains a rejected token', async () => {
    connect.mockRejectedValue(new Error('invalid_auth'))
    open()
    type(url(), 'http://ha.test')
    type(token(), 'wrong')
    await click('Test Connection')
    expect(screen.getByText(/token was rejected/)).toBeTruthy()
    expect(button(/Save/).disabled).toBe(true)
  })
})
