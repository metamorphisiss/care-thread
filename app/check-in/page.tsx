'use client'
import { useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Arrow } from '../../components/SharedComponents'
import { AppNav } from '../../components/AppNav'
import { InsightBand } from '../../components/InsightBand'
import { fmtDate } from '../../lib/format'
import { BpFlow } from '../../components/BpFlow'
import { Phq4Support } from '../../components/Phq4Support'
import {
  needsPhq4,
  needsWorkLife,
  validateEntry,
  type DailyEntry,
  type EntryErrors,
} from '../../lib/engine'
import { postCheckIn } from '../../lib/checkinClient'
import { useAppState } from '../../lib/store'
import { PERSONAS, type PersonaKey } from '../../lib/seed'

const PHQ_ITEMS = [
  'Feeling nervous, anxious, or on edge',
  'Not being able to stop or control worrying',
  'Little interest or pleasure in doing things',
  'Feeling down, depressed, or hopeless',
]
const PHQ_OPTIONS = ['Not at all', 'Several days', 'More than half the days', 'Nearly every day']
const QUALITY = ['Very poor', 'Poor', 'Fair', 'Good', 'Very good']
const BALANCE = ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']

type Screen = { kind: 'BP'; reading: { sys: number; dia: number } } | { kind: 'PHQ4' }

export default function CheckInPage() {
  const [state] = useAppState()
  const key = state.employee
  return (
    <main className="app-shell">
      <AppNav role="employee" />
      <div className="app-content">
        <div className="ct-checkin">
          <InsightBand role="you" kicker="Daily check-in" title="How are you doing today?" sub="About 20 seconds. Only you see your answers; HR never does." />
        </div>
        <CheckInForm key={`${key}-${state.demoToday}`} personaKey={key} />
      </div>
    </main>
  )
}

