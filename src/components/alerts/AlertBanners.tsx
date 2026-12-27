import { useEffect, useState } from 'react'
import { Icon } from '../../design/Icon'
import { ALERT_BANNER_SECONDS, alertSources } from '../../dashboard.config'
import { formatTime } from '../../format/time'
import { alertVerb, eventKey, type ActivityEvent } from '../../ha/activity'
import { useActivity } from '../../ha/ActivityProvider'
import { EventImage } from '../cards/EventImage'
import { Sheet } from '../common/Sheet'
import { useAlertPicture } from './useAlertPicture'

/** More than this at once is a burst, and the oldest are still in the Activity list. */
const MAX_VISIBLE = 3

/**
 * Banners for alerts that fire while the panel is open, over whichever view is showing. They
 * sit at the top rather than with the bottom toasts: an alert is the most important thing on
 * screen, and the toasts' corner is where error messages go.
 */
export function AlertBanners() {
  const { banners } = useActivity()
  const visible = banners.slice(-MAX_VISIBLE).reverse()
  if (visible.length === 0) return null

  return (
    <div className="alert-banners" role="alert" aria-live="assertive">
      {visible.map((event) => (
        <AlertBanner key={eventKey(event)} event={event} />
      ))}
    </div>
  )
}

function AlertBanner({ event }: { event: ActivityEvent }) {
  const { dismiss } = useActivity()
  const onDismiss = () => dismiss(event)
  const source = alertSources[event.entityId]
  const picture = useAlertPicture(source, event)
  const [pictureOpen, setPictureOpen] = useState(false)

  // Paused while the picture is open, so the banner can't vanish from under the sheet.
  useEffect(() => {
    if (pictureOpen) return
    const timer = window.setTimeout(() => dismiss(event), ALERT_BANNER_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [pictureOpen, dismiss, event])

  const detail = `${alertVerb(source)} · ${formatTime(new Date(event.when))}`

  return (
    <div className="alert-banner" data-kind={source.kind}>
      <button
        type="button"
        className="alert-banner__body"
        aria-label={picture ? `${source.label}: ${detail}. Show picture` : `${source.label}: ${detail}. Dismiss`}
        onClick={picture ? () => setPictureOpen(true) : onDismiss}
      >
        {picture ? (
          <span className="alert-banner__thumb">
            <EventImage url={picture} />
          </span>
        ) : (
          <span className="alert-banner__icon">
            <Icon name={source.kind === 'door' ? 'door' : 'camera'} size={24} />
          </span>
        )}
        <span className="alert-banner__text">
          <span className="alert-banner__title">{source.label}</span>
          <span className="alert-banner__detail">{detail}</span>
        </span>
      </button>
      <button type="button" className="icon-button" aria-label="Dismiss" onClick={onDismiss}>
        <Icon name="close" size={20} />
      </button>

      {pictureOpen && picture && (
        <Sheet
          title={source.label}
          subtitle={detail}
          onClose={() => {
            setPictureOpen(false)
            onDismiss()
          }}
        >
          <div className="camera-view camera-view--large">
            <EventImage url={picture} />
          </div>
        </Sheet>
      )}
    </div>
  )
}
