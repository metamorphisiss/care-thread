import { useSyncExternalStore } from 'react'
import { addDays, type DailyEntry } from './engine'
import { receiptRows } from './engine/insights'
import { buildSeedState, PERSONAS, PERSONA_KEYS, SEED_REVISION, type PersonaKey } from './seed'
import type { AppState, BpOutcome, Role, SafetyFlag, SubmitResult } from './store-types'

export const STORAGE_KEY = 'carethread.v1'

let idCounter = 0
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(idCounter++).toString(36)}`
/** Demo date plus the real time of day, so logs line up with the demo clock. */
const stamp = (s: AppState) => `${s.demoToday} ${new Date().toTimeString().slice(0, 8)}`

function storage(): Storage | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null
  } catch {
    return null
  }
}

export function loadState(): AppState {
  const raw = storage()?.getItem(STORAGE_KEY)
  if (!raw) return buildSeedState()
  try {
    const parsed = JSON.parse(raw) as AppState
    const shapeOk =
      parsed &&
      parsed.version === 1 &&
      parsed.seedRevision === SEED_REVISION &&
      typeof parsed.demoToday === 'string' &&
      PERSONA_KEYS.every((k) => Array.isArray(parsed.entries?.[k]) && parsed.profiles?.[k]) &&
      Array.isArray(parsed.flags) &&
      Array.isArray(parsed.audit)
    if (!shapeOk) return buildSeedState()
    return parsed
  } catch {
    return buildSeedState()
  }
}

export function saveState(s: AppState): void {
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    /* storage full or unavailable: keep in-memory state */
  }
}

const audit = (s: AppState, user: string, action: string): AppState => ({
  ...s,
  audit: [{ id: newId('audit'), time: stamp(s), user, action }, ...s.audit],
})

/* ---------- pure actions (tested) ---------- */

export function applySubmit(s: AppState, key: PersonaKey, entry: DailyEntry, result: SubmitResult): AppState {
  const pid = PERSONAS[key].id
  const list = s.entries[key].filter((e) => e.date !== entry.date)
  let next: AppState = {
    ...s,
    entries: { ...s.entries, [key]: [...list, entry] },
    lastReceipt: {
      persona: key,
      date: entry.date,
      before: result.before,
      after: result.after,
      rows: receiptRows(entry, result.baseline),
    },
  }
  next = audit(next, pid, `CHECK-IN SUBMITTED FOR ${pid}`)
  for (const hit of result.flags) {
    const flag: SafetyFlag = {
      id: newId('flag'),
      participantId: pid,
      kind: hit.kind,
      value: hit.value,
      raisedAt: stamp(next),
      raisedAtMs: Date.now(),
      status: 'new',
      ...(hit.kind === 'BP' ? { outcome: 'pending' as const } : {}),
    }
    next = { ...next, flags: [flag, ...next.flags] }
    next = audit(next, pid, `${hit.kind === 'BP' ? 'BP' : 'PHQ-4'} SAFETY FLAG RAISED FOR ${pid}`)
  }
  return next
}

export function applyResolveBp(s: AppState, flagId: string, outcome: BpOutcome): AppState {
  return { ...s, flags: s.flags.map((f) => (f.id === flagId ? { ...f, outcome } : f)) }
}

export function applyReviewFlag(s: AppState, flagId: string): AppState {
  const flag = s.flags.find((f) => f.id === flagId)
  if (!flag) return s
  const next = { ...s, flags: s.flags.map((f) => (f.id === flagId ? { ...f, status: 'reviewed' as const } : f)) }
  return audit(next, 'SME-004', `MARKED SAFETY FLAG REVIEWED FOR ${flag.participantId}`)
}

export function applyPickMicroAction(s: AppState, key: PersonaKey, actionId: string): AppState {
  return {
    ...s,
    microActions: {
      ...s.microActions,
      [key]: { id: actionId, pickedOn: s.demoToday, reassessOn: addDays(s.demoToday, 7) },
    },
  }
}

export function applyAdvance(s: AppState, days: number): AppState {
  return { ...s, demoToday: addDays(s.demoToday, days), lastReceipt: null }
}

/* ---------- client store + hook ---------- */

const SERVER_STATE = buildSeedState()
let current: AppState | null = null
const listeners = new Set<() => void>()

function get(): AppState {
  if (!current) current = typeof window === 'undefined' ? SERVER_STATE : loadState()
  return current
}

function set(next: AppState) {
  current = next
  saveState(next)
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      current = loadState()
      listeners.forEach((x) => x())
    }
  }
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage)
  }
}

export const actions = {
  setRole: (role: Role) => set({ ...get(), role }),
  setEmployee: (employee: PersonaKey) => set({ ...get(), employee, role: 'employee' }),
  submitCheckIn: (key: PersonaKey, entry: DailyEntry, result: SubmitResult) => set(applySubmit(get(), key, entry, result)),
  resolveBp: (flagId: string, outcome: BpOutcome) => set(applyResolveBp(get(), flagId, outcome)),
  reviewFlag: (flagId: string) => set(applyReviewFlag(get(), flagId)),
  pickMicroAction: (key: PersonaKey, actionId: string) => set(applyPickMicroAction(get(), key, actionId)),
  setHrThreshold: (n: number) => set({ ...get(), hrThreshold: n }),
  setProfile: (key: PersonaKey, profile: { name: string; heightCm: number; weightKg: number }) =>
    set({ ...get(), profiles: { ...get().profiles, [key]: profile } }),
  clearReceipt: () => set({ ...get(), lastReceipt: null }),
  advanceDay: () => set(applyAdvance(get(), 1)),
  advanceWeek: () => set(applyAdvance(get(), 7)),
  resetDemo: () => {
    storage()?.removeItem(STORAGE_KEY)
    set(buildSeedState())
  },
}

export type Actions = typeof actions

export function useAppState(): [AppState, Actions] {
  const state = useSyncExternalStore(subscribe, get, () => SERVER_STATE)
  return [state, actions]
}
