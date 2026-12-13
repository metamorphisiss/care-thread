import { addDays, type Confidence, type DailyEntry, type DataSource, type IndicatorId, type State } from './engine'
import { DEFAULT_EAP, type AppState } from './store-types'

export const DEMO_TODAY = '2026-12-17' // Thursday of week 9
export const WEEK1 = '2026-10-19' // Monday of week 1

export type PersonaKey = 'priya' | 'arjun' | 'meera' | 'newuser'

export interface Persona {
  id: string
  name: string
  team: string
  heightCm: number
  weightKg: number
  entries: DailyEntry[]
}

interface WeekPlan {
  weekday: number
  quality: number
  strain: number
  workLife: number
  restingHr?: number
}

const JITTER = [0.2, -0.2, 0.1, -0.1, 0, 0, 0] // Mon..Sun
const WEEKEND_UPLIFT = 0.6
const round1 = (x: number) => Math.round(x * 10) / 10

function genWeek(n: number, p: WeekPlan, sources?: Partial<Record<IndicatorId, DataSource>>): DailyEntry[] {
  const monday = addDays(WEEK1, (n - 1) * 7)
  return JITTER.map((j, i) => {
    const e: DailyEntry = {
      date: addDays(monday, i),
      sleepHours: round1(p.weekday + j + (i >= 5 ? WEEKEND_UPLIFT : 0)),
      sleepQuality: p.quality,
      strain: p.strain,
    }
    if (i === 0) {
      e.workLife = p.workLife
      if (n % 2 === 1) e.phq4 = 2 // weeks 1, 3, 5, 7
    }
    if (p.restingHr !== undefined) e.restingHr = p.restingHr
    if (sources) e.sources = sources
    return e
  })
}

function genHistory(plan: (n: number) => WeekPlan, sources?: Partial<Record<IndicatorId, DataSource>>) {
  return Array.from({ length: 8 }, (_, i) => genWeek(i + 1, plan(i + 1), sources)).flat()
}

const NORMAL: WeekPlan = { weekday: 6.9, quality: 4, strain: 4, workLife: 4 }

const priyaEntries: DailyEntry[] = [
  ...genHistory((n) => (n <= 6 ? NORMAL : { weekday: 5.8, quality: 3, strain: 6, workLife: 4 })),
  { date: '2026-12-14', sleepHours: 6.9, sleepQuality: 4, strain: 3, workLife: 4, phq4: 2 },
  { date: '2026-12-15', sleepHours: 6.6, sleepQuality: 4, strain: 6 },
]

const ARJUN_SOURCES = { sleepHours: 'wearable', sleepQuality: 'wearable', restingHr: 'wearable' } as const
const arjunEntries: DailyEntry[] = [
  ...genHistory(
    (n) =>
      n <= 6
        ? { ...NORMAL, restingHr: 68 }
        : { weekday: 6.0, quality: 2, strain: 6, workLife: 4, restingHr: 75 },
    ARJUN_SOURCES,
  ),
  // Week 9 so far: same pattern continues, so he counts as reporting this week.
  { date: '2026-12-14', sleepHours: 6.0, sleepQuality: 2, strain: 6, workLife: 4, phq4: 2, restingHr: 75, sources: { ...ARJUN_SOURCES } },
  { date: '2026-12-15', sleepHours: 6.0, sleepQuality: 2, strain: 6, restingHr: 75, sources: { ...ARJUN_SOURCES } },
]

const meeraEntries: DailyEntry[] = [
  ...genHistory(() => NORMAL),
  { date: '2026-12-14', sleepHours: 6.9, sleepQuality: 4, strain: 4, workLife: 4, phq4: 2 },
  { date: '2026-12-15', sleepHours: 6.9, sleepQuality: 4, strain: 4 },
]

export const PERSONAS: Record<PersonaKey, Persona> = {
  priya: { id: 'P-4821', name: 'Priya', team: 'Engineering', heightCm: 158, weightKg: 52, entries: priyaEntries },
  arjun: { id: 'P-4858', name: 'Arjun', team: 'Customer Support', heightCm: 175, weightKg: 72, entries: arjunEntries },
  meera: { id: 'P-4895', name: 'Meera', team: 'Operations', heightCm: 165, weightKg: 58, entries: meeraEntries },
  newuser: { id: 'P-4932', name: 'New user', team: 'Design', heightCm: 170, weightKg: 65, entries: [] },
}

