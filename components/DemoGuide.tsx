'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAppState } from '../lib/store'
import { fmtDate } from '../lib/format'
import type { PersonaKey } from '../lib/seed'

/** Presenter-only panel: toggle with the "g" key or the Demo button. */
export function DemoGuide() {
  const router = useRouter()
  const [state, actions] = useAppState()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (e.key === 'g' && !e.metaKey && !e.ctrlKey && !e.altKey) setOpen((o) => !o)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const go = (persona: PersonaKey | null, path: string) => {
    if (persona) actions.setEmployee(persona)
    else actions.setRole('hr')
    router.push(path)
  }

  return (
    <>
      <button className="ct-demo-toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="ct-demo">
        Demo
      </button>
      {open && (
        <aside id="ct-demo" className="ct-demo" aria-label="Demo guide">
          <div className="ct-demo-head">
            <strong>Demo guide</strong>
            <button className="text-button" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          <p className="ct-small">Demo date: {fmtDate(state.demoToday)}</p>
          <ol className="ct-demo-beats">
            <li>
              <button onClick={() => go('priya', '/check-in')}>Priya&apos;s check-in</button>
              <span>Sleep 5.5, quality 3, strain 7. State turns to Watch.</span>
            </li>
            <li>
              <button onClick={() => go('arjun', '/employee')}>Arjun&apos;s dashboard</button>
              <span>Converging, High confidence, wearable data.</span>
            </li>
            <li>
              <button onClick={() => go('meera', '/check-in')}>Meera&apos;s blood pressure</button>
              <span>Enter 185/122, then 185/122 again. Urgent screen.</span>
            </li>
            <li>
              <button onClick={() => go(null, '/hr')}>HR Hub</button>
              <span>Nothing changed. Team totals only.</span>
            </li>
          </ol>
          <div className="ct-demo-actions">
            <button className="button button-light" onClick={actions.advanceDay}>
              Advance one day
            </button>
            <button className="button button-light" onClick={actions.advanceWeek}>
              Advance one week
            </button>
            <button
              className="button button-dark"
              onClick={() => {
                actions.resetDemo()
                router.push('/')
              }}
            >
              Reset demo
            </button>
          </div>
          <p className="ct-small">Press g to show or hide.</p>
        </aside>
      )}
    </>
  )
}
