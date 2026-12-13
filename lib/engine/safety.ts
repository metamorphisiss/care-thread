import { weekIndex, weekStart } from './dates'
import type { DailyEntry } from './types'

export type SafetyKind = 'BP' | 'PHQ4'
export interface SafetyHit {
  kind: SafetyKind
  value: string
}

export const BP_SYS_THRESHOLD = 180
export const BP_DIA_THRESHOLD = 120
export const PHQ4_THRESHOLD = 9

export function isBpHigh(sys?: number, dia?: number): boolean {
  return (sys !== undefined && sys >= BP_SYS_THRESHOLD) || (dia !== undefined && dia >= BP_DIA_THRESHOLD)
}

export function detectSafety(e: Pick<DailyEntry, 'sys' | 'dia' | 'phq4'>): SafetyHit[] {
  const hits: SafetyHit[] = []
  if (isBpHigh(e.sys, e.dia)) hits.push({ kind: 'BP', value: `${e.sys}/${e.dia}` })
  if (e.phq4 !== undefined && e.phq4 >= PHQ4_THRESHOLD) hits.push({ kind: 'PHQ4', value: String(e.phq4) })
  return hits
}

export type EntryErrors = Partial<Record<keyof DailyEntry | 'bp', string>>

const RANGES = {
  sleepHours: [0, 14],
  sleepQuality: [1, 5],
  strain: [0, 10],
  workLife: [1, 5],
  phq4: [0, 12],
  restingHr: [35, 150],
  sys: [70, 250],
  dia: [40, 150],
} as const

const outOf = (v: number, [min, max]: readonly [number, number]) => v < min || v > max
const rangeMsg = ([min, max]: readonly [number, number]) => `Enter ${min} to ${max}`
const isNum = (v: unknown): v is number => typeof v === 'number' && !Number.isNaN(v)

export function validateEntry(
  input: Partial<DailyEntry>,
  ctx: { askWorkLife: boolean; askPhq4: boolean },
): { ok: boolean; errors: EntryErrors } {
  const errors: EntryErrors = {}
  const required: Array<'sleepHours' | 'sleepQuality' | 'strain'> = ['sleepHours', 'sleepQuality', 'strain']
  for (const k of required) {
    const v = input[k]
    if (!isNum(v)) errors[k] = 'Required'
    else if (outOf(v, RANGES[k])) errors[k] = rangeMsg(RANGES[k])
  }
  if (isNum(input.sleepHours) && !errors.sleepHours && Math.round(input.sleepHours * 2) !== input.sleepHours * 2) {
    errors.sleepHours = 'Use steps of 0.5'
  }

  const asked: Array<['workLife' | 'phq4', boolean]> = [
    ['workLife', ctx.askWorkLife],
    ['phq4', ctx.askPhq4],
  ]
  for (const [k, ask] of asked) {
    const v = input[k]
    if (!isNum(v)) {
      if (ask) errors[k] = 'Required'
    } else if (outOf(v, RANGES[k])) errors[k] = rangeMsg(RANGES[k])
  }

  if (isNum(input.restingHr) && outOf(input.restingHr, RANGES.restingHr)) errors.restingHr = rangeMsg(RANGES.restingHr)

  const hasSys = isNum(input.sys)
  const hasDia = isNum(input.dia)
  if (hasSys !== hasDia) errors.bp = 'Enter both numbers'
  else if (hasSys && outOf(input.sys!, RANGES.sys)) errors.bp = rangeMsg(RANGES.sys)
  else if (hasDia && outOf(input.dia!, RANGES.dia)) errors.bp = rangeMsg(RANGES.dia)

  return { ok: Object.keys(errors).length === 0, errors }
}

const sameWeek = (entries: DailyEntry[], date: string) =>
  entries.filter((e) => weekStart(e.date) === weekStart(date) && e.date !== date)

export function needsWorkLife(entries: DailyEntry[], date: string): boolean {
  return !sameWeek(entries, date).some((e) => isNum(e.workLife))
}

export function needsPhq4(entries: DailyEntry[], date: string): boolean {
  const first = entries.map((e) => e.date).sort()[0] ?? date
  if (weekIndex(first, date) % 2 !== 0) return false
  return !sameWeek(entries, date).some((e) => isNum(e.phq4))
}
