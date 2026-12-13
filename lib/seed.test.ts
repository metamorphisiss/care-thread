import { describe, it, expect } from 'vitest'
import { computeSnapshot, type DailyEntry } from './engine'
import { DEMO_TODAY, PERSONAS, TEAM_SPECS, buildCohort, SEED_FLAGS } from './seed'

const thu = (sleepHours: number, sleepQuality: number, strain: number): DailyEntry => ({
  date: DEMO_TODAY,
  sleepHours,
  sleepQuality,
  strain,
})

describe('personas', () => {
  it('demo today is Thursday 2026-12-17', () => {
    expect(DEMO_TODAY).toBe('2026-12-17')
  })

  it('spec check 1: Priya is STABLE at demo start and WATCH after one live entry, reliably', () => {
    const pre = computeSnapshot(PERSONAS.priya.entries, DEMO_TODAY)
    expect(pre.state).toBe('STABLE')
    for (const q of [2, 3, 4]) {
      for (let run = 0; run < 3; run++) {
        const post = computeSnapshot([...PERSONAS.priya.entries, thu(5.5, q, 7)], DEMO_TODAY)
        expect(post.state).toBe('WATCH')
        expect(post.persistentDomains).toEqual(['S'])
      }
    }
  })

  it('Priya has no wearable and no Thursday entry seeded', () => {
    const e = PERSONAS.priya.entries
    expect(e.some((x) => x.date === DEMO_TODAY)).toBe(false)
    expect(e.some((x) => x.restingHr !== undefined)).toBe(false)
    expect(e.filter((x) => x.date >= '2026-12-14').map((x) => x.date)).toEqual(['2026-12-14', '2026-12-15'])
  })

  it('Arjun is CONVERGING with High confidence on Sleep and Physio, with wearable sources', () => {
    const s = computeSnapshot(PERSONAS.arjun.entries, DEMO_TODAY)
    expect(s.state).toBe('CONVERGING')
    expect(s.confidence.band).toBe('High')
    expect(s.persistentDomains).toEqual(['S', 'H'])
    expect(PERSONAS.arjun.entries[0].sources?.restingHr).toBe('wearable')
  })

  it('Meera is STABLE and New user is CALIBRATING with 0 valid weeks', () => {
    expect(computeSnapshot(PERSONAS.meera.entries, DEMO_TODAY).state).toBe('STABLE')
    const n = computeSnapshot(PERSONAS.newuser.entries, DEMO_TODAY)
    expect(n.state).toBe('CALIBRATING')
    expect(n.calibration.validWeeks).toBe(0)
  })

  it('personas carry the agreed pseudonymised ids and teams', () => {
    expect(PERSONAS.priya.id).toBe('P-4821')
    expect(PERSONAS.arjun.id).toBe('P-4858')
    expect(PERSONAS.meera.id).toBe('P-4895')
    expect(PERSONAS.newuser.id).toBe('P-4932')
    expect(PERSONAS.priya.team).toBe('Engineering')
    expect(PERSONAS.arjun.team).toBe('Customer Support')
    expect(PERSONAS.meera.team).toBe('Operations')
    expect(PERSONAS.newuser.team).toBe('Design')
  })
})

describe('cohort', () => {
  const cohort = buildCohort()
  const personaList = Object.values(PERSONAS)

  it('team sizes and reporting counts match the seed contract when personas are included', () => {
    for (const spec of TEAM_SPECS) {
      const gen = cohort.filter((m) => m.team === spec.team)
      const personas = personaList.filter((p) => p.team === spec.team)
      expect(gen.length + personas.length).toBe(spec.size)
      const reportingPersonas = personas.filter((p) => p.id !== PERSONAS.newuser.id).length
      expect(gen.filter((m) => m.reportedThisWeek).length + reportingPersonas).toBe(spec.reporting)
      const watchPlus = gen.filter((m) => m.reportedThisWeek && m.state !== 'STABLE').length
      expect(watchPlus).toBe(spec.watchPlus)
    }
  })

  it('generated ids are unique, start at P-5000 and never collide with personas', () => {
    const ids = cohort.map((m) => m.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids[0]).toBe('P-5000')
    for (const p of personaList) expect(ids).not.toContain(p.id)
  })

  it('seeds one new PHQ-4 flag and one reviewed BP flag on generated members', () => {
    expect(SEED_FLAGS.map((f) => [f.kind, f.status])).toEqual([
      ['PHQ4', 'new'],
      ['BP', 'reviewed'],
    ])
    for (const f of SEED_FLAGS) expect(cohort.map((m) => m.id)).toContain(f.participantId)
  })
})

describe('demo week strip', () => {
  it("Priya's Monday reads in rhythm and Tuesday out of step", async () => {
    const { dayRead } = await import('./engine')
    const snap = computeSnapshot(PERSONAS.priya.entries, DEMO_TODAY)
    const mon = PERSONAS.priya.entries.find((e) => e.date === '2026-12-14')!
    const tue = PERSONAS.priya.entries.find((e) => e.date === '2026-12-15')!
    expect(dayRead(mon, snap.baseline).icon).toBe('inRhythm')
    expect(dayRead(tue, snap.baseline).icon).toBe('outOfStep')
  })
})
