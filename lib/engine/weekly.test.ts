import { describe, it, expect } from 'vitest'
import { buildWeeks } from './weekly'
import type { DailyEntry } from './types'

const e = (date: string, sleepHours: number, extra: Partial<DailyEntry> = {}): DailyEntry => ({
  date,
  sleepHours,
  sleepQuality: 4,
  strain: 4,
  ...extra,
})

describe('buildWeeks', () => {
  it('averages indicators per Monday-to-Sunday week and flags validity at 3 entries', () => {
    const weeks = buildWeeks([
      e('2026-12-14', 7),
      e('2026-12-15', 6),
      e('2026-12-16', 8),
      e('2026-12-21', 7),
      e('2026-12-22', 7),
    ])
    expect(weeks.map((w) => w.weekStart)).toEqual(['2026-12-14', '2026-12-21'])
    expect(weeks[0].values.sleepHours).toBe(7)
    expect(weeks[0].valid).toBe(true)
    expect(weeks[0].entryCount).toBe(3)
    expect(weeks[0].lastDate).toBe('2026-12-16')
    expect(weeks[1].valid).toBe(false)
  })

  it('later entry with the same date replaces the earlier one', () => {
    const w = buildWeeks([e('2026-12-14', 7), e('2026-12-14', 5)])
    expect(w[0].entryCount).toBe(1)
    expect(w[0].values.sleepHours).toBe(5)
  })

  it('only averages optional indicators over entries that have them', () => {
    const w = buildWeeks([e('2026-12-14', 7, { restingHr: 70 }), e('2026-12-15', 7)])
    expect(w[0].values.restingHr).toBe(70)
    expect(w[0].values.workLife).toBeUndefined()
  })

  it('carries phq4 into a later week that lacks one and lists it in carried', () => {
    const w = buildWeeks([e('2026-12-14', 7, { phq4: 4 }), e('2026-12-21', 7)])
    expect(w[1].values.phq4).toBe(4)
    expect(w[1].carried).toEqual(['phq4'])
    expect(w[0].carried).toEqual([])
  })

  it('skips weeks with no entries instead of creating zero rows', () => {
    const w = buildWeeks([e('2026-12-01', 7), e('2026-12-21', 7)])
    expect(w.map((x) => x.weekStart)).toEqual(['2026-11-30', '2026-12-21'])
  })

  it('sorts entries by date regardless of input order', () => {
    const w = buildWeeks([e('2026-12-21', 7), e('2026-12-14', 6)])
    expect(w.map((x) => x.weekStart)).toEqual(['2026-12-14', '2026-12-21'])
  })
})
