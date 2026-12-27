import { useState } from 'react'
import { Icon } from '../../design/Icon'
import { cameraEntities } from '../../dashboard.config'
import { formatEventTime } from '../../format/time'
import { friendlyName, isUnavailable } from '../../ha/entityInfo'
import { useEntity, useEntityStatus } from '../../ha/useEntity'
import { useEventImageUrl } from '../../ha/useEventImageUrl'
import { Sheet } from '../common/Sheet'
import { EventImage } from './EventImage'
import { EntityTile, TileSkeleton } from './EntityTile'
import { UnavailableCard } from './UnavailableCard'

/**
 * Shows the camera's last event picture, never a live snapshot. A Eufy battery camera has to
 * wake up to produce a snapshot, so polling one every few seconds would flatten it; the event
 * image is pushed with the motion notification and costs the camera nothing extra to display.
 *
 * There's no live view yet. The eufy-sdk integration can stream these cameras through its
 * bundled go2rtc, but the card hasn't been taught to open one.
 */
export function CameraCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)
  const [detailOpen, setDetailOpen] = useState(false)

  const linked = cameraEntities[entityId]
  const eventImage = useEntity(linked?.eventImage ?? '')
  const detection = useEntity(linked?.detection ?? '')
  const motion = useEntity(linked?.motion ?? '')
  const person = useEntity(linked?.person ?? '')
  const imageUrl = useEventImageUrl(eventImage)

  if (loading) return <TileSkeleton />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const name = friendlyName(entity, entityId)
  // Person outranks motion: every person event also trips the motion sensor.
  const detecting = person?.state === 'on' ? 'Person' : motion?.state === 'on' ? 'Motion' : undefined
  const eventTime = detection && !isUnavailable(detection) ? new Date(detection.state) : undefined
  // Until the camera's first event since the bridge started, the picture is real but its time
  // isn't known — saying "Earlier event" beats stamping it with the bridge's restart time.
  const lastEvent =
    eventTime && !Number.isNaN(eventTime.getTime())
      ? `Last event ${formatEventTime(eventTime)}`
      : imageUrl
        ? 'Earlier event'
        : 'No events yet'
  const stateText = detecting ? `${detecting} detected` : lastEvent

  return (
    <>
      <EntityTile
        icon="camera"
        name={name}
        state={stateText}
        accent={detecting ? 'alert' : 'neutral'}
        active={detecting !== undefined}
      >
        {imageUrl ? (
          <button type="button" className="camera-view" aria-label={`Enlarge ${name} event picture`} onClick={() => setDetailOpen(true)}>
            <EventImage url={imageUrl} />
          </button>
        ) : (
          <div className="camera-view camera-view--empty">
            <Icon name="camera" size={28} />
            <span>No event picture yet</span>
          </div>
        )}
      </EntityTile>

      {detailOpen && imageUrl && (
        <Sheet title={name} subtitle={stateText} onClose={() => setDetailOpen(false)}>
          <div className="camera-view camera-view--large">
            <EventImage url={imageUrl} />
          </div>
        </Sheet>
      )}
    </>
  )
}
