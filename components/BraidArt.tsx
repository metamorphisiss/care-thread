'use client'
import { useEffect, useRef } from 'react'

const W = 400
const H = 520
// One colour family: three tones of the brand indigo, light where apart, deep where they meet.
const STRANDS = [
  { id: 'deep', top: '#8E95E8', bottom: '#2B2F8F', phase: 0 },
  { id: 'violet', top: '#C3B8FA', bottom: '#5B45C9', phase: (2 * Math.PI) / 3 },
  { id: 'lilac', top: '#E2DDFD', bottom: '#8F7FE8', phase: (4 * Math.PI) / 3 },
]

/**
 * Hero animation: three threads flow and braid into one.
 * Move the pointer over it: threads part around the cursor, and left/right sets how tight the braid is.
 */
export function BraidArt() {
  const svg = useRef<SVGSVGElement>(null)
  const paths = useRef<Array<SVGPathElement | null>>([])
  const pointer = useRef<{ x: number; y: number; active: boolean }>({ x: W / 2, y: H / 2, active: false })
  const twist = useRef(3.2)
  const time = useRef(0)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0
    let last = performance.now()

    const draw = () => {
      const p = pointer.current
      STRANDS.forEach((s, i) => {
        let d = ''
        for (let y = 0; y <= H; y += 6) {
          const t = y / H
          const spread = 150 * (1 - t) + 24 * t
          let x = W / 2 + Math.sin(t * Math.PI * twist.current + s.phase + time.current) * spread
          if (p.active) {
            const dx = x - p.x
            const dy = y - p.y
            const dist = Math.hypot(dx, dy)
            if (dist < 110) x += (dx >= 0 ? 1 : -1) * (110 - dist) * 0.55
          }
          d += `${y ? 'L' : 'M'}${x.toFixed(1)} ${(14 + (y * (H - 30)) / H).toFixed(1)}`
        }
        paths.current[i]?.setAttribute('d', d)
      })
    }

    const tick = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      if (!reduce) time.current += dt * 0.0011
      // ease the braid tightness toward the pointer target
      const target = pointer.current.active ? 2 + (pointer.current.x / W) * 3 : 3.2
      twist.current += (target - twist.current) * 0.06
      draw()
      raf = requestAnimationFrame(tick)
    }
    draw()
    raf = requestAnimationFrame(tick)

    const el = svg.current
    const move = (e: PointerEvent) => {
      const r = el!.getBoundingClientRect()
      pointer.current = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H, active: true }
      draw()
    }
    const leave = () => {
      pointer.current.active = false
    }
    el?.addEventListener('pointermove', move)
    el?.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(raf)
      el?.removeEventListener('pointermove', move)
      el?.removeEventListener('pointerleave', leave)
    }
  }, [])

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${W} ${H}`}
      className="ct-braid"
      role="img"
      aria-label="Three threads for sleep, psych load and body signals, flowing and braiding into one. Move the pointer over them to pull them apart."
    >
      <defs>
        {STRANDS.map((s) => (
          <linearGradient key={s.id} id={`ct-braid-${s.id}`} x1="0" y1="0" x2="0" y2={H} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={s.top} />
            <stop offset="1" stopColor={s.bottom} />
          </linearGradient>
        ))}
      </defs>
      {STRANDS.map((s, i) => (
        <path
          key={s.id}
          ref={(n) => {
            paths.current[i] = n
          }}
          fill="none"
          stroke={`url(#ct-braid-${s.id})`}
          style={{ mixBlendMode: 'multiply' }}
          strokeWidth="13"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle cx={W / 2} cy={H - 16} r="9" fill="#2B2F8F" />
    </svg>
  )
}
