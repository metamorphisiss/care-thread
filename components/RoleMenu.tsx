'use client'
import { usePathname, useRouter } from 'next/navigation'
import { useAppState } from '../lib/store'
import { PERSONAS, PERSONA_KEYS, type PersonaKey } from '../lib/seed'

type Choice = `employee:${PersonaKey}` | 'hr' | 'researcher'

export function RoleMenu() {
  const router = useRouter()
  const pathname = usePathname()
  const [state, actions] = useAppState()

  const value: Choice = pathname?.startsWith('/hr')
    ? 'hr'
    : pathname?.startsWith('/office-dashboard')
      ? 'researcher'
      : `employee:${state.employee}`

  const go = (choice: Choice) => {
    if (choice === 'hr') {
      actions.setRole('hr')
      router.push('/hr')
    } else if (choice === 'researcher') {
      actions.setRole('researcher')
      router.push('/office-dashboard')
    } else {
      actions.setEmployee(choice.split(':')[1] as PersonaKey)
      router.push('/employee')
    }
  }

  return (
    <div className="ct-rolemenu">
      <label htmlFor="ct-role">VIEW AS</label>
      <select id="ct-role" value={value} onChange={(e) => go(e.target.value as Choice)}>
        {PERSONA_KEYS.map((k) => (
          <option key={k} value={`employee:${k}`}>
            Employee · {PERSONAS[k].name}
          </option>
        ))}
        <option value="hr">HR</option>
        <option value="researcher">Researcher</option>
      </select>
    </div>
  )
}
