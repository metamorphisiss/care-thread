'use client'
import { useState } from 'react'
import { addDays, dayRead, weekStart, type Baseline, type DailyEntry } from '../lib/engine'
import { fullDayName } from '../lib/format'
import { DayIcon } from './DayIcon'
import { HugeiconsIcon } from '@hugeicons/react'
import { Calendar03Icon, PlusSignIcon, SleepingIcon } from '@hugeicons/core-free-icons'

const KEY = [
  ['inRhythm', 'In rhythm'],
  ['outOfStep', 'One signal off'],
  ['scattered', 'Both off'],
  ['miss', 'Rest day'],
] as const

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function describe(e: DailyEntry, baseline: Baseline | null): string {
  const r = dayRead(e, baseline)
  const what = r.learning
    ? 'learning your usual'
    : r.outside.length === 0
      ? 'within your usual'
      : r.outside.length === 2
        ? 'sleep and strain outside your usual'
        : r.outside[0] === 'sleepHours'
          ? 'sleep outside your usual'
          : 'strain outside your usual'
  return `${fullDayName(e.date)}: sleep ${e.sleepHours} h, strain ${e.strain}, ${what}`
}

export function WeekStrip({ entries, baseline, today }: { entries: DailyEntry[]; baseline: Baseline | null; today: string }) {
  const monday = weekStart(today)
  const days = LETTERS.map((_, i) => addDays(monday, i))
  const byDate = new Map(entries.map((e) => [e.date, e]))
  const [caption, setCaption] = useState('Tap a day to see how it compared to your usual.')

  return (
    <div className="ct-week">
      <div className="ct-week-grid">
        {days.map((iso, i) => {
          const e = byDate.get(iso)
          let tile: React.ReactNode
          let text: string
          let cls = 'ct-tile'
          if (e) {
            const r = dayRead(e, baseline)
            text = describe(e, baseline)
            cls += ` ct-tile-${r.icon}`
            tile = <DayIcon name={r.icon} label={text} />
          } else if (iso === today) {
            cls += ' ct-tile-today'
            text = `${fullDayName(iso)}: today, not logged yet`
            tile = (
              <span className="ct-tile-plus" aria-hidden="true">
                <HugeiconsIcon icon={PlusSignIcon} size={26} strokeWidth={2.4} />
              </span>
            )
          } else if (iso < today) {
            cls += ' ct-tile-miss'
            text = `${fullDayName(iso)}: no log. That's fine, rest days happen.`
            tile = (
              <span className="ct-tile-ic" aria-hidden="true">
                <HugeiconsIcon icon={SleepingIcon} size={30} strokeWidth={1.8} />
              </span>
            )
          } else {
            cls += ' ct-tile-future'
            text = `${fullDayName(iso)}: hasn't happened yet`
            tile = (
              <span className="ct-tile-ic" aria-hidden="true">
                <HugeiconsIcon icon={Calendar03Icon} size={24} strokeWidth={1.6} />
              </span>
            )
          }
          return (
            <button
              type="button"
              key={iso}
              className="ct-day"
              aria-label={text}
              onMouseEnter={() => setCaption(text)}
              onFocus={() => setCaption(text)}
              onClick={() => setCaption(text)}
            >
              <span className="ct-day-letter">
                <span className="ct-day-full">{NAMES[i]}</span>
                <span className="ct-day-short" aria-hidden="true">{LETTERS[i]}</span>
              </span>
              <span className={cls}>{tile}</span>
            </button>
          )
        })}
      </div>
      <ul className="ct-week-key" aria-label="Key">
        {KEY.map(([k, label]) => (
          <li key={k} className={`ct-key-${k}`}>
            <i aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
      <p className="ct-week-caption" aria-live="polite">
        {caption}
      </p>
    </div>
  )
}
