'use client'
import { useMemo } from 'react'
import { CheckInCard } from '../../components/CheckInCard'
import { Icon } from '../../components/Icon'
import AnimatedContent from '../../components/rb/AnimatedContent'
import Link from 'next/link'
import { DomainCard } from '../../components/SharedComponents'
import { AppNav } from '../../components/AppNav'
import { StateBadge } from '../../components/StateBadge'
import { ConfidencePill } from '../../components/ConfidencePill'
import { WeekStrip } from '../../components/WeekStrip'
import { InsightBand } from '../../components/InsightBand'
import { DayIcon } from '../../components/DayIcon'
import { LanesChart } from '../../components/LanesChart'
import { WhyPanel } from '../../components/WhyPanel'
import {
  UsualCard,
  DiscoveryLine,
  MicroActionPicker,
  PrivacyCard,
  ReceiptCard,
  WeeklyRevealCard,
} from '../../components/EmployeeCards'
import {
  addDays,
  computeSnapshot,
  weekStart,
  type DailyEntry,
  type Domain,
  type IndicatorId,
  type Snapshot,
} from '../../lib/engine'
import { dailyDiscovery, fmt1, weeklyReveal } from '../../lib/engine/insights'
import { DOMAIN_LABEL, fmtDate } from '../../lib/format'
import { useAppState } from '../../lib/store'
import { PERSONAS } from '../../lib/seed'

const DOMAIN_MAIN: Record<Domain, { id: IndicatorId; unit: string }> = {
  S: { id: 'sleepHours', unit: 'h sleep' },
  P: { id: 'strain', unit: '/10 strain' },
  H: { id: 'restingHr', unit: 'bpm resting HR' },
}

function reasonLine(s: Snapshot): string {
  if (s.state === 'CALIBRATING') return 'Learning your usual'
  if (s.state === 'STABLE') return 'Steady against your usual'
  if (s.persistentDomains.length >= 2) {
    return `Multiple signals shifting together: ${s.persistentDomains.map((d) => DOMAIN_LABEL[d].toLowerCase()).join(' and ')}`
  }
  const d = s.persistentDomains[0]
  if (!d) return 'Pattern shift'
  return `${DOMAIN_LABEL[d]} has been outside your usual in 2 of the last 3 weeks`
}

function lastWith(entries: DailyEntry[], pick: (e: DailyEntry) => boolean) {
  return [...entries].reverse().find(pick)
}

