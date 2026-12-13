'use client'
import type { ReactNode } from 'react'
import Threads from './Threads'

/** Page header: role-tinted gradient, animated threads, the page title and one sentence that answers "what's going on". */
export function InsightBand({
  role,
  kicker,
  title,
  insight,
  sub,
  children,
}: {
  role: 'research' | 'hr' | 'you'
  kicker?: string
  title: ReactNode
  insight?: ReactNode
  sub?: ReactNode
  children?: ReactNode
}) {
  return (
    <section className={`ct-band ct-band-${role}`}>
      <div className="ct-band-threads" aria-hidden="true">
        <Threads color={[0.86, 0.86, 1]} amplitude={1.1} distance={0.3} />
      </div>
      {kicker && <span className="ct-band-kicker">{kicker}</span>}
      <h1>{title}</h1>
      {insight && <p className="ct-band-insight">{insight}</p>}
      {sub && <p className="ct-band-sub">{sub}</p>}
      {children && <div className="ct-band-actions">{children}</div>}
    </section>
  )
}
