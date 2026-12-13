'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

/** Everything that rises into view as you scroll. Siblings in the same row are staggered. */
const REVEAL = [
  '.ct-band',
  '.ct-checkin-banner',
  '.ct-status-row',
  '.ct-weekpanel',
  '.ct-signals',
  '.action-panel',
  '.ct-more',
  '.ct-panel',
  '.ct-note',
  '.ct-hr-summary',
  '.ct-team-row',
  '.table-panel',
  '.flag-card',
  '.stat',
  '.ct-section-title',
  '.step',
  '.track',
  '.ct-never-card',
  '.portal-card',
  '.ct-signin-card',
  '.assessment-card',
  '.q-block',
  '.research-header',
  '.diag-grid > *',
  '.comparison-bars',
  '.audit-row',
  '.ct-alert',
  '.ct-flag',
  '.ct-dash-h',
  '.ct-emp-h',
  '.ct-view-link',
].join(',')

/** Containers whose children enter through React Bits Animated Content instead. */
const ANIMATED_ROWS = '.ct-kpis, .ct-actions-row, .ct-notes, .ct-emp-domains, .ct-emp-about, .ct-emp-top, .ct-thread-grid'

/** Elements that drift at a different speed from the page (factor of scroll distance). */
const PARALLAX: Array<[string, number]> = [
  ['.ct-hero-threads > div', 0.35],
  ['.ct-braid-card', -0.06],
  ['.ct-hero .hero-copy', 0.08],
]

/**
 * Cards that tilt toward the pointer with a soft glare, the same feel as the React Bits flip card.
 * Big chart panels tilt less than small cards so the data stays readable.
 */
const TILT = [
  '.ct-kpi',
  '.domain-card',
  '.ct-action',
  '.ct-today',
  '.context-card',
  '.ct-note',
  '.ct-flag',
  '.ct-note-card',
  '.ct-view-link',
  '.ct-never-card',
  '.ct-signin-card',
  '.ct-panel',
  '.ct-readings .reading',
  '.ct-alert',
].join(',')
const BIG = '.ct-panel, .context-card'

export function ScrollMotion() {
  const pathname = usePathname()

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const root = document.documentElement
    root.classList.add('ct-motion')

    const armed: HTMLElement[] = []
    const check = () => {
      const vh = window.innerHeight
      // reveal everything now in view, in reading order, as one sequence
      const due = armed
        .filter((el) => {
          const r = el.getBoundingClientRect()
          return r.top < vh * 0.94 && r.bottom > 0
        })
        .sort((a, b) => {
          const ra = a.getBoundingClientRect()
          const rb = b.getBoundingClientRect()
          return ra.top - rb.top || ra.left - rb.left
        })
      due.forEach((el, n) => {
        el.style.setProperty('--ct-delay', `${Math.min(n, 9) * 80}ms`)
        el.classList.add('ct-in')
        armed.splice(armed.indexOf(el), 1)
      })
      const y = window.scrollY
      for (const [sel, k] of PARALLAX) {
        document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
          el.style.transform = `translate3d(0, ${(y * k).toFixed(1)}px, 0)`
        })
      }
    }

    const arm = () => {
      document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (el.classList.contains('ct-in') || armed.includes(el)) return
        // rows driven by React Bits Animated Content handle their own entrance
        if (el.parentElement?.closest(ANIMATED_ROWS)) return
        if (el.dataset.ctArmed) {
          armed.push(el) // armed on a previous page view but never revealed
          return
        }
        el.dataset.ctArmed = '1'
        el.classList.add('ct-reveal')
        armed.push(el)
      })
      check()
    }
    arm()
    // new content after navigation or data changes gets armed too
    const mo = new MutationObserver(() => arm())
    mo.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    const late = window.setTimeout(check, 400)

    // hover tilt + glare, delegated so it covers cards rendered later too
    let current: HTMLElement | null = null
    const settle = (el: HTMLElement) => {
      el.classList.remove('ct-tilting')
      el.style.removeProperty('--rx')
      el.style.removeProperty('--ry')
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const el = (e.target as Element | null)?.closest<HTMLElement>(TILT) ?? null
      if (current && current !== el) settle(current)
      current = el
      if (!el) return
      const r = el.getBoundingClientRect()
      const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
      const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))
      const max = el.matches(BIG) ? 2.2 : 7
      el.classList.add('ct-tilt', 'ct-tilting')
      el.style.setProperty('--rx', `${((0.5 - py) * 2 * max).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${((px - 0.5) * 2 * max).toFixed(2)}deg`)
      el.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`)
      el.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`)
    }
    const onLeave = () => {
      if (current) settle(current)
      current = null
    }
    document.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('pointerleave', onLeave)

    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerleave', onLeave)
      if (current) settle(current)
      mo.disconnect()
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
      window.clearTimeout(late)
    }
  }, [pathname])

  return null
}
