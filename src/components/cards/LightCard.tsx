import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useEntityStatus } from '../../ha/useEntity'
import { useServiceCall } from '../../ha/useServiceCall'
import { useLiveValue } from '../../hooks/useLiveValue'
import { brightnessPct, friendlyName, iconForEntity, supportsBrightness, supportsColor } from '../../ha/entityInfo'
import { Icon } from '../../design/Icon'
import { Sheet } from '../common/Sheet'
import { Slider } from '../common/Slider'
import { EntityTile, TileSkeleton } from './EntityTile'
import { UnavailableCard } from './UnavailableCard'

export function LightCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)
  const { call, isPending } = useServiceCall()
  const [detailOpen, setDetailOpen] = useState(false)

  const isOn = entity?.state === 'on'
  const pct = brightnessPct(entity)
  const dimmable = supportsBrightness(entity)

  const brightness = useLiveValue(pct, (value) =>
    call('light', 'turn_on', { brightness_pct: value }, { entity_id: entityId }),
  )

  if (loading) return <TileSkeleton />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const name = friendlyName(entity, entityId)
  const toggle = () => call('light', isOn ? 'turn_off' : 'turn_on', undefined, { entity_id: entityId })

  return (
    <>
      <EntityTile
        icon={iconForEntity(entityId, entity)}
        name={name}
        state={isOn ? (dimmable ? `On · ${brightness.value}%` : 'On') : 'Off'}
        accent={isOn ? 'warm' : 'neutral'}
        active={isOn}
        fill={isOn && dimmable ? brightness.value : undefined}
        pending={isPending}
        activateLabel={`Turn ${isOn ? 'off' : 'on'} ${name}`}
        onActivate={toggle}
        onDetail={dimmable ? () => setDetailOpen(true) : undefined}
      />
      {detailOpen && (
        <Sheet title={name} subtitle={isOn ? `On at ${brightness.value}%` : 'Off'} onClose={() => setDetailOpen(false)}>
          <div className="detail-actions">
            <button
              type="button"
              className="pill-button"
              data-selected={!isOn || undefined}
              onClick={() => call('light', 'turn_off', undefined, { entity_id: entityId })}
            >
              <Icon name="power" size={20} /> Off
            </button>
            <button
              type="button"
              className="pill-button"
              data-selected={isOn || undefined}
              onClick={() => call('light', 'turn_on', undefined, { entity_id: entityId })}
            >
              <Icon name="bulb" size={20} /> On
            </button>
          </div>

          <label className="detail-field">
            <span className="detail-field__label">
              <Icon name="bulb" size={18} /> Brightness
            </span>
            <Slider
              label={`${name} brightness`}
              tone="warm"
              min={1}
              max={100}
              value={brightness.value}
              valueText={`${brightness.value}%`}
              onChange={brightness.change}
              onCommit={brightness.release}
            />
          </label>

          <ColorTemperature entityId={entityId} name={name} />
          <Colour entityId={entityId} name={name} />
        </Sheet>
      )}
    </>
  )
}

function ColorTemperature({ entityId, name }: { entityId: string; name: string }) {
  const { entity } = useEntityStatus(entityId)
  const { call } = useServiceCall()

  const min = entity?.attributes.min_color_temp_kelvin as number | undefined
  const max = entity?.attributes.max_color_temp_kelvin as number | undefined
  const current = entity?.attributes.color_temp_kelvin as number | undefined

  // Picking a colour drops the bulb out of colour-temperature mode and HA then reports no kelvin
  // at all. Falling straight back to `min` would slam this slider to its warm end the moment you
  // touched the colour wheel; remembering the last real reading leaves the marker where you left
  // it, so tapping the track puts the bulb back to the white you were last using.
  //
  // `!= null` rather than `!== undefined` is load-bearing: the attribute arrives from Home
  // Assistant as JSON `null`, not as a missing key, so an undefined-only check happily records
  // the null and the fallback chain below collapses straight back to `min`.
  const [lastKnown, setLastKnown] = useState(current)
  if (current != null && current !== lastKnown) setLastKnown(current)

  const temperature = useLiveValue(current ?? lastKnown ?? min ?? 0, (value) =>
    call('light', 'turn_on', { color_temp_kelvin: value }, { entity_id: entityId }),
  )

  if (min === undefined || max === undefined || min >= max) return null

  return (
    <label className="detail-field">
      <span className="detail-field__label">
        <Icon name="sun" size={18} /> Colour temperature
      </span>
      <Slider
        label={`${name} colour temperature`}
        tone="temperature"
        min={min}
        max={max}
        step={50}
        value={temperature.value}
        valueText={`${temperature.value}K`}
        onChange={temperature.change}
        onCommit={temperature.release}
      />
    </label>
  )
}

/**
 * Hue and saturation, for the bulbs that can actually render a colour.
 *
 * Home Assistant takes the two together as one `hs_color` pair, so moving either slider has to
 * resend both. Each commit reads its partner from a ref rather than closing over the render it
 * was created in: mid-drag the partner may itself have just moved, and a stale capture would
 * quietly undo it.
 */
function Colour({ entityId, name }: { entityId: string; name: string }) {
  const { entity } = useEntityStatus(entityId)
  const { call } = useServiceCall()

  // A bulb sitting in colour-temperature mode still reports the hs_color of its white point,
  // which is what makes these sliders start somewhere sensible rather than at pure red.
  const hs = entity?.attributes.hs_color as [number, number] | undefined
  const hueRef = useRef(0)
  const satRef = useRef(0)

  const hue = useLiveValue(hs ? Math.round(hs[0]) : 0, (value) =>
    call('light', 'turn_on', { hs_color: [value, satRef.current] }, { entity_id: entityId }),
  )
  const saturation = useLiveValue(hs ? Math.round(hs[1]) : 0, (value) =>
    call('light', 'turn_on', { hs_color: [hueRef.current, value] }, { entity_id: entityId }),
  )

  useEffect(() => {
    hueRef.current = hue.value
    satRef.current = saturation.value
  })

  if (!supportsColor(entity)) return null

  return (
    <>
      <label className="detail-field">
        <span className="detail-field__label">
          <Icon name="palette" size={18} /> Colour
        </span>
        <Slider
          label={`${name} colour`}
          tone="hue"
          min={0}
          max={360}
          value={hue.value}
          valueText={`${hue.value}°`}
          onChange={hue.change}
          onCommit={hue.release}
        />
      </label>

      {/* The track is tinted with the hue above it, so the two sliders read as one control. */}
      <label className="detail-field" style={{ '--hue': String(hue.value) } as CSSProperties}>
        <span className="detail-field__label">
          <Icon name="sliders" size={18} /> Saturation
        </span>
        <Slider
          label={`${name} saturation`}
          tone="saturation"
          min={0}
          max={100}
          value={saturation.value}
          valueText={`${saturation.value}%`}
          onChange={saturation.change}
          onCommit={saturation.release}
        />
      </label>
    </>
  )
}
