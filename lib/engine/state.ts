import { computeConfidence, type ConfidenceResult } from './confidence'
import { addDays, weekStart } from './dates'
import { computeBaseline, isAdverse, scoreWeek, type WeekScore } from './score'
import { buildWeeks, dedupeEntries } from './weekly'
import {
  CALIBRATION_WEEKS,
  DOMAINS,
  STATE_RANK,
  type Baseline,
  type DailyEntry,
  type Domain,
  type State,
  type WeekRecord,
} from './types'

type Scored = Exclude<State, 'CALIBRATING'>

export interface WeekResult {
  weekStart: string
  values: WeekRecord['values']
  z: WeekScore['z']
  D: WeekScore['D']
  E: WeekScore['E']
  adverse: Domain[]
  persistent: Domain[]
  state: State
  rawState: State
  inProgress: boolean
}

export interface Snapshot {
  state: State
  rawState: State
  confidence: ConfidenceResult
  calibration: { validWeeks: number; needed: number }
  weeks: WeekResult[]
  baseline: Baseline | null
  persistentDomains: Domain[]
  adverseThisWeek: Domain[]
}

const RANKED: Scored[] = ['STABLE', 'WATCH', 'CONVERGING', 'CLINICAL_REVIEW']
const fromRank = (r: number): Scored => RANKED[Math.max(0, Math.min(3, r))]
const countRank = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : 2)

export function computeSnapshot(allEntries: DailyEntry[], asOf: string): Snapshot {
  const entries = dedupeEntries(allEntries).filter((e) => e.date <= asOf)
  const weeks = buildWeeks(entries)
  const confidence = computeConfidence(weeks, entries, asOf)
  const currentWeek = weekStart(asOf)
  // A week is in progress until its Sunday; on Sunday it counts as completed.
  const isInProgress = (ws: string) => ws === currentWeek && asOf < addDays(ws, 6)

  const validIdx = weeks.map((w, i) => (w.valid ? i : -1)).filter((i) => i >= 0)
  const calibration = { validWeeks: validIdx.length, needed: CALIBRATION_WEEKS }

  const calibrating = (w: WeekRecord): WeekResult => ({
    weekStart: w.weekStart,
    values: w.values,
    z: {},
    D: {},
    E: {},
    adverse: [],
    persistent: [],
    state: 'CALIBRATING',
    rawState: 'CALIBRATING',
    inProgress: isInProgress(w.weekStart),
  })

  if (validIdx.length < CALIBRATION_WEEKS) {
    return {
      state: 'CALIBRATING',
      rawState: 'CALIBRATING',
      confidence,
      calibration,
      weeks: weeks.map(calibrating),
      baseline: null,
      persistentDomains: [],
      adverseThisWeek: [],
    }
  }

  const k = validIdx[CALIBRATION_WEEKS - 1]
  const pool: WeekRecord[] = validIdx.slice(0, CALIBRATION_WEEKS).map((i) => weeks[i])
  const results: WeekResult[] = weeks.slice(0, k).map(calibrating)

  let baseline: Baseline = computeBaseline(pool)
  let E: WeekScore['E'] = {}
  const domHist: Record<Domain, WeekRecord[]> = { S: [], P: [], H: [] }
  const domAdv: Record<Domain, boolean[]> = { S: [], P: [], H: [] }
  let prevState: Scored | null = null
  let prevQualify: number | null = null
  let convergingStreak = 0

  for (let t = k; t < weeks.length; t++) {
    const week = weeks[t]
    const inProgress = isInProgress(week.weekStart)

    if (prevState === 'STABLE') baseline = computeBaseline(pool.slice(-8))
    const score = scoreWeek(week, baseline, E)

    // Work on copies so the in-progress week never mutates history.
    const hist = { S: [...domHist.S], P: [...domHist.P], H: [...domHist.H] }
    const adv = { S: [...domAdv.S], P: [...domAdv.P], H: [...domAdv.H] }
    const adverse: Domain[] = []
    for (const d of DOMAINS) {
      if (score.D[d] === undefined) continue
      hist[d].push(week)
      const a = isAdverse(d, score.E[d], hist[d].slice(-3))
      adv[d].push(a)
      if (a) adverse.push(d)
    }
    const persistent = DOMAINS.filter((d) => adv[d].slice(-3).filter(Boolean).length >= 2)

    let raw: Scored = fromRank(countRank(persistent.length))
    const streak = raw === 'CONVERGING' ? convergingStreak + 1 : 0
    if (raw === 'CONVERGING' && streak >= 3) {
      const end = addDays(week.weekStart, 6) < asOf ? addDays(week.weekStart, 6) : asOf
      const upTo = entries.filter((e) => e.date <= end)
      const band = computeConfidence(buildWeeks(upTo), upTo, end).band
      if (band !== 'Low') raw = 'CLINICAL_REVIEW'
    }

    const qualify = countRank(adverse.length)
    let state: Scored
    if (prevState === null) state = raw
    else if (STATE_RANK[raw] > STATE_RANK[prevState]) state = raw
    else if (inProgress) state = prevState
    else if (prevQualify !== null && prevQualify < STATE_RANK[prevState] && qualify < STATE_RANK[prevState]) {
      state = fromRank(Math.max(prevQualify, qualify, STATE_RANK[raw]))
    } else state = prevState

    results.push({
      weekStart: week.weekStart,
      values: week.values,
      z: score.z,
      D: score.D,
      E: score.E,
      adverse,
      persistent,
      state,
      rawState: raw,
      inProgress,
    })

    if (inProgress) {
      // Week-to-date result is reported but never becomes history.
      continue
    }
    E = score.E
    Object.assign(domHist, hist)
    Object.assign(domAdv, adv)
    convergingStreak = streak
    prevState = state
    prevQualify = qualify
    if (state === 'STABLE' && !pool.includes(week)) pool.push(week)
  }

  const last = results[results.length - 1]
  const rawState = last.state
  const capped =
    confidence.band === 'Low' && rawState !== 'CALIBRATING' && STATE_RANK[rawState] > STATE_RANK.WATCH
      ? 'WATCH'
      : rawState

  return {
    state: capped,
    rawState,
    confidence,
    calibration,
    weeks: results,
    baseline,
    persistentDomains: last.persistent,
    adverseThisWeek: last.adverse,
  }
}
