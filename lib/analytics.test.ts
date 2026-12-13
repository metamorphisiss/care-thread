import { describe, it, expect } from 'vitest'
import {
  WEEKS,
  cohortHistory,
  stateMix,
  domainTrend,
  domainLinks,
  convergencePoints,
  completenessGrid,
  teamSeries,
  orgAttentionSeries,
  participationSeries,
  activityFeed,
  toHrSeriesMembers,
  type MemberHistory,
} from './analytics'
import { buildSeedState, buildCohort, PERSONAS, PERSONA_KEYS, TEAM_SPECS } from './seed'
import { computeSnapshot } from './engine'
import { computeHrHub, hrMembers } from './hr'

const state = buildSeedState()
const hist = cohortHistory(state)
const last = WEEKS - 1

describe('cohortHistory', () => {
  it('is deterministic', () => {
    expect(cohortHistory(state)).toEqual(hist)
  })

  it('has one history per person with WEEKS weeks each', () => {
    expect(hist.length).toBe(buildCohort().length + PERSONA_KEYS.length)
    for (const h of hist) expect(h.weeks.length).toBe(WEEKS)
  })

  it('ends on today: generated members match the cohort table, personas match the engine', () => {
    const cohort = new Map(buildCohort().map((m) => [m.id, m]))
    for (const h of hist) {
      const c = cohort.get(h.id)
      if (c) {
        expect(h.weeks[last].state).toBe(c.state)
        expect(h.weeks[last].logged > 0).toBe(c.reportedThisWeek)
      }
    }
    for (const k of PERSONA_KEYS) {
      const h = hist.find((x) => x.id === PERSONAS[k].id)!
      expect(h.weeks[last].state).toBe(computeSnapshot(state.entries[k], state.demoToday).state)
    }
  })
})

describe('researcher series', () => {
  it('state mix for the current week sums to everyone and matches live states', () => {
    const mix = stateMix(hist)
    const now = mix[last]
    expect(now.STABLE + now.WATCH + now.CONVERGING + now.CLINICAL_REVIEW + now.CALIBRATING).toBe(hist.length)
    expect(now.WATCH).toBe(hist.filter((h) => h.weeks[last].state === 'WATCH').length)
  })

  it('domain trend gives a mean per domain per week', () => {
    const t = domainTrend(hist)
    expect(t.length).toBe(WEEKS)
    for (const w of t) for (const d of ['S', 'P', 'H'] as const) expect(Number.isFinite(w[d])).toBe(true)
  })

  it('domain links are correlations in [-1, 1], with sleep and psych clearly linked', () => {
    const links = domainLinks(hist)
    for (const l of links) expect(Math.abs(l.r)).toBeLessThanOrEqual(1)
    expect(links.find((l) => l.a === 'S' && l.b === 'P')!.r).toBeGreaterThan(0.3)
  })

  it('convergence points cover everyone observed this week', () => {
    const pts = convergencePoints(hist)
    expect(pts.length).toBeGreaterThan(100)
    for (const p of pts) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true)
  })

  it('completeness grid is 7 days x last 8 weeks of fractions in [0, 1]', () => {
    const g = completenessGrid(hist)
    expect(g.length).toBe(8)
    for (const row of g) {
      expect(row.length).toBe(7)
      for (const v of row) expect(v >= 0 && v <= 1).toBe(true)
    }
  })
})

describe('HR series (team level only)', () => {
  const members = hist.map((h) => ({ team: h.team, weeks: h.weeks.map((w) => ({ state: w.state, reported: w.logged > 0 })) }))

  it('the current week agrees with the HR Hub card for every team', () => {
    const hub = computeHrHub(hrMembers(state), { threshold: 0.25, minReporting: 15 })
    for (const spec of TEAM_SPECS) {
      const s = teamSeries(members, spec.team)
      const card = hub.teams.find((t) => t.team === spec.team)!
      if (card.status === 'hidden') expect(s[last]).toBeNull()
      else expect((s[last] as number) >= 0.25).toBe(card.status === 'attention')
    }
  })

  it('hidden weeks are null, never a number (Design is under 15 reporting)', () => {
    expect(teamSeries(members, 'Design')[last]).toBeNull()
  })

  it('the org line excludes hidden teams so their share cannot be worked out by subtraction', () => {
    const org = orgAttentionSeries(members)
    const visible = TEAM_SPECS.filter((t) => teamSeries(members, t.team)[last] !== null).map((t) => t.team)
    const rep = members.filter((m) => visible.includes(m.team) && m.weeks[last].reported)
    const watch = rep.filter((m) => ['WATCH', 'CONVERGING', 'CLINICAL_REVIEW'].includes(m.weeks[last].state)).length
    expect(org[last]).toBeCloseTo(watch / rep.length)
  })

  it('participation is reporting divided by everyone, per week', () => {
    const p = participationSeries(members)
    expect(p[last]).toBeCloseTo(members.filter((m) => m.weeks[last].reported).length / members.length)
  })
})

describe('activityFeed', () => {
  it('reports a team crossing the threshold and never gives a hidden team a number', () => {
    const feed = activityFeed(
      [
        { team: 'Support', series: [0.2, 0.3] },
        { team: 'Design', series: [null, null] },
      ],
      0.25,
    )
    expect(feed).toContain('Support crossed 25% in Watch or above this week.')
    expect(feed.some((f) => f.startsWith('Design') && /\d/.test(f))).toBe(false)
  })

  it('reports a team dropping back below the threshold', () => {
    expect(activityFeed([{ team: 'Sales', series: [0.3, 0.2] }], 0.25)).toContain('Sales dropped back below 25% this week.')
  })
})

export type { MemberHistory }

describe('HR charts and the BP demo beat', () => {
  it("Meera's BP check-in and flag leave every HR series unchanged", async () => {
    const { applySubmit } = await import('./store')
    const after = applySubmit(
      state,
      'meera',
      { date: state.demoToday, sleepHours: 7, sleepQuality: 4, strain: 4, sys: 185, dia: 122 },
      { before: 'STABLE', after: 'STABLE', flags: [{ kind: 'BP', value: '185/122' }], baseline: null },
    )
    const view = (s: typeof state) => {
      const m = toHrSeriesMembers(cohortHistory(s))
      return { org: orgAttentionSeries(m), part: participationSeries(m), teams: TEAM_SPECS.map((t) => teamSeries(m, t.team)) }
    }
    expect(view(after)).toEqual(view(state))
  })
})
