import type { Baseline, DailyEntry } from './types'

export type DayIconName = 'inRhythm' | 'outOfStep' | 'scattered'
export type DaySignal = 'sleepHours' | 'strain'

export interface DayRead {
  icon: DayIconName
  outside: DaySignal[]
  learning: boolean
}

/** A signal is "outside your usual" only in the worse direction, by at least one spread (z >= 1). */
export function dayRead(e: DailyEntry, baseline: Baseline | null): DayRead {
  if (!baseline) return { icon: 'inRhythm', outside: [], learning: true }
  const outside: DaySignal[] = []
  const s = baseline.sleepHours
  if (s && e.sleepHours <= s.centre - s.spread) outside.push('sleepHours')
  const t = baseline.strain
  if (t && e.strain >= t.centre + t.spread) outside.push('strain')
  const icon: DayIconName = outside.length === 0 ? 'inRhythm' : outside.length === 1 ? 'outOfStep' : 'scattered'
  return { icon, outside, learning: false }
}
