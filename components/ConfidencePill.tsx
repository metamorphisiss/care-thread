import type { ConfidenceResult } from '../lib/engine'

/** Confidence band with a tap-to-open breakdown (works on touch, unlike a hover tooltip). */
export function ConfidencePill({ confidence }: { confidence: ConfidenceResult }) {
  const weeks = Math.round(confidence.completeness * 4)
  const areas = Math.round(confidence.coverage * 3)
  return (
    <details className="ct-conf">
      <summary className="confidence">Confidence: {confidence.band}</summary>
      <p className="ct-conf-body">
        {weeks} of 4 weeks valid, {areas} of 3 areas observed. Check in daily to raise this.
      </p>
    </details>
  )
}
