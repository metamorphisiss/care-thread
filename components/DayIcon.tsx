'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { LOTTIE, type IconName } from '../lib/icons'

const Lottie = dynamic(() => import('lottie-react').then((m) => m.Lottie), { ssr: false })

const BARS = [6, 14, 22, 30, 38]

function EqualizerSvg({ name, label }: { name: IconName; label?: string }) {
  if (name === 'future') {
    return (
      <svg className="ct-eq" viewBox="0 0 48 48" role="img" aria-label={label ?? 'Not yet'}>
        {BARS.map((x) => (
          <rect key={x} x={x} y={32} width={6} height={10} rx={3} fill="none" stroke="#94A3B8" strokeWidth={1.5} />
        ))}
      </svg>
    )
  }
  return (
    <svg className={`ct-eq ct-eq-${name}`} viewBox="0 0 48 48" role="img" aria-label={label ?? name}>
      {BARS.map((x) => (
        <rect key={x} className="ct-eq-bar" x={x} y={6} width={6} height={36} rx={3} fill="currentColor" />
      ))}
    </svg>
  )
}

/**
 * Equalizer day icon: bars in rhythm, out of step, or scattered; grey outline for days not yet here.
 * If lib/icons.ts maps the name to a Lottie file, that animation is used instead; any load failure
 * falls back to the built-in SVG.
 */
export function DayIcon({ name, label }: { name: IconName; label?: string }) {
  const path = LOTTIE[name]
  const [data, setData] = useState<object | null>(null)

  useEffect(() => {
    if (!path) return
    let alive = true
    fetch(path)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((json) => alive && setData(json))
      .catch(() => alive && setData(null))
    return () => {
      alive = false
    }
  }, [path])

  if (path && data) {
    return (
      <div className="ct-lottie" role="img" aria-label={label ?? name}>
        <Lottie src={data} loop autoplay />
      </div>
    )
  }
  return <EqualizerSvg name={name} label={label} />
}
