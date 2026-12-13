'use client'
import RefineFrame, { type RefineFrameStatus } from './rb/RefineFrame'
import { HugeiconsIcon } from '@hugeicons/react'
import { AlarmClockIcon, CalendarBlock01Icon, FastWindIcon, Tick02Icon, WalkingIcon } from '@hugeicons/core-free-icons'
import { Icon } from './Icon'
import type { Baseline, State } from '../lib/engine'
import { fmt1, type WeeklyRevealResult } from '../lib/engine/insights'
import { fmtDate, STATE_LABEL } from '../lib/format'
import type { MicroAction, ReceiptRecord } from '../lib/store-types'

export function ReceiptCard({ receipt, onDismiss }: { receipt: ReceiptRecord; onDismiss: () => void }) {
  const changed = receipt.before !== receipt.after
  return (
    <section className="ct-receipt" aria-live="polite">
      <div>
        <span className="eyebrow" style={{ fontSize: 14 }}>
          Logged {fmtDate(receipt.date)}
        </span>
        {changed && (
          <p className="ct-receipt-change">
            Your state moved from {STATE_LABEL[receipt.before]} to {STATE_LABEL[receipt.after]}.
          </p>
        )}
        <ul>
          {receipt.rows.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
      <button className="text-button" onClick={onDismiss}>
        Dismiss
      </button>
    </section>
  )
}

export function PrivacyCard() {
  return (
    <section className="ct-note ct-privacy-card">
      <h3 className="ct-ic-title">
        <Icon label="privacy" size={20} className="ct-ic-chip" />
        Privacy
      </h3>
      <p>HR sees team totals only. Your check-ins and any safety alerts are never shared with HR.</p>
    </section>
  )
}

type Row = { name: string; unit: string; min: number; max: number; ticks: number[]; centre: number | null; spread: number; now?: number; color: string; soft: string }

/**
 * "Your usual" as a real range chart: for sleep and strain, the band you normally sit in on a labelled
 * scale, your centre line, and this week's value as a marker (green inside the band, rose outside).
 * Drawn as an SVG image so the Refine Frame can sharpen it as calibration completes.
 */
function usualChart(rows: Row[]): string {
  const W = 640
  const H = 360
  const L = 170
  const R = 600
  const rowH = 150
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const parts: string[] = []
  rows.forEach((r, i) => {
    const top = 34 + i * rowH
    const x = (v: number) => L + ((Math.min(r.max, Math.max(r.min, v)) - r.min) / (r.max - r.min)) * (R - L)
    const yBar = top + 52
    parts.push(`<text x="24" y="${yBar + 6}" font-size="25" font-weight="700" fill="#1D2154">${esc(r.name)}</text>`)
    parts.push(`<text x="24" y="${yBar + 30}" font-size="18" fill="#6B7090">${esc(r.unit)}</text>`)
    // track and ticks
    parts.push(`<rect x="${L}" y="${yBar - 14}" width="${R - L}" height="28" rx="14" fill="#EEEFF7"/>`)
    r.ticks.forEach((t) => {
      parts.push(`<line x1="${x(t)}" x2="${x(t)}" y1="${yBar + 18}" y2="${yBar + 26}" stroke="#B9BDD6" stroke-width="2"/>`)
      parts.push(`<text x="${x(t)}" y="${yBar + 46}" font-size="19" text-anchor="middle" fill="#6B7090">${t}</text>`)
    })
    if (r.centre !== null) {
      const a = x(r.centre - r.spread)
      const b = x(r.centre + r.spread)
      parts.push(`<rect x="${a}" y="${yBar - 14}" width="${Math.max(10, b - a)}" height="28" rx="14" fill="${r.soft}"/>`)
      parts.push(`<line x1="${x(r.centre)}" x2="${x(r.centre)}" y1="${yBar - 20}" y2="${yBar + 20}" stroke="${r.color}" stroke-width="4" stroke-linecap="round"/>`)
      parts.push(`<text x="${x(r.centre)}" y="${yBar - 28}" font-size="19" font-weight="700" text-anchor="middle" fill="${r.color}">usual ${r.centre.toFixed(1)}</text>`)
      if (r.now !== undefined) {
        const inside = Math.abs(r.now - r.centre) <= r.spread
        const c = inside ? '#3F8F68' : '#D23F7C'
        const nx = x(r.now)
        parts.push(`<path d="M${nx} ${yBar - 11} l11 11 l-11 11 l-11 -11 Z" fill="${c}" stroke="#fff" stroke-width="3"/>`)
      }
    } else {
      parts.push(`<rect x="${x((r.min + r.max) / 2 - (r.max - r.min) * 0.12)}" y="${yBar - 14}" width="${(R - L) * 0.24}" height="28" rx="14" fill="${r.soft}"/>`)
    }
  })
  return `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif"><rect width="${W}" height="${H}" fill="#FAFAFE"/>${parts.join('')}</svg>`,
  )}`
}

/** Your usual comes into focus as the calibration weeks fill: blocky at week 0, sharp once it is set. */
export function UsualCard({
  baseline,
  state,
  validWeeks,
  now,
}: {
  baseline: Baseline | null
  state: State
  validWeeks: number
  now?: { sleep?: number; strain?: number }
}) {
  const weeks = Math.min(4, validWeeks)
  const status: RefineFrameStatus = baseline ? 'complete' : weeks <= 0 ? 'queued' : weeks <= 2 ? 'generating' : 'refining'
  const s = baseline?.sleepHours
  const t = baseline?.strain
  const frozen = !!baseline && state !== 'STABLE' && state !== 'CALIBRATING'
  const img = usualChart([
    { name: 'Sleep', unit: 'hours a night', min: 4, max: 10, ticks: [4, 6, 8, 10], centre: s?.centre ?? null, spread: s?.spread ?? 0, now: now?.sleep, color: '#3D47C4', soft: '#D9DCFA' },
    { name: 'Strain', unit: 'out of 10', min: 0, max: 10, ticks: [0, 2, 4, 6, 8, 10], centre: t?.centre ?? null, spread: t?.spread ?? 0, now: now?.strain, color: '#7A4FD8', soft: '#E7DAFA' },
  ])
  return (
    <section className="ct-note ct-usual">
      <RefineFrame
        status={status}
        className="ct-usual-frame"
        aspectRatio="16 / 9"
        key={img}
        radius={16}
        background="#EEF0FF"
        color="#1D2154"
        stageDuration={520}
        hideAfter={2200}
        labels={{
          queued: 'Week 0 of 4',
          generating: `Week ${Math.max(1, weeks)} of 4`,
          refining: `Week ${weeks} of 4`,
          complete: 'Your usual is set',
        }}
      >
        <img src={img} alt="" />
      </RefineFrame>
      <h3 className="ct-ic-title">
        <Icon label="usual" size={20} className="ct-ic-chip" />
        Your usual
      </h3>
      {baseline && (
        <ul className="ct-usual-key">
          <li><i className="k-band" />your usual range</li>
          <li><i className="k-in" />this week, inside</li>
          <li><i className="k-out" />this week, outside</li>
        </ul>
      )}
      {baseline ? (
        <p>
          {s && `Sleep ${fmt1(s.centre)} h, give or take ${fmt1(s.spread)}`}
          {s && t && '. '}
          {t && `Strain ${fmt1(t.centre)}, give or take ${fmt1(t.spread)}.`}
        </p>
      ) : (
        <p>
          Coming into focus: {weeks} of 4 weeks logged. It forms after 4 weeks with at least 3 logged days each.
        </p>
      )}
      {frozen && <p className="ct-small">Held steady while you are in Watch or above, so a hard stretch does not become your new normal.</p>}
    </section>
  )
}

export const MICRO_ACTIONS = [
  { id: 'sleep-schedule', label: 'Keep a consistent sleep and wake time', why: 'Steadies sleep first', icon: AlarmClockIcon, tone: 'indigo' },
  { id: 'walk', label: 'Take a 10-minute walk after lunch', why: 'Eases strain mid-day', icon: WalkingIcon, tone: 'green' },
  { id: 'meeting-free', label: 'Block one meeting-free hour today', why: 'Room to recover focus', icon: CalendarBlock01Icon, tone: 'violet' },
  { id: 'breathing', label: 'Try a 5-minute breathing break', why: 'Calms the body quickly', icon: FastWindIcon, tone: 'rose' },
] as const

export function MicroActionPicker({
  picked,
  onPick,
}: {
  picked: MicroAction | undefined
  onPick: (id: string) => void
}) {
  const chosen = MICRO_ACTIONS.find((a) => a.id === picked?.id)
  return (
    <section className="ct-steps-panel">
      <div className="ct-steps-head">
        <div>
          <span className="eyebrow">Suggested next step</span>
          <h2 className="ct-ic-title">
            <Icon label="discovery" size={22} className="ct-ic-chip" tone="violet" />
            {chosen ? 'Your step for the next 7 days' : 'Pick one small step for the next 7 days'}
          </h2>
          <p className="ct-small">Suggestions to support your next check-ins. CareThread does not diagnose or treat.</p>
        </div>
        <div className="review-date ct-steps-date">
          <span className="ct-ic-title">
            <Icon label="calendar" size={18} />
            Reassess on
          </span>
          <strong>{picked ? fmtDate(picked.reassessOn) : 'Pick a step to set it'}</strong>
        </div>
      </div>
      <div className="ct-steps-grid" role="group" aria-label="Small steps">
        {MICRO_ACTIONS.map((a) => {
          const on = picked?.id === a.id
          return (
            <button key={a.id} className={`ct-step-card ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => onPick(a.id)}>
              <span className="ct-ic ct-ic-chip ct-step-ic" data-tone={a.tone} aria-hidden="true">
                <HugeiconsIcon icon={a.icon} size={24} strokeWidth={1.8} />
              </span>
              <strong>{a.label}</strong>
              <span className="ct-small">{a.why}</span>
              <span className="ct-step-pick" aria-hidden="true">
                {on ? (
                  <>
                    <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} /> Picked
                  </>
                ) : (
                  'Pick this'
                )}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function WeeklyRevealCard({ reveal }: { reveal: WeeklyRevealResult }) {
  return (
    <div className="ct-wreveal">
      <div className="ct-reveal-head">
        <span className="eyebrow" style={{ fontSize: 14 }}>
          Weekly reveal
        </span>
        <span className="ct-small">
          {reveal.unlocked ? 'Unlocked' : `Unlocks at 3 logged days (${reveal.count} so far)`}
        </span>
      </div>
      <span className="ct-reveal-track" aria-hidden="true">
        <span className="ct-reveal-fill" style={{ width: `${reveal.progress * 100}%` }} />
      </span>
      {reveal.unlocked && <p className="ct-reveal-text">{reveal.text}</p>}
    </div>
  )
}

export function DiscoveryLine({ loggedToday, text }: { loggedToday: boolean; text: string }) {
  return (
    <p className="ct-discovery">
      <span className="ct-discovery-dot" aria-hidden="true" />
      {loggedToday ? text : "Log today to unlock today's discovery."}
    </p>
  )
}
