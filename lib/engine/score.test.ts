import { describe, it, expect } from 'vitest'
import { computeBaseline, scoreWeek, isAdverse } from './score'
import type { WeekRecord, Baseline } from './types'

const wk = (values: WeekRecord['values'], weekStart = '2026-12-14'): WeekRecord => ({
  weekStart,
  entryCount: 7,
  valid: true,
  lastDate: weekStart,
  values,
  carried: [],
})
const flat4 = (values: WeekRecord['values']) => [wk(values), wk(values), wk(values), wk(values)]
const base: Baseline = {
  sleepHours: { centre: 7, spread: 0.5 },
  sleepQuality: { centre: 4, spread: 0.75 },
  strain: { centre: 4, spread: 1.5 },
}

describe('computeBaseline', () => {
  it('uses the MCD as spread when the data is flat', () => {
    expect(computeBaseline(flat4({ sleepHours: 7 })).sleepHours).toEqual({ centre: 7, spread: 0.5 })
  })

  it('uses 1.4826 x MAD when it is larger than the MCD', () => {
    const b = computeBaseline([wk({ strain: 2 }), wk({ strain: 4 }), wk({ strain: 6 }), wk({ strain: 8 })])
    expect(b.strain!.centre).toBe(5)
    expect(b.strain!.spread).toBeCloseTo(1.4826 * 2)
  })

  it('omits indicators that never appear in the pool', () => {
    expect(computeBaseline(flat4({ sleepHours: 7 })).restingHr).toBeUndefined()
  })
})

describe('scoreWeek', () => {
  it('applies direction: lower sleep is worse, so 6 h vs 7 h gives z = +2', () => {
    expect(scoreWeek(wk({ sleepHours: 6 }), base, {}).z.sleepHours).toBeCloseTo(2)
  })

  it('applies direction: higher strain is worse, so 7 vs 4 gives z = +2', () => {
    expect(scoreWeek(wk({ strain: 7 }), base, {}).z.strain).toBeCloseTo(2)
  })

  it('domain D is the mean z of the indicators present', () => {
    const r = scoreWeek(wk({ sleepHours: 6, sleepQuality: 4 }), base, {})
    expect(r.D.S).toBeCloseTo(1)
  })

  it('first observed E equals D; next E is the 50/50 blend', () => {
    expect(scoreWeek(wk({ sleepHours: 6 }), base, {}).E.S).toBeCloseTo(2)
    expect(scoreWeek(wk({ sleepHours: 7 }), base, { S: 2 }).E.S).toBeCloseTo(1)
  })

  it('a domain with no data keeps its previous E and gets no D', () => {
    const r = scoreWeek(wk({ sleepHours: 7 }), base, { P: 0.8 })
    expect(r.D.P).toBeUndefined()
    expect(r.E.P).toBe(0.8)
  })
})

describe('isAdverse', () => {
  it('E >= 1.0 is adverse', () => {
    expect(isAdverse('S', 1.0, [])).toBe(true)
    expect(isAdverse('S', 0.99, [])).toBe(false)
  })

  it('sleep floor: rolling mean under 6 h with at least 2 values', () => {
    expect(isAdverse('S', 0, [wk({ sleepHours: 5.9 }), wk({ sleepHours: 5.9 })])).toBe(true)
    expect(isAdverse('S', 0, [wk({ sleepHours: 5.9 })])).toBe(false)
    expect(isAdverse('S', 0, [wk({ sleepHours: 6 }), wk({ sleepHours: 6 })])).toBe(false)
  })

  it('psych floors: PHQ-4 6 or more, strain 7 or more', () => {
    expect(isAdverse('P', 0, [wk({ phq4: 6 }), wk({ phq4: 6 })])).toBe(true)
    expect(isAdverse('P', 0, [wk({ strain: 7 }), wk({ strain: 7 })])).toBe(true)
    expect(isAdverse('P', 0, [wk({ strain: 6.9 }), wk({ strain: 7 })])).toBe(false)
  })

  it('physio has no floor', () => {
    expect(isAdverse('H', 0.5, [wk({ restingHr: 120 }), wk({ restingHr: 120 })])).toBe(false)
  })
})
