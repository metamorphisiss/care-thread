import type { Baseline, DailyEntry } from './types'

/** Round to one decimal and drop a trailing ".0" (7.0 -> "7", 7.07 -> "7.1"). */
export function fmt1(x: number): string {
  return String(Math.round(x * 10) / 10)
}

export function receiptRows(entry: DailyEntry, baseline: Baseline | null): string[] {
  if (!baseline) return []
  const rows: string[] = []
  if (baseline.sleepHours) rows.push(`Sleep ${fmt1(entry.sleepHours)} h vs your usual ${fmt1(baseline.sleepHours.centre)} h`)
  if (baseline.strain) rows.push(`Strain ${fmt1(entry.strain)} vs your usual ${fmt1(baseline.strain.centre)}`)
  return rows
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

export interface WeeklyRevealResult {
  unlocked: boolean
  text: string
  progress: number
  count: number
}

/** Unlocks once the current week has 3 logged days (the same rule that makes a week valid). */
export function weeklyReveal(weekEntries: DailyEntry[], baseline: Baseline | null): WeeklyRevealResult {
  const n = weekEntries.length
  const progress = Math.min(n / 3, 1)
  if (n < 3) return { unlocked: false, text: '', progress, count: n }
  const s = fmt1(avg(weekEntries.map((e) => e.sleepHours)))
  const t = fmt1(avg(weekEntries.map((e) => e.strain)))
  const sleepUsual = baseline?.sleepHours ? `, your usual is ${fmt1(baseline.sleepHours.centre)} h` : ''
  const strainUsual = baseline?.strain ? `, your usual is ${fmt1(baseline.strain.centre)}` : ''
  return {
    unlocked: true,
    text: `You logged ${n} of 7 days. Sleep averaged ${s} h${sleepUsual}. Strain averaged ${t}${strainUsual}.`,
    progress,
    count: n,
  }
}

const isWeekend = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return dow === 0 || dow === 6
}

export function dailyDiscovery(entries: DailyEntry[], asOf: string, baseline: Baseline | null): string {
  const [y, m, d] = asOf.split('-').map(Number)
  const from = new Date(Date.UTC(y, m - 1, d) - 27 * 86_400_000).toISOString().slice(0, 10)
  const recent = entries.filter((e) => e.date >= from && e.date <= asOf)
  const weekend = recent.filter((e) => isWeekend(e.date)).map((e) => e.sleepHours)
  const weekday = recent.filter((e) => !isWeekend(e.date)).map((e) => e.sleepHours)
  if (weekend.length >= 2 && weekday.length >= 2) {
    const gap = avg(weekend) - avg(weekday)
    if (gap >= 0.3) {
      const minutes = Math.round((gap * 60) / 5) * 5
      return `Your sleep runs about ${minutes} minutes shorter on workdays than weekends.`
    }
  }
  if (baseline?.sleepHours) return `Your usual sleep is ${fmt1(baseline.sleepHours.centre)} h.`
  return 'Keep logging to learn your usual.'
}
