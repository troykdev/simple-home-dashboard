import type { HassEntities, HassEntity } from 'home-assistant-js-websocket'
import type { IconName } from '../design/Icon'
import { friendlyName } from './entityInfo'
import { getDomain } from './types'

/**
 * `error` is something broken that needs a human; `info` is worth knowing and nothing more.
 * The distinction is the whole point — a wall panel that shouts equally about a dead thermostat
 * and an available add-on update trains you to ignore both.
 */
export type HealthSeverity = 'error' | 'info'

export type HealthProblem = {
  /** Stable across polls, so React keys don't thrash and the list doesn't reorder. */
  key: string
  label: string
  detail?: string
  severity: HealthSeverity
  icon: IconName
}

/** The slice of `config_entries/flow/progress` we care about. */
export type ConfigFlow = {
  handler: string
  context?: { source?: string; title_placeholders?: { name?: string } }
}

/** The slice of `repairs/list_issues` we care about. */
export type RepairIssue = {
  issue_id: string
  domain: string
  issue_domain?: string | null
  severity: string
  ignored?: boolean
  translation_key?: string | null
  translation_placeholders?: Record<string, string> | null
}

/** `nest` -> `Nest`, `home_connect` -> `Home connect`. Integration domains are snake_case. */
function integrationName(domain: string): string {
  const words = domain.replace(/_/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/**
 * Integrations whose credentials have expired and are waiting for you to sign in again.
 *
 * This is the signal that matters. When a Nest's Google token expires, `config_entries/get`
 * still reports the entry as `state: "loaded"` with `reason: null` — the entry really has loaded,
 * it just has nothing left to listen to. Entry state is not a health check; an in-flight reauth
 * flow is.
 */
export function reauthProblems(flows: ConfigFlow[]): HealthProblem[] {
  return flows
    .filter((flow) => flow.context?.source === 'reauth')
    .map((flow) => ({
      key: `reauth:${flow.handler}`,
      label: `${integrationName(flow.handler)} needs re-authentication`,
      detail: flow.context?.title_placeholders?.name,
      severity: 'error' as const,
      icon: 'offline' as IconName,
    }))
}

/**
 * Everything else Home Assistant has filed under Repairs, at error severity or worse.
 *
 * Reauth issues are deliberately keyed the same way `reauthProblems` keys its own, so when both
 * fire for one integration — which is exactly what happens, HA raises the issue and the flow
 * together — `mergeProblems` collapses them into one line instead of saying it twice.
 */
export function repairProblems(issues: RepairIssue[]): HealthProblem[] {
  return issues
    .filter((issue) => !issue.ignored && (issue.severity === 'error' || issue.severity === 'critical'))
    .map((issue) => {
      const domain = issue.issue_domain ?? issue.domain
      const isReauth = issue.translation_key === 'config_entry_reauth'
      return {
        key: isReauth ? `reauth:${domain}` : `repair:${issue.issue_id}`,
        label: isReauth
          ? `${integrationName(domain)} needs re-authentication`
          : `${integrationName(domain)} needs attention`,
        detail: issue.translation_placeholders?.name,
        severity: 'error' as const,
        icon: 'alert' as IconName,
      }
    })
}

/**
 * Entities that have gone quiet for longer than their configured tolerance.
 *
 * Measured against `last_updated` rather than `last_reported`, which would be the right field —
 * it advances on every report even when the value is unchanged, so it separates "healthy and
 * steady" from "dead" exactly. But `home-assistant-js-websocket` builds its entity objects
 * without it, so the thresholds in `freshnessChecks` have to clear the longest gap a healthy
 * device leaves between genuine *changes*. That costs detection latency, not correctness.
 *
 * The exact alternative, if the latency ever matters, is polling the `get_states` websocket
 * command, whose full state objects do carry `last_reported`.
 */
export function staleProblems(
  entities: HassEntities,
  checks: Record<string, number>,
  now: Date,
): HealthProblem[] {
  const problems: HealthProblem[] = []

  for (const [entityId, maxMinutes] of Object.entries(checks)) {
    const entity = entities[entityId]
    // Absent or explicitly unavailable is a different story, already told by the entity's own
    // card. This check exists for the entity that looks fine and isn't.
    if (!entity || entity.state === 'unavailable' || entity.state === 'unknown') continue

    const age = staleMinutes(entity, now)
    if (age === undefined || age < maxMinutes) continue

    problems.push({
      key: `stale:${entityId}`,
      label: `${friendlyName(entity, entityId)} is not reporting`,
      detail: `Last update ${describeAge(age)} ago`,
      severity: 'error',
      icon: 'offline',
    })
  }

  return problems
}

/** Minutes since this entity last said anything, or undefined if it has no usable timestamp. */
export function staleMinutes(entity: HassEntity | undefined, now: Date): number | undefined {
  if (!entity?.last_updated) return undefined
  const updated = new Date(entity.last_updated).getTime()
  if (Number.isNaN(updated)) return undefined
  return (now.getTime() - updated) / 60_000
}

/** True when this entity is past the tolerance `freshnessChecks` sets for it. */
export function isStale(
  entityId: string,
  entity: HassEntity | undefined,
  checks: Record<string, number>,
  now: Date,
): boolean {
  const maxMinutes = checks[entityId]
  if (maxMinutes === undefined || !entity) return false
  if (entity.state === 'unavailable' || entity.state === 'unknown') return false
  const age = staleMinutes(entity, now)
  return age !== undefined && age >= maxMinutes
}

/** "3 days" / "5 hours" / "20 minutes" — coarse on purpose; the precision would be false. */
export function describeAge(minutes: number): string {
  if (minutes >= 2880) return `${Math.round(minutes / 1440)} days`
  if (minutes >= 120) return `${Math.round(minutes / 60)} hours`
  if (minutes >= 2) return `${Math.round(minutes)} minutes`
  return 'under a minute'
}

/**
 * Pending updates. `update` entities sit at `on` when something is installable, `off` when
 * current, and `unknown` for devices that can't report their own firmware.
 *
 * Device firmware is excluded by default (see `UPDATE_INCLUDE_FIRMWARE`) — it is both the
 * noisiest category and the least actionable from a wall panel. An explicitly configured list
 * skips the filter: naming an entity is a clear enough statement that you want it.
 */
export function updateProblems(
  entities: HassEntities,
  configured: string[],
  includeFirmware: boolean,
): HealthProblem[] {
  const ids =
    configured.length > 0
      ? configured
      : Object.keys(entities)
          .filter((id) => getDomain(id) === 'update')
          .filter((id) => includeFirmware || entities[id]?.attributes.device_class !== 'firmware')
          .sort()

  const problems: HealthProblem[] = []

  for (const entityId of ids) {
    const entity = entities[entityId]
    if (!entity || entity.state !== 'on') continue

    const installed = entity.attributes.installed_version as string | undefined
    const latest = entity.attributes.latest_version as string | undefined

    problems.push({
      key: `update:${entityId}`,
      label: `${updateTitle(entity, entityId)} update available`,
      detail: installed && latest ? `${installed} → ${latest}` : latest,
      severity: 'info',
      icon: 'refresh',
    })
  }

  return problems
}

/**
 * Update entities name themselves twice over: a `title` attribute ("Home Assistant Core") when
 * the integration bothers to set one, and a friendly name that already ends in "Update" — which
 * would otherwise read "Home Assistant Core Update update available".
 */
function updateTitle(entity: HassEntity, entityId: string): string {
  const title = entity.attributes.title
  if (typeof title === 'string' && title.trim()) return title
  return friendlyName(entity, entityId).replace(/\s+update$/i, '')
}

/**
 * One line per problem, errors first, each group left in the order its source produced it.
 * Deduplicated by key, so an integration that has both raised a repair issue and opened a reauth
 * flow is reported once — the first writer wins, and callers pass the flow-derived list first
 * because it carries the instance name.
 */
export function mergeProblems(...groups: HealthProblem[][]): HealthProblem[] {
  const byKey = new Map<string, HealthProblem>()
  for (const group of groups) {
    for (const problem of group) {
      if (!byKey.has(problem.key)) byKey.set(problem.key, problem)
    }
  }
  const all = [...byKey.values()]
  return [...all.filter((p) => p.severity === 'error'), ...all.filter((p) => p.severity === 'info')]
}
