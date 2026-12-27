import { useSettings } from '../../config/SettingsProvider'
import { useHomeAssistant } from '../../ha/HomeAssistantProvider'
import { useLongPress } from '../../hooks/useLongPress'

const LABELS: Record<string, string> = {
  connecting: 'Connecting',
  connected: 'Connected',
  disconnected: 'Reconnecting',
  error: 'Offline',
}

const HOLD_MS = 1500

export function ConnectionStatusBadge() {
  const { connectionState } = useHomeAssistant()
  const { clearSettings } = useSettings()
  const { holding, handlers } = useLongPress(() => {
    if (confirm('Disconnect and reopen Home Assistant settings?')) clearSettings()
  }, HOLD_MS)

  return (
    <button
      type="button"
      className="connection-badge"
      data-state={connectionState}
      data-holding={holding || undefined}
      title="Press and hold to reopen connection settings"
      {...handlers}
    >
      <span className="connection-badge__dot" />
      <span className="connection-badge__label">{LABELS[connectionState] ?? connectionState}</span>
    </button>
  )
}
