import { useState } from 'react'
import { Icon, type IconName } from '../../design/Icon'
import { alertSources, allEntityIds, cameras, homeEntities, rooms, scenes } from '../../dashboard.config'
import { roomIcon } from '../../ha/entityInfo'
import { useHomeSummary } from '../../ha/useHomeSummary'
import { useIntegrationHealth } from '../../ha/useIntegrationHealth'
import { useServiceCall } from '../../ha/useServiceCall'
import { useCurrentWeather } from '../../ha/useWeather'
import { greeting, useClock } from '../../hooks/useClock'
import { ActivityList } from '../alerts/ActivityList'
import { UpNext } from '../calendar/UpNext'
import { SceneCard } from '../cards/SceneCard'
import { EntityCard } from '../layout/EntityCard'
import type { ViewId } from '../layout/NavBar'

/**
 * The overview answers three questions in order: is anything wrong, what's on right now, and
 * where do I want to go. Everything else lives in a room view — putting every entity here is
 * what turns a dashboard into a wall of noise.
 */
export function HomeView({ onNavigate }: { onNavigate: (view: ViewId) => void }) {
  const now = useClock()
  const summary = useHomeSummary()
  const health = useIntegrationHealth()
  const weather = useCurrentWeather()
  const shownControls = useStickyControls(summary.activeControls)
  const { call, isPending } = useServiceCall()

  const turnEverythingOff = () => {
    if (summary.lightsOn.length === 0) return
    call('homeassistant', 'turn_off', undefined, { entity_id: summary.lightsOn })
  }

  // Scenes sit under the room that owns them, in the order the rooms are configured, with
  // anything house-wide last. It stays one Section either way, so the panel keeps a single
  // Scenes block however the config is arranged.
  const roomScenes = rooms
    .map((room) => ({
      key: room.name,
      title: room.name,
      icon: room.icon ?? roomIcon(room.name),
      entityIds: room.scenes ?? [],
    }))
    .filter((group) => group.entityIds.length > 0)

  const sceneGroups = scenes.length
    ? [
        ...roomScenes,
        // A heading only earns its place once there is another group to tell it apart from.
        {
          key: 'house',
          title: roomScenes.length > 0 ? 'Whole house' : undefined,
          icon: 'scene' as IconName,
          entityIds: scenes,
        },
      ]
    : roomScenes

  return (
    <div className="view">
      <section className="hero">
        <div className="hero__text">
          <p className="hero__greeting">{greeting(now)}</p>
          <p className="hero__date">
            {now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <div className="hero__stats">
          {/* Outdoors first: it's the reason you glance at the panel on the way out, and it
              puts the two temperatures in an outside -> inside order. */}
          {weather && (
            <div className="hero__stat">
              <Icon name={weather.icon} size={18} />
              <span>
                {weather.temperature}
                {weather.unit}
              </span>
              <span className="hero__stat-sub">{weather.label}</span>
            </div>
          )}
          {summary.indoorTemperature && (
            <div className="hero__stat">
              <Icon name="thermostat" size={18} />
              <span>
                {summary.indoorTemperature.value}
                {summary.indoorTemperature.unit}
              </span>
            </div>
          )}
          <div className="hero__stat" data-active={summary.lightsOn.length > 0 || undefined}>
            <Icon name="bulb" size={18} />
            <span>
              {summary.lightsOn.length} {summary.lightsOn.length === 1 ? 'light on' : 'lights on'}
            </span>
          </div>
          {summary.lightsOn.length > 0 && (
            <button type="button" className="pill-button pill-button--compact" disabled={isPending} onClick={turnEverythingOff}>
              <Icon name="power" size={16} /> All off
            </button>
          )}
        </div>
      </section>

      {/* Health first: a door standing open is something you can see for yourself, but an
          integration that stopped reporting four days ago is only knowable from here. */}
      {(health.length > 0 || summary.alerts.length > 0) && (
        <section className="alerts" aria-label="Alerts">
          {health.map((problem) => (
            <div key={problem.key} className="alerts__item" data-severity={problem.severity}>
              <Icon name={problem.icon} size={18} />
              <span>
                {problem.label}
                {problem.detail && <span className="alerts__detail">{problem.detail}</span>}
              </span>
            </div>
          ))}
          {summary.alerts.map((alert) => (
            <div key={alert.entityId} className="alerts__item">
              <Icon name="alert" size={18} />
              <span>{alert.name}</span>
            </div>
          ))}
        </section>
      )}

      <UpNext onOpenCalendar={() => onNavigate('calendar')} />

      {sceneGroups.length > 0 && (
        <Section title="Scenes">
          {sceneGroups.map((group) => (
            <div key={group.key} className="scene-group">
              {group.title && (
                <h3 className="scene-group__title">
                  <Icon name={group.icon} size={15} />
                  {group.title}
                </h3>
              )}
              <div className="scene-grid">
                {group.entityIds.map((entityId) => (
                  <SceneCard key={entityId} entityId={entityId} />
                ))}
              </div>
            </div>
          ))}
        </Section>
      )}

      {homeEntities.length > 0 && (
        <Section title="At a glance">
          <div className="tile-grid">
            {homeEntities.map((entityId) => (
              <EntityCard key={entityId} entityId={entityId} />
            ))}
          </div>
        </Section>
      )}

      {cameras.length > 0 && (
        <Section title="Cameras">
          <div className="tile-grid">
            {cameras.map((entityId) => (
              <EntityCard key={entityId} entityId={entityId} />
            ))}
          </div>
        </Section>
      )}

      {Object.keys(alertSources).length > 0 && (
        <Section title="Activity">
          <ActivityList />
        </Section>
      )}

      {shownControls.length > 0 && (
        <Section title="On right now" count={summary.activeControls.length}>
          <div className="tile-grid">
            {shownControls.map((entityId) => (
              <EntityCard key={entityId} entityId={entityId} />
            ))}
          </div>
        </Section>
      )}

      <Section title="Rooms">
        <div className="room-grid">
          {summary.roomSummaries.map(({ room, lightsOn, totalControls, temperature, unit }) => (
            <button key={room.name} type="button" className="room-chip" onClick={() => onNavigate(room.name)}>
              <span className="room-chip__icon" data-active={lightsOn > 0 || undefined}>
                <Icon name={room.icon ?? roomIcon(room.name)} size={26} />
              </span>
              <span className="room-chip__text">
                <span className="room-chip__name">{room.name}</span>
                <span className="room-chip__meta">
                  {lightsOn > 0 ? `${lightsOn} on` : `${totalControls} devices`}
                  {temperature !== undefined ? ` · ${temperature}${unit}` : ''}
                </span>
              </span>
              <Icon name="chevronRight" size={20} className="room-chip__chevron" />
            </button>
          ))}
        </div>
      </Section>

      {rooms.length === 0 && (
        <p className="empty-state">
          No rooms configured yet — add them in <code>src/dashboard.config.ts</code>.
        </p>
      )}
    </div>
  )
}

/**
 * Without this the section is a trap: tapping a light off removes its own card from under your
 * finger, so there's no way to undo the tap. A control that has appeared here stays for as long
 * as Home is open — the count still reports what's actually on, and leaving the view and coming
 * back rebuilds the list from live state.
 */
function useStickyControls(activeControls: string[]): string[] {
  const [seen, setSeen] = useState<readonly string[]>(activeControls)
  const added = activeControls.filter((entityId) => !seen.includes(entityId))
  // A render-phase update: React discards this render and redoes it with the new list, so the
  // card appears in the same paint as the state change that switched the device on.
  if (added.length > 0) setSeen([...seen, ...added])
  // Filtering the config order keeps cards in one place instead of reordering as things switch on.
  return allEntityIds.filter((entityId) => seen.includes(entityId) || added.includes(entityId))
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="section">
      <h2 className="section__title">
        {title}
        {count !== undefined && <span className="section__count">{count}</span>}
      </h2>
      {children}
    </section>
  )
}
