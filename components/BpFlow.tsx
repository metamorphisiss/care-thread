'use client'
import { useEffect, useState } from 'react'
import { isBpHigh, validateEntry } from '../lib/engine'
import { actions } from '../lib/store'

export function BpFlow({
  reading,
  flagId,
  onDone,
}: {
  reading: { sys: number; dia: number }
  flagId: string | undefined
  onDone: () => void
}) {
  const [step, setStep] = useState<'remeasure' | 'urgent' | 'normal'>('remeasure')
  const [sys, setSys] = useState('')
  const [dia, setDia] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [shown, setShown] = useState(reading)
  const [secondsLeft, setSecondsLeft] = useState(300)

  useEffect(() => {
    if (step !== 'remeasure') return
    const t = setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(t)
  }, [step])

  const resolve = (outcome: 'urgent' | 'skipped-urgent' | 'remeasured-normal') => {
    if (flagId) actions.resolveBp(flagId, outcome)
  }

  const submitSecond = () => {
    const s = Number(sys)
    const d = Number(dia)
    const err = validateEntry(
      { sleepHours: 7, sleepQuality: 3, strain: 0, sys: sys === '' ? undefined : s, dia: dia === '' ? undefined : d },
      { askWorkLife: false, askPhq4: false },
    ).errors.bp
    if (sys === '' && dia === '') return setError('Enter both numbers')
    if (err) return setError(err)
    setShown({ sys: s, dia: d })
    if (isBpHigh(s, d)) {
      resolve('urgent')
      setStep('urgent')
    } else {
      resolve('remeasured-normal')
      setStep('normal')
    }
  }

  const mm = String(Math.floor(secondsLeft / 60))
  const ss = String(secondsLeft % 60).padStart(2, '0')

  return (
    <div className="ct-screen" role="dialog" aria-modal="true" aria-labelledby="ct-bp-title">
      {step === 'remeasure' && (
        <div className="ct-screen-card">
          <span className="eyebrow" style={{ fontSize: 14 }}>
            BLOOD PRESSURE
          </span>
          <h2 id="ct-bp-title" style={{ marginTop: 12 }}>
            Please re-measure after 5 minutes rest.
          </h2>
          <p style={{ marginTop: 12 }}>
            You entered <strong>{reading.sys}/{reading.dia}</strong> mmHg.
          </p>
          <p className="ct-timer" aria-live="off">
            Rest timer {mm}:{ss}
          </p>
          <div className="q-block" style={{ borderBottom: 0 }}>
            <span className="q-title">New reading</span>
            <div className="physio-row">
              <input
                aria-label="Systolic"
                className="physio-input"
                inputMode="numeric"
                type="number"
                placeholder="Sys"
                value={sys}
                onChange={(e) => {
                  setSys(e.target.value)
                  setError(null)
                }}
              />
              <span>/</span>
              <input
                aria-label="Diastolic"
                className="physio-input"
                inputMode="numeric"
                type="number"
                placeholder="Dia"
                value={dia}
                onChange={(e) => {
                  setDia(e.target.value)
                  setError(null)
                }}
              />
            </div>
            {error && <span className="ct-err">{error}</span>}
          </div>
          <div className="ct-actions">
            <button className="button button-dark" onClick={submitSecond}>
              Submit new reading
            </button>
            <button
              className="button button-light"
              onClick={() => {
                resolve('skipped-urgent')
                setStep('urgent')
              }}
            >
              Skip re-measuring
            </button>
          </div>
        </div>
      )}

      {step === 'urgent' && (
        <div className="ct-screen-card urgent">
          <span className="eyebrow" style={{ fontSize: 14 }}>
            BLOOD PRESSURE
          </span>
          <h2 id="ct-bp-title" style={{ marginTop: 12 }}>
            Seek medical care today.
          </h2>
          <p style={{ marginTop: 12 }}>
            Your readings were {shown.sys}/{shown.dia}. This tool can&apos;t assess this. Please contact a doctor or
            emergency services today.
          </p>
          <div className="ct-actions">
            <button className="button button-dark" onClick={onDone}>
              Continue to dashboard
            </button>
          </div>
        </div>
      )}

      {step === 'normal' && (
        <div className="ct-screen-card">
          <h2 id="ct-bp-title">Thanks. Your reading was saved.</h2>
          <div className="ct-actions">
            <button className="button button-dark" onClick={onDone}>
              Continue
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
