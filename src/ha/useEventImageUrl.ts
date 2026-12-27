import type { HassEntity } from 'home-assistant-js-websocket'
import { useHomeAssistant } from './HomeAssistantProvider'
import { isUnavailable } from './entityInfo'

/**
 * The image entity's `entity_picture` carries a short-lived access token, so an `<img>` can load
 * it without auth headers. Its state is the time the picture last changed, appended so a new
 * event always busts the browser's cache even if the token hasn't rotated yet.
 */
export function useEventImageUrl(eventImage: HassEntity | undefined): string | undefined {
  const { hassUrl } = useHomeAssistant()
  const picture = eventImage?.attributes.entity_picture
  if (isUnavailable(eventImage) || typeof picture !== 'string') return undefined
  const base = picture.startsWith('http') ? picture : `${hassUrl}${picture}`
  return `${base}${base.includes('?') ? '&' : '?'}v=${encodeURIComponent(eventImage!.state)}`
}
