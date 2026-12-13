'use client'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Activity01Icon,
  Alert02Icon,
  Analytics01Icon,
  BloodPressureIcon,
  Brain02Icon,
  Calendar03Icon,
  ChartLineData01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  DashboardSquare01Icon,
  DatabaseIcon,
  File01Icon,
  Fire02Icon,
  GridIcon,
  Idea01Icon,
  Moon02Icon,
  Notification01Icon,
  PieChartIcon,
  Pulse01Icon,
  SecurityCheckIcon,
  Shield01Icon,
  SparklesIcon,
  Target02Icon,
  Task01Icon,
  TaskDone01Icon,
  TestTube01Icon,
  UserGroupIcon,
  UserIcon,
  UserMultipleIcon,
  ViewIcon,
  WeightScale01Icon,
} from '@hugeicons/core-free-icons'

export type IconData = typeof Moon02Icon

/** Line icons, never emoji. Matched from a label's words so every tile, panel and card gets one consistently. */
const RULES: Array<[RegExp, IconData]> = [
  [/blood pressure|\bbp\b/i, BloodPressureIcon],
  [/hba1c|lab|document/i, TestTube01Icon],
  [/bmi|weight/i, WeightScale01Icon],
  [/sleep/i, Moon02Icon],
  [/psych|strain|load|mood|phq/i, Brain02Icon],
  [/heart|physio|body/i, Pulse01Icon],
  [/safety|flag|alert|attention|review/i, Alert02Icon],
  [/privacy|can.?t see|hidden/i, Shield01Icon],
  [/participation|reporting|check-in|checked in/i, TaskDone01Icon],
  [/enrolled|participant|everyone|cohort/i, UserMultipleIcon],
  [/team/i, UserGroupIcon],
  [/share|watch or above/i, PieChartIcon],
  [/confidence/i, Target02Icon],
  [/weeks|week|calendar/i, Calendar03Icon],
  [/trend|org share|moving|state mix/i, ChartLineData01Icon],
  [/convergence|converge|map/i, Analytics01Icon],
  [/thread|together|correlation|matrix/i, Idea01Icon],
  [/completeness|missing|quality|data/i, DatabaseIcon],
  [/action/i, Task01Icon],
  [/changed|what changed/i, Notification01Icon],
  [/version|audit|log/i, File01Icon],
  [/usual/i, Activity01Icon],
  [/case|control/i, GridIcon],
  [/streak/i, Fire02Icon],
  [/today/i, Clock01Icon],
  [/discovery|reveal/i, SparklesIcon],
  [/view/i, ViewIcon],
  [/overview/i, DashboardSquare01Icon],
  [/secure|verified/i, SecurityCheckIcon],
  [/done|logged/i, CheckmarkCircle02Icon],
  [/you|your/i, UserIcon],
]

/** Colour by meaning, so icons are not all one hue: good things green, alerts rose, and so on. */
const TONES: Array<[RegExp, Tone]> = [
  [/safety|flag|alert|attention|review|blood pressure|\bbp\b|heart|body|physio/i, 'rose'],
  [/privacy|can.?t see|secure|verified|done|logged|participation|reporting|check-in|checked in|confidence|steady|usual/i, 'green'],
  [/psych|strain|load|mood|phq|weeks|week|calendar|streak|today|discovery|reveal|thread|together|correlation|matrix|convergence|converge|map/i, 'violet'],
  [/completeness|missing|quality|data|version|audit|log|hba1c|lab|document|bmi|weight|case|control|note/i, 'slate'],
]
export type Tone = 'indigo' | 'violet' | 'rose' | 'green' | 'slate'
export function toneFor(label: string): Tone {
  for (const [re, t] of TONES) if (re.test(label)) return t
  return 'indigo'
}

export function iconFor(label: string): IconData | null {
  for (const [re, icon] of RULES) if (re.test(label)) return icon
  return null
}

export function Icon({
  icon,
  label,
  size = 18,
  className = '',
  tone,
}: {
  tone?: Tone
  icon?: IconData | null
  /** used to pick an icon when `icon` is not given */
  label?: string
  size?: number
  className?: string
}) {
  const data = icon === undefined && label ? iconFor(label) : icon
  if (!data) return null
  return (
    <span className={`ct-ic ${className}`} data-tone={tone ?? (label ? toneFor(label) : 'indigo')} aria-hidden="true">
      <HugeiconsIcon icon={data} size={size} strokeWidth={1.8} />
    </span>
  )
}
