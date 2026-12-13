import { addDays, daysBetween, weekStart } from './dates'
import { mean } from './stats'
import { INDICATORS, INDICATOR_IDS, RELIABILITY, type Confidence, type DailyEntry, type Domain, type WeekRecord } from './types'

export interface ConfidenceResult {
  value: number
  band: Confidence
  completeness: number
  coverage: number
  recency: number
  source: number
}

export function bandFor(value: number): Confidence {
  if (value >= 70) return 'High'
  if (value >= 40) return 'Medium'
  return 'Low'
}

export function computeConfidence(weeks: WeekRecord[], entries: DailyEntry[], asOf: string): ConfidenceResult {
  const currentWeek = weekStart(asOf)
  const windowStart = addDays(currentWeek, -21)
  const inWindow = (iso: string) => iso >= windowStart && iso <= asOf

  const windowWeeks = weeks.filter((w) => w.weekStart >= windowStart && w.weekStart <= currentWeek)
  const completeness = windowWeeks.filter((w) => w.valid).length / 4

  const windowEntries = entries.filter((e) => inWindow(e.date))
  const domains = new Set<Domain>()
  const reliabilities: number[] = []
  for (const e of windowEntries) {
    for (const id of INDICATOR_IDS) {
      if (typeof e[id] !== 'number') continue
      domains.add(INDICATORS[id].domain)
      reliabilities.push(RELIABILITY[e.sources?.[id] ?? 'manual'])
    }
  }
  const coverage = domains.size / 3
  const source = reliabilities.length ? mean(reliabilities) : 0

  const past = entries.filter((e) => e.date <= asOf).map((e) => e.date).sort()
  const recency = past.length ? 0.5 ** (daysBetween(past[past.length - 1], asOf) / 7) : 0

  const value = 100 * (0.35 * completeness + 0.25 * coverage + 0.25 * recency + 0.15 * source)
  return { value, band: bandFor(value), completeness, coverage, recency, source }
}
