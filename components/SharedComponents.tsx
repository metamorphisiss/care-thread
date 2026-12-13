'use client';
import { palette } from "../lib/shared";
import { Icon } from "./Icon";

/** Kept for existing call sites; the new style drops decorative arrows on buttons. */
export function Arrow(_props: { down?: boolean }) {
  return null;
}

export function Status({ value }: { value: string }) {
  return (
    <span className={`status status-${value.toLowerCase()}`}>{value}</span>
  );
}

export function Sparkline({
  values,
  color = palette.clay,
}: {
  values: number[];
  color?: string;
}) {
  const points = values.map((v, i) => `${i * 18},${46 - v * 0.38}`).join(" ");
  return (
    <svg
      className="spark"
      viewBox="0 0 90 50"
      preserveAspectRatio="none"
      aria-label="Score trend"
    >
      <polyline points={points} fill="none" stroke={color} strokeWidth="3" />
    </svg>
  );
}

/** One domain's current weekly value in its own unit, its direction against the usual, and the last 3 weeks. */
export function DomainCard({
  title,
  value,
  unit,
  direction,
  marks,
  source,
}: {
  title: string;
  value: string | null;
  unit: string;
  direction: string;
  marks: boolean[];
  source: string | null;
}) {
  return (
    <article className="domain-card">
      <div className="card-top">
        <span className="ct-card-title">
          <Icon label={title} size={20} className="ct-ic-chip" />
          {title}
        </span>
        {source && <span className="ct-src">{source}</span>}
      </div>
      <div className="score-line">
        <strong>{value ?? "—"}</strong>
        <span>{value ? unit : "no data yet"}</span>
      </div>
      <p className="ct-small" style={{ marginTop: 8 }}>{direction}</p>
      <div className="persistence">
        <span>Last 3 weeks</span>
        <span className="ct-why-marks" aria-label={`${marks.filter(Boolean).length} of ${marks.length} weeks outside your usual`}>
          {marks.map((m, i) => (
            <span key={i} className={`ct-mark ${m ? "on" : ""}`} />
          ))}
        </span>
      </div>
    </article>
  );
}
