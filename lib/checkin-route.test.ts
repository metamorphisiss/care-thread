import { describe, it, expect } from 'vitest'
import { POST } from '../app/api/checkin/route'
import { DEMO_TODAY, PERSONAS } from './seed'

const call = (body: unknown) =>
  POST(new Request('http://x/api/checkin', { method: 'POST', body: JSON.stringify(body) }))

describe('POST /api/checkin', () => {
  it('runs the engine on the server and returns before/after for Priya', async () => {
    const res = await call({
      entries: PERSONAS.priya.entries,
      newEntry: { date: DEMO_TODAY, sleepHours: 5.5, sleepQuality: 3, strain: 7 },
      asOf: DEMO_TODAY,
    })
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.before.state).toBe('STABLE')
    expect(json.after.state).toBe('WATCH')
    expect(json.flags).toEqual([])
  })

  it('returns safety flags without changing the scoring', async () => {
    const res = await call({
      entries: PERSONAS.meera.entries,
      newEntry: { date: DEMO_TODAY, sleepHours: 7, sleepQuality: 4, strain: 4, sys: 185, dia: 122 },
      asOf: DEMO_TODAY,
    })
    const json = await res.json()
    expect(json.flags).toEqual([{ kind: 'BP', value: '185/122' }])
    expect(json.after.state).toBe('STABLE')
  })

  it('returns 400 with field errors for out-of-range input', async () => {
    const res = await call({
      entries: PERSONAS.priya.entries,
      newEntry: { date: DEMO_TODAY, sleepHours: 15, sleepQuality: 3, strain: 7 },
      asOf: DEMO_TODAY,
    })
    expect(res.status).toBe(400)
    expect((await res.json()).errors.sleepHours).toBe('Enter 0 to 14')
  })

  it('returns 400 for a malformed body', async () => {
    const res = await POST(new Request('http://x/api/checkin', { method: 'POST', body: 'nope' }))
    expect(res.status).toBe(400)
  })
})
