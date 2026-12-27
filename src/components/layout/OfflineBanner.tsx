import { Icon } from '../../design/Icon'
import { useHomeAssistant } from '../../ha/HomeAssistantProvider'

const MESSAGES: Record<string, string> = {
  disconnected: 'Lost contact with Home Assistant — retrying. States below may be out of date.',
  error: "Can't reach Home Assistant. Check it's running and that this device is on the same network.",
}

/**
 * A wall panel that silently shows stale data is worse than one that admits it. Rather than
 * blanking the dashboard we keep the last known states on screen and say so.
 */
export function OfflineBanner() {
  const { connectionState, error } = useHomeAssistant()
  const message = MESSAGES[connectionState]
  if (!message) return null

  return (
    <div className="offline-banner" role="status">
      <Icon name="offline" size={20} />
      <span>
        {message}
        {connectionState === 'error' && error ? ` (${error.replace(/_/g, ' ')})` : ''}
      </span>
      <button type="button" className="pill-button pill-button--compact" onClick={() => location.reload()}>
        <Icon name="refresh" size={16} /> Retry
      </button>
    </div>
  )
}
