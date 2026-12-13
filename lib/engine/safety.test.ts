import { describe, it, expect } from 'vitest'
import { detectSafety, validateEntry, needsWorkLife, needsPhq4 } from './safety'
import type { DailyEntry } from './types'

const ok: Partial<DailyEntry> = { date: '2026-12-17', sleepHours: 7, sleepQuality: 4, strain: 4 }
const ctx = { askWorkLife: false, askPhq4: false }

describe('detectSafety', () => {
  it('fires BP at exactly 180 systolic or exactly 120 diastolic', () => {
    expect(detectSafety({ sys: 180, dia: 80 }).map((f) => f.kind)).toEqual(['BP'])
    expect(detectSafety({ sys: 120, dia: 120 }).map((f) => f.kind)).toEqual(['BP'])
    expect(detectSafety({ sys: 185, dia: 122 })).toEqual([{ kind: 'BP', value: '185/122' }])
  })

  it('does not fire at 179/119 or with no BP', () => {
    expect(detectSafety({ sys: 179, dia: 119 })).toEqual([])
    expect(detectSafety({})).toEqual([])
  })

  it('fires PHQ-4 at 9 or above only', () => {
    expect(detectSafety({ phq4: 9 })).toEqual([{ kind: 'PHQ4', value: '9' }])
    expect(detectSafety({ phq4: 8 })).toEqual([])
  })

  it('returns BP before PHQ-4 when both fire', () => {
    expect(detectSafety({ sys: 190, dia: 90, phq4: 10 }).map((f) => f.kind)).toEqual(['BP', 'PHQ4'])
  })
})

describe('validateEntry', () => {
  it('accepts a minimal valid entry', () => {
    expect(validateEntry(ok, ctx)).toEqual({ ok: true, errors: {} })
  })

  it('requires sleep hours, quality and strain', () => {
    const r = validateEntry({ date: '2026-12-17' }, ctx)
    expect(r.ok).toBe(false)
    expect(r.errors).toEqual({ sleepHours: 'Required', sleepQuality: 'Required', strain: 'Required' })
  })

  it('rejects out-of-range values with the exact message', () => {
    expect(validateEntry({ ...ok, sleepHours: 15 }, ctx).errors.sleepHours).toBe('Enter 0 to 14')
    expect(validateEntry({ ...ok, restingHr: 34 }, ctx).errors.restingHr).toBe('Enter 35 to 150')
    expect(validateEntry({ ...ok, sys: 251, dia: 80 }, ctx).errors.bp).toBe('Enter 70 to 250')
    expect(validateEntry({ ...ok, sys: 120, dia: 39 }, ctx).errors.bp).toBe('Enter 40 to 150')
    expect(validateEntry({ ...ok, strain: 11 }, ctx).errors.strain).toBe('Enter 0 to 10')
    expect(validateEntry({ ...ok, sleepQuality: 6 }, ctx).errors.sleepQuality).toBe('Enter 1 to 5')
  })

  it('rejects sleep hours that are not in 0.5 steps', () => {
    expect(validateEntry({ ...ok, sleepHours: 7.25 }, ctx).errors.sleepHours).toBe('Use steps of 0.5')
  })

  it('needs both BP numbers when one is given', () => {
    expect(validateEntry({ ...ok, sys: 120 }, ctx).errors.bp).toBe('Enter both numbers')
  })

  it('requires work-life and PHQ-4 only when asked', () => {
    const r = validateEntry(ok, { askWorkLife: true, askPhq4: true })
    expect(r.errors.workLife).toBe('Required')
    expect(r.errors.phq4).toBe('Required')
    expect(validateEntry({ ...ok, workLife: 6 }, { askWorkLife: true, askPhq4: false }).errors.workLife).toBe(
      'Enter 1 to 5',
    )
    expect(validateEntry({ ...ok, phq4: 13 }, { askWorkLife: false, askPhq4: true }).errors.phq4).toBe(
      'Enter 0 to 12',
    )
  })
})

describe('needsWorkLife / needsPhq4', () => {
  const history: DailyEntry[] = [
    { date: '2026-10-19', sleepHours: 7, sleepQuality: 4, strain: 4, workLife: 4, phq4: 2 },
    { date: '2026-12-14', sleepHours: 7, sleepQuality: 4, strain: 4, workLife: 4, phq4: 2 },
  ]

  it('asks work-life once per week', () => {
    expect(needsWorkLife(history, '2026-12-17')).toBe(false)
    expect(needsWorkLife(history, '2026-12-21')).toBe(true)
  })

  it('asks PHQ-4 on even week indexes only, once per week', () => {
    expect(needsPhq4(history, '2026-12-17')).toBe(false) // week 8, already answered Monday
    expect(needsPhq4(history, '2026-12-21')).toBe(false) // week 9 is odd
    expect(needsPhq4(history, '2026-12-28')).toBe(true) // week 10, not yet answered
  })

  it('asks PHQ-4 in the first week of a brand new user', () => {
    expect(needsPhq4([], '2026-12-17')).toBe(true)
  })
})
