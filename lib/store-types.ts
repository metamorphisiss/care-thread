import type { Baseline, DailyEntry, State } from './engine'
import type { PersonaKey } from './seed'

export type Role = 'employee' | 'hr' | 'researcher' | null
export type BpOutcome = 'pending' | 'urgent' | 'skipped-urgent' | 'remeasured-normal'

export interface SafetyFlag {
  id: string
  participantId: string
  kind: 'BP' | 'PHQ4'
  value: string
  raisedAt: string
  /** Real wall-clock arrival time, used only to highlight newly arrived flags. Absent on seeded flags. */
  raisedAtMs?: number
  status: 'new' | 'reviewed'
  outcome?: BpOutcome
}

export interface ReceiptRecord {
  persona: PersonaKey
  date: string
  before: State
  after: State
  rows: string[]
}

export interface AuditRow {
  id: string
  time: string
  user: string
  action: string
}

export interface MicroAction {
  id: string
  pickedOn: string
  reassessOn: string
}

export interface AppState {
  version: 1
  seedRevision: number
  demoToday: string
  role: Role
  employee: PersonaKey
  entries: Record<PersonaKey, DailyEntry[]>
  profiles: Record<PersonaKey, { name: string; heightCm: number; weightKg: number }>
  microActions: Partial<Record<PersonaKey, MicroAction>>
  flags: SafetyFlag[]
  audit: AuditRow[]
  hrThreshold: number
  eapContact: string
  lastReceipt: ReceiptRecord | null
}

export interface SubmitResult {
  before: State
  after: State
  flags: Array<{ kind: 'BP' | 'PHQ4'; value: string }>
  baseline: Baseline | null
}

export const DEFAULT_EAP = "Your employer's EAP: 1800-000-0000 (placeholder)"
