import { useState } from 'react'
import { Icon } from '../../design/Icon'
import { friendlyName, stateLabel } from '../../ha/entityInfo'
import { useHomeAssistant } from '../../ha/HomeAssistantProvider'
import { useEntityStatus } from '../../ha/useEntity'
import { useServiceCall } from '../../ha/useServiceCall'
import { useLiveValue } from '../../hooks/useLiveValue'
import { Sheet } from '../common/Sheet'
import { Slider } from '../common/Slider'
import { TileSkeleton } from './EntityTile'
import { UnavailableCard } from './UnavailableCard'

export function MediaPlayerCard({ entityId }: { entityId: string }) {
  const { entity, unavailable, loading } = useEntityStatus(entityId)
  const { hassUrl } = useHomeAssistant()
  const { call, isPending } = useServiceCall()
  const [detailOpen, setDetailOpen] = useState(false)

  const rawVolume =
    typeof entity?.attributes.volume_level === 'number' ? Math.round(entity.attributes.volume_level * 100) : 0
  const volume = useLiveValue(rawVolume, (value) =>
    call('media_player', 'volume_set', { volume_level: value / 100 }, { entity_id: entityId }),
  )

  if (loading) return <TileSkeleton />
  if (unavailable || !entity) return <UnavailableCard entityId={entityId} />

  const name = friendlyName(entity, entityId)
  const isPlaying = entity.state === 'playing'
  const title = entity.attributes.media_title as string | undefined
  const artist = (entity.attributes.media_artist ?? entity.attributes.media_series_title) as string | undefined
  const picture = entity.attributes.entity_picture as string | undefined
  const artworkUrl = picture ? (picture.startsWith('http') ? picture : `${hassUrl}${picture}`) : undefined
  const isIdle = !title && !isPlaying

  const transport = (service: string) => call('media_player', service, undefined, { entity_id: entityId })

  return (
    <>
      <div className="media-tile" data-active={isPlaying || undefined} data-span="full">
        <div className="media-tile__art" aria-hidden="true">
          {artworkUrl ? <img src={artworkUrl} alt="" /> : <Icon name="speaker" size={28} />}
        </div>
        <div className="media-tile__text">
          <span className="media-tile__name">{name}</span>
          {title ? (
            <>
              <span className="media-tile__title">{title}</span>
              {artist && <span className="media-tile__artist">{artist}</span>}
            </>
          ) : (
            <span className="media-tile__artist">{stateLabel(entity.state)}</span>
          )}
        </div>
        <div className="media-tile__transport">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous track"
            disabled={isPending || isIdle}
            onClick={() => transport('media_previous_track')}
          >
            <Icon name="prev" size={22} />
          </button>
          <button
            type="button"
            className="icon-button icon-button--primary"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            disabled={isPending}
            onClick={() => transport('media_play_pause')}
          >
            <Icon name={isPlaying ? 'pause' : 'play'} size={24} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Next track"
            disabled={isPending || isIdle}
            onClick={() => transport('media_next_track')}
          >
            <Icon name="next" size={22} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={`${name} settings`}
            onClick={() => setDetailOpen(true)}
          >
            <Icon name="sliders" size={22} />
          </button>
        </div>
      </div>

      {detailOpen && (
        <Sheet title={name} subtitle={title ?? stateLabel(entity.state)} onClose={() => setDetailOpen(false)}>
          {artworkUrl && (
            <div className="detail-artwork">
              <img src={artworkUrl} alt="" />
            </div>
          )}
          <div className="detail-actions">
            <button type="button" className="pill-button" onClick={() => transport('media_previous_track')}>
              <Icon name="prev" size={20} /> Previous
            </button>
            <button type="button" className="pill-button" onClick={() => transport('media_play_pause')}>
              <Icon name={isPlaying ? 'pause' : 'play'} size={20} /> {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="pill-button" onClick={() => transport('media_next_track')}>
              <Icon name="next" size={20} /> Next
            </button>
          </div>
          <label className="detail-field">
            <span className="detail-field__label">
              <Icon name="speaker" size={18} /> Volume
            </span>
            <Slider
              label={`${name} volume`}
              value={volume.value}
              valueText={`${volume.value}%`}
              onChange={volume.change}
              onCommit={volume.release}
            />
          </label>
        </Sheet>
      )}
    </>
  )
}
