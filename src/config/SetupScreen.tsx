import { useState, type FormEvent } from 'react'
import { connectToHomeAssistant } from '../ha/connection'
import { getEnvDefaults, useSettings } from './SettingsProvider'

type Status = 'idle' | 'testing' | 'success' | 'error'

export function SetupScreen() {
  const { saveSettings, restoreEnvDefaults } = useSettings()
  const envDefaults = getEnvDefaults()
  const [hassUrl, setHassUrl] = useState(envDefaults?.hassUrl ?? '')
  // Never prefilled from the build-time token: the URL beside it is editable, so anyone at the
  // panel could have it sent to a server of their own. restoreEnvDefaults reuses it safely.
  const [accessToken, setAccessToken] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [errorCode, setErrorCode] = useState<string | null>(null)

  const normalizedUrl = hassUrl.trim().replace(/\/+$/, '')
  const trimmedToken = accessToken.trim()

  const testConnection = async () => {
    setStatus('testing')
    setErrorCode(null)
    try {
      const connection = await connectToHomeAssistant(normalizedUrl, trimmedToken)
      connection.close()
      setStatus('success')
    } catch (err) {
      setStatus('error')
      setErrorCode(err instanceof Error ? err.message : 'unknown')
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (status !== 'success') {
      await testConnection()
      return
    }
    saveSettings({ hassUrl: normalizedUrl, accessToken: trimmedToken })
  }

  const errorMessage =
    errorCode === 'invalid_auth'
      ? 'That access token was rejected. Double-check it and try again.'
      : errorCode === 'invalid_https_to_http'
        ? "Can't reach an http:// server from an https:// page. Open this dashboard over http:// instead."
        : 'Could not reach that Home Assistant URL. Check it and that this device is on the same network.'

  return (
    <div className="setup-screen">
      <form className="setup-screen__card" onSubmit={handleSubmit}>
        <h1>Connect to Home Assistant</h1>
        <p className="setup-screen__hint">
          Enter your Home Assistant URL and a long-lived access token. Create a token from your HA profile page,
          under &ldquo;Security&rdquo; &rarr; &ldquo;Long-lived access tokens&rdquo;.
        </p>

        <label className="setup-screen__field">
          <span>Home Assistant URL</span>
          <input
            type="url"
            required
            placeholder="http://homeassistant.local:8123"
            value={hassUrl}
            onChange={(event) => {
              setHassUrl(event.target.value)
              setStatus('idle')
            }}
          />
        </label>

        <label className="setup-screen__field">
          <span>Long-Lived Access Token</span>
          <input
            type="password"
            required
            value={accessToken}
            onChange={(event) => {
              setAccessToken(event.target.value)
              setStatus('idle')
            }}
          />
        </label>

        {status === 'error' && <p className="setup-screen__status setup-screen__status--error">{errorMessage}</p>}
        {status === 'success' && (
          <p className="setup-screen__status setup-screen__status--success">Connected! Click Save to continue.</p>
        )}

        <div className="setup-screen__actions">
          {envDefaults && (
            <button type="button" className="pill-button" onClick={restoreEnvDefaults}>
              Use built-in connection
            </button>
          )}
          <button
            type="button"
            className="pill-button"
            disabled={status === 'testing' || !normalizedUrl || !trimmedToken}
            onClick={testConnection}
          >
            {status === 'testing' ? 'Testing…' : 'Test Connection'}
          </button>
          <button type="submit" className="pill-button" disabled={status !== 'success'}>
            Save &amp; Continue
          </button>
        </div>
      </form>
    </div>
  )
}
