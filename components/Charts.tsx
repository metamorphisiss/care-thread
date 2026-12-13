'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { CountUp } from './CountUp'
import type { Domain, State } from '../lib/engine'
import type { StateCounts } from '../lib/analytics'
import { STATE_COLOR, STATE_LABEL } from '../lib/format'

export const DOMAIN_COLOR: Record<Domain, string> = { S: '#4F5BD5', P: '#9B5DE5', H: '#E07AA8' }
const MIX_ORDER: State[] = ['STABLE', 'WATCH', 'CONVERGING', 'CLINICAL_REVIEW', 'CALIBRATING']
const pct = (x: number) => `${Math.round(x * 100)}%`

/* ---------- tiles ---------- */

const ORB = { lilac: '#7C6CF2', sand: '#F3A6C8', rose: '#E0508A', mint: '#5560DE' }

export function KpiTile({
  label,
  value,
  delta,
  tint,
  children,
}: {
  label: string
  value: string
  delta?: { text: string; tone: 'good' | 'bad' | 'neutral' }
  tint?: keyof typeof ORB
  children?: ReactNode
}) {
  return (
    <article className={`ct-kpi ${tint ? `ct-tint-${tint}` : ''}`} style={tint ? ({ '--orb': ORB[tint] } as React.CSSProperties) : undefined}>
      <span className="ct-kpi-label">
        <Icon label={label} size={18} className="ct-ic-chip" />
        {label}
      </span>
      <div className="ct-kpi-row">
        <strong><CountUp value={value} /></strong>
        {delta && <span className={`ct-delta ct-delta-${delta.tone}`}>{delta.text}</span>}
      </div>
      {children}
    </article>
  )
}

export function Panel({ title, sub, right, children, className = '' }: { title: string; sub?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`ct-panel ${className}`}>
      <div className="ct-panel-head">
        <div>
          <div className="ct-panel-title">
            <Icon label={title} size={20} className="ct-ic-chip" />
            <h3>{title}</h3>
          </div>
          {sub && <p className="ct-small">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  )
}

export function Toggle<T extends string>({ value, options, onChange }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div className="ct-toggle" role="group">
      {options.map(([v, l]) => (
        <button key={v} className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  )
}


export function Legend({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="ct-legend">
      {items.map(([l, c]) => (
        <span key={l}>
          <i style={{ background: c }} />
          {l}
        </span>
      ))}
    </div>
  )
}



/* ---------- waffle: one dot per participant ---------- */

export function Waffle({ items, onPick }: { items: Array<{ id: string; state: State }>; onPick?: (id: string) => void }) {
  const [hover, setHover] = useState<string | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ cols: 20, cell: 18 })
  const order: State[] = ['CLINICAL_REVIEW', 'CONVERGING', 'WATCH', 'CALIBRATING', 'STABLE']
  const sorted = [...items].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state))
  const h = items.find((i) => i.id === hover)
  const present = order.filter((st) => items.some((i) => i.state === st))

  // pick the column count that gives the biggest dots while filling the whole box
  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      const W = el.clientWidth
      const H = Math.max(160, el.clientHeight)
      const n = Math.max(1, items.length)
      let best = { cols: 1, cell: 0 }
      for (let cols = 1; cols <= n; cols++) {
        const rows = Math.ceil(n / cols)
        const cell = Math.min(W / cols, H / rows)
        if (cell > best.cell) best = { cols, cell }
      }
      setFit({ cols: best.cols, cell: Math.floor(best.cell) })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [items.length])

  return (
    <div className="ct-waffle-wrap">
      <div ref={box} className="ct-waffle-box">
        <div
          className="ct-waffle"
          role="list"
          aria-label="Every participant by state"
          style={{ gridTemplateColumns: `repeat(${fit.cols}, ${fit.cell}px)`, gridAutoRows: `${fit.cell}px` }}
        >
          {sorted.map((it, i) => (
            <button
              key={it.id}
              role="listitem"
              className="ct-waffle-dot"
              style={{ background: STATE_COLOR[it.state], opacity: it.state === 'CALIBRATING' ? 0.55 : 1, animationDelay: `${Math.min(i, 140) * 6}ms` }}
              aria-label={`${it.id}, ${STATE_LABEL[it.state]}`}
              onMouseEnter={() => setHover(it.id)}
              onFocus={() => setHover(it.id)}
              onClick={() => onPick?.(it.id)}
            />
          ))}
        </div>
      </div>
      <Legend items={present.map((st) => [STATE_LABEL[st], STATE_COLOR[st]] as [string, string])} />
      <p className="ct-chart-tip">{h ? `${h.id}: ${STATE_LABEL[h.state]}` : `${items.length} participants. Tap a dot to open a timeline.`}</p>
    </div>
  )
}





