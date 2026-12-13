import { describe, it, expect } from 'vitest'
import { computeHrHub, hrMembers, type HrMember } from './hr'
import { buildSeedState, DEMO_TODAY } from './seed'
import { applySubmit } from './store'
import type { State } from './engine'

const opts = { threshold: 0.25, minReporting: 15 }
const team = (name: string, reporting: number, watchPlus: number, notReporting = 0): HrMember[] => [
  ...Array.from({ length: reporting }, (_, i) => ({
    team: name,
    state: (i < watchPlus ? 'WATCH' : 'STABLE') as State,
    reportedThisWeek: true,
  })),
  ...Array.from({ length: notReporting }, () => ({ team: name, state: 'CONVERGING' as State, reportedThisWeek: false })),
]

describe('computeHrHub', () => {
  it('spec check 4: 14 reporting is hidden, 15 reporting is shown', () => {
    const r = computeHrHub([...team('A', 14, 0), ...team('B', 15, 0)], opts)
    expect(r.teams.find((t) => t.team === 'A')).toEqual({ team: 'A', status: 'hidden' })
    expect(r.teams.find((t) => t.team === 'B')).toEqual({ team: 'B', status: 'steady', reporting: 15 })
  })

  it('needs attention at exactly 25% of reporting members in WATCH or above', () => {
    expect(computeHrHub(team('A', 16, 4), opts).teams[0].status).toBe('attention')
    expect(computeHrHub(team('A', 16, 3), opts).teams[0].status).toBe('steady')
  })

  it('counts reporting members, not team size', () => {
    // 15 reporting (3 in WATCH = 20%), plus 10 non-reporting members in CONVERGING who must be ignored
    const r = computeHrHub(team('A', 15, 3, 10), opts)
    expect(r.teams[0]).toEqual({ team: 'A', status: 'steady', reporting: 15 })
  })

  it('does not count CALIBRATING as WATCH or above', () => {
    const members = team('A', 16, 0).map((m, i) => (i < 8 ? { ...m, state: 'CALIBRATING' as State } : m))
    expect(computeHrHub(members, opts).teams[0].status).toBe('steady')
  })

  it('honours a configurable threshold', () => {
    expect(computeHrHub(team('A', 20, 5), { ...opts, threshold: 0.3 }).teams[0].status).toBe('steady')
  })

  it('pluralises the summary line', () => {
    const r = computeHrHub([...team('A', 16, 4), ...team('B', 16, 0), ...team('C', 3, 0)], opts)
    expect(r.summary).toBe('1 team needs check-in, 1 steady, 1 hidden.')
  })
})

describe('hrMembers from app state', () => {
  it('seed produces "2 teams need check-in, 3 steady, 1 hidden."', () => {
    const s = buildSeedState()
    expect(computeHrHub(hrMembers(s), { threshold: s.hrThreshold, minReporting: 15 }).summary).toBe(
      '2 teams need check-in, 3 steady, 1 hidden.',
    )
  })

  it('exposes only team, state and reporting for each member', () => {
    for (const m of hrMembers(buildSeedState())) expect(Object.keys(m).sort()).toEqual(['reportedThisWeek', 'state', 'team'])
  })

  it('spec check 3: a BP safety flag leaves the HR result deeply equal', () => {
    const s = buildSeedState()
    const before = computeHrHub(hrMembers(s), opts)
    const after = applySubmit(
      s,
      'meera',
      { date: DEMO_TODAY, sleepHours: 7, sleepQuality: 4, strain: 4, sys: 185, dia: 122 },
      { before: 'STABLE', after: 'STABLE', flags: [{ kind: 'BP', value: '185/122' }], baseline: null },
    )
    expect(after.flags.length).toBe(s.flags.length + 1)
    expect(computeHrHub(hrMembers(after), opts)).toEqual(before)
  })

  it("Priya flipping to WATCH keeps Engineering Steady", () => {
    const s = applySubmit(
      buildSeedState(),
      'priya',
      { date: DEMO_TODAY, sleepHours: 5.5, sleepQuality: 3, strain: 7 },
      { before: 'STABLE', after: 'WATCH', flags: [], baseline: null },
    )
    const members = hrMembers(s)
    expect(members.filter((m) => m.team === 'Engineering' && m.reportedThisWeek && m.state === 'WATCH').length).toBeGreaterThan(0)
    const eng = computeHrHub(members, opts).teams.find((t) => t.team === 'Engineering')!
    expect(eng.status).toBe('steady')
  })
})

describe('seed reporting counts through hrMembers', () => {
  it('every team reports exactly the seed contract number at demo start', async () => {
    const { TEAM_SPECS } = await import('./seed')
    const members = hrMembers(buildSeedState())
    for (const spec of TEAM_SPECS) {
      expect([spec.team, members.filter((m) => m.team === spec.team && m.reportedThisWeek).length]).toEqual([
        spec.team,
        spec.reporting,
      ])
    }
  })
})
