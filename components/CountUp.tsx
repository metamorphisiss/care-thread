'use client'
import { useEffect, useRef, useState } from 'react'

/** Counts the first number in `value` up from zero when it scrolls into view; keeps the rest of the text as is. */
export function CountUp({ value }: { value: string }) {
  const m = value.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/)
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(value)

  useEffect(() => {
    if (!m) return setShown(value)
    const el = ref.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(value)
    const [, pre, num, post] = m
    const target = Number(num)
    const decimals = num.includes('.') ? num.split('.')[1].length : 0
    let raf = 0
    const io = new IntersectionObserver(
      (es) => {
        if (!es.some((e) => e.isIntersecting)) return
        io.disconnect()
        const t0 = performance.now()
        const dur = 1100
        const tick = (t: number) => {
          const p = Math.min(1, (t - t0) / dur)
          const eased = 1 - Math.pow(1 - p, 3)
          setShown(`${pre}${(target * eased).toFixed(decimals)}${post}`)
          if (p < 1) raf = requestAnimationFrame(tick)
        }
        setShown(`${pre}${(0).toFixed(decimals)}${post}`)
        raf = requestAnimationFrame(tick)
      },
      { threshold: 0.4 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  return <span ref={ref}>{shown}</span>
}
