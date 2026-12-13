import type { DailyEntry, EntryErrors, Snapshot } from './engine'

export interface CheckInSuccess {
  ok: true
  before: Snapshot
  after: Snapshot
  flags: Array<{ kind: 'BP' | 'PHQ4'; value: string }>
}
export type CheckInFailure = { ok: false; errors: EntryErrors } | { ok: false; message: string }

/** Posts a check-in to the server engine. Never throws: network and server failures come back as a retryable message. */
export async function postCheckIn(body: {
  entries: DailyEntry[]
  newEntry: DailyEntry
  asOf: string
}): Promise<CheckInSuccess | CheckInFailure> {
  let res: Response
  try {
    res = await fetch('/api/checkin', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, message: "Couldn't reach the server. Try again." }
  }
  let json: { before?: Snapshot; after?: Snapshot; flags?: CheckInSuccess['flags']; errors?: EntryErrors }
  try {
    json = await res.json()
  } catch {
    return { ok: false, message: 'Something went wrong. Try again.' }
  }
  if (res.status === 400 && json.errors) return { ok: false, errors: json.errors }
  if (!res.ok || !json.before || !json.after) return { ok: false, message: 'Something went wrong. Try again.' }
  return { ok: true, before: json.before, after: json.after, flags: json.flags ?? [] }
}
