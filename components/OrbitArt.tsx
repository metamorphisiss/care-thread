'use client'
import { useEffect, useRef, useState } from 'react'

/**
 * Hero art: sleep, psychological load and body signals orbit the CareThread loop on threads.
 * Threads hang loose and tighten toward the pointer; hovering a node pauses the orbit and names it.
 * All drawing is SVG; one rAF loop moves the nodes. Reduced motion shows a still frame.
 */

const W = 520
const H = 460
const CX = W / 2
const CY = H / 2 + 6
const RX = 178
const RY = 150

type Node = { key: string; label: string; sub: string; color: string; ring: string; phase: number }
const NODES: Node[] = [
  { key: 'sleep', label: 'Sleep', sub: 'hours and quality', color: '#3D47C4', ring: '#8E95E8', phase: -2.2 },
  { key: 'load', label: 'Psychological load', sub: 'strain and balance', color: '#7A4FD8', ring: '#C3B8FA', phase: -0.1 },
  { key: 'body', label: 'Body signals', sub: 'heart rate and pressure', color: '#E0508A', ring: '#F3A6C8', phase: 2.0 },
]

function NodeIcon({ k }: { k: string }) {
  if (k === 'sleep')
    return <path d="M7 -12a15 15 0 1 0 10 24A13 13 0 0 1 7 -12Z" fill="#fff" />
  if (k === 'load')
    return (
      <g fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round">
        <path d="M-15 7a15 15 0 0 1 30 0" />
        <path className="ct-orbit-needle" d="M0 7 L9 -3" />
        <circle cx="0" cy="7" r="2.6" fill="#fff" stroke="none" />
      </g>
    )
  return (
    <g fill="none" stroke="#fff" strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M0 14S-15 5-15 -5a7.5 7.5 0 0 1 15 -2.5A7.5 7.5 0 0 1 15 -5C15 5 0 14 0 14Z" />
      <path d="M-18 1h8l3-5 4 9 3-4h18" strokeWidth="3" />
    </g>
  )
}

