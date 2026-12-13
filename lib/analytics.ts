import { addDays, computeSnapshot, weekStart, type Domain, type State } from './engine'
import { buildCohort, PERSONAS, PERSONA_KEYS } from './seed'
import type { AppState } from './store-types'

/** 16 weeks: the 8 before the current period and the current 8 (the last one is the demo week). */
export const WEEKS = 16

export interface WeekPoint {
  weekStart: string
  state: State
  z: Partial<Record<Domain, number>>
  days: boolean[] // Mon..Sun, logged or not
  logged: number
}

export interface MemberHistory {
  id: string
  team: string
  persona: boolean
  weeks: WeekPoint[]
}

const WATCH_PLUS: State[] = ['WATCH', 'CONVERGING', 'CLINICAL_REVIEW']

function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pickDays(rand: () => number, n: number, maxDay: number): boolean[] {
  const pool = Array.from({ length: maxDay + 1 }, (_, i) => i)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  const chosen = new Set(pool.slice(0, Math.min(n, pool.length)))
  return Array.from({ length: 7 }, (_, d) => chosen.has(d))
}

const LEVEL: Partial<Record<State, number>> = { STABLE: 0.15, WATCH: 1.15, CONVERGING: 1.9, CLINICAL_REVIEW: 2.3 }
const stateFor = (r: number): State => (r < 0.75 ? 'STABLE' : r < 1.45 ? 'WATCH' : 'CONVERGING')

/**
 * Weekly history for everyone. Personas come from the real engine. Generated cohort members get a
 * deterministic synthetic history whose last week equals their current table state and reporting.
 */
export function cohortHistory(state: Pick<AppState, 'entries' | 'demoToday'>): MemberHistory[] {
  const thisWeek = weekStart(state.demoToday)
  const starts = Array.from({ length: WEEKS }, (_, i) => addDays(thisWeek, -(WEEKS - 1 - i) * 7))
  const todayIdx = (new Date(state.demoToday + 'T00:00:00Z').getUTCDay() + 6) % 7
  const last = WEEKS - 1

  const personas: MemberHistory[] = PERSONA_KEYS.map((k) => {
    const entries = state.entries[k]
    const snap = computeSnapshot(entries, state.demoToday)
    const byWeek = new Map(snap.weeks.map((w) => [w.weekStart, w]))
    return {
      id: PERSONAS[k].id,
      team: PERSONAS[k].team,
      persona: true,
      weeks: starts.map((ws, i) => {
        const w = byWeek.get(ws)
        const days = Array.from({ length: 7 }, (_, d) => entries.some((e) => e.date === addDays(ws, d)))
        const st: State = i === last ? snap.state : (w?.state ?? (entries.length ? 'STABLE' : 'CALIBRATING'))
        return { weekStart: ws, state: st, z: w ? { ...w.D } : {}, days, logged: days.filter(Boolean).length }
      }),
    }
  })

  const generated: MemberHistory[] = buildCohort().map((m, idx) => {
    const rand = mulberry32(idx + 1)
    const final = m.state
    const onset = final === 'STABLE' ? 0 : 1 + Math.floor(rand() * 5)
    const level = LEVEL[final] ?? 0.15
    const w = { S: 0.6 + 0.6 * rand(), P: 0.5 + 0.6 * rand(), H: 0.15 + 0.5 * rand() }
    const wearable = rand() < 0.4
    const weeks: WeekPoint[] = starts.map((ws, i) => {
      const ramp = final !== 'STABLE' && i >= last - onset ? (i - (last - onset) + 1) / (onset + 1) : 0
      const bump = i >= 2 && i <= 6 ? 0.6 : 0 // a heavier stretch in the prior period
      const r = 0.15 + (level - 0.15) * ramp + bump + (rand() - 0.5) * 0.4
      const st = i === last ? final : stateFor(r)
      const zr = i === last ? level : r
      const z: Partial<Record<Domain, number>> = {
        S: zr * w.S + (rand() - 0.5) * 0.5,
        P: zr * w.P + (rand() - 0.5) * 0.5,
      }
      if (wearable) z.H = zr * w.H + (rand() - 0.5) * 0.5
      let n: number
      if (i === last) n = m.reportedThisWeek ? 1 + Math.floor(rand() * (todayIdx + 1)) : 0
      else n = rand() < 0.1 ? Math.floor(rand() * 2) : 2 + Math.floor(rand() * 6)
      const days = pickDays(rand, n, i === last ? todayIdx : 6)
      return { weekStart: ws, state: st, z, days, logged: days.filter(Boolean).length }
    })
    return { id: m.id, team: m.team, persona: false, weeks }
  })

  return [...personas, ...generated]
}

/* ---------- researcher series ---------- */

export type StateCounts = Record<State, number>

export function stateMix(h: MemberHistory[]): StateCounts[] {
  return Array.from({ length: WEEKS }, (_, i) => {
    const c: StateCounts = { CALIBRATING: 0, STABLE: 0, WATCH: 0, CONVERGING: 0, CLINICAL_REVIEW: 0 }
    for (const m of h) c[m.weeks[i].state]++
    return c
  })
}

