import { useEffect, useState } from 'react'
import { THEME_AUTO } from '../dashboard.config'
import { useEntity } from '../ha/useEntity'

export type ThemePreference = 'auto' | 'light' | 'dark'

const STORAGE_KEY = 'simple-home-dashboard:theme'

function load(): ThemePreference {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored === 'light' || stored === 'dark' ? stored : 'auto'
}

/**
 * Wall panels and phones want different things from the same dashboard, so the theme is an
 * explicit three-way preference rather than following the OS only. "Auto" follows sunset by
 * default (see THEME_AUTO), since a kiosk browser has no OS setting worth following.
 *
 * Use it in one place only: each call holds its own preference.
 */
export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(load)
  const sun = useEntity('sun.sun')?.state

  // Undefined means "let the stylesheet follow the device", via prefers-color-scheme.
  const sunTheme =
    THEME_AUTO === 'sun' ? (sun === 'below_horizon' ? 'dark' : sun === 'above_horizon' ? 'light' : undefined) : undefined
  const applied = preference === 'auto' ? sunTheme : preference

  useEffect(() => {
    const root = document.documentElement
    if (applied) root.setAttribute('data-theme', applied)
    else root.removeAttribute('data-theme')
  }, [applied])

  useEffect(() => {
    if (preference === 'auto') localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, preference)
  }, [preference])

  return { preference, setPreference, autoFollows: sunTheme ? ('sun' as const) : ('device' as const) }
}
