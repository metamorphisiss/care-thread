const DAY_MS = 86_400_000

function toUtc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10)
}

export function addDays(iso: string, n: number): string {
  return fromUtc(toUtc(iso) + n * DAY_MS)
}

export function weekStart(iso: string): string {
  const dow = new Date(toUtc(iso)).getUTCDay() // 0 = Sunday
  const offset = (dow + 6) % 7 // days since Monday
  return addDays(iso, -offset)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((toUtc(b) - toUtc(a)) / DAY_MS)
}

export function weekIndex(firstDate: string, date: string): number {
  return Math.round(daysBetween(weekStart(firstDate), weekStart(date)) / 7)
}
