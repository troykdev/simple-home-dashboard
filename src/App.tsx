import { ToastProvider } from './components/common/ToastProvider'
import { TouchDebug } from './components/common/TouchDebug'
import { Dashboard } from './components/layout/Dashboard'
import { SettingsProvider, useSettings } from './config/SettingsProvider'
import { SetupScreen } from './config/SetupScreen'
import { HomeAssistantProvider } from './ha/HomeAssistantProvider'

function AppShell() {
  const { settings } = useSettings()

  if (!settings) {
    return <SetupScreen />
  }

  return (
    <HomeAssistantProvider hassUrl={settings.hassUrl} accessToken={settings.accessToken}>
      <Dashboard />
    </HomeAssistantProvider>
  )
}

const showTouchDebug = new URLSearchParams(location.search).has('touchdebug')

export default function App() {
  return (
    <ToastProvider>
      <SettingsProvider>
        <AppShell />
      </SettingsProvider>
      {showTouchDebug && <TouchDebug />}
    </ToastProvider>
  )
}
