import { describe, it, expect } from 'vitest'
import { dayRead } from './dayRead'
import type { Baseline, DailyEntry } from './types'

const base: Baseline = {
  sleepHours: { centre: 7, spread: 0.5 },
  strain: { centre: 4, spread: 1.5 },
}
const e = (sleepHours: number, strain: number): DailyEntry => ({
  date: '2026-12-17',
  sleepHours,
  sleepQuality: 4,
  strain,
})

describe('dayRead', () => {
  it('sleep outside only => outOfStep', () => {
    expect(dayRead(e(6.0, 4), base)).toEqual({ icon: 'outOfStep', outside: ['sleepHours'], learning: false })
  })

  it('both outside => scattered', () => {
    expect(dayRead(e(6.0, 6), base)).toEqual({ icon: 'scattered', outside: ['sleepHours', 'strain'], learning: false })
  })

  it('better than usual is not outside => inRhythm', () => {
    expect(dayRead(e(7.2, 3), base).icon).toBe('inRhythm')
  })

  it('the boundary (exactly one spread worse) counts as outside', () => {
    expect(dayRead(e(6.5, 5.5), base).outside).toEqual(['sleepHours', 'strain'])
  })

  it('no baseline yet => inRhythm while learning', () => {
    expect(dayRead(e(6.0, 6), null)).toEqual({ icon: 'inRhythm', outside: [], learning: true })
  })
})
