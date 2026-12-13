import { weekStart } from './dates'
import { mean } from './stats'
import { INDICATOR_IDS, VALID_WEEK_MIN_ENTRIES, type DailyEntry, type WeekRecord, type IndicatorId } from './types'

/** Dedupe by date (later array position wins), keep only the latest entry per date, sorted ascending. */
export function dedupeEntries(entries: DailyEntry[]): DailyEntry[] {
  const byDate = new Map<string, DailyEntry>()
  for (const e of entries) byDate.set(e.date, e)
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export function buildWeeks(entries: DailyEntry[]): WeekRecord[] {
  const groups = new Map<string, DailyEntry[]>()
  for (const e of dedupeEntries(entries)) {
    const ws = weekStart(e.date)
    const list = groups.get(ws) ?? []
    list.push(e)
    groups.set(ws, list)
  }

  const weeks: WeekRecord[] = []
  let lastPhq4: number | undefined
  for (const ws of [...groups.keys()].sort()) {
    const list = groups.get(ws)!
    const values: Partial<Record<IndicatorId, number>> = {}
    for (const id of INDICATOR_IDS) {
      const xs = list.map((e) => e[id]).filter((v): v is number => typeof v === 'number')
      if (xs.length) values[id] = mean(xs)
    }
    const carried: IndicatorId[] = []
    if (values.phq4 !== undefined) lastPhq4 = values.phq4
    else if (lastPhq4 !== undefined) {
      values.phq4 = lastPhq4
      carried.push('phq4')
    }
    weeks.push({
      weekStart: ws,
      entryCount: list.length,
      valid: list.length >= VALID_WEEK_MIN_ENTRIES,
      lastDate: list[list.length - 1].date,
      values,
      carried,
    })
  }
  return weeks
}
