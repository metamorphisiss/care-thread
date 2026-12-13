'use client'
import { useEffect, useMemo, useState } from 'react'
import { Icon } from '../../components/Icon'
import AnimatedContent from '../../components/rb/AnimatedContent'
import type { ChartConfiguration } from 'chart.js'
import { AppNav } from '../../components/AppNav'
import { InsightBand } from '../../components/InsightBand'
import { KpiTile, Panel } from '../../components/Charts'
import { ChartJs, NIGHT_TEXT } from '../../components/charts/ChartJs'
import { computeHrHub, hrMembers } from '../../lib/hr'
import {
  WEEKS,
  activityFeed,
  cohortHistory,
  orgAttentionSeries,
  participationSeries,
  teamSeries,
  toHrSeriesMembers,
} from '../../lib/analytics'
import { TEAM_ACTIONS } from '../../lib/hrActions'
import { TEAM_SPECS } from '../../lib/seed'
import { fmtDate, fmtShort } from '../../lib/format'
import { useAppState } from '../../lib/store'

const TOTAL = TEAM_SPECS.reduce((a, t) => a + t.size, 0)

/** Last 8 weeks of the org share, with the threshold drawn as a dashed line. */
function Spark({ values, threshold }: { values: number[]; threshold: number }) {
  const W = 220
  const H = 64
  const max = Math.max(threshold * 1.4, ...values)
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * (W - 8) + 4
  const y = (v: number) => H - 6 - (v / max) * (H - 12)
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
  return (
    <svg className="ct-kpi-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={`${d} L${x(values.length - 1)} ${H} L${x(0)} ${H} Z`} fill="url(#ctSparkFill)" />
      <defs>
        <linearGradient id="ctSparkFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6B4FD8" stopOpacity=".28" />
          <stop offset="1" stopColor="#6B4FD8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={W} y1={y(threshold)} y2={y(threshold)} stroke="#E0508A" strokeDasharray="5 5" strokeWidth="1.5" />
      <path className="ct-kpi-spark-line" d={d} fill="none" stroke="#5B45C9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="5" fill="#5B45C9" stroke="#fff" strokeWidth="2" />
    </svg>
  )
}

export default function HrHub() {
  const [state, actions] = useAppState()
  const threshold = state.hrThreshold
  const pctLabel = `${Math.round(threshold * 100)}%`

  // HR inputs: entries and the demo date only. Flags, names and values never enter these calculations.
  const hub = useMemo(
    () => computeHrHub(hrMembers(state), { threshold, minReporting: 15 }),
    [state.entries, state.demoToday, threshold], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const series = useMemo(() => {
    const h = cohortHistory({ entries: state.entries, demoToday: state.demoToday })
    const members = toHrSeriesMembers(h)
    return {
      weekStarts: h[0].weeks.map((w) => w.weekStart),
      org: orgAttentionSeries(members),
      participation: participationSeries(members),
      teams: TEAM_SPECS.map((t) => ({ team: t.team, series: teamSeries(members, t.team) })),
    }
  }, [state.entries, state.demoToday])

  const [updated, setUpdated] = useState('')
  useEffect(() => setUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })), [])

  const last = WEEKS - 1
  const half = WEEKS / 2
  const teamsNow = series.teams.filter((t) => t.series[last] !== null && t.series[last]! >= threshold)
  const teamsPrev = series.teams.filter((t) => t.series[last - 1] !== null && t.series[last - 1]! >= threshold).length
  const orgNow = series.org[last] ?? 0
  const orgPrev = series.org[last - 1] ?? 0
  const orgDelta = Math.round((orgNow - orgPrev) * 100)
  const part = series.participation[last]
  let steadyWeeks = 0
  for (let i = last - 1; i >= 0 && series.org[i] !== null && series.org[i]! < threshold; i--) steadyWeeks++
  const feed = [
    ...activityFeed(series.teams, threshold),
    ...series.teams
      .filter((t) => t.series[last] !== null && t.series[last - 1] !== null && t.series[last]! >= threshold && t.series[last - 1]! >= threshold)
      .map((t) => `${t.team} stays at or above ${pctLabel} for a second week.`),
    ...series.teams
      .filter((t) => t.series[last] !== null && t.series[last - 1] !== null && t.series[last]! < threshold && t.series[last - 1]! < threshold)
      .map((t) => `${t.team} stays steady.`),
  ]
  const pinned = TEAM_ACTIONS.filter((a) => a.startedWeeksAgo !== undefined)

  const trendConfig = useMemo<ChartConfiguration>(() => {
    const labels = series.weekStarts.slice(half).map((w) => fmtShort(w))
    const pct = (v: number | null) => (v === null ? null : Math.round(v * 1000) / 10)
    return {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'Last 8 weeks', data: series.org.slice(half).map(pct), borderColor: '#9EA6FF', backgroundColor: 'rgba(158,166,255,.18)', fill: true, borderWidth: 3, tension: 0.4, pointRadius: 3, pointBackgroundColor: '#9EA6FF' },
          { label: 'The 8 before', data: series.org.slice(0, half).map(pct), borderColor: 'rgba(195,198,243,.6)', borderDash: [6, 5], borderWidth: 2, tension: 0.4, pointRadius: 0 },
          { label: `${pctLabel} threshold`, data: labels.map(() => threshold * 100), borderColor: '#F3A6C8', borderDash: [4, 4], borderWidth: 1.5, pointRadius: 0 },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { color: NIGHT_TEXT, boxWidth: 10, boxHeight: 10, usePointStyle: true } },
          tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${c.parsed.y}%` } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: NIGHT_TEXT, maxRotation: 0 } },
          y: { min: 0, grid: { color: 'rgba(255,255,255,.08)' }, ticks: { color: NIGHT_TEXT, callback: (v) => `${v}%` }, border: { display: false } },
        },
      },
    }
  }, [series, half, threshold, pctLabel])

  const ringConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'doughnut',
      data: { datasets: [{ data: [part, 1 - part], backgroundColor: ['#5560DE', '#E4E6FB'], borderWidth: 0, borderRadius: 20 }] },
      options: { cutout: '78%', plugins: { legend: { display: false }, tooltip: { enabled: false } } },
    }),
    [part],
  )

  return (
    <main className="app-shell">
      <AppNav role="hr" />
      <div className="app-content">
        <div className="ct-dash">
          <InsightBand
            role="hr"
            kicker={`Team overview, updated ${updated || 'just now'}`}
            title="Teams, not people"
            insight={
              teamsNow.length
                ? `${teamsNow.map((t) => t.team).join(' and ')} ${teamsNow.length === 1 ? 'is' : 'are'} at or above ${pctLabel} this week. The rest of the org is steady.`
                : `No team is at or above ${pctLabel} this week.`
            }
          >
            <label className="ct-band-select">
              <span>Needs attention at</span>
              <select value={Math.round(threshold * 100)} onChange={(e) => actions.setHrThreshold(Number(e.target.value) / 100)}>
                {[20, 25, 30, 35].map((p) => (
                  <option key={p} value={p}>
                    {p}% or more
                  </option>
                ))}
              </select>
            </label>
          </InsightBand>

          <AnimatedContent className="ct-kpis" distance={40} stagger={0.09} duration={0.8} tilt={5} blur={6}>
            <KpiTile label="Check-in participation this week" value={`${Math.round(part * TOTAL)} of ${TOTAL}`} tint="mint">
              <div className="ct-ring-row">
                <div className="ct-ring">
                  <ChartJs label="Participation" height={110} config={ringConfig} />
                  <span className="ct-ring-num">{Math.round(part * 100)}%</span>
                </div>
                <p className="ct-small">checked in at least once this week</p>
              </div>
            </KpiTile>
            <KpiTile
              label="Teams needing attention"
              value={String(teamsNow.length)}
              tint="sand"
              delta={{ text: `${teamsNow.length - teamsPrev >= 0 ? '+' : ''}${teamsNow.length - teamsPrev} vs last week`, tone: teamsNow.length > teamsPrev ? 'bad' : 'good' }}
            >
              <ul className="ct-kpi-chips">
                {series.teams.map((t) => {
                  const v = t.series[last]
                  const cls = v === null ? 'is-hidden' : v >= threshold ? 'is-over' : ''
                  return (
                    <li key={t.team} className={cls} title={v === null ? `${t.team}: hidden for privacy` : `${t.team}: ${Math.round(v * 100)}%`}>
                      {t.team}
                    </li>
                  )
                })}
              </ul>
            </KpiTile>
            <KpiTile
              label="Org share in Watch or above"
              value={`${Math.round(orgNow * 100)}%`}
              tint="lilac"
              delta={{ text: orgDelta === 0 ? 'same as last week' : `${orgDelta > 0 ? '+' : ''}${orgDelta} pts vs last week`, tone: orgDelta > 0 ? 'bad' : orgDelta < 0 ? 'good' : 'neutral' }}
            >
              <Spark values={series.org.slice(-8).map((v) => v ?? 0)} threshold={threshold} />
            </KpiTile>
            <KpiTile label={`Weeks the org stayed under ${pctLabel}`} value={String(steadyWeeks)} tint="rose" delta={{ text: 'before this week', tone: 'neutral' }}>
              <div className="ct-kpi-weeks" aria-label="Last 16 weeks, filled where the org stayed under the threshold">
                {series.org.map((v, i) => (
                  <span key={i} className={v !== null && v < threshold ? 'on' : ''} style={{ animationDelay: `${i * 40}ms` }} />
                ))}
              </div>
            </KpiTile>
          </AnimatedContent>

          {/* one ranked view of every team: status, share against the threshold, and who is reporting */}
          <Panel title="Teams this week" sub={`Share of reporting members in Watch or above. The line marks ${pctLabel}.`}>
            <div className="ct-teams" role="table" aria-label="Teams this week">
              <div className="ct-teams-row ct-teams-headrow" role="row">
                <span role="columnheader">Team</span>
                <span role="columnheader">Status</span>
                <span role="columnheader">Share in Watch or above</span>
                <span role="columnheader">Reporting</span>
              </div>
              {[...hub.teams]
                .map((t) => ({ ...t, share: series.teams.find((x) => x.team === t.team)?.series[last] ?? null }))
                .sort((a, b) => (b.share ?? -1) - (a.share ?? -1))
                .map((t) => (
                  <div key={t.team} className={`ct-teams-row ct-team-${t.status}`} role="row">
                    <strong role="cell">{t.team}</strong>
                    <span role="cell">
                      <span className={`ct-team-pill ct-pill-${t.status}`}>
                        {t.status === 'hidden' ? 'Hidden' : t.status === 'steady' ? 'Steady' : 'Needs attention'}
                      </span>
                    </span>
                    <span role="cell" className="ct-share">
                      {t.status === 'hidden' || t.share === null ? (
                        <span className="ct-small">Fewer than 15 reporting, so nothing is shown</span>
                      ) : (
                        <>
                          <span className="ct-share-track">
                            <span
                              className={`ct-share-fill ${t.share >= threshold ? 'is-over' : ''}`}
                              style={{ width: `${Math.min(100, (t.share / 0.5) * 100)}%` }}
                            />
                            <span className="ct-share-mark" style={{ left: `${(threshold / 0.5) * 100}%` }} aria-hidden="true" />
                          </span>
                          <b>{Math.round(t.share * 100)}%</b>
                        </>
                      )}
                    </span>
                    <span role="cell" className="ct-small">
                      {t.status === 'hidden' ? '—' : `${t.reporting} people`}
                    </span>
                  </div>
                ))}
            </div>
          </Panel>

          <div className="ct-grid-2">
            <Panel
              title="Org share in Watch or above"
              sub="Last 8 weeks against the 8 before. Visible teams only, so hidden teams can't be worked out by subtraction."
              className="ct-span-2 ct-dark"
            >
              <ChartJs label="Org share in Watch or above, last 8 weeks against the 8 before" config={trendConfig} />
              <p className="ct-chart-tip">
                Actions started:{' '}
                {pinned.map((a) => `${a.team}, ${a.startedWeeksAgo} week${a.startedWeeksAgo === 1 ? '' : 's'} ago`).join('; ')}.
              </p>
            </Panel>
            <Panel title="What changed" sub="Since last week, team level only.">
              <ul className="ct-tasks">
                {feed.map((f) => (
                  <li key={f}>
                    <span className={`ct-dot ${f.includes('crossed') || f.includes('at or above') ? 'ct-dot-amber' : f.includes('hidden') || f.includes('privacy') ? 'ct-dot-grey' : 'ct-dot-green'}`} />
                    <div>
                      <strong>{f}</strong>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <section aria-label="Team actions">
            <h2 className="ct-emp-h ct-hr-h ct-ic-title">
              <Icon label="action" size={24} className="ct-ic-chip" />
              Team actions
            </h2>
            <AnimatedContent className="ct-actions-row" distance={40} stagger={0.09} duration={0.8} tilt={5} blur={6}>
              {TEAM_ACTIONS.map((a) => (
                <article key={a.title} className={`ct-action ct-action-${a.status === 'Done' ? 'done' : a.status === 'In progress' ? 'doing' : 'planned'}`}>
                  <span className="ct-action-status">
                    <Icon label={a.status === 'Done' ? 'done' : a.status === 'In progress' ? 'clock today' : 'calendar'} size={16} />
                    {a.status}
                  </span>
                  <h3>{a.title}</h3>
                  <p className="ct-small">
                    {a.team}, {a.owner}. Due {fmtDate(a.due)}.
                  </p>
                </article>
              ))}
            </AnimatedContent>
          </section>

          <section className="ct-hr-privacy">
            <strong className="ct-ic-title">
              <Icon label="privacy" size={18} />
              What HR can and can&apos;t see
            </strong>
            <span>Team status, trends, participation and actions.</span>
            <span>Never names, anyone&apos;s answers, health values or safety alerts.</span>
            <span>Teams under 15 reporting are hidden and left out of the org line.</span>
          </section>
        </div>
      </div>
    </main>
  )
}