export function OrbitArt() {
  const svg = useRef<SVGSVGElement>(null)
  const [pos, setPos] = useState(() => NODES.map((n) => place(n.phase, 0)))
  const [hot, setHot] = useState<number | null>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const hotRef = useRef<number | null>(null)
  hotRef.current = hot

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
    let raf = 0
    let angle = 0
    let last = performance.now()
    const pulls = NODES.map(() => ({ x: 0, y: 0 }))
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      // orbit slowly; pause while a node is hovered so it can be read
      if (hotRef.current === null) angle += dt * 0.16
      const p = pointer.current
      setPos(
        NODES.map((n, i) => {
          const base = place(n.phase + angle, angle)
          // nodes lean toward the pointer a little, easing in and out
          let tx = 0
          let ty = 0
          if (p) {
            const dx = p.x - base.x
            const dy = p.y - base.y
            const d = Math.hypot(dx, dy)
            const k = Math.max(0, 1 - d / 260) * 26
            tx = (dx / (d || 1)) * k
            ty = (dy / (d || 1)) * k
          }
          pulls[i].x += (tx - pulls[i].x) * 0.12
          pulls[i].y += (ty - pulls[i].y) * 0.12
          return { ...base, x: base.x + pulls[i].x, y: base.y + pulls[i].y }
        }),
      )
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const toLocal = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
  }

  // how tight each thread is: 0 = loose curve, 1 = straight (pointer close to that node)
  const tight = pos.map((q) => {
    const p = pointer.current
    if (!p) return 0
    return Math.max(0, 1 - Math.hypot(p.x - q.x, p.y - q.y) / 200)
  })

  return (
    <svg
      ref={svg}
      className="ct-orbit"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Sleep, psychological load and body signals, read together around CareThread"
      onPointerMove={(e) => (pointer.current = toLocal(e))}
      onPointerLeave={() => {
        pointer.current = null
        setHot(null)
      }}
    >
      <defs>
        <radialGradient id="orbGlow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#B9AEF7" stopOpacity=".55" />
          <stop offset="1" stopColor="#B9AEF7" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="orbLoop" x1="0" x2="1">
          <stop offset="0" stopColor="#3D47C4" />
          <stop offset=".55" stopColor="#7A4FD8" />
          <stop offset="1" stopColor="#E0508A" />
        </linearGradient>
        {NODES.map((n) => (
          <linearGradient key={n.key} id={`orbThread-${n.key}`} gradientUnits="userSpaceOnUse" x1={CX} y1={CY} x2={CX + 1} y2={CY + 1}>
            <stop offset="0" stopColor="#7A4FD8" stopOpacity=".35" />
            <stop offset="1" stopColor={n.color} />
          </linearGradient>
        ))}
        <filter id="orbShadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="10" stdDeviation="10" floodColor="#2B2F8F" floodOpacity=".28" />
        </filter>
      </defs>

      <circle cx={CX} cy={CY} r="190" fill="url(#orbGlow)" />
      <ellipse className="ct-orbit-ring" cx={CX} cy={CY} rx={RX} ry={RY} fill="none" stroke="#CFC9F5" strokeWidth="2" strokeDasharray="3 10" strokeLinecap="round" />
      <ellipse cx={CX} cy={CY} rx={RX * 0.58} ry={RY * 0.58} fill="none" stroke="#E6E3FB" strokeWidth="2" />

      {/* threads: a loose curve that straightens as the pointer comes near */}
      {pos.map((q, i) => {
        const mx = (CX + q.x) / 2
        const my = (CY + q.y) / 2
        const sag = 46 * (1 - tight[i])
        const nx = -(q.y - CY)
        const ny = q.x - CX
        const nl = Math.hypot(nx, ny) || 1
        const c = `${(mx + (nx / nl) * sag).toFixed(1)} ${(my + (ny / nl) * sag).toFixed(1)}`
        return (
          <path
            key={NODES[i].key}
            d={`M${CX} ${CY} Q${c} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`}
            fill="none"
            stroke={NODES[i].color}
            strokeOpacity={0.35 + tight[i] * 0.5}
            strokeWidth={3 + tight[i] * 2.5}
            strokeLinecap="round"
          />
        )
      })}

      {/* centre: the CareThread loop */}
      <g filter="url(#orbShadow)">
        <circle className="ct-orbit-core" cx={CX} cy={CY} r="62" fill="#fff" />
      </g>
      <g transform={`translate(${CX - 34} ${CY - 34}) scale(2.125)`}>
        <path className="ct-orbit-loop" d="M6 22 C10 6 22 6 16 16 C10 26 22 26 26 10" fill="none" stroke="url(#orbLoop)" strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="6" cy="22" r="3" fill="#6B4FD8" />
        <circle cx="26" cy="10" r="3" fill="#E0508A" />
      </g>

      {/* nodes, back to front by depth so the near one sits on top */}
      {pos
        .map((q, i) => ({ q, i }))
        .sort((a, b) => a.q.depth - b.q.depth)
        .map(({ q, i }) => {
          const n = NODES[i]
          const s = (0.84 + q.depth * 0.22) * (hot === i ? 1.14 : 1)
          return (
            <g
              key={n.key}
              className="ct-orbit-node"
              transform={`translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) scale(${s.toFixed(3)})`}
              onPointerEnter={() => setHot(i)}
              onPointerLeave={() => setHot(null)}
              filter="url(#orbShadow)"
            >
              <circle r="48" fill={n.ring} opacity={hot === i ? 0.55 : 0.28} />
              <circle r="38" fill={n.color} />
              <NodeIcon k={n.key} />
              {hot === i && (
                <g transform={`translate(0 ${q.y > CY ? -90 : 66})`} className="ct-orbit-tip">
                  <rect x={-86} y={-17} width={172} height={44} rx={14} fill="#1D2154" />
                  <text y="0" textAnchor="middle" fill="#fff" fontSize="15" fontWeight="700">
                    {n.label}
                  </text>
                  <text y="18" textAnchor="middle" fill="#C3C6F3" fontSize="12">
                    {n.sub}
                  </text>
                </g>
              )}
            </g>
          )
        })}
    </svg>
  )
}

/** A point on the tilted orbit, with depth 0 (back) to 1 (front) for scaling and stacking. */
function place(t: number, _spin: number) {
  const x = CX + Math.cos(t) * RX
  const y = CY + Math.sin(t) * RY
  const depth = (Math.sin(t) + 1) / 2
  return { x, y, depth }
}
