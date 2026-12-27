import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { freshnessChecks, UPDATE_INCLUDE_FIRMWARE, updateEntities } from '../dashboard.config'
import { useHomeAssistant } from './HomeAssistantProvider'
import {
  mergeProblems,
  reauthProblems,
  repairProblems,
  staleProblems,
  updateProblems,
  type ConfigFlow,
  type HealthProblem,
  type RepairIssue,
} from './health'

/**
 * Neither of these changes often, and neither is urgent to the minute: an expired token has
 * already been expired for hours by the time anyone walks past the panel.
 */
const POLL_MS = 5 * 60 * 1000

/**
 * What Home Assistant knows is wrong with itself, plus what it hasn't noticed.
 *
 * The two halves are deliberate. HA files an expired integration under Repairs and opens a reauth
 * flow, which is precise and immediate — but it has no idea when an integration is loaded,
 * authenticated and silently receiving nothing, which is how the Nest fails. Only the age of the
 * entity's own last update catches that one, and only the HA-side signals name the cause. Neither
 * check subsumes the other.
 */
export function useIntegrationHealth(): HealthProblem[] {
  const { sendMessage, entities, connectionState } = useHomeAssistant()

  const [flows, setFlows] = useState<ConfigFlow[]>([])
  const [issues, setIssues] = useState<RepairIssue[]>([])
  const [now, setNow] = useState(() => new Date())
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    setNow(new Date())

    // Both commands are admin-only. A token belonging to a non-admin user gets an auth error
    // rather than an empty list, and the right answer then is to report what we can work out
    // locally rather than blank the section — so each is caught on its own.
    const [nextFlows, nextIssues] = await Promise.all([
      sendMessage<ConfigFlow[]>({ type: 'config_entries/flow/progress' }).catch(() => [] as ConfigFlow[]),
      sendMessage<{ issues: RepairIssue[] }>({ type: 'repairs/list_issues' })
        .then((result) => result?.issues ?? [])
        .catch(() => [] as RepairIssue[]),
    ])

    if (id !== requestId.current) return
    setFlows(nextFlows)
    setIssues(nextIssues)
  }, [sendMessage])

  useEffect(() => {
    if (connectionState !== 'connected') return
    void load()
    const timer = window.setInterval(() => void load(), POLL_MS)
    return () => window.clearInterval(timer)
  }, [connectionState, load])

  return useMemo(
    () =>
      mergeProblems(
        // Flows first: when an integration has both a reauth flow and a repair issue — which is
        // the normal case, HA raises them together — the flow is the one carrying the instance
        // name, and `mergeProblems` keeps whichever it sees first.
        reauthProblems(flows),
        repairProblems(issues),
        staleProblems(entities, freshnessChecks, now),
        updateProblems(entities, updateEntities, UPDATE_INCLUDE_FIRMWARE),
      ),
    [entities, flows, issues, now],
  )
}
