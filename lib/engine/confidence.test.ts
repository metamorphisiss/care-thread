import { describe, it, expect } from 'vitest'
import { computeConfidence, bandFor } from './confidence'
import { buildWeeks } from './weekly'
import { addDays } from './dates'
import type { DailyEntry } from './types'

const ASOF = '2026-12-17'

function days(fromIso: string, n: number, extra: Partial<DailyEntry> = {}): DailyEntry[] {
  return Array.from({ length: n }, (_, i) => ({
    date: addDays(fromIso, i),
    sleepHours: 7,
    sleepQuality: 4,
    strain: 4,
    ...extra,
  }))
}

const conf = (entries: DailyEntry[], asOf = ASOF) => computeConfidence(buildWeeks(entries), entries, asOf)

describe('computeConfidence', () => {
  it('full data, all wearable, all 3 domains, logged today => 100 and High', () => {
    const w = { sleepHours: 'wearable', sleepQuality: 'wearable', strain: 'wearable', restingHr: 'wearable' } as const
    // weeks starting 2026-11-23, 11-30, 12-07 (7 days each) and 12-14..12-17 (4 days)
    const entries = days('2026-11-23', 25, { restingHr: 68, sources: w })
    const c = conf(entries)
    expect(c.completeness).toBe(1)
    expect(c.coverage).toBe(1)
    expect(c.recency).toBe(1)
    expect(c.source).toBe(1)
    expect(c.value).toBeCloseTo(100)
    expect(c.band).toBe('High')
  })

  it('half the weeks valid, 2 domains, logged today, manual => 68.3 and Medium', () => {
    // valid weeks: 11-30 and 12-14; week 11-23 and 12-07 have only 1 entry each
    const entries = [
      ...days('2026-11-23', 1),
      ...days('2026-11-30', 3),
      ...days('2026-12-07', 1),
      ...days('2026-12-14', 4),
    ]
    const c = conf(entries)
    expect(c.completeness).toBe(0.5)
    expect(c.coverage).toBeCloseTo(2 / 3)
    expect(c.source).toBeCloseTo(0.6)
    expect(c.value).toBeCloseTo(100 * (0.175 + 0.25 * (2 / 3) + 0.25 + 0.09), 1)
    expect(c.band).toBe('Medium')
  })

  it('spec check 5: one entry 24 days before asOf => Low, value about 28', () => {
    const entries = days(addDays(ASOF, -24), 1)
    const c = conf(entries)
    expect(c.completeness).toBe(0)
    expect(c.recency).toBeCloseTo(0.5 ** (24 / 7))
    expect(c.value).toBeCloseTo(28.0, 0)
    expect(c.band).toBe('Low')
  })

  it('no entries at all => 0 and Low', () => {
    const c = conf([])
    expect(c.value).toBe(0)
    expect(c.band).toBe('Low')
  })
})

describe('bandFor', () => {
  it('uses the spec boundaries 70 and 40', () => {
    expect(bandFor(70)).toBe('High')
    expect(bandFor(69.99)).toBe('Medium')
    expect(bandFor(40)).toBe('Medium')
    expect(bandFor(39.99)).toBe('Low')
  })
})
