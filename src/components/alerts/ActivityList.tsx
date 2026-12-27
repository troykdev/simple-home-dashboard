import { useMemo, useState } from 'react'
import { Icon } from '../../design/Icon'
import { formatEventTime } from '../../format/time'
import { alertVerb, buildEntries, formatDuration, type ActivityEntry } from '../../ha/activity'
import { useActivity } from '../../ha/ActivityProvider'
import { EventImage } from '../cards/EventImage'
import { Sheet } from '../common/Sheet'
import { useAlertPicture } from './useAlertPicture'

/** Enough to cover a normal evening without pushing the rest of Home off the panel. */
const COLLAPSED_COUNT = 5

/** The last day of door and camera alerts, newest first — the record of what happened while nobody was looking. */
export function ActivityList() {
  const { events } = useActivity()
  const entries = useMemo(() => buildEntries(events), [events])
  const [expanded, setExpanded] = useState(false)

  if (entries.length === 0) {
    return <p className="activity-empty">Nothing in the last 24 hours.</p>
  }

  const shown = expanded ? entries : entries.slice(0, COLLAPSED_COUNT)

  return (
    <div className="activity">
      <ul className="activity__list">
        {shown.map((entry) => (
          <ActivityRow key={entry.key} entry={entry} />
        ))}
      </ul>
      {entries.length > COLLAPSED_COUNT && (
        <button type="button" className="activity__more" onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show less' : `Show all ${entries.length}`}
          <Icon name="chevronDown" size={18} className={expanded ? 'activity__more-icon--up' : undefined} />
        </button>
      )}
    </div>
  )
}

function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const { event, source, openForMs } = entry
  const picture = useAlertPicture(source, event)
  const [pictureOpen, setPictureOpen] = useState(false)

  let detail = alertVerb(source)
  if (source.kind === 'door') detail += openForMs === undefined ? ' · still open' : ` · open ${formatDuration(openForMs)}`
  const time = formatEventTime(new Date(event.when))

  return (
    <li className="activity__row" data-kind={source.kind}>
      {picture ? (
        <button type="button" className="activity__thumb" aria-label={`Show ${source.label} picture`} onClick={() => setPictureOpen(true)}>
          <EventImage url={picture} />
        </button>
      ) : (
        <span className="activity__icon">
          <Icon name={source.kind === 'door' ? 'door' : 'camera'} size={20} />
        </span>
      )}
      <span className="activity__text">
        <span className="activity__title">{source.label}</span>
        <span className="activity__detail">{detail}</span>
      </span>
      <time className="activity__time" dateTime={new Date(event.when).toISOString()}>
        {time}
      </time>

      {pictureOpen && picture && (
        <Sheet title={source.label} subtitle={`${alertVerb(source)} · ${time}`} onClose={() => setPictureOpen(false)}>
          <div className="camera-view camera-view--large">
            <EventImage url={picture} />
          </div>
        </Sheet>
      )}
    </li>
  )
}
