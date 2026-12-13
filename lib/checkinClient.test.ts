import { describe, it, expect, afterEach } from 'vitest'
import { postCheckIn } from './checkinClient'

const body = { entries: [], newEntry: { date: '2026-12-17', sleepHours: 7, sleepQuality: 4, strain: 4 }, asOf: '2026-12-17' }
const realFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = realFetch
})

describe('postCheckIn', () => {
  it('returns a retryable failure when the network rejects', async () => {
    globalThis.fetch = (() => Promise.reject(new Error('offline'))) as typeof fetch
    expect(await postCheckIn(body)).toEqual({ ok: false, message: "Couldn't reach the server. Try again." })
  })

  it('returns a retryable failure when the server answers with non-JSON', async () => {
    globalThis.fetch = (() => Promise.resolve(new Response('<html>boom</html>', { status: 500 }))) as typeof fetch
    expect(await postCheckIn(body)).toEqual({ ok: false, message: 'Something went wrong. Try again.' })
  })

  it('passes field errors through on a 400', async () => {
    globalThis.fetch = (() =>
      Promise.resolve(Response.json({ errors: { sleepHours: 'Enter 0 to 14' } }, { status: 400 }))) as typeof fetch
    expect(await postCheckIn(body)).toEqual({ ok: false, errors: { sleepHours: 'Enter 0 to 14' } })
  })

  it('returns the parsed result on success', async () => {
    globalThis.fetch = (() => Promise.resolve(Response.json({ before: { state: 'STABLE' }, after: { state: 'WATCH' }, flags: [] }))) as typeof fetch
    const r = await postCheckIn(body)
    expect(r.ok).toBe(true)
  })
})
