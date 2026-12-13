'use client'
import { useEffect, useRef } from 'react'
import Chart from 'chart.js/auto'
import type { ChartConfiguration } from 'chart.js'

export const INK = '#1E2724'
export const MUTED = '#56635E'
export const NIGHT_TEXT = '#C3C6F3'

let themed = false
function theme() {
  if (themed) return
  themed = true
  Chart.defaults.font.family = 'var(--font-body), "Public Sans", system-ui, sans-serif'
  Chart.defaults.font.size = 14
  Chart.defaults.color = MUTED
  Chart.defaults.plugins.tooltip.backgroundColor = INK
  Chart.defaults.plugins.tooltip.padding = 12
  Chart.defaults.plugins.tooltip.cornerRadius = 12
  Chart.defaults.plugins.tooltip.titleFont = { weight: 700 }
  Chart.defaults.animation = { duration: 900, easing: 'easeOutQuart' } as typeof Chart.defaults.animation
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    Chart.defaults.animation = false as unknown as typeof Chart.defaults.animation
  }
}

/**
 * A Chart.js canvas. It is drawn straight away (so it can never be left blank), and its grow-in animation
 * replays the first time it scrolls into view. Rebuilt when `config` changes.
 */
export function ChartJs({ config, height = 300, label }: { config: ChartConfiguration; height?: number; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const chart = useRef<Chart | null>(null)
  const seen = useRef(false)

  useEffect(() => {
    theme()
    const el = canvas.current
    if (!el) return
    chart.current?.destroy()
    chart.current = new Chart(el, { ...config, options: { maintainAspectRatio: false, ...config.options } })
    if (seen.current) return
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting) && chart.current) {
          seen.current = true
          // replay the entrance now that it is visible
          chart.current.reset()
          chart.current.update()
          io.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [config])

  useEffect(() => () => chart.current?.destroy(), [])

  return (
    <div className="ct-chart-box" style={{ height }}>
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  )
}
