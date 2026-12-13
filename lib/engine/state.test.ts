import { describe, it, expect } from 'vitest'
import { computeSnapshot } from './index'
import { addDays } from './dates'
import type { DailyEntry } from './types'

// Week 1 starts Monday 2026-10-19.
const W = (n: number) => addDays('2026-10-19', (n - 1) * 7)
const lastDay = (n: number) => addDays(W(n), 6)

type Day = { sleep: number; q: number; strain: number; hr?: number }
const NORMAL: Day = { sleep: 7, q: 4, strain: 4 }
// Week 4 (4th calibration week) is scored with E = 0, so a bad week's E = D/2 on its first week.
const BAD_SLEEP: Day = { sleep: 5.5, q: 3, strain: 4 } // S D = (3 + 1.33)/2 = 2.17 -> E 1.08, then 1.63
const BAD_BOTH: Day = { sleep: 5.5, q: 3, strain: 8 } // S D = 2.17, P D = 2.67

function week(n: number, d: Day, count = 7): DailyEntry[] {
  return Array.from({ length: count }, (_, i) => ({
    date: addDays(W(n), i),
    sleepHours: d.sleep,
    sleepQuality: d.q,
    strain: d.strain,
    ...(d.hr !== undefined ? { restingHr: d.hr } : {}),
  }))
}
const weeks = (from: number, to: number, d: Day) =>
  Array.from({ length: to - from + 1 }, (_, i) => week(from + i, d)).flat()

describe('computeSnapshot', () => {
  it('new user shows CALIBRATING until the 4th valid week (spec check 2)', () => {
    const three = [...weeks(1, 3, NORMAL), ...week(4, NORMAL, 2)]
    const pre = computeSnapshot(three, addDays(W(4), 1))
    expect(pre.state).toBe('CALIBRATING')
    expect(pre.calibration).toEqual({ validWeeks: 3, needed: 4 })
    expect(pre.baseline).toBeNull()

    const four = [...weeks(1, 3, NORMAL), ...week(4, NORMAL, 3)]
    const post = computeSnapshot(four, addDays(W(4), 2))
    expect(post.state).toBe('STABLE')
    expect(post.baseline?.sleepHours?.centre).toBe(7)
  })

  it('one adverse week stays STABLE; a second adverse week makes it persistent => WATCH', () => {
    const base = weeks(1, 4, NORMAL)
    expect(computeSnapshot([...base, ...week(5, BAD_SLEEP)], lastDay(5)).state).toBe('STABLE')
    const s = computeSnapshot([...base, ...weeks(5, 6, BAD_SLEEP)], lastDay(6))
    expect(s.state).toBe('WATCH')
    expect(s.persistentDomains).toEqual(['S'])
  })

  it('spec check 6: one normal week after WATCH does not return to STABLE, two do', () => {
    const h = [...weeks(1, 4, NORMAL), ...weeks(5, 6, BAD_SLEEP)]
    expect(computeSnapshot(h, lastDay(6)).state).toBe('WATCH')
    const one = [...h, ...week(7, NORMAL)]
    expect(computeSnapshot(one, lastDay(7)).state).toBe('WATCH')
    const two = [...one, ...week(8, NORMAL)]
    expect(computeSnapshot(two, lastDay(8)).state).toBe('STABLE')
  })

  it('two persistent domains => CONVERGING; three CONVERGING weeks with Medium/High => CLINICAL_REVIEW', () => {
    const h = [...weeks(1, 4, NORMAL), ...weeks(5, 6, BAD_BOTH)]
    const c = computeSnapshot(h, lastDay(6))
    expect(c.state).toBe('CONVERGING')
    expect(c.persistentDomains).toEqual(['S', 'P'])
    expect(computeSnapshot([...h, ...week(7, BAD_BOTH)], lastDay(7)).state).toBe('CONVERGING')
    const cr = computeSnapshot([...h, ...weeks(7, 8, BAD_BOTH)], lastDay(8))
    expect(cr.confidence.band).toBe('High')
    expect(cr.state).toBe('CLINICAL_REVIEW')
  })

  it('spec check 5: Low confidence caps the displayed state at WATCH; rawState is unchanged', () => {
    const h = [...weeks(1, 4, NORMAL), ...weeks(5, 6, BAD_BOTH)]
    const s = computeSnapshot(h, addDays(lastDay(6), 40))
    expect(s.confidence.band).toBe('Low')
    expect(s.rawState).toBe('CONVERGING')
    expect(s.state).toBe('WATCH')
  })

  it('a user with no resting HR or BP still gets a state and a confidence value', () => {
    const s = computeSnapshot(weeks(1, 5, NORMAL), lastDay(5))
    expect(s.state).toBe('STABLE')
    expect(s.confidence.coverage).toBeCloseTo(2 / 3)
    expect(s.confidence.value).toBeGreaterThan(0)
  })

  it('a 2-week gap is skipped, not scored as normal weeks', () => {
    const h = [...weeks(1, 4, NORMAL), ...week(5, BAD_SLEEP), ...week(8, BAD_SLEEP)]
    expect(computeSnapshot(h, lastDay(8)).rawState).toBe('WATCH')
  })

  it('the in-progress week can raise the state', () => {
    const h = [...weeks(1, 4, NORMAL), ...week(5, BAD_SLEEP), ...week(6, BAD_SLEEP, 1)]
    const s = computeSnapshot(h, W(6))
    expect(s.state).toBe('WATCH')
    expect(s.weeks[s.weeks.length - 1].inProgress).toBe(true)
  })

  it('the in-progress week can never lower the state', () => {
    const h = [...weeks(1, 4, NORMAL), ...weeks(5, 6, BAD_SLEEP), ...week(7, { sleep: 8, q: 5, strain: 2 }, 2)]
    expect(computeSnapshot(h, addDays(W(7), 1)).state).toBe('WATCH')
  })

  it('ignores entries dated after asOf', () => {
    const h = [...weeks(1, 4, NORMAL), ...weeks(5, 6, BAD_SLEEP)]
    expect(computeSnapshot(h, lastDay(4)).state).toBe('STABLE')
  })
})
