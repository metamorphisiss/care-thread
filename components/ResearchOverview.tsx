'use client'
import { useMemo, useState } from 'react'
import { Icon } from './Icon'
import AnimatedContent from './rb/AnimatedContent'
import Link from 'next/link'
import type { ChartConfiguration } from 'chart.js'
import type { Data, Layout } from 'plotly.js-dist-min'
import {
  WEEKS,
  cohortHistory,
  completenessGrid,
  convergencePoints,
  dailyVolume,
  domainLinks,
  domainTrend,
  stateMix,
} from '../lib/analytics'
import { computeSnapshot, type State } from '../lib/engine'
import { buildCohort, PERSONA_KEYS } from '../lib/seed'
import { fmtShort, STATE_COLOR, STATE_LABEL } from '../lib/format'
import type { AppState } from '../lib/store-types'
import { KpiTile, Panel, Toggle, Waffle, Legend } from './Charts'
import { InsightBand } from './InsightBand'
import { ChartJs, NIGHT_TEXT } from './charts/ChartJs'
import { PlotlyChart } from './charts/PlotlyChart'

const DOMAIN = { S: '#9EA6FF', P: '#C9A2FF', H: '#F7A8CB' } // bright versions, for the dark panel
const DOMAIN_LIGHT = { S: '#3D47C4', P: '#9B5DE5', H: '#D0558F' }
const MIX: State[] = ['STABLE', 'WATCH', 'CONVERGING', 'CLINICAL_REVIEW', 'CALIBRATING']

const spark = (values: number[], color: string): ChartConfiguration => ({
  type: 'line',
  data: { labels: values.map((_, i) => i), datasets: [{ data: values, borderColor: color, backgroundColor: `${color}22`, fill: true, tension: 0.4, pointRadius: 0, borderWidth: 2 }] },
  options: { plugins: { legend: { display: false }, tooltip: { enabled: false } }, scales: { x: { display: false }, y: { display: false } } },
})

