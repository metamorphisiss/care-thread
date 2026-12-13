'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { createPortal } from 'react-dom'
import { addDays, weekStart, type DailyEntry } from '../lib/engine'
import { Icon } from './Icon'

const DAY = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** Consecutive logged days, ending today if logged, otherwise yesterday (today is still open). */
export function streakOf(entries: DailyEntry[], today: string): number {
  const days = new Set(entries.map((e) => e.date))
  let d = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(d)) {
    n++
    d = addDays(d, -1)
  }
  return n
}

/** Seven arcs, one per weekday: filled when logged, dashed for today, faint for days still ahead. */
function WeekRing({ entries, today }: { entries: DailyEntry[]; today: string }) {
  const ws = weekStart(today)
  const logged = new Set(entries.map((e) => e.date))
  const R = 52
  const C = 2 * Math.PI * R
  const seg = C / 7
  const gap = 7
  const count = Array.from({ length: 7 }, (_, i) => addDays(ws, i)).filter((d) => logged.has(d) && d <= today).length
  return (
    <div className="ct-ring7" role="img" aria-label={`${count} of 7 days logged this week`}>
      <svg viewBox="0 0 128 128">
        {Array.from({ length: 7 }, (_, i) => {
          const d = addDays(ws, i)
          const state = logged.has(d) && d <= today ? 'done' : d === today ? 'today' : d < today ? 'missed' : 'ahead'
          return (
            <circle
              key={i}
              cx="64"
              cy="64"
              r={R}
              fill="none"
              className={`ct-ring7-seg is-${state}`}
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={`${seg - gap} ${C - seg + gap}`}
              strokeDashoffset={-i * seg}
              transform="rotate(-90 64 64)"
              style={{ animationDelay: `${i * 90}ms` }}
            />
          )
        })}
      </svg>
      <div className="ct-ring7-mid">
        <strong>{count}</strong>
        <span>of 7</span>
      </div>
      <div className="ct-ring7-days" aria-hidden="true">
        {DAY.map((l, i) => (
          <span key={i} className={addDays(ws, i) === today ? 'on' : ''}>
            {l}
          </span>
        ))}
      </div>
    </div>
  )
}

export function CheckInCard({ entries, today, loggedToday }: { entries: DailyEntry[]; today: string; loggedToday: boolean }) {
  const streak = streakOf(entries, today)
  const ref = useRef<HTMLElement>(null)
  const [showFloat, setShowFloat] = useState(false)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  // the floating button appears once the card itself has scrolled out of view
  useEffect(() => {
    if (loggedToday || !ref.current) return
    const io = new IntersectionObserver(([e]) => setShowFloat(!e.isIntersecting), { threshold: 0 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [loggedToday])

  return (
    <>
      <section ref={ref} className={`ct-today ${loggedToday ? 'ct-today-done' : ''}`} aria-label="Today's check-in">
        <div className="ct-today-top">
          <WeekRing entries={entries} today={today} />
          <div className="ct-today-stats">
            <span className={`ct-streak ${streak >= 3 ? 'is-hot' : ''}`}>
              <Icon label="streak" size={20} />
              {streak === 0 ? 'Start a streak today' : `${streak}-day streak`}
            </span>
            <span className="ct-today-label">{loggedToday ? 'Done for today' : 'Today’s check-in'}</span>
          </div>
        </div>
        {loggedToday ? (
          <>
            <h2>Logged. See you tomorrow.</h2>
            <p>Your week fills one arc at a time. Log tomorrow to keep the streak going.</p>
          </>
        ) : (
          <>
            <h2>How did you sleep last night?</h2>
            <p>About 20 seconds, three questions.</p>
            <Link className="ct-today-btn" href="/check-in">
              <Icon label="today" size={22} />
              Log today
            </Link>
          </>
        )}
      </section>

      {mounted &&
        !loggedToday &&
        createPortal(
        <Link className={`ct-float-checkin ${showFloat ? 'is-on' : ''}`} href="/check-in" aria-hidden={!showFloat} tabIndex={showFloat ? 0 : -1}>
          <span className="ct-float-pulse" aria-hidden="true" />
          <Icon label="today" size={20} />
          Log today
          <span className="ct-float-sub">20 sec</span>
        </Link>,
          document.body,
        )}
    </>
  )
}
