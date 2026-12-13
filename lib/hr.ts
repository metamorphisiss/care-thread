import { computeSnapshot, weekStart, type State } from './engine'
import { buildCohort, PERSONAS, PERSONA_KEYS, TEAM_SPECS } from './seed'
import type { AppState } from './store-types'

/** The only fields HR aggregation ever sees: no ids, names, values or safety flags. */
export interface HrMember {
  team: string
  state: State
  reportedThisWeek: boolean
}

export interface TeamCard {
  team: string
  status: 'steady' | 'attention' | 'hidden'
  reporting?: number
}

const WATCH_OR_ABOVE: State[] = ['WATCH', 'CONVERGING', 'CLINICAL_REVIEW']

export function computeHrHub(
  members: HrMember[],
  opts: { threshold: number; minReporting: number },
): { summary: string; teams: TeamCard[] } {
  const order = [...new Set(members.map((m) => m.team))]
  const teams: TeamCard[] = order.map((team) => {
    const reporting = members.filter((m) => m.team === team && m.reportedThisWeek)
    if (reporting.length < opts.minReporting) return { team, status: 'hidden' }
    const watch = reporting.filter((m) => WATCH_OR_ABOVE.includes(m.state)).length
    const status = watch / reporting.length >= opts.threshold ? 'attention' : 'steady'
    return { team, status, reporting: reporting.length }
  })
  const attn = teams.filter((t) => t.status === 'attention').length
  const steady = teams.filter((t) => t.status === 'steady').length
  const hidden = teams.filter((t) => t.status === 'hidden').length
  const summary = `${attn} team${attn === 1 ? '' : 's'} need${attn === 1 ? 's' : ''} check-in, ${steady} steady, ${hidden} hidden.`
  return { summary, teams }
}

const COHORT = buildCohort()
const TEAM_ORDER = TEAM_SPECS.map((t) => t.team)

/** Builds HR inputs from app state. Personas use their live engine state; flags are never read. */
export function hrMembers(state: Pick<AppState, 'entries' | 'demoToday'>): HrMember[] {
  const ws = weekStart(state.demoToday)
  const personas: HrMember[] = PERSONA_KEYS.map((k) => {
    const entries = state.entries[k]
    return {
      team: PERSONAS[k].team,
      state: computeSnapshot(entries, state.demoToday).state,
      reportedThisWeek: entries.some((e) => e.date >= ws && e.date <= state.demoToday),
    }
  })
  const generated: HrMember[] = COHORT.map((m) => ({ team: m.team, state: m.state, reportedThisWeek: m.reportedThisWeek }))
  return [...personas, ...generated].sort((a, b) => TEAM_ORDER.indexOf(a.team) - TEAM_ORDER.indexOf(b.team))
}
