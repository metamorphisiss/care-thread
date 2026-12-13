'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LogoMark } from './Logo'
import { useAppState } from '../lib/store'
import { PERSONAS, PERSONA_KEYS, type PersonaKey } from '../lib/seed'
import { dayName, fmtDate } from '../lib/format'

export type NavRole = 'employee' | 'hr' | 'researcher'

export const COMPANY = 'Northwind Labs (demo)'

export const RESEARCH_TABS = [
  { label: 'Overview', hash: 'overview' },
  { label: 'Participants', hash: 'participants' },
  { label: 'Safety', hash: 'safety' },
  { label: 'Data', hash: 'data' },
  { label: 'Audit', hash: 'audit' },
] as const

const ROLE_LABEL: Record<NavRole, string> = { employee: 'For you', hr: 'HR', researcher: 'Research' }

function useClickAway(onAway: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onAway()
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [onAway])
  return ref
}

export function AppNav({ role, activeTab }: { role: NavRole; activeTab?: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const [state, actions] = useAppState()
  const [open, setOpen] = useState<'bell' | 'profile' | null>(null)
  const ref = useClickAway(() => setOpen(null))

  const key = state.employee
  const loggedToday = state.entries[key].some((e) => e.date === state.demoToday)
  const openFlags = state.flags.filter((f) => f.status === 'new')

  const tabs =
    role === 'employee'
      ? [
          { label: 'Today', href: '/employee', on: pathname === '/employee' },
          { label: 'Check-in', href: '/check-in', on: pathname === '/check-in' },
        ]
      : role === 'hr'
        ? [{ label: 'Overview', href: '/hr', on: true }]
        : RESEARCH_TABS.map((t) => ({ label: t.label, href: `/office-dashboard#${t.hash}`, on: activeTab === t.label }))

  const alerts =
    role === 'employee'
      ? loggedToday
        ? []
        : [{ text: "Today's check-in is open. About 20 seconds.", href: '/check-in' }]
      : role === 'researcher'
        ? openFlags.map((f) => ({
            text: `${f.participantId}: ${f.kind === 'BP' ? 'blood pressure' : 'PHQ-4'} flag needs review`,
            href: '/office-dashboard#safety',
          }))
        : []

  const who =
    role === 'employee'
      ? { name: state.profiles[key].name, sub: `${PERSONAS[key].id} · ${COMPANY}` }
      : role === 'hr'
        ? { name: 'HR admin', sub: `HR-001 · ${COMPANY}` }
        : { name: 'Researcher', sub: `SME-004 · ${COMPANY}` }
  const initials = who.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  const switchTo = (to: `employee:${PersonaKey}` | 'hr' | 'researcher') => {
    setOpen(null)
    if (to === 'hr') {
      actions.setRole('hr')
      router.push('/hr')
    } else if (to === 'researcher') {
      actions.setRole('researcher')
      router.push('/office-dashboard')
    } else {
      actions.setEmployee(to.split(':')[1] as PersonaKey)
      router.push('/employee')
    }
  }

  return (
    <header className="ct-nav" ref={ref}>
      <Link className="ct-nav-brand" href="/">
        <LogoMark /> <span>CARETHREAD</span>
      </Link>
      <nav className="ct-nav-tabs" aria-label={`${ROLE_LABEL[role]} sections`}>
        {tabs.map((t) => (
          <Link key={t.label} href={t.href} className={t.on ? 'on' : ''} aria-current={t.on ? 'page' : undefined}>
            {t.label}
          </Link>
        ))}
      </nav>
      <div className="ct-nav-right">
        <span className="ct-nav-date" title="Demo date">
          {dayName(state.demoToday)} {fmtDate(state.demoToday)}
        </span>
        <div className="ct-pop-wrap">
          <button
            className="ct-icon-btn"
            aria-label={`Notifications, ${alerts.length} new`}
            aria-expanded={open === 'bell'}
            onClick={() => setOpen(open === 'bell' ? null : 'bell')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z M10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
            </svg>
            {alerts.length > 0 && <span className="ct-badge-dot">{alerts.length}</span>}
          </button>
          {open === 'bell' && (
            <div className="ct-pop" role="menu">
              <strong className="ct-pop-title">Notifications</strong>
              {alerts.length === 0 && <p className="ct-small">You're all caught up.</p>}
              {alerts.map((a) => (
                <Link key={a.text} href={a.href} className="ct-pop-item" onClick={() => setOpen(null)}>
                  {a.text}
                </Link>
              ))}
            </div>
          )}
        </div>
        <div className="ct-pop-wrap">
          <button
            className="ct-avatar"
            aria-label={`Account menu for ${who.name}`}
            aria-expanded={open === 'profile'}
            onClick={() => setOpen(open === 'profile' ? null : 'profile')}
          >
            {initials}
          </button>
          {open === 'profile' && (
            <div className="ct-pop ct-pop-right" role="menu">
              <strong className="ct-pop-title">{who.name}</strong>
              <p className="ct-small">{who.sub}</p>
              <p className="ct-small" style={{ marginTop: 4 }}>
                Signed in as {ROLE_LABEL[role]}
              </p>
              <span className="ct-pop-label">Switch person (demo)</span>
              {PERSONA_KEYS.map((k) => (
                <button key={k} className="ct-pop-item" onClick={() => switchTo(`employee:${k}`)}>
                  For you · {state.profiles[k].name}
                </button>
              ))}
              <button className="ct-pop-item" onClick={() => switchTo('hr')}>
                HR Hub
              </button>
              <button className="ct-pop-item" onClick={() => switchTo('researcher')}>
                Research
              </button>
              <Link className="ct-pop-item ct-pop-signout" href="/" onClick={() => setOpen(null)}>
                Sign out
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
