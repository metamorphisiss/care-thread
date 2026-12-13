import { describe, it, expect } from 'vitest'
import { receiptRows, weeklyReveal, dailyDiscovery } from './insights'
import { PERSONAS, DEMO_TODAY } from '../seed'
import type { Baseline, DailyEntry } from './types'

const base: Baseline = {
  sleepHours: { centre: 7, spread: 0.5 },
  strain: { centre: 4.04, spread: 1.5 },
}
const entry = (sleepHours: number, sleepQuality: number, strain: number): DailyEntry => ({
  date: '2026-12-17',
  sleepHours,
  sleepQuality,
  strain,
})

describe('receiptRows', () => {
  it('compares today with the usual, dropping a trailing .0', () => {
    expect(receiptRows(entry(5.5, 3, 7), base)).toEqual(['Sleep 5.5 h vs your usual 7 h', 'Strain 7 vs your usual 4'])
  })

  it('keeps one decimal when the usual is not whole', () => {
    expect(receiptRows(entry(6, 3, 7), { ...base, sleepHours: { centre: 7.07, spread: 0.5 } })[0]).toBe(
      'Sleep 6 h vs your usual 7.1 h',
    )
  })

  it('returns no rows before a baseline exists', () => {
    expect(receiptRows(entry(5.5, 3, 7), null)).toEqual([])
  })
})

const day = (date: string, sleepHours: number, strain = 4): DailyEntry => ({ date, sleepHours, sleepQuality: 4, strain })

describe('weeklyReveal', () => {
  it('stays locked at 2 entries and shows progress', () => {
    const r = weeklyReveal([day('2026-12-14', 7), day('2026-12-15', 6)], base)
    expect(r.unlocked).toBe(false)
    expect(r.progress).toBeCloseTo(2 / 3)
  })

  it('unlocks at 3 entries with the exact summary text', () => {
    const r = weeklyReveal([day('2026-12-14', 7, 3), day('2026-12-15', 6, 5), day('2026-12-17', 5.5, 7)], base)
    expect(r.unlocked).toBe(true)
    expect(r.progress).toBe(1)
    expect(r.text).toBe('You logged 3 of 7 days. Sleep averaged 6.2 h, your usual is 7 h. Strain averaged 5, your usual is 4.')
  })

  it('drops the "your usual" clauses before a baseline exists', () => {
    const r = weeklyReveal([day('2026-12-14', 7), day('2026-12-15', 7), day('2026-12-16', 7)], null)
    expect(r.text).toBe('You logged 3 of 7 days. Sleep averaged 7 h. Strain averaged 4.')
  })
})

describe('dailyDiscovery', () => {
  it('finds the weekday vs weekend sleep gap for seeded Priya, rounded to 5 minutes', () => {
    const text = dailyDiscovery(PERSONAS.priya.entries, DEMO_TODAY, base)
    const m = text.match(/^Your sleep runs about (\d+) minutes shorter on workdays than weekends\.$/)
    expect(m).not.toBeNull()
    const minutes = Number(m![1])
    expect(minutes % 5).toBe(0)
    expect(minutes).toBeGreaterThanOrEqual(35)
    expect(minutes).toBeLessThanOrEqual(45)
  })

  it('falls back to the usual sleep when there is no weekend gap', () => {
    const flat = Array.from({ length: 14 }, (_, i) => day(`2026-12-${String(i + 1).padStart(2, '0')}`, 7))
    expect(dailyDiscovery(flat, '2026-12-14', base)).toBe('Your usual sleep is 7 h.')
  })

  it('asks to keep logging when there is no baseline and no gap', () => {
    expect(dailyDiscovery([], DEMO_TODAY, null)).toBe('Keep logging to learn your usual.')
  })
})
