import type { Domain, State } from './engine'

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function fmtDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}`
}

export function fmtShort(iso: string): string {
  const [, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTHS[m - 1].charAt(0)}${MONTHS[m - 1].slice(1).toLowerCase()}`
}

export function dayName(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

const FULL_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Full weekday name, e.g. "Tuesday". */
export function fullDayName(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return FULL_DAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
}

export const DOMAIN_LABEL: Record<Domain, string> = { S: 'Sleep', P: 'Psychological load', H: 'Physiological' }

export const STATE_LABEL: Record<State, string> = {
  CALIBRATING: 'Calibrating',
  STABLE: 'Stable',
  WATCH: 'Watch',
  CONVERGING: 'Converging',
  CLINICAL_REVIEW: 'Clinical review',
}

export const STATE_COLOR: Record<State, string> = {
  CALIBRATING: '#7479A3',
  STABLE: '#5560DE',
  WATCH: '#A061DB',
  CONVERGING: '#E0508A',
  CLINICAL_REVIEW: '#E0508A',
}
