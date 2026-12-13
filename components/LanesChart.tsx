'use client'
import { useState } from 'react'
import { addDays, type Baseline, type DailyEntry, type Domain, type IndicatorId, type WeekResult } from '../lib/engine'
import { fmt1 } from '../lib/engine/insights'
import { DOMAIN_LABEL, STATE_COLOR, STATE_LABEL, fmtShort } from '../lib/format'

const LANES: Array<{ d: Domain; id: IndicatorId; unit: string; worse: 'lower' | 'higher' }> = [
  { d: 'S', id: 'sleepHours', unit: ' h', worse: 'lower' },
  { d: 'P', id: 'strain', unit: '', worse: 'higher' },
  { d: 'H', id: 'restingHr', unit: ' bpm', worse: 'higher' },
]

const LANE_LABEL: Record<Domain, string> = { S: 'Sleep', P: 'Psych load', H: 'Physio' }
const W = 700
const LEFT = 104
const RIBBON_Y = 8
const LANE_TOP = 34
const LANE_H = 62
const GAP = 14

function sourceTag(entries: DailyEntry[], ws: string, id: IndicatorId): 'Wearable' | 'Manual' {
  const end = addDays(ws, 6)
  const inWeek = entries.filter((e) => e.date >= ws && e.date <= end && e[id] !== undefined)
  return inWeek.some((e) => e.sources?.[id] === 'wearable') ? 'Wearable' : 'Manual'
}

function vsUsual(v: number, id: IndicatorId, baseline: Baseline | null, unit: string): string {
  const b = baseline?.[id]
  if (!b) return ''
  const diff = v - b.centre
  if (Math.abs(diff) < 0.05) return ', at your usual'
  return `, ${fmt1(Math.abs(diff))}${unit} ${diff < 0 ? 'below' : 'above'} your usual`
}

export function LanesChart({ weeks, baseline, entries }: { weeks: WeekResult[]; baseline: Baseline | null; entries: DailyEntry[] }) {
  const shown = weeks.slice(-8)
  const [hover, setHover] = useState<number | null>(null)
  const n = shown.length
  if (!n) return <p className="ct-empty">Your chart appears after your first check-in.</p>
  const step = (W - LEFT - 20) / Math.max(n - 1, 1)
  const x = (i: number) => LEFT + 10 + (n === 1 ? (W - LEFT - 20) / 2 : i * step)
  const height = LANE_TOP + LANES.length * (LANE_H + GAP) + 18

  const tip = (i: number) => {
    const w = shown[i]
    const parts = LANES.map(({ d, id, unit }) => {
      const v = w.values[id]
      if (v === undefined) return `${DOMAIN_LABEL[d]}: no data`
      const outside = w.adverse.includes(d) ? ', outside your usual' : ''
      return `${DOMAIN_LABEL[d]} ${fmt1(v)}${unit}${vsUsual(v, id, baseline, unit)}${outside} (${sourceTag(entries, w.weekStart, id)})`
    })
    return `Week of ${fmtShort(w.weekStart)} · ${STATE_LABEL[w.state]} · ${parts.join(' · ')}`
  }

  return (
    <div className="ct-lanes">
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label="Weekly sleep, psychological load and physiological signals against your usual range" className="ct-wide">
        {shown.map((w, i) => (
          <rect
            key={`r${w.weekStart}`}
            x={x(i) - step / 2 + 2}
            y={RIBBON_Y}
            width={Math.max(step - 4, 14)}
            height={14}
            fill={STATE_COLOR[w.state]}
            opacity={w.state === 'CALIBRATING' ? 0.35 : 0.9}
          />
        ))}
        <text x={0} y={RIBBON_Y + 11} fontSize={13} fontWeight={700} fill="currentColor">
          State
        </text>
        {hover !== null && (
          <rect x={x(hover) - step / 2} y={LANE_TOP - 6} width={step} height={height - LANE_TOP} fill="#4F5BD5" opacity={0.08} />
        )}
        {LANES.map(({ d, id }, li) => {
          const top = LANE_TOP + li * (LANE_H + GAP)
          const vals = shown.map((w) => w.values[id]).filter((v): v is number => v !== undefined)
          const b = baseline?.[id]
          const lo = Math.min(...vals, b ? b.centre - b.spread : Infinity) - 0.5
          const hi = Math.max(...vals, b ? b.centre + b.spread : -Infinity) + 0.5
          const y = (v: number) => top + LANE_H - ((v - lo) / Math.max(hi - lo, 1e-6)) * LANE_H
          const pts = shown
            .map((w, i) => (w.values[id] !== undefined ? `${x(i)},${y(w.values[id]!)}` : null))
            .filter(Boolean)
            .join(' ')
          return (
            <g key={d}>
              <text x={0} y={top + LANE_H / 2 + 4} fontSize={14} fontWeight={700} fill="currentColor">
                {LANE_LABEL[d]}
              </text>
              <line x1={LEFT} x2={W} y1={top + LANE_H} y2={top + LANE_H} stroke="#111" strokeOpacity={0.15} />
              {!vals.length ? (
                <text x={LEFT + 10} y={top + LANE_H / 2 + 4} fontSize={14} fill="#64748B">
                  No data
                </text>
              ) : (
                <>
                  {b && (
                    <rect
                      x={LEFT}
                      y={y(b.centre + b.spread)}
                      width={W - LEFT}
                      height={Math.max(y(b.centre - b.spread) - y(b.centre + b.spread), 2)}
                      fill="rgba(99,102,241,0.18)"
                      stroke="rgba(99,102,241,0.30)"
                      strokeDasharray="4 4"
                    />
                  )}
                  <polyline points={pts} fill="none" stroke="#4F5BD5" strokeWidth={3} />
                  {shown.map((w, i) => {
                    const v = w.values[id]
                    if (v === undefined) return null
                    const cx = x(i)
                    const cy = y(v)
                    return w.adverse.includes(d) ? (
                      <path key={i} d={`M${cx} ${cy - 7}L${cx + 7} ${cy}L${cx} ${cy + 7}L${cx - 7} ${cy}Z`} fill="#A061DB" stroke="#111" strokeWidth={1.5} />
                    ) : (
                      <circle key={i} cx={cx} cy={cy} r={5} fill="#fff" stroke="#4F5BD5" strokeWidth={2.5} />
                    )
                  })}
                </>
              )}
            </g>
          )
        })}
        {shown.map((w, i) => (
          <text key={`t${w.weekStart}`} x={x(i)} y={height - 2} fontSize={13} textAnchor="middle" fill="#334155">
            {fmtShort(w.weekStart)}
          </text>
        ))}
        {shown.map((w, i) => (
          <rect
            key={`h${w.weekStart}`}
            x={x(i) - step / 2}
            y={0}
            width={step}
            height={height}
            fill="transparent"
            tabIndex={0}
            aria-label={tip(i)}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onClick={() => setHover(i)}
          />
        ))}
      </svg>
      <p className="ct-lanes-tip" aria-live="polite">
        {hover === null ? 'Tap or hover a week. Shaded band = your usual range. Diamond = outside your usual.' : tip(hover)}
      </p>
    </div>
  )
}
