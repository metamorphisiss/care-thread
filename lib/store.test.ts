import { describe, it, expect, beforeEach } from 'vitest'
import {
  STORAGE_KEY,
  loadState,
  saveState,
  applySubmit,
  applyResolveBp,
  applyReviewFlag,
  applyPickMicroAction,
  applyAdvance,
} from './store'
import { buildSeedState, DEMO_TODAY, PERSONAS } from './seed'
import type { DailyEntry } from './engine'

const mem: Record<string, string> = {}
beforeEach(() => {
  for (const k of Object.keys(mem)) delete mem[k]
  ;(globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => (k in mem ? mem[k] : null),
    setItem: (k: string, v: string) => {
      mem[k] = v
    },
    removeItem: (k: string) => {
      delete mem[k]
    },
  }
})

const thu: DailyEntry = { date: DEMO_TODAY, sleepHours: 5.5, sleepQuality: 3, strain: 7 }

describe('persistence', () => {
  it('loads the seed when storage is empty', () => {
    const s = loadState()
    expect(s.version).toBe(1)
    expect(s.demoToday).toBe(DEMO_TODAY)
    expect(s.entries.priya.length).toBe(PERSONAS.priya.entries.length)
    expect(s.flags.length).toBe(2)
  })

  it('falls back to the seed on corrupt JSON', () => {
    mem[STORAGE_KEY] = '{not json'
    expect(loadState().demoToday).toBe(DEMO_TODAY)
  })

  it('falls back to the seed when the stored version is not 1', () => {
    mem[STORAGE_KEY] = JSON.stringify({ ...buildSeedState(), version: 2, demoToday: '2030-01-01' })
    expect(loadState().demoToday).toBe(DEMO_TODAY)
  })

  it('round-trips a saved state', () => {
    const s = { ...buildSeedState(), hrThreshold: 0.3 }
    saveState(s)
    expect(loadState().hrThreshold).toBe(0.3)
  })
})

describe('actions', () => {
  const result = { before: 'STABLE' as const, after: 'WATCH' as const, flags: [], baseline: null }

  it('submit appends the entry, records a receipt and an audit row', () => {
    const s = applySubmit(buildSeedState(), 'priya', thu, result)
    expect(s.entries.priya.at(-1)).toEqual(thu)
    expect(s.lastReceipt).toMatchObject({ persona: 'priya', date: DEMO_TODAY, before: 'STABLE', after: 'WATCH' })
    expect(s.audit[0].action).toBe('CHECK-IN SUBMITTED FOR P-4821')
  })

  it('submit replaces an entry with the same date instead of adding a second one', () => {
    const once = applySubmit(buildSeedState(), 'priya', thu, result)
    const twice = applySubmit(once, 'priya', { ...thu, sleepHours: 6 }, result)
    expect(twice.entries.priya.length).toBe(once.entries.priya.length)
    expect(twice.entries.priya.at(-1)?.sleepHours).toBe(6)
  })

  it('submit with a BP hit creates a pending flag and a PHQ-4 hit creates a new flag', () => {
    const s = applySubmit(buildSeedState(), 'meera', { ...thu, sys: 185, dia: 122, phq4: 10 }, {
      ...result,
      flags: [
        { kind: 'BP', value: '185/122' },
        { kind: 'PHQ4', value: '10' },
      ],
    })
    const bp = s.flags.find((f) => f.participantId === 'P-4895' && f.kind === 'BP')!
    expect(bp).toMatchObject({ status: 'new', outcome: 'pending', value: '185/122' })
    expect(s.flags.find((f) => f.participantId === 'P-4895' && f.kind === 'PHQ4')).toMatchObject({ status: 'new' })
    expect(s.audit.map((a) => a.action)).toContain('BP SAFETY FLAG RAISED FOR P-4895')
  })

  it('resolveBp records the outcome; reviewFlag marks it reviewed with an audit row', () => {
    const s1 = applySubmit(buildSeedState(), 'meera', { ...thu, sys: 185, dia: 122 }, {
      ...result,
      flags: [{ kind: 'BP', value: '185/122' }],
    })
    const id = s1.flags.find((f) => f.participantId === 'P-4895')!.id
    const s2 = applyResolveBp(s1, id, 'urgent')
    expect(s2.flags.find((f) => f.id === id)!.outcome).toBe('urgent')
    const s3 = applyReviewFlag(s2, id)
    expect(s3.flags.find((f) => f.id === id)!.status).toBe('reviewed')
    expect(s3.audit[0].action).toBe('MARKED SAFETY FLAG REVIEWED FOR P-4895')
  })

  it('picking a micro-action sets reassess 7 days after demo today', () => {
    const s = applyPickMicroAction(buildSeedState(), 'priya', 'sleep-schedule')
    expect(s.microActions.priya).toEqual({ id: 'sleep-schedule', pickedOn: DEMO_TODAY, reassessOn: '2026-12-24' })
  })

  it('advance moves the demo clock by days', () => {
    expect(applyAdvance(buildSeedState(), 1).demoToday).toBe('2026-12-18')
    expect(applyAdvance(buildSeedState(), 7).demoToday).toBe('2026-12-24')
  })
})

describe('timestamps', () => {
  it('stamps new flags and audit rows with the demo date and records real arrival time', () => {
    const s = applySubmit(buildSeedState(), 'meera', { ...thu, sys: 185, dia: 122 }, {
      before: 'STABLE',
      after: 'STABLE',
      flags: [{ kind: 'BP', value: '185/122' }],
      baseline: null,
    })
    const f = s.flags[0]
    expect(f.raisedAt.startsWith(DEMO_TODAY)).toBe(true)
    expect(s.audit[0].time.startsWith(DEMO_TODAY)).toBe(true)
    expect(typeof f.raisedAtMs).toBe('number')
    expect(buildSeedState().flags.every((x) => x.raisedAtMs === undefined)).toBe(true)
  })
})

describe('stored state from an older seed or wrong shape', () => {
  it('falls back to the seed when the stored seed revision differs', () => {
    mem[STORAGE_KEY] = JSON.stringify({ ...buildSeedState(), seedRevision: -1, hrThreshold: 0.35 })
    expect(loadState().hrThreshold).toBe(0.25)
  })

  it('falls back to the seed when entries or flags have the wrong shape', () => {
    mem[STORAGE_KEY] = JSON.stringify({ ...buildSeedState(), entries: {} })
    expect(Array.isArray(loadState().entries.priya)).toBe(true)
    mem[STORAGE_KEY] = JSON.stringify({ ...buildSeedState(), flags: 'nope' })
    expect(Array.isArray(loadState().flags)).toBe(true)
  })
})