export default function EmployeeDashboard() {
  const [state, actions] = useAppState()
  const key = state.employee
  const persona = PERSONAS[key]
  const profile = state.profiles[key]
  const entries = state.entries[key]
  const today = state.demoToday

  const snap = useMemo(() => computeSnapshot(entries, today), [entries, today])
  const weekEntries = useMemo(() => {
    const ws = weekStart(today)
    return entries.filter((e) => e.date >= ws && e.date <= today)
  }, [entries, today])
  const loggedToday = entries.some((e) => e.date === today)
  const reveal = weeklyReveal(weekEntries, snap.baseline)
  const discovery = dailyDiscovery(entries, today, snap.baseline)

  const bmi = profile.weightKg / Math.pow(profile.heightCm / 100, 2)
  const bmiCategory = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obese'

  const scored = snap.weeks.filter((w) => w.state !== 'CALIBRATING')
  const current = snap.weeks[snap.weeks.length - 1]
  const receipt = state.lastReceipt && state.lastReceipt.persona === key ? state.lastReceipt : null
  const showActions = ['WATCH', 'CONVERGING', 'CLINICAL_REVIEW'].includes(snap.state)
  const lastBp = lastWith(entries, (e) => e.sys !== undefined && e.dia !== undefined)
  const lastHr = lastWith(entries, (e) => e.restingHr !== undefined)

  const domainRow = (d: Domain) => {
    const observed = scored.filter((w) => w.D[d] !== undefined)
    const recent = observed.slice(-3)
    const persistent = snap.persistentDomains.includes(d)
    const thisWeek = current?.adverse.includes(d)
    const text = !observed.length
      ? 'no data yet'
      : persistent
        ? 'outside your usual in 2 of the last 3 weeks'
        : thisWeek
          ? 'outside your usual this week'
          : 'steady around your usual'
    return { observed, recent, persistent, thisWeek, text }
  }

  const sourceOf = (id: IndicatorId) => {
    const e = lastWith(entries, (x) => x[id] !== undefined)
    if (!e) return null
    return e.sources?.[id] === 'wearable' ? 'Wearable' : 'Manual'
  }

  return (
    <main className="app-shell">
      <AppNav role="employee" />

      <div className="app-content ct-emp">
        {receipt && <ReceiptCard receipt={receipt} onDismiss={actions.clearReceipt} />}

        {/* today: who you are and where you stand, beside the one thing to do */}
        <AnimatedContent className="ct-emp-top" distance={40} stagger={0.09} duration={0.8} tilt={5} blur={6}>
          <InsightBand
            role="you"
            kicker={`${persona.id}, ${fmtDate(today)}`}
            title={`Hi, ${profile.name}`}
            insight={reasonLine(snap)}
            sub="Read against your own usual, never against anyone else."
          >
            <StateBadge state={snap.state} validWeeks={snap.calibration.validWeeks} />
            <ConfidencePill confidence={snap.confidence} />
          </InsightBand>

          <CheckInCard entries={entries} today={today} loggedToday={loggedToday} />
        </AnimatedContent>

        <section className="ct-weekpanel" aria-label="This week">
          <div className="ct-weekpanel-head">
            <h2 className="ct-ic-title">
              <Icon label="calendar" size={22} className="ct-ic-chip" />
              This week
            </h2>
            <span>{weekEntries.length} of 7 days logged</span>
          </div>
          <WeekStrip entries={entries} baseline={snap.baseline} today={today} />
          <div className="ct-week-foot">
            <DiscoveryLine loggedToday={loggedToday} text={discovery} />
            <WeeklyRevealCard reveal={reveal} />
          </div>
        </section>

        <h2 className="ct-emp-h">Your signals, last 8 weeks</h2>
        <AnimatedContent className="domain-grid ct-emp-domains" distance={40} stagger={0.09} duration={0.8} tilt={5} blur={6}>
          {(['S', 'P', 'H'] as Domain[]).map((d) => {
            const r = domainRow(d)
            const { id, unit } = DOMAIN_MAIN[d]
            const v = current?.values[id]
            const b = snap.baseline?.[id]
            const direction =
              v === undefined || !b
                ? 'Your usual forms after calibration'
                : Math.abs(v - b.centre) < 0.05
                  ? 'At your usual'
                  : `${fmt1(Math.abs(v - b.centre))} ${v < b.centre ? 'below' : 'above'} your usual of ${fmt1(b.centre)}`
            return (
              <DomainCard
                key={d}
                title={DOMAIN_LABEL[d]}
                value={v === undefined ? null : fmt1(v)}
                unit={unit}
                direction={direction}
                marks={r.recent.map((w) => w.adverse.includes(d))}
                source={sourceOf(id)}
              />
            )
          })}
        </AnimatedContent>

        <div className="ct-emp-chart">
          <section className="panel trend-panel ct-signals">
            <LanesChart weeks={snap.weeks} baseline={snap.baseline} entries={entries} />
          </section>
          <aside className="panel ct-emp-why">
            <WhyPanel snapshot={snap} />
          </aside>
        </div>

        {showActions && (
          <MicroActionPicker picked={state.microActions[key]} onPick={(id) => actions.pickMicroAction(key, id)} />
        )}

        <h2 className="ct-emp-h">About you</h2>
        <AnimatedContent className="ct-emp-about" distance={40} stagger={0.09} duration={0.8} tilt={5} blur={6}>
          <UsualCard baseline={snap.baseline} state={snap.state} validWeeks={snap.calibration.validWeeks} now={{ sleep: current?.values.sleepHours, strain: current?.values.strain }} />
          <aside className="context-card ct-readings">
            <div className="ct-readings-head">
              <h3 className="ct-ic-title">
                <Icon label="heart" size={20} className="ct-ic-chip" />
                Recent readings
              </h3>
              <span>Context only, never scored</span>
            </div>
            <div className="ct-readings-grid">
            <div className="reading">
              <span>
                <Icon label="Blood pressure" size={18} className="ct-ic-chip" />
                Blood pressure <span className="ct-src">Manual</span>
              </span>
              <strong>{lastBp ? `${lastBp.sys} / ${lastBp.dia}` : '—'} <small>mmHg</small></strong>
              <small>{lastBp ? fmtDate(lastBp.date) : 'No reading yet'}</small>
            </div>
            <div className="reading">
              <span>
                <Icon label="Resting heart rate" size={18} className="ct-ic-chip" />
                Resting heart rate <span className="ct-src">{sourceOf('restingHr') ?? 'Manual'}</span>
              </span>
              <strong>
                {lastHr?.restingHr ?? '—'} <small>bpm</small>
              </strong>
              <small>{lastHr ? fmtDate(lastHr.date) : 'No reading yet'}</small>
            </div>
            <div className="reading">
              <span>
                <Icon label="HbA1c" size={18} className="ct-ic-chip" />
                HbA1c <span className="ct-src">Lab</span>
              </span>
              <strong>
                5.8 <small>%</small>
              </strong>
              <small>{fmtDate(addDays(today, -66))}</small>
            </div>
            <div className="reading">
              <span>
                <Icon label="BMI" size={18} className="ct-ic-chip" />
                BMI
              </span>
              <strong>{bmi.toFixed(1)}</strong>
              <small>
                {bmiCategory}, {profile.heightCm} cm, {profile.weightKg} kg
              </small>
            </div>
            </div>
          </aside>
        </AnimatedContent>

        <section className="ct-privacy-strip">
          <Icon label="privacy" size={22} className="ct-ic-chip" />
          <p>
            <strong>Private by design.</strong> HR sees team totals only. Your check-ins, readings and any safety alerts are
            never shared with HR.
          </p>
        </section>

        <details className="ct-more">
          <summary>Lab reports and documents (coming in Phase 2)</summary>
          <div className="ct-upload" aria-disabled="true">
            <p style={{ margin: 0, fontWeight: 500 }}>Lab upload arrives in Phase 2.</p>
            <p style={{ margin: '8px 0 0', fontSize: 15, color: 'var(--muted)' }}>
              Researchers will review uploaded results manually.
            </p>
          </div>
          <div className="ct-files">
            {[
              ['Lipid_Panel_Aug.pdf', 'Example, uploaded 12 Aug 2026, 2.4 MB'],
              ['HbA1c_Results.jpg', 'Example, uploaded 12 Oct 2026, 1.1 MB'],
            ].map(([name, meta]) => (
              <div className="ct-file" key={name}>
                <span className="ct-file-tag" aria-hidden="true">
                  FILE
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: '14px' }}>{name}</div>
                  <div style={{ fontSize: 14, color: 'var(--muted)' }}>{meta}</div>
                </div>
              </div>
            ))}
          </div>
        </details>
      </div>
    </main>
  )
}
