'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LogoMark } from '../../components/Logo'
import Threads from '../../components/Threads'
import { COMPANY, type NavRole } from '../../components/AppNav'
import { useAppState } from '../../lib/store'
import { PERSONAS, PERSONA_KEYS, type PersonaKey } from '../../lib/seed'

const ROLES: Array<{ id: NavRole; hash: string; label: string; idLabel: string; placeholder: string }> = [
  { id: 'employee', hash: 'you', label: 'For you', idLabel: 'Employee ID', placeholder: 'P-4821' },
  { id: 'hr', hash: 'hr', label: 'For HR', idLabel: 'HR access code', placeholder: 'HR-001' },
  { id: 'researcher', hash: 'research', label: 'For research', idLabel: 'Researcher ID', placeholder: 'SME-004' },
]
const HR_CODE = 'HR-001'
const RESEARCH_CODE = 'SME-004'

export default function SignIn() {
  const router = useRouter()
  const [state, actions] = useAppState()
  const [role, setRole] = useState<NavRole>('employee')
  const [id, setId] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fromHash = ROLES.find((r) => r.hash === window.location.hash.slice(1))
    if (fromHash) setRole(fromHash.id)
  }, [])

  const current = ROLES.find((r) => r.id === role)!
  const chips: Array<{ label: string; value: string }> =
    role === 'employee'
      ? PERSONA_KEYS.map((k) => ({ label: `${state.profiles[k].name} · ${PERSONAS[k].id}`, value: PERSONAS[k].id }))
      : [{ label: `Demo code · ${role === 'hr' ? HR_CODE : RESEARCH_CODE}`, value: role === 'hr' ? HR_CODE : RESEARCH_CODE }]

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const value = id.trim().toUpperCase()
    if (!value) return setError(`Enter your ${role === 'hr' ? 'HR access code' : current.idLabel.toLowerCase()}`)
    if (role === 'employee') {
      const key = PERSONA_KEYS.find((k) => PERSONAS[k].id === value) as PersonaKey | undefined
      if (!key) return setError(`We couldn't find ${value} at ${COMPANY}. Try one of the demo IDs below.`)
      actions.setEmployee(key)
      router.push('/employee')
    } else if (role === 'hr') {
      if (value !== HR_CODE) return setError("That HR access code isn't recognised. Use the demo code below.")
      actions.setRole('hr')
      router.push('/hr')
    } else {
      if (value !== RESEARCH_CODE) return setError("That researcher ID isn't recognised. Use the demo ID below.")
      actions.setRole('researcher')
      router.push('/office-dashboard')
    }
  }

  return (
    <main className="ct-signin">
      <div className="ct-signin-threads" aria-hidden="true">
        <Threads color={[0.24, 0.28, 0.77]} amplitude={1.2} distance={0.3} />
      </div>
      <Link className="ct-nav-brand" href="/" style={{ marginBottom: 28 }}>
        <LogoMark size={36} /> <span>CARETHREAD</span>
      </Link>
      <form className="ct-signin-card" onSubmit={submit} noValidate>
        <h1>Sign in</h1>
        <div className="ct-seg" role="tablist" aria-label="Who are you signing in as">
          {ROLES.map((r) => (
            <button
              type="button"
              role="tab"
              key={r.id}
              aria-selected={role === r.id}
              className={role === r.id ? 'on' : ''}
              onClick={() => {
                setRole(r.id)
                setId('')
                setError(null)
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
        <label className="ct-field">
          <span>Company</span>
          <select defaultValue={COMPANY}>
            <option>{COMPANY}</option>
          </select>
        </label>
        <label className="ct-field">
          <span>{current.idLabel}</span>
          <input
            value={id}
            placeholder={current.placeholder}
            autoComplete="off"
            onChange={(e) => {
              setId(e.target.value)
              setError(null)
            }}
          />
        </label>
        {error && (
          <p className="ct-err" role="alert">
            {error}
          </p>
        )}
        <div className="ct-chips" aria-label="Demo IDs">
          <span className="ct-small">Demo:</span>
          {chips.map((c) => (
            <button type="button" key={c.value} className="ct-chip" onClick={() => setId(c.value)}>
              {c.label}
            </button>
          ))}
        </div>
        <button type="submit" className="button button-dark" style={{ width: '100%', marginTop: 8 }}>
          Continue
        </button>
        <p className="ct-small" style={{ marginTop: 14 }}>
          Demo sign-in. No password or real account is used.
        </p>
      </form>
    </main>
  )
}
