import { useEffect, useRef, useState } from 'react'
import { Icon } from '../../design/Icon'
import { friendlyName } from '../../ha/entityInfo'
import { useEntityStatus } from '../../ha/useEntity'
import { useServiceCall } from '../../ha/useServiceCall'

/**
 * A scene is fire-and-forget, so the only thing that tells you it worked is the feedback —
 * hence the explicit "Activated" confirmation rather than just a press animation.
 */
export function SceneCard({ entityId }: { entityId: string }) {
  const { entity, loading } = useEntityStatus(entityId)
  const { call, isPending } = useServiceCall()
  const [justRan, setJustRan] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
  }, [])

  if (loading) return <div className="scene-chip scene-chip--skeleton" aria-hidden="true" />

  // A scene's state is the timestamp it last ran, so `unknown` only means "never activated" —
  // which is the resting state of every scene you have just created, and still perfectly
  // tappable. Going through isUnavailable here would leave a brand new scene as a dead button
  // until something else ran it first. Only Home Assistant's own `unavailable` greys it out.
  const unavailable = !entity || entity.state === 'unavailable'
  const name = friendlyName(entity, entityId)

  const activate = async () => {
    // A failed call reports itself as a toast; the chip just withholds its confirmation.
    if (!(await call('scene', 'turn_on', undefined, { entity_id: entityId }))) return
    setJustRan(true)
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setJustRan(false), 1600)
  }

  return (
    <button
      type="button"
      className="scene-chip"
      data-confirmed={justRan || undefined}
      disabled={isPending || unavailable}
      onClick={activate}
    >
      <span className="scene-chip__icon">
        <Icon name="scene" size={22} />
      </span>
      <span className="scene-chip__label">{name}</span>
      <span className="scene-chip__confirm" aria-live="polite">
        {justRan ? 'Activated' : ''}
      </span>
    </button>
  )
}
