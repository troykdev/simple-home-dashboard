import { cameraEntities, type AlertSource } from '../../dashboard.config'
import { pictureMatchesEvent, type ActivityEvent } from '../../ha/activity'
import { isUnavailable } from '../../ha/entityInfo'
import { useEntity } from '../../ha/useEntity'
import { useEventImageUrl } from '../../ha/useEventImageUrl'

/**
 * The camera picture for a person alert, or undefined for a door, for a camera without an
 * event image, and for an older alert whose picture has since been replaced by a newer event.
 */
export function useAlertPicture(source: AlertSource, event: ActivityEvent): string | undefined {
  const eventImage = useEntity(source.camera ? (cameraEntities[source.camera]?.eventImage ?? '') : '')
  const url = useEventImageUrl(eventImage)
  if (!url || isUnavailable(eventImage)) return undefined
  const pictureTime = new Date(eventImage!.state).getTime()
  return Number.isFinite(pictureTime) && pictureMatchesEvent(pictureTime, event.when) ? url : undefined
}