export function ResearchOverview({ state }: { state: AppState }) {
  const hist = useMemo(() => cohortHistory(state), [state.entries, state.demoToday]) // eslint-disable-line react-hooks/exhaustive-deps
  const [view, setView] = useState<'mix' | 'signals'>('mix')
  const [picked, setPicked] = useState<string | null>(null)
  const last = WEEKS - 1
  const todayIdx = (new Date(state.demoToday + 'T00:00:00Z').getUTCDay() + 6) % 7
  const labels = hist[0].weeks.map((w) => fmtShort(w.weekStart))

  const mix = useMemo(() => stateMix(hist), [hist])
  const trend = useMemo(() => domainTrend(hist), [hist])
  const share = (i: number) => {
    const c = mix[i]
    const t = Object.values(c).reduce((a, b) => a + b, 0)
    return (c.WATCH + c.CONVERGING + c.CLINICAL_REVIEW) / t
  }
  const reportedBy = (i: number) => hist.filter((m) => m.weeks[i].days.slice(0, todayIdx + 1).some(Boolean)).length
  const repNow = reportedBy(last)
  const repPrev = reportedBy(last - 1)
  const openFlags = state.flags.filter((f) => f.status === 'new')
  const loggedSoFar = hist.reduce((a, m) => a + m.weeks[last].days.slice(0, todayIdx + 1).filter(Boolean).length, 0)
  const completeness = loggedSoFar / (hist.length * (todayIdx + 1))
  const sharePct = Math.round(share(last) * 100)
  const shareDelta = Math.round((share(last) - share(last - 1)) * 100)
  const highConf = useMemo(() => {
    const bands = [
      ...PERSONA_KEYS.map((k) => computeSnapshot(state.entries[k], state.demoToday).confidence.band),
      ...buildCohort().map((m) => m.confidence),
    ]
    return Math.round((bands.filter((b) => b === 'High').length / bands.length) * 100)
  }, [state.entries, state.demoToday])
  const person = picked ? hist.find((m) => m.id === picked) : null

  const heroConfig = useMemo<ChartConfiguration>(() => {
    const grid = { color: 'rgba(255,255,255,.08)' }
    const ticks = { color: NIGHT_TEXT, maxTicksLimit: 8, maxRotation: 0 }
    if (view === 'mix')
      return {
        type: 'bar',
        data: {
          labels,
          datasets: MIX.filter((s) => s !== 'CLINICAL_REVIEW' || mix.some((m) => m[s] > 0)).map((s) => ({
            label: STATE_LABEL[s],
            data: mix.map((m) => m[s]),
            backgroundColor: STATE_COLOR[s],
            borderRadius: 6,
            borderSkipped: false,
            barPercentage: 0.72,
          })),
        },
        options: {
          plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
          scales: { x: { stacked: true, grid: { display: false }, ticks }, y: { stacked: true, grid, ticks: { color: NIGHT_TEXT }, border: { display: false } } },
        },
      }
    return {
      type: 'line',
      data: {
        labels,
        datasets: (['S', 'P', 'H'] as const).map((d) => ({
          label: { S: 'Sleep', P: 'Psych load', H: 'Physio' }[d],
          data: trend.map((t) => +t[d].toFixed(2)),
          borderColor: DOMAIN[d],
          backgroundColor: DOMAIN[d],
          borderWidth: 3,
          tension: 0.4,
          pointRadius: 0,
          pointHoverRadius: 6,
        })),
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks },
          y: { grid, ticks: { color: NIGHT_TEXT }, border: { display: false }, title: { display: true, text: 'Deviation from usual', color: NIGHT_TEXT } },
        },
      },
    }
  }, [view, labels, mix, trend])

  const network = useMemo<Data[]>(() => {
    const pos = { S: [0.15, 0.2], P: [0.85, 0.2], H: [0.5, 0.88] } as const
    const name = { S: 'Sleep', P: 'Psych load', H: 'Physio' }
    const links = domainLinks(hist)
    return [
      ...links.map(
        (l): Data => ({
          x: [pos[l.a][0], pos[l.b][0]],
          y: [pos[l.a][1], pos[l.b][1]],
          mode: 'lines',
          type: 'scatter',
          line: { color: `rgba(61,71,196,${0.2 + Math.abs(l.r) * 0.7})`, width: 2 + Math.abs(l.r) * 16 },
          hoverinfo: 'text',
          text: `${name[l.a]} and ${name[l.b]}: r = ${l.r.toFixed(2)}`,
          showlegend: false,
        }),
      ),
      {
        x: Object.values(pos).map((p) => p[0]),
        y: Object.values(pos).map((p) => p[1]),
        mode: 'text+markers',
        type: 'scatter',
        text: Object.values(name),
        textposition: ['bottom center', 'bottom center', 'top center'],
        marker: { size: 46, color: [DOMAIN_LIGHT.S, DOMAIN_LIGHT.P, DOMAIN_LIGHT.H], line: { color: '#fff', width: 4 } },
        textfont: { size: 14, color: '#1E2724' },
        hoverinfo: 'skip',
        showlegend: false,
      },
    ]
  }, [hist])
  const networkLayout = useMemo<Partial<Layout>>(() => {
    const pos = { S: [0.15, 0.2], P: [0.85, 0.2], H: [0.5, 0.88] } as const
    return {
      margin: { l: 10, r: 10, t: 10, b: 10 },
      xaxis: { visible: false, range: [-0.05, 1.05] },
      yaxis: { visible: false, range: [-0.15, 1.1] },
      annotations: domainLinks(hist).map((l) => ({
        x: (pos[l.a][0] + pos[l.b][0]) / 2,
        y: (pos[l.a][1] + pos[l.b][1]) / 2,
        text: `<b>${l.r.toFixed(2)}</b>`,
        showarrow: false,
        bgcolor: '#fff',
        bordercolor: 'rgba(30,39,36,.15)',
        borderpad: 5,
        font: { color: '#1E2724' },
      })),
    }
  }, [hist])

  const scatter = useMemo<Data[]>(() => {
    const pts = convergencePoints(hist)
    return (['STABLE', 'WATCH', 'CONVERGING', 'CLINICAL_REVIEW', 'CALIBRATING'] as State[])
      .map((s) => pts.filter((p) => p.state === s))
      .filter((g) => g.length)
      .map(
        (g): Data => ({
          x: g.map((p) => p.x),
          y: g.map((p) => p.y),
          customdata: g.map((p) => p.id),
          mode: 'markers',
          type: 'scatter',
          name: STATE_LABEL[g[0].state],
          marker: { color: STATE_COLOR[g[0].state], size: g[0].state === 'STABLE' ? 8 : 11, opacity: 0.85, line: { color: '#fff', width: 1.5 } },
          hovertemplate: '%{customdata}<br>sleep %{x:.1f}, psych %{y:.1f}<extra></extra>',
        }),
      )
  }, [hist])
  const scatterLayout = useMemo<Partial<Layout>>(
    () => ({
      showlegend: false,
      xaxis: { title: { text: 'Sleep deviation' }, zerolinecolor: 'rgba(30,39,36,.2)', gridcolor: 'rgba(30,39,36,.05)', range: [-1, 3] },
      yaxis: { title: { text: 'Psych load deviation' }, zerolinecolor: 'rgba(30,39,36,.2)', gridcolor: 'rgba(30,39,36,.05)', range: [-1, 3] },
      shapes: [{ type: 'rect' as const, x0: 1, x1: 3, y0: 1, y1: 3, fillcolor: 'rgba(220,38,38,.07)', line: { width: 0 }, layer: 'below' as const }],
      annotations: [{ x: 2.95, y: 2.9, text: 'Both outside usual', showarrow: false, xanchor: 'right' as const, font: { color: '#B01D57', size: 12 } }],
    }),
    [],
  )

  const heat = useMemo<Data[]>(() => {
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    const grid = completenessGrid(hist)
    return [
      {
        type: 'heatmap',
        z: grid.map((row, r) => row.map((v, d) => (r === grid.length - 1 && d > todayIdx ? null : Math.round(v * 100)))),
        x: days,
        y: hist[0].weeks.slice(WEEKS - 8).map((w) => fmtShort(w.weekStart)),
        colorscale: [
          [0, '#EEF0FB'],
          [1, '#3D47C4'],
        ],
        xgap: 4,
        ygap: 4,
        showscale: false,
        hovertemplate: '%{y}, %{x}: %{z}% logged<extra></extra>',
      } as Data,
    ]
  }, [hist, todayIdx])

  const volume = useMemo<{ data: Data[]; layout: Partial<Layout> }>(() => {
    const v = dailyVolume(hist).filter((d) => d.date <= state.demoToday)
    const low = v.map((d, i) => ({ ...d, i })).sort((a, b) => a.count - b.count).slice(0, 2)
    return {
      data: [
        {
          x: v.map((d) => d.date),
          y: v.map((d) => d.count),
          type: 'scatter',
          mode: 'lines',
          line: { color: '#3D47C4', width: 3, shape: 'spline', smoothing: 0.6 },
          fill: 'tozeroy',
          fillcolor: 'rgba(61,71,196,.12)',
          hovertemplate: '%{x|%a %d %b}: %{y} check-ins<extra></extra>',
        },
      ],
      layout: {
        yaxis: { gridcolor: 'rgba(30,39,36,.06)', rangemode: 'tozero' },
        xaxis: { showgrid: false, tickformat: '%d %b' },
        annotations: low.map((p) => ({ x: p.date, y: p.count, text: `<b>${p.count}</b>`, showarrow: true, arrowhead: 0, ay: -30, ax: 0, bgcolor: '#1E2724', font: { color: '#fff' }, borderpad: 4 })),
      },
    }
  }, [hist, state.demoToday])

  const ringConfig = useMemo<ChartConfiguration>(
    () => ({
      type: 'doughnut',
      data: { datasets: [{ data: [completeness, 1 - completeness], backgroundColor: ['#3D47C4', '#E7EAF6'], borderWidth: 0, borderRadius: 20 }] },
      options: { cutout: '78%', plugins: { legend: { display: false }, tooltip: { enabled: false } } },
    }),
    [completeness],
  )

  const drawerConfig = useMemo<ChartConfiguration | null>(
    () =>
      person
        ? {
            type: 'line',
            data: {
              labels,
              datasets: (['S', 'P', 'H'] as const).map((d) => ({
                label: { S: 'Sleep', P: 'Psych load', H: 'Physio' }[d],
                data: person.weeks.map((w) => (typeof w.z[d] === 'number' ? +w.z[d]!.toFixed(2) : null)),
                borderColor: DOMAIN_LIGHT[d],
                borderWidth: 2.5,
                tension: 0.4,
                pointRadius: 0,
                spanGaps: true,
              })),
            },
            options: {
              interaction: { mode: 'index', intersect: false },
              plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, boxHeight: 10 } } },
              scales: { x: { grid: { display: false }, ticks: { maxTicksLimit: 5, maxRotation: 0 } }, y: { grid: { color: 'rgba(30,39,36,.06)' }, border: { display: false } } },
            },
          }
        : null,
    [person, labels],
  )

  return (
    <div className="ct-dash">
      <InsightBand
        role="research"
        kicker="Research overview"
        title="How the cohort is moving"
        insight={`${sharePct}% of participants are in Watch or above, ${shareDelta === 0 ? 'the same as last week' : `${shareDelta > 0 ? 'up' : 'down'} ${Math.abs(shareDelta)} point${Math.abs(shareDelta) === 1 ? '' : 's'} on last week`}. ${
          openFlags.length ? `${openFlags.length} safety flag${openFlags.length === 1 ? '' : 's'} need${openFlags.length === 1 ? 's' : ''} review.` : 'No safety flags are open.'
        }`}
        sub={`${hist.length} participants at Northwind Labs. Pseudonymised IDs only, synthetic demo data.`}
      />

      {openFlags.length > 0 && (
        <section className="ct-alert" aria-label="Safety flags needing review">
          <span className="ct-alert-icon">
            <Icon label="alert" size={22} />
          </span>
          <div className="ct-alert-text">
            <strong>
              {openFlags.length} safety flag{openFlags.length === 1 ? '' : 's'} need{openFlags.length === 1 ? 's' : ''} review
            </strong>
            <span>
              {openFlags
                .slice(0, 3)
                .map((f) => `${f.participantId}, ${f.kind === 'BP' ? 'blood pressure' : 'PHQ-4'} ${f.value}`)
                .join('; ')}
            </span>
          </div>
          <Link className="ct-alert-btn" href="/office-dashboard#safety">
            Review now
          </Link>
        </section>
      )}

      <AnimatedContent className="ct-kpis" distance={40} stagger={0.09} duration={0.8} tilt={5} blur={6}>
        <KpiTile
          label="Reporting this week so far"
          value={String(repNow)}
          tint="lilac"
          delta={{ text: `${repNow - repPrev >= 0 ? '+' : ''}${repNow - repPrev} vs same day last week`, tone: repNow >= repPrev ? 'good' : 'bad' }}
        >
          <ChartJs label="Reporting trend" height={44} config={spark(hist[0].weeks.map((_, i) => reportedBy(i)).slice(-8), '#3D47C4')} />
        </KpiTile>
        <KpiTile label="In Watch or above" value={`${sharePct}%`} tint="sand" delta={{ text: `${shareDelta >= 0 ? '+' : ''}${shareDelta} pts`, tone: shareDelta > 0 ? 'bad' : 'good' }}>
          <ChartJs label="Watch or above trend" height={44} config={spark(mix.map((_, i) => Math.round(share(i) * 100)).slice(-8), '#A061DB')} />
        </KpiTile>
        <KpiTile label="Open safety flags" value={String(openFlags.length)} tint="rose" delta={{ text: openFlags.length ? 'Needs review' : 'All clear', tone: openFlags.length ? 'bad' : 'good' }}>
          <Link className="text-button" href="/office-dashboard#safety">
            Open the queue
          </Link>
        </KpiTile>
        <KpiTile label="High confidence" value={`${highConf}%`} tint="mint" delta={{ text: 'of participants', tone: 'neutral' }} />
      </AnimatedContent>

      <h2 className="ct-dash-h">Where the cohort stands</h2>
      <div className="ct-grid-2">
        <Panel
          title={view === 'mix' ? 'Cohort state mix' : 'Signals moving together'}
          sub={view === 'mix' ? 'Everyone, every week, by state. Last 16 weeks.' : 'Average deviation from each person’s usual. Above zero is worse than usual.'}
          right={<Toggle value={view} onChange={setView} options={[['mix', 'State mix'], ['signals', 'Signals']]} />}
          className="ct-span-2 ct-dark"
        >
          <ChartJs label={view === 'mix' ? 'Cohort state mix per week' : 'Average deviation per area per week'} config={heroConfig} />
          <Legend
            items={
              view === 'mix'
                ? (['STABLE', 'WATCH', 'CONVERGING', 'CALIBRATING'] as State[]).map((s) => [STATE_LABEL[s], STATE_COLOR[s]])
                : [
                    ['Sleep', DOMAIN.S],
                    ['Psych load', DOMAIN.P],
                    ['Physio', DOMAIN.H],
                  ]
            }
          />
        </Panel>
        <Panel title="Everyone this week" sub="One dot per participant, by current state. Tap a dot for their timeline.">
          <Waffle items={hist.map((m) => ({ id: m.id, state: m.weeks[last].state }))} onPick={setPicked} />
        </Panel>
      </div>

      <h2 className="ct-dash-h">How signals converge</h2>
      <div className="ct-grid-2">
        <Panel title="Convergence map" sub="This week, sleep deviation against psych load deviation. Top right is where both drift. Tap a dot." className="ct-span-2">
          <PlotlyChart label="Sleep versus psych load deviation per participant" data={scatter} layout={scatterLayout} height={320} onPointClick={(id) => setPicked(String(id))} />
        </Panel>
        <Panel title="Which threads move together" sub="Correlation across everyone and all weeks. Thicker means stronger." className="ct-tint-lilac">
          <PlotlyChart label="How strongly sleep, psych load and physio move together" data={network} layout={networkLayout} height={300} />
        </Panel>
      </div>

      <h2 className="ct-dash-h">Data quality</h2>
      <div className="ct-grid-2">
        <Panel title="Daily check-ins" sub="Last four weeks. The two quietest days are marked." className="ct-span-2">
          <PlotlyChart label="Daily check-ins, last four weeks" data={volume.data} layout={volume.layout} height={260} />
        </Panel>
        <Panel title="Completeness" sub="Share of participant-days logged since Monday, and by weekday." className="ct-tint-mint">
          <div className="ct-ring-row">
            <div className="ct-ring">
              <ChartJs label="Completeness this week" height={110} config={ringConfig} />
              <span className="ct-ring-num">{Math.round(completeness * 100)}%</span>
            </div>
            <p className="ct-small">of all participant-days logged this week</p>
          </div>
          <PlotlyChart label="Share of participants who logged each day" data={heat} layout={{ margin: { l: 52, r: 4, t: 4, b: 22 }, yaxis: { autorange: 'reversed' } }} height={170} />
        </Panel>
      </div>

      {person && (
        <>
          <div className="ct-scrim" onClick={() => setPicked(null)} aria-hidden="true" />
          <aside className="ct-drawer" aria-label={`Timeline for ${person.id}`}>
            <div className="ct-panel-head">
              <div>
                <h3 style={{ fontSize: 30 }}>{person.id}</h3>
                <span className="ct-state-pill" style={{ background: STATE_COLOR[person.weeks[last].state] }}>
                  {STATE_LABEL[person.weeks[last].state]}
                </span>
                <p className="ct-small" style={{ marginTop: 6 }}>
                  {person.team}
                </p>
              </div>
              <button className="button button-light" onClick={() => setPicked(null)}>
                Close
              </button>
            </div>
            <p className="ct-small" style={{ marginTop: 12 }}>
              State by week, oldest to newest
            </p>
            <div className="ct-timeline">
              {person.weeks.map((w) => (
                <span key={w.weekStart} title={`${fmtShort(w.weekStart)}: ${STATE_LABEL[w.state]}, ${w.logged} days logged`} style={{ background: STATE_COLOR[w.state] }} />
              ))}
            </div>
            <p className="ct-small" style={{ marginTop: 14 }}>
              Deviation from their usual, by area
            </p>
            {drawerConfig && <ChartJs label={`Signals for ${person.id}`} height={220} config={drawerConfig} />}
            <p className="ct-small" style={{ marginTop: 12 }}>
              Researchers see pseudonymised IDs, states, confidence and safety flags only.
            </p>
          </aside>
        </>
      )}
    </div>
  )
}
