import { DOMAINS, type Snapshot } from '../lib/engine'
import { DOMAIN_LABEL } from '../lib/format'

/** Shows the 2-of-3 persistence rule per domain: the last three observed weeks, outside or not. */
export function WhyPanel({ snapshot }: { snapshot: Snapshot }) {
  const scored = snapshot.weeks.filter((w) => w.state !== 'CALIBRATING')
  if (!scored.length) return null
  return (
    <section className="ct-why" aria-label="Why this state">
      <span className="eyebrow" style={{ fontSize: 14 }}>
        Why this state
      </span>
      <p className="ct-why-rule">A signal becomes a pattern when it is outside your usual in 2 of the last 3 weeks.</p>
      {DOMAINS.map((d) => {
        const observed = scored.filter((w) => w.D[d] !== undefined).slice(-3)
        if (!observed.length) return null
        const count = observed.filter((w) => w.adverse.includes(d)).length
        return (
          <div className="ct-why-row" key={d}>
            <span className="ct-why-name">{DOMAIN_LABEL[d]}</span>
            <span className="ct-why-marks" aria-label={`${count} of the last ${observed.length} weeks outside your usual`}>
              {observed.map((w) => (
                <span key={w.weekStart} className={`ct-mark ${w.adverse.includes(d) ? 'on' : ''}`} />
              ))}
            </span>
            <span className="ct-why-count">
              {count} of {observed.length}
              {snapshot.persistentDomains.includes(d) ? ' · pattern' : ''}
            </span>
          </div>
        )
      })}
    </section>
  )
}
