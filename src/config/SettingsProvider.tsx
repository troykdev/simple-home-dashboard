import { createContext, useContext, useState, type ReactNode } from 'react'

export type HomeAssistantSettings = {
  hassUrl: string
  accessToken: string
}

const STORAGE_KEY = 'simple-home-dashboard:ha-settings'
const DISMISSED_KEY = 'simple-home-dashboard:ha-settings-dismissed'

type SettingsContextValue = {
  settings: HomeAssistantSettings | null
  saveSettings: (settings: HomeAssistantSettings) => void
  clearSettings: () => void
  /** Drops any saved settings and goes back to the build-time defaults. */
  restoreEnvDefaults: () => void
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

// Optional build-time defaults for a personal, LAN-only deployment — set VITE_HA_URL and
// VITE_HA_TOKEN in .env.local (gitignored) to skip the setup screen entirely.
export function getEnvDefaults(): HomeAssistantSettings | null {
  const hassUrl = import.meta.env.VITE_HA_URL
  const accessToken = import.meta.env.VITE_HA_TOKEN
  if (hassUrl && accessToken) return { hassUrl, accessToken }
  return null
}

function loadSettings(): HomeAssistantSettings | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (typeof parsed?.hassUrl === 'string' && typeof parsed?.accessToken === 'string') {
        return parsed as HomeAssistantSettings
      }
    }
  } catch {
    // ignore malformed storage
  }

  // Only fall back to env defaults if the user hasn't explicitly dismissed them via the
  // settings screen (tap-and-hold the connection badge) — otherwise "reopen settings" would
  // just immediately reconnect with the same defaults.
  if (localStorage.getItem(DISMISSED_KEY)) return null

  return getEnvDefaults()
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<HomeAssistantSettings | null>(() => loadSettings())

  const saveSettings = (next: HomeAssistantSettings) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    localStorage.removeItem(DISMISSED_KEY)
    setSettings(next)
  }

  const clearSettings = () => {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.setItem(DISMISSED_KEY, '1')
    setSettings(null)
  }

  const restoreEnvDefaults = () => {
    // Cleared rather than saved: a stored copy would outrank the token in the next build.
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(DISMISSED_KEY)
    setSettings(getEnvDefaults())
  }

  return (
    <SettingsContext.Provider value={{ settings, saveSettings, clearSettings, restoreEnvDefaults }}>
      {children}
    </SettingsContext.Provider>
  )
}

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used within a SettingsProvider')
  return ctx
}