export function domainTrend(h: MemberHistory[]): Array<Record<Domain, number>> {
  return Array.from({ length: WEEKS }, (_, i) => {
    const out = { S: 0, P: 0, H: 0 } as Record<Domain, number>
    for (const d of ['S', 'P', 'H'] as Domain[]) {
      const xs = h.map((m) => m.weeks[i].z[d]).filter((v): v is number => typeof v === 'number')
      out[d] = xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0
    }
    return out
  })
}

function pearson(xs: number[], ys: number[]): number {
  const n = xs.length
  if (n < 3) return 0
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let sxy = 0, sxx = 0, syy = 0
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my)
    sxx += (xs[i] - mx) ** 2
    syy += (ys[i] - my) ** 2
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0
}

export function domainLinks(h: MemberHistory[]): Array<{ a: Domain; b: Domain; r: number }> {
  const pairs: Array<[Domain, Domain]> = [
    ['S', 'P'],
    ['S', 'H'],
    ['P', 'H'],
  ]
  return pairs.map(([a, b]) => {
    const xs: number[] = []
    const ys: number[] = []
    for (const m of h)
      for (const w of m.weeks)
        if (typeof w.z[a] === 'number' && typeof w.z[b] === 'number') {
          xs.push(w.z[a]!)
          ys.push(w.z[b]!)
        }
    return { a, b, r: pearson(xs, ys) }
  })
}

export function convergencePoints(h: MemberHistory[]): Array<{ id: string; x: number; y: number; state: State }> {
  const last = WEEKS - 1
  return h
    .filter((m) => typeof m.weeks[last].z.S === 'number' && typeof m.weeks[last].z.P === 'number')
    .map((m) => ({ id: m.id, x: m.weeks[last].z.S!, y: m.weeks[last].z.P!, state: m.weeks[last].state }))
}

/** Last 8 weeks x 7 days: share of everyone who logged that day. */
export function completenessGrid(h: MemberHistory[]): number[][] {
  return Array.from({ length: 8 }, (_, r) => {
    const i = WEEKS - 8 + r
    return Array.from({ length: 7 }, (_, d) => h.filter((m) => m.weeks[i].days[d]).length / h.length)
  })
}

export function dailyVolume(h: MemberHistory[], weeks = 4): Array<{ date: string; count: number }> {
  const out: Array<{ date: string; count: number }> = []
  for (let i = WEEKS - weeks; i < WEEKS; i++)
    for (let d = 0; d < 7; d++)
      out.push({ date: addDays(h[0].weeks[i].weekStart, d), count: h.filter((m) => m.weeks[i].days[d]).length })
  return out
}

/* ---------- HR series: team level only, inputs carry no ids or values ---------- */

export interface HrSeriesMember {
  team: string
  weeks: Array<{ state: State; reported: boolean }>
}

export const MIN_REPORTING = 15

export function teamSeries(members: HrSeriesMember[], team: string): Array<number | null> {
  const inTeam = members.filter((m) => m.team === team)
  return Array.from({ length: WEEKS }, (_, i) => {
    const rep = inTeam.filter((m) => m.weeks[i].reported)
    if (rep.length < MIN_REPORTING) return null
    return rep.filter((m) => WATCH_PLUS.includes(m.weeks[i].state)).length / rep.length
  })
}

/** Org-wide share in Watch or above, over visible teams only (hidden teams can't be worked out by subtraction). */
export function orgAttentionSeries(members: HrSeriesMember[]): Array<number | null> {
  const teams = [...new Set(members.map((m) => m.team))]
  return Array.from({ length: WEEKS }, (_, i) => {
    const visible = teams.filter((t) => members.filter((m) => m.team === t && m.weeks[i].reported).length >= MIN_REPORTING)
    const rep = members.filter((m) => visible.includes(m.team) && m.weeks[i].reported)
    if (!rep.length) return null
    return rep.filter((m) => WATCH_PLUS.includes(m.weeks[i].state)).length / rep.length
  })
}

export function participationSeries(members: HrSeriesMember[]): number[] {
  return Array.from({ length: WEEKS }, (_, i) => members.filter((m) => m.weeks[i].reported).length / members.length)
}

export function toHrSeriesMembers(h: MemberHistory[]): HrSeriesMember[] {
  return h.map((m) => ({ team: m.team, weeks: m.weeks.map((w) => ({ state: w.state, reported: w.logged > 0 })) }))
}

export function activityFeed(teams: Array<{ team: string; series: Array<number | null> }>, threshold: number): string[] {
  const pct = Math.round(threshold * 100)
  const out: string[] = []
  for (const { team, series } of teams) {
    const now = series[series.length - 1]
    const prev = series[series.length - 2]
    if (now === null) {
      out.push(prev === null ? `${team} stays hidden for privacy this week.` : `${team} fell under the privacy minimum this week.`)
    } else if (prev !== null && prev !== undefined && prev < threshold && now >= threshold) {
      out.push(`${team} crossed ${pct}% in Watch or above this week.`)
    } else if (prev !== null && prev !== undefined && prev >= threshold && now < threshold) {
      out.push(`${team} dropped back below ${pct}% this week.`)
    }
  }
  return out
}
