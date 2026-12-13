export type IndicatorId = 'sleepHours' | 'sleepQuality' | 'strain' | 'workLife' | 'phq4' | 'restingHr'
export type Domain = 'S' | 'P' | 'H'
export type DataSource = 'manual' | 'home' | 'wearable'
export type State = 'CALIBRATING' | 'STABLE' | 'WATCH' | 'CONVERGING' | 'CLINICAL_REVIEW'
export type Confidence = 'Low' | 'Medium' | 'High'

export interface DailyEntry {
  date: string
  sleepHours: number
  sleepQuality: number
  strain: number
  workLife?: number
  phq4?: number
  restingHr?: number
  sys?: number
  dia?: number
  sources?: Partial<Record<IndicatorId | 'bp', DataSource>>
  durationMs?: number
}

export interface WeekRecord {
  weekStart: string
  entryCount: number
  valid: boolean
  lastDate: string
  values: Partial<Record<IndicatorId, number>>
  carried: IndicatorId[]
}

export type Baseline = Partial<Record<IndicatorId, { centre: number; spread: number }>>

export const INDICATORS: Record<IndicatorId, { domain: Domain; direction: 1 | -1; mcd: number }> = {
  sleepHours: { domain: 'S', direction: -1, mcd: 0.5 },
  sleepQuality: { domain: 'S', direction: -1, mcd: 0.75 },
  strain: { domain: 'P', direction: 1, mcd: 1.5 },
  workLife: { domain: 'P', direction: -1, mcd: 0.75 },
  phq4: { domain: 'P', direction: 1, mcd: 1.5 },
  restingHr: { domain: 'H', direction: 1, mcd: 3 },
}

export const INDICATOR_IDS = Object.keys(INDICATORS) as IndicatorId[]
export const DOMAINS: Domain[] = ['S', 'P', 'H']

export const RELIABILITY: Record<DataSource, number> = { manual: 0.6, home: 0.8, wearable: 1.0 }

export const STATE_RANK: Record<Exclude<State, 'CALIBRATING'>, number> = {
  STABLE: 0,
  WATCH: 1,
  CONVERGING: 2,
  CLINICAL_REVIEW: 3,
}

export const CALIBRATION_WEEKS = 4
export const VALID_WEEK_MIN_ENTRIES = 3
