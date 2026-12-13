import { describe, it, expect } from 'vitest'
import { weekStart, addDays, daysBetween, weekIndex } from './dates'

describe('dates', () => {
  it('weekStart maps any day to the Monday of its week', () => {
    expect(weekStart('2026-12-17')).toBe('2026-12-14') // Thursday -> Monday
    expect(weekStart('2026-12-14')).toBe('2026-12-14') // Monday -> itself
    expect(weekStart('2026-12-20')).toBe('2026-12-14') // Sunday -> Monday before
  })

  it('addDays crosses month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(addDays('2026-12-14', -56)).toBe('2026-10-19')
  })

  it('daysBetween counts whole days from a to b', () => {
    expect(daysBetween('2026-12-14', '2026-12-17')).toBe(3)
    expect(daysBetween('2026-12-17', '2026-12-14')).toBe(-3)
  })

  it('weekIndex counts weeks from the first entry week', () => {
    expect(weekIndex('2026-10-19', '2026-12-17')).toBe(8)
    expect(weekIndex('2026-10-21', '2026-10-25')).toBe(0)
  })
})
