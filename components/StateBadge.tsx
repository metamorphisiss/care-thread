import type { State } from '../lib/engine'
import { STATE_COLOR, STATE_LABEL } from '../lib/format'

export function StateBadge({ state, validWeeks }: { state: State; validWeeks: number }) {
  if (state === 'CALIBRATING') {
    const week = Math.min(validWeeks + 1, 4)
    return (
      <div className="ct-calib" role="status">
        <span className="ct-calib-label">Calibrating · Week {week} of 4</span>
        <span className="ct-calib-track" aria-hidden="true">
          <span className="ct-calib-fill" style={{ width: `${(validWeeks / 4) * 100}%` }} />
        </span>
      </div>
    )
  }
  return (
    <span
      className={`ct-badge ${state === 'CLINICAL_REVIEW' ? 'ct-badge-review' : ''}`}
      style={{ background: STATE_COLOR[state] }}
      role="status"
    >
      {state === 'CLINICAL_REVIEW' && (
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <rect x="1" y="1" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M6 3v6M3 6h6" stroke="currentColor" strokeWidth="2" />
        </svg>
      )}
      {STATE_LABEL[state]}
    </span>
  )
}