export const PERSONA_KEYS = Object.keys(PERSONAS) as PersonaKey[]

export interface TeamSpec {
  team: string
  size: number
  reporting: number
  watchPlus: number // among generated (non-persona) reporting members
}

export const TEAM_SPECS: TeamSpec[] = [
  { team: 'Engineering', size: 30, reporting: 24, watchPlus: 4 },
  { team: 'Customer Support', size: 28, reporting: 22, watchPlus: 6 },
  { team: 'Sales', size: 20, reporting: 17, watchPlus: 5 },
  { team: 'Operations', size: 26, reporting: 20, watchPlus: 4 },
  { team: 'Finance', size: 18, reporting: 16, watchPlus: 2 },
  { team: 'Design', size: 14, reporting: 11, watchPlus: 0 },
]

export interface CohortMember {
  id: string
  team: string
  state: State
  confidence: Confidence
  reportedThisWeek: boolean
}

const WATCH_CYCLE: State[] = ['WATCH', 'WATCH', 'CONVERGING']
const CONF_CYCLE: Confidence[] = ['High', 'High', 'Medium']

export function buildCohort(): CohortMember[] {
  const personas = Object.values(PERSONAS)
  const out: CohortMember[] = []
  let n = 0
  for (const spec of TEAM_SPECS) {
    const inTeam = personas.filter((p) => p.team === spec.team)
    const reportingPersonas = inTeam.filter((p) => p.id !== PERSONAS.newuser.id).length
    const genCount = spec.size - inTeam.length
    const genReporting = spec.reporting - reportingPersonas
    for (let i = 0; i < genCount; i++) {
      const reporting = i < genReporting
      const state: State = reporting && i < spec.watchPlus ? WATCH_CYCLE[i % 3] : 'STABLE'
      out.push({
        id: `P-${5000 + n * 13}`,
        team: spec.team,
        state,
        confidence: CONF_CYCLE[n % 3],
        reportedThisWeek: reporting,
      })
      n++
    }
  }
  return out
}

export interface SeedFlag {
  participantId: string
  kind: 'BP' | 'PHQ4'
  value: string
  status: 'new' | 'reviewed'
}

const seedCohort = buildCohort()
export const SEED_FLAGS: SeedFlag[] = [
  { participantId: seedCohort.find((m) => m.team === 'Sales')!.id, kind: 'PHQ4', value: '10', status: 'new' },
  { participantId: seedCohort.find((m) => m.team === 'Finance')!.id, kind: 'BP', value: '182/96', status: 'reviewed' },
]

export const SEED_AUDIT_TIME = '2026-12-17 09:00:00'

/** Bump whenever seed data changes so browsers holding an older stored demo reload the seed. */
export const SEED_REVISION = 3

export function buildSeedState(): AppState {
  const map = <T,>(f: (p: Persona) => T) =>
    Object.fromEntries(PERSONA_KEYS.map((k) => [k, f(PERSONAS[k])])) as Record<PersonaKey, T>
  return {
    version: 1,
    seedRevision: SEED_REVISION,
    demoToday: DEMO_TODAY,
    role: null,
    employee: 'priya',
    entries: map((p) => p.entries.map((e) => ({ ...e }))),
    profiles: map((p) => ({ name: p.name, heightCm: p.heightCm, weightKg: p.weightKg })),
    microActions: {},
    flags: SEED_FLAGS.map((f, i) => ({
      id: `seed-${i + 1}`,
      participantId: f.participantId,
      kind: f.kind,
      value: f.value,
      raisedAt: '2026-12-16 10:00:00',
      status: f.status,
      ...(f.kind === 'BP' ? { outcome: 'remeasured-normal' as const } : {}),
    })),
    audit: [{ id: 'seed-audit-1', time: SEED_AUDIT_TIME, user: 'SME-004', action: 'LOGGED IN TO STUDY DASHBOARD' }],
    hrThreshold: 0.25,
    eapContact: DEFAULT_EAP,
    lastReceipt: null,
  }
}
