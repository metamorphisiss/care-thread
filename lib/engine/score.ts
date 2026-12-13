import { mad, mean, median } from './stats'
import { DOMAINS, INDICATORS, INDICATOR_IDS, type Baseline, type Domain, type IndicatorId, type WeekRecord } from './types'

export function computeBaseline(pool: WeekRecord[]): Baseline {
  const b: Baseline = {}
  for (const id of INDICATOR_IDS) {
    const xs = pool.map((w) => w.values[id]).filter((v): v is number => typeof v === 'number')
    if (!xs.length) continue
    b[id] = { centre: median(xs), spread: Math.max(1.4826 * mad(xs), INDICATORS[id].mcd) }
  }
  return b
}

export interface WeekScore {
  z: Partial<Record<IndicatorId, number>>
  D: Partial<Record<Domain, number>>
  E: Partial<Record<Domain, number>>
}

export function scoreWeek(week: WeekRecord, baseline: Baseline, prevE: Partial<Record<Domain, number>>): WeekScore {
  const z: WeekScore['z'] = {}
  for (const id of INDICATOR_IDS) {
    const x = week.values[id]
    const b = baseline[id]
    if (x === undefined || !b) continue
    z[id] = (INDICATORS[id].direction * (x - b.centre)) / b.spread
  }
  const D: WeekScore['D'] = {}
  const E: WeekScore['E'] = { ...prevE }
  for (const d of DOMAINS) {
    const zs = INDICATOR_IDS.filter((id) => INDICATORS[id].domain === d && z[id] !== undefined).map((id) => z[id]!)
    if (!zs.length) continue
    D[d] = mean(zs)
    E[d] = prevE[d] === undefined ? D[d]! : 0.5 * D[d]! + 0.5 * prevE[d]!
  }
  return { z, D, E }
}

const FLOORS: Partial<Record<Domain, Array<{ id: IndicatorId; test: (m: number) => boolean }>>> = {
  S: [{ id: 'sleepHours', test: (m) => m < 6 }],
  P: [
    { id: 'phq4', test: (m) => m >= 6 },
    { id: 'strain', test: (m) => m >= 7 },
  ],
}

/** recentWeeks: the domain's last up-to-3 observed weeks, including the week being judged. */
export function isAdverse(domain: Domain, E: number | undefined, recentWeeks: WeekRecord[]): boolean {
  if (E !== undefined && E >= 1.0) return true
  for (const floor of FLOORS[domain] ?? []) {
    const xs = recentWeeks
      .slice(-3)
      .map((w) => w.values[floor.id])
      .filter((v): v is number => typeof v === 'number')
    if (xs.length >= 2 && floor.test(mean(xs))) return true
  }
  return false
}