function CheckInForm({ personaKey }: { personaKey: PersonaKey }) {
  const router = useRouter()
  const [state, actions] = useAppState()
  const today = state.demoToday
  const entries = state.entries[personaKey]
  const pid = PERSONAS[personaKey].id
  const opened = useRef(typeof performance !== 'undefined' ? performance.now() : 0)

  const askWorkLife = useMemo(() => needsWorkLife(entries, today), [entries, today])
  const askPhq4 = useMemo(() => needsPhq4(entries, today), [entries, today])
  const alreadyLogged = entries.some((e) => e.date === today)

  const [sleepHours, setSleepHours] = useState<number | null>(null)
  const [sleepQuality, setSleepQuality] = useState<number | null>(null)
  const [strain, setStrain] = useState<number | null>(null)
  const [workLife, setWorkLife] = useState<number | null>(null)
  const [phq, setPhq] = useState<Array<number | undefined>>([undefined, undefined, undefined, undefined])
  const [restingHr, setRestingHr] = useState('')
  const [sys, setSys] = useState('')
  const [dia, setDia] = useState('')
  const [energy, setEnergy] = useState(5)
  const [serverErrors, setServerErrors] = useState<EntryErrors>({})
  const [netError, setNetError] = useState<string | null>(null)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [screens, setScreens] = useState<Screen[] | null>(null)

  const num = (s: string) => (s.trim() === '' ? undefined : Number(s))
  const phqTotal = phq.every((v) => v !== undefined) ? phq.reduce<number>((a, b) => a + (b ?? 0), 0) : undefined

  const draft = (): Partial<DailyEntry> => ({
    date: today,
    sleepHours: sleepHours ?? undefined,
    sleepQuality: sleepQuality ?? undefined,
    strain: strain ?? undefined,
    ...(askWorkLife && workLife !== null ? { workLife } : {}),
    ...(askPhq4 && phqTotal !== undefined ? { phq4: phqTotal } : {}),
    restingHr: num(restingHr),
    sys: num(sys),
    dia: num(dia),
  })

  // Validate the values in this render, so the message under a field clears as soon as it is fixed.
  const liveErrors: EntryErrors = tried ? validateEntry(draft(), { askWorkLife, askPhq4 }).errors : {}
  const errors: EntryErrors = { ...serverErrors, ...liveErrors }
  const touch = () => {
    setServerErrors({})
    setNetError(null)
  }

  const submit = async () => {
    setTried(true)
    const d = draft()
    if (!validateEntry(d, { askWorkLife, askPhq4 }).ok) return
    const entry: DailyEntry = {
      ...(d as DailyEntry),
      sources: d.sys !== undefined ? { bp: 'home' } : undefined,
      durationMs: Math.round(performance.now() - opened.current),
    }
    for (const k of Object.keys(entry) as Array<keyof DailyEntry>) if (entry[k] === undefined) delete entry[k]
    setBusy(true)
    setNetError(null)
    const json = await postCheckIn({ entries, newEntry: entry, asOf: today })
    if (!json.ok) {
      setBusy(false)
      if ('errors' in json) setServerErrors(json.errors)
      else setNetError(json.message)
      return
    }
    await new Promise((r) => setTimeout(r, 600))
    actions.submitCheckIn(personaKey, entry, {
      before: json.before.state,
      after: json.after.state,
      flags: json.flags,
      baseline: json.before.baseline ?? json.after.baseline,
    })
    const queue: Screen[] = []
    for (const f of json.flags) {
      if (f.kind === 'BP') queue.push({ kind: 'BP', reading: { sys: entry.sys!, dia: entry.dia! } })
      if (f.kind === 'PHQ4') queue.push({ kind: 'PHQ4' })
    }
    setBusy(false)
    if (queue.length) setScreens(queue)
    else router.push('/employee')
  }

  const nextScreen = () => {
    const rest = (screens ?? []).slice(1)
    if (rest.length) setScreens(rest)
    else router.push('/employee')
  }

  if (screens && screens.length) {
    const s = screens[0]
    if (s.kind === 'BP') {
      const flag = state.flags.find((f) => f.participantId === pid && f.kind === 'BP' && f.outcome === 'pending')
      return <BpFlow reading={s.reading} flagId={flag?.id} onDone={nextScreen} />
    }
    return <Phq4Support eapContact={state.eapContact} onDone={nextScreen} />
  }

  if (alreadyLogged) {
    return (
      <section className="ct-checkin">
        <div className="panel">
          <h2 style={{ fontSize: 30 }}>Logged for today.</h2>
          <p style={{ marginTop: 10 }}>Come back tomorrow to add the next day.</p>
          <Link className="button button-dark" style={{ display: 'inline-block', marginTop: 20 }} href="/employee">
            See your dashboard <Arrow />
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="ct-checkin" aria-label="Daily check-in form">
      <div className="assessment-card">
        <div className="assessment-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span className="eyebrow" style={{ fontSize: 15 }}>
              Today, {fmtDate(today)}
            </span>
            <span className="eyebrow" style={{ fontSize: 15 }}>
              About 20 seconds
            </span>
          </div>
        </div>
        <div className="assessment-body">
          <div className="q-block">
            <span className="q-title">Sleep last night (hours)</span>
            <div className="ct-stepper">
              <button
                type="button"
                aria-label="Less sleep"
                onClick={() => {
                  setSleepHours((h) => Math.max(0, (h ?? 7) - 0.5))
                  touch()
                }}
              >
                −
              </button>
              <input
                aria-label="Sleep hours"
                type="number"
                step="0.5"
                inputMode="decimal"
                value={sleepHours ?? ''}
                placeholder="—"
                onChange={(e) => {
                  setSleepHours(e.target.value === '' ? null : Number(e.target.value))
                  touch()
                }}
              />
              <button
                type="button"
                aria-label="More sleep"
                onClick={() => {
                  setSleepHours((h) => Math.min(14, (h ?? 7) + 0.5))
                  touch()
                }}
              >
                +
              </button>
            </div>
            {errors.sleepHours && <span className="ct-err">{errors.sleepHours}</span>}
          </div>

          <div className="q-block">
            <span className="q-title">Sleep quality</span>
            <div className="q-options">
              {QUALITY.map((label, i) => (
                <button
                  type="button"
                  key={label}
                  className={`q-btn ${sleepQuality === i + 1 ? 'selected' : ''}`}
                  aria-pressed={sleepQuality === i + 1}
                  onClick={() => {
                    setSleepQuality(i + 1)
                    touch()
                  }}
                >
                  {i + 1}
                  <br />
                  {label}
                </button>
              ))}
            </div>
            {errors.sleepQuality && <span className="ct-err">{errors.sleepQuality}</span>}
          </div>

          <div className="q-block">
            <span className="q-title">Strain today (0 to 10)</span>
            <div className="slider-container">
              <span className={`slider-value ${strain === null ? 'ct-unset' : ''}`}>
                {strain === null ? 'Drag to set' : `${strain}/10`}
              </span>
              <input
                aria-label="Strain"
                type="range"
                min="0"
                max="10"
                step="1"
                value={strain ?? 5}
                className="slider-input"
                onChange={(e) => {
                  setStrain(Number(e.target.value))
                  touch()
                }}
                onClick={(e) => {
                  setStrain(Number((e.target as HTMLInputElement).value))
                  touch()
                }}
              />
            </div>
            {errors.strain && <span className="ct-err">{errors.strain}</span>}
          </div>

          {askWorkLife && (
            <div className="q-block">
              <span className="q-title">
                This week: I am satisfied with the balance between my work time and personal time
                <span className="ct-tag">ONCE A WEEK</span>
              </span>
              <div className="q-options">
                {BALANCE.map((label, i) => (
                  <button
                    type="button"
                    key={label}
                    className={`q-btn ${workLife === i + 1 ? 'selected' : ''}`}
                    aria-pressed={workLife === i + 1}
                    onClick={() => {
                      setWorkLife(i + 1)
                      touch()
                    }}
                  >
                    {i + 1}
                    <br />
                    {label}
                  </button>
                ))}
              </div>
              {errors.workLife && <span className="ct-err">{errors.workLife}</span>}
            </div>
          )}

          {askPhq4 && (
            <div className="q-block">
              <span className="q-title">
                Over the last 2 weeks, how often have you been bothered by:
                <span className="ct-tag">PHQ-4 WEEK</span>
              </span>
              {PHQ_ITEMS.map((item, i) => (
                <div key={item} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{item}</span>
                  <div className="q-options">
                    {PHQ_OPTIONS.map((opt, v) => (
                      <button
                        type="button"
                        key={opt}
                        className={`q-btn ${phq[i] === v ? 'selected' : ''}`}
                        aria-pressed={phq[i] === v}
                        onClick={() => {
                          setPhq((p) => p.map((x, j) => (j === i ? v : x)))
                          touch()
                        }}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {errors.phq4 && <span className="ct-err">{errors.phq4 === 'Required' ? 'Answer all four' : errors.phq4}</span>}
            </div>
          )}

          <div className="q-block">
            <span className="q-title">Heart rate and blood pressure (optional)</span>
            <div className="physio-row">
              <input
                aria-label="Resting heart rate"
                className="physio-input"
                type="number"
                inputMode="numeric"
                placeholder="Resting HR (bpm)"
                value={restingHr}
                onChange={(e) => {
                  setRestingHr(e.target.value)
                  touch()
                }}
              />
            </div>
            {errors.restingHr && <span className="ct-err">{errors.restingHr}</span>}
            <div className="physio-row">
              <input
                aria-label="Systolic"
                className="physio-input"
                type="number"
                inputMode="numeric"
                placeholder="Sys"
                value={sys}
                onChange={(e) => {
                  setSys(e.target.value)
                  touch()
                }}
              />
              <span>/</span>
              <input
                aria-label="Diastolic"
                className="physio-input"
                type="number"
                inputMode="numeric"
                placeholder="Dia"
                value={dia}
                onChange={(e) => {
                  setDia(e.target.value)
                  touch()
                }}
              />
              <span style={{ fontSize: 14, fontWeight: 800 }}>mmHg</span>
            </div>
            {errors.bp && <span className="ct-err">{errors.bp}</span>}
          </div>

          <details className="ct-more">
            <summary>More (optional, not scored)</summary>
            <div className="q-block">
              <span className="q-title">Energy</span>
              <div className="slider-container">
                <span className="slider-value">{energy}/10</span>
                <input
                  aria-label="Energy"
                  type="range"
                  min="1"
                  max="10"
                  value={energy}
                  className="slider-input"
                  onChange={(e) => setEnergy(Number(e.target.value))}
                />
              </div>
            </div>
            <div className="q-block">
              <span className="q-title">Steps, weight, medication and diet</span>
              <div className="physio-row">
                <input aria-label="Steps" className="physio-input" type="number" placeholder="Steps" />
                <input aria-label="Weight" className="physio-input" type="number" placeholder="Weight (kg)" />
              </div>
            </div>
          </details>
        </div>
        {netError && (
          <p className="ct-err" role="alert" style={{ padding: '0 20px 12px', fontSize: 14 }}>
            {netError}
          </p>
        )}
        <div className="assessment-footer">
          <Link className="button button-light" href="/employee">
            Cancel
          </Link>
          <button className="button button-dark" onClick={submit} disabled={busy}>
            {busy ? 'Recalculating…' : 'Submit check-in'}
          </button>
        </div>
      </div>
    </section>
  )
}
