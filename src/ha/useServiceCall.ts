import { useCallback, useState } from 'react'
import type { HassEntities, HassServiceTarget } from 'home-assistant-js-websocket'
import { useToast } from '../components/common/ToastProvider'
import { useHomeAssistant } from './HomeAssistantProvider'
import { friendlyName } from './entityInfo'
import { actionLabel, serviceErrorMessage } from './serviceError'

/** Names the thing that failed, without listing out a whole "All off" batch. */
function describeTarget(target: HassServiceTarget | undefined, entities: HassEntities): string {
  const entityId = target?.entity_id
  if (typeof entityId === 'string') return friendlyName(entities[entityId], entityId)
  if (Array.isArray(entityId)) {
    if (entityId.length === 1) return friendlyName(entities[entityId[0]], entityId[0])
    if (entityId.length > 1) return `those ${entityId.length} devices`
  }
  return 'that device'
}

export function useServiceCall() {
  const { callService, entities } = useHomeAssistant()
  const { notify } = useToast()
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * Resolves and never rejects — it returns whether the call succeeded. Callers previously
   * ignored the returned promise, so a rejection became an unhandled rejection in the console
   * and the person tapping the button saw nothing at all. Every failure now reports itself.
   */
  const call = useCallback(
    async (
      domain: string,
      service: string,
      serviceData?: object,
      target?: HassServiceTarget,
    ): Promise<boolean> => {
      setIsPending(true)
      setError(null)
      try {
        await callService(domain, service, serviceData, target)
        return true
      } catch (err) {
        const reason = serviceErrorMessage(err)
        setError(reason)

        notify(`Couldn't ${actionLabel(domain, service)} ${describeTarget(target, entities)} — ${reason}`)
        return false
      } finally {
        setIsPending(false)
      }
    },
    [callService, entities, notify],
  )

  return { call, isPending, error }
}
