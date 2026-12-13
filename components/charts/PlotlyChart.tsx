'use client'
import { useEffect, useRef, useState } from 'react'
import type { Config, Data, Layout, PlotMouseEvent } from 'plotly.js-dist-min'

type PlotlyModule = typeof import('plotly.js-dist-min')
let plotlyPromise: Promise<PlotlyModule> | null = null
const loadPlotly = () => (plotlyPromise ??= import('plotly.js-dist-min').then((m) => ((m as unknown as { default?: PlotlyModule }).default ?? m)))

export const PLOT_BASE: Partial<Layout> = {
  margin: { l: 40, r: 12, t: 10, b: 36 },
  paper_bgcolor: 'rgba(0,0,0,0)',
  plot_bgcolor: 'rgba(0,0,0,0)',
  font: { family: 'Public Sans, system-ui, sans-serif', color: '#56635E', size: 14 },
  hoverlabel: { bgcolor: '#1E2724', bordercolor: '#1E2724', font: { color: '#fff', family: 'Public Sans, sans-serif' } },
}

const CONFIG: Partial<Config> = { displayModeBar: false, responsive: true }

/**
 * Plotly, loaded lazily (it is large) the first time the chart scrolls into view.
 * Shows a tinted shimmer until then.
 */
export function PlotlyChart({
  data,
  layout,
  height = 280,
  label,
  onPointClick,
}: {
  data: Data[]
  layout?: Partial<Layout>
  height?: number
  label: string
  onPointClick?: (customdata: unknown) => void
}) {
  const el = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const clickRef = useRef(onPointClick)
  clickRef.current = onPointClick

  useEffect(() => {
    const node = el.current
    if (!node) return
    let cancelled = false
    const draw = async () => {
      const Plotly = await loadPlotly()
      if (cancelled) return
      await Plotly.react(node, data, { ...PLOT_BASE, ...layout, height }, CONFIG)
      setReady(true)
      const gd = node as unknown as { removeAllListeners?: (e: string) => void; on: (e: string, f: (ev: PlotMouseEvent) => void) => void }
      gd.removeAllListeners?.('plotly_click')
      gd.on('plotly_click', (ev) => clickRef.current?.(ev.points[0]?.customdata))
    }
    // Plotly is heavy, so it loads as the chart nears the screen; a fallback timer draws it anyway
    // so a missed observer event can never leave the chart blank.
    let drawn = false
    const go = () => {
      if (drawn) return
      drawn = true
      io.disconnect()
      void draw()
    }
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && go(), { rootMargin: '300px 0px', threshold: 0 })
    io.observe(node)
    const fallback = window.setTimeout(go, 2500)
    return () => {
      cancelled = true
      io.disconnect()
      window.clearTimeout(fallback)
    }
  }, [data, layout, height])

  useEffect(() => {
    const node = el.current
    return () => {
      if (node && plotlyPromise) void plotlyPromise.then((P) => P.purge(node))
    }
  }, [])

  return (
    <div style={{ position: 'relative', minHeight: height }}>
      {!ready && <div className="ct-shimmer" style={{ position: 'absolute', inset: 0 }} aria-hidden="true" />}
      <div ref={el} className="ct-plot" role="img" aria-label={label} style={{ height }} />
    </div>
  )
}
