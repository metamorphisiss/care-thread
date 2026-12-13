import { computeSnapshot, detectSafety, needsPhq4, needsWorkLife, validateEntry, type DailyEntry } from '../../../lib/engine'

interface Body {
  entries: DailyEntry[]
  newEntry: DailyEntry
  asOf: string
}

export async function POST(req: Request): Promise<Response> {
  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return Response.json({ errors: { body: 'Invalid JSON' } }, { status: 400 })
  }
  if (!body || !Array.isArray(body.entries) || !body.newEntry || typeof body.asOf !== 'string') {
    return Response.json({ errors: { body: 'Missing entries, newEntry or asOf' } }, { status: 400 })
  }

  const { entries, newEntry, asOf } = body
  const ctx = { askWorkLife: needsWorkLife(entries, newEntry.date), askPhq4: needsPhq4(entries, newEntry.date) }
  const { ok, errors } = validateEntry(newEntry, ctx)
  if (!ok) return Response.json({ errors }, { status: 400 })

  const before = computeSnapshot(entries, asOf)
  const merged = [...entries.filter((e) => e.date !== newEntry.date), newEntry]
  const after = computeSnapshot(merged, asOf)
  return Response.json({ before, after, flags: detectSafety(newEntry) })
}
