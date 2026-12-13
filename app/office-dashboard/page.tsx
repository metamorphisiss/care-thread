'use client';
import { useEffect, useMemo, useState } from "react";
import { Icon } from "../../components/Icon";
import AnimatedContent from '../../components/rb/AnimatedContent'
import { AppNav, RESEARCH_TABS } from "../../components/AppNav";
import { ResearchOverview } from "../../components/ResearchOverview";
import { KpiTile, Panel } from "../../components/Charts";
import { computeSnapshot, weekStart, type Confidence, type State } from "../../lib/engine";
import { buildCohort, PERSONAS, PERSONA_KEYS } from "../../lib/seed";
import { useAppState } from "../../lib/store";
import { STATE_COLOR, STATE_LABEL } from "../../lib/format";

const CORRELATION_DATA = {
  "REC-PHY": {
    r: 0.71,
    label: "Sleep and physio",
    strength: "Very strong, moving together",
    explanation: "For every 10-point drop in sleep scores, resting heart rate increased by an average of 4.2 bpm across the cohort. Poor sleep is the primary driver of physiological stress signals.",
    points: [[10,12],[18,20],[25,28],[30,35],[40,42],[45,50],[52,55],[60,62],[65,70],[70,73],[75,78],[80,82],[85,88],[90,91],[95,96]],
  },
  "PSY-REC": {
    r: 0.62,
    label: "Psych load and sleep",
    strength: "Strong, moving together",
    explanation: "Elevated psychological load scores predicted poor recovery quality in the following 2 nights, with sleep duration shortening by 37 minutes on average. Mental stress is consistently followed by disrupted sleep.",
    points: [[12,8],[20,18],[28,22],[35,30],[42,38],[50,44],[55,52],[62,58],[68,65],[74,70],[80,76],[85,82],[90,87],[95,92],[98,95]],
  },
  "PSY-PHY": {
    r: 0.38,
    label: "Psych load and physio",
    strength: "Moderate, with a delay of a few days",
    explanation: "Acute mental stress does not immediately spike vitals. Instead, psychological pressure builds over days, disrupting sleep, which then drives physiological change within 3–5 days. This lagged indirect effect explains the weaker direct correlation.",
    points: [[10,8],[20,12],[30,18],[40,20],[50,28],[60,30],[65,38],[70,35],[75,42],[80,44],[85,50],[88,48],[90,55],[95,52],[98,60]],
  },
};

const REVIEW_NOTES = [
  { participant: "P-4972", reason: "Repeated poor sleep" },
  { participant: "P-5046", reason: "Psych load above 90 for 3 days" },
  { participant: "P-5120", reason: "Converging across all three areas" },
];

const PAGE_SIZE = 10;
const STATE_FILTERS: Array<"All" | State> = ["All", "CALIBRATING", "STABLE", "WATCH", "CONVERGING", "CLINICAL_REVIEW"];

interface Row {
  id: string;
  state: State;
  confidence: Confidence;
  reported: boolean;
}

function StatePill({ state }: { state: State }) {
  return (
    <span className="ct-state-pill" style={{ background: STATE_COLOR[state] }}>
      {STATE_LABEL[state]}
    </span>
  );
}

const COHORT = buildCohort();

const TAB_INTRO: Record<string, string> = {
  Participants: "Everyone in the study, by pseudonymised ID.",
  Safety: "Readings that opened a safety screen, for a researcher to review.",
  Data: "Data quality, versions and how the areas relate.",
  Audit: "A record of every action in the study dashboard.",
};

export default function ResearcherPortal() {
  const [state, actions] = useAppState();
  const [tab, setTab] = useState("Overview");
  const [statusFilter, setStatusFilter] = useState<"All" | State>("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedCell, setSelectedCell] = useState<string | null>(null);

  // Tabs live in the shared top nav as #hash links; keep the page in step with the hash.
  useEffect(() => {
    const sync = () => {
      const t = RESEARCH_TABS.find((x) => x.hash === window.location.hash.slice(1));
      setTab(t ? t.label : "Overview");
    };
    sync();
    // Next.js links change the hash with pushState, which fires no hashchange event, so tab links
    // on this page are handled here: set the hash ourselves and switch the tab.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest("a");
      if (!a || !a.hash) return;
      const url = new URL(a.href, window.location.href);
      if (url.pathname !== window.location.pathname) return;
      if (!RESEARCH_TABS.some((x) => `#${x.hash}` === url.hash)) return;
      e.preventDefault();
      e.stopPropagation();
      if (window.location.hash !== url.hash) window.history.pushState(null, "", url.hash);
      sync();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  const rows: Row[] = useMemo(() => {
    const ws = weekStart(state.demoToday);
    const personas = PERSONA_KEYS.map((k) => {
      const snap = computeSnapshot(state.entries[k], state.demoToday);
      return {
        id: PERSONAS[k].id,
        state: snap.state,
        confidence: snap.confidence.band,
        reported: state.entries[k].some((e) => e.date >= ws && e.date <= state.demoToday),
      };
    });
    const cohort = COHORT.map((m) => ({ id: m.id, state: m.state, confidence: m.confidence, reported: m.reportedThisWeek }));
    return [...personas, ...cohort];
  }, [state.entries, state.demoToday]);

  const openFlags = state.flags.filter((f) => f.status === "new");
  const flagFor = (id: string) => openFlags.filter((f) => f.participantId === id).map((f) => (f.kind === "BP" ? "BP" : "PHQ-4"));

  const filtered = rows.filter(
    (r) => (statusFilter === "All" || r.state === statusFilter) && (search === "" || r.id.toLowerCase().includes(search.toLowerCase())),
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const count = (s: "All" | State) => (s === "All" ? rows.length : rows.filter((r) => r.state === s).length);

  const handlePageChange = (p: number) => {
    if (p >= 1 && p <= totalPages) setPage(p);
  };
  const toggleCell = (key: string) => setSelectedCell(selectedCell === key ? null : key);
  const corrCell = (r: number, key: string, slot = 0) => (
    <button
      key={`${key}-${slot}`}
      type="button"
      onClick={() => toggleCell(key)}
      aria-pressed={selectedCell === key}
      className={`ct-matrix-cell ${selectedCell === key ? "is-on" : ""}`}
      style={{ background: selectedCell === key ? undefined : `rgba(107,79,216,${0.1 + r * 0.55})`, color: r > 0.55 && selectedCell !== key ? "#fff" : undefined }}
    >
      {r.toFixed(2)}
    </button>
  );
  const isRecent = (ms?: number) => ms !== undefined && Date.now() - ms >= 0 && Date.now() - ms < 10 * 60 * 1000;

  return (
    <main className="app-shell ct-research">
      <AppNav role="researcher" activeTab={tab} />
      <section className="research-main">
        {tab !== "Overview" && (
          <header className="ct-rs-head">
            <div>
              <h1>{tab}</h1>
              <p>{TAB_INTRO[tab]}</p>
            </div>
            <span className="ct-rs-who">Signed in as researcher SME-004</span>
          </header>
        )}

        {tab === "Overview" && <ResearchOverview state={state} />}

        {tab === "Participants" && (
          <div className="ct-dash">
            <AnimatedContent className="ct-kpis" distance={40} stagger={0.09} duration={0.8} tilt={5} blur={6}>
              <KpiTile label="Enrolled" value={String(rows.length)} tint="lilac" />
              <KpiTile label="Reporting this week" value={String(rows.filter((r) => r.reported).length)} tint="mint" />
              <KpiTile label="Open safety flags" value={String(openFlags.length)} tint="rose" delta={{ text: openFlags.length ? "Needs review" : "All clear", tone: openFlags.length ? "bad" : "good" }} />
              <KpiTile label="High confidence" value={String(rows.filter((r) => r.confidence === "High").length)} tint="sand" />
            </AnimatedContent>
            <Panel
              title="Pseudonymised participants"
              sub="IDs only. Filter by state or search an ID."
              right={
                <input
                  type="search"
                  aria-label="Search participant ID"
                  placeholder="Search an ID, e.g. P-4821"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="ct-search"
                />
              }
            >
              <div className="ct-filters">
                {STATE_FILTERS.map((s) => (
                  <button
                    key={s}
                    className={statusFilter === s ? "on" : ""}
                    aria-pressed={statusFilter === s}
                    onClick={() => {
                      setStatusFilter(s);
                      setPage(1);
                    }}
                  >
                    {s === "All" ? "All" : STATE_LABEL[s]} <span>{count(s)}</span>
                  </button>
                ))}
              </div>
              <div className="table-wrap ct-rs-table">
                <table>
                  <thead>
                    <tr>
                      {["Participant", "State", "Confidence", "Safety flag", "Reported this week"].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.id}</strong>
                        </td>
                        <td>
                          <StatePill state={r.state} />
                        </td>
                        <td>{r.confidence}</td>
                        <td>{flagFor(r.id).length ? <span className="ct-flag-chip">{flagFor(r.id).join(", ")}</span> : "—"}</td>
                        <td>{r.reported ? "Yes" : "No"}</td>
                      </tr>
                    ))}
                    {paginated.length === 0 && (
                      <tr>
                        <td colSpan={5} className="ct-small">
                          No participant matches. Clear the search or pick another state.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="ct-pager">
                <span>
                  {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
                </span>
                <div>
                  <button onClick={() => handlePageChange(page - 1)} disabled={page === 1}>
                    Previous
                  </button>
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <button onClick={() => handlePageChange(page + 1)} disabled={page === totalPages}>
                    Next
                  </button>
                </div>
              </div>
            </Panel>
          </div>
        )}

        {tab === "Safety" && (
          <div className="ct-dash">
            <h2 className="ct-dash-h">Safety flags</h2>
            <div className="ct-flags">
              {[...state.flags]
                .sort((a, b) => (a.status === b.status ? 0 : a.status === "new" ? -1 : 1))
                .map((f) => (
                  <article
                    key={f.id}
                    className={`ct-flag ${f.status === "new" ? "is-open" : "is-done"} ${f.status === "new" && isRecent(f.raisedAtMs) ? "ct-flag-new" : ""}`}
                  >
                    <span className="ct-flag-icon">
                      <Icon label={f.kind === "BP" ? "blood pressure" : "psych"} size={22} />
                    </span>
                    <div className="ct-flag-body">
                      <strong>
                        {f.participantId}, {f.kind === "BP" ? "blood pressure" : "PHQ-4"} {f.value}
                      </strong>
                      <span>
                        {f.status === "reviewed" ? "Reviewed by SME-004" : "Needs review"}. Raised {f.raisedAt}.
                        {f.outcome && f.outcome !== "pending" ? ` ${f.outcome.charAt(0).toUpperCase()}${f.outcome.slice(1).replace("-", " ")}.` : ""}
                      </span>
                    </div>
                    {f.status === "new" && (
                      <button className="ct-flag-btn" onClick={() => actions.reviewFlag(f.id)}>
                        Mark reviewed
                      </button>
                    )}
                  </article>
                ))}
              {state.flags.length === 0 && <p className="ct-small">No safety flags yet.</p>}
            </div>

            <h2 className="ct-dash-h">Researcher notes</h2>
            <p className="ct-small" style={{ margin: "-6px 0 0" }}>
              Patterns worth a look. These are not safety flags and never reach HR.
            </p>
            <AnimatedContent className="ct-notes" distance={40} stagger={0.09} duration={0.8} tilt={5} blur={6}>
              {REVIEW_NOTES.map((n) => (
                <article key={n.participant} className="ct-note-card">
                  <strong className="ct-ic-title">
                    <Icon label="note participant" size={18} />
                    {n.participant}
                  </strong>
                  <span>{n.reason}</span>
                </article>
              ))}
            </AnimatedContent>
          </div>
        )}

        {tab === "Data" && (
          <div className="ct-dash">
            <div className="ct-grid-2">
              <Panel title="Case against control" sub="Mean area scores, out of 100." className="ct-span-2">
                <div className="ct-compare">
                  {[
                    ["Psych load", 71, 32],
                    ["Sleep", 64, 28],
                    ["Physio", 59, 24],
                  ].map(([name, a, b]) => (
                    <div className="ct-compare-row" key={name}>
                      <span className="ct-compare-name">{name}</span>
                      <div className="ct-compare-bars">
                        <span className="ct-bar ct-bar-case" style={{ width: `${a}%` }}>
                          <b>{a}</b>
                        </span>
                        <span className="ct-bar ct-bar-control" style={{ width: `${b}%` }}>
                          <b>{b}</b>
                        </span>
                      </div>
                    </div>
                  ))}
                  <div className="ct-compare-legend">
                    <span>
                      <i className="ct-bar-case" /> Case
                    </span>
                    <span>
                      <i className="ct-bar-control" /> Control
                    </span>
                  </div>
                </div>
              </Panel>
              <Panel title="Versions" sub="What produced these numbers.">
                <dl className="ct-versions">
                  <div><dt>Questionnaire</dt><dd>v1.0</dd></div>
                  <div><dt>Model</dt><dd>v0.3</dd></div>
                  <div><dt>Ruleset</dt><dd>v1.1</dd></div>
                  <div><dt>Last updated</dt><dd>18 Sep 2026</dd></div>
                </dl>
              </Panel>
            </div>

            <div className="ct-grid-2">
              <Panel title="Missing data" sub="Share of expected readings with no value.">
                {[
                  ["Blood pressure", 18],
                  ["Resting heart rate", 5],
                  ["Psych load", 2],
                ].map(([name, val]) => (
                  <div key={name} className="ct-missing">
                    <div>
                      <span>{name}</span>
                      <b>{val}% missing</b>
                    </div>
                    <span className="ct-share-track">
                      <span className="ct-share-fill" style={{ width: `${val}%`, background: Number(val) > 10 ? "#A061DB" : "#3D47C4" }} />
                    </span>
                  </div>
                ))}
              </Panel>
              <Panel title="Correlation matrix" sub="Tap a cell to see the relationship." className="ct-span-2">
                <div className="ct-matrix">
                  <span />
                  {["Psych", "Sleep", "Physio"].map((h) => (
                    <span key={h} className="ct-matrix-h">{h}</span>
                  ))}
                  <span className="ct-matrix-h">Psych</span>
                  <span className="ct-matrix-cell is-self">1.00</span>
                  {corrCell(0.62, "PSY-REC")}
                  {corrCell(0.38, "PSY-PHY")}
                  <span className="ct-matrix-h">Sleep</span>
                  {corrCell(0.62, "PSY-REC", 1)}
                  <span className="ct-matrix-cell is-self">1.00</span>
                  {corrCell(0.71, "REC-PHY")}
                  <span className="ct-matrix-h">Physio</span>
                  {corrCell(0.38, "PSY-PHY", 1)}
                  {corrCell(0.71, "REC-PHY", 1)}
                  <span className="ct-matrix-cell is-self">1.00</span>
                </div>
                {selectedCell && CORRELATION_DATA[selectedCell as keyof typeof CORRELATION_DATA] && (() => {
                  const d = CORRELATION_DATA[selectedCell as keyof typeof CORRELATION_DATA];
                  return (
                    <div className="ct-matrix-detail">
                      <svg width="120" height="84" viewBox="0 0 100 72" aria-hidden="true">
                        <line x1="8" y1="64" x2="96" y2="64" stroke="#D5D8E6" strokeWidth="1" />
                        <line x1="8" y1="0" x2="8" y2="64" stroke="#D5D8E6" strokeWidth="1" />
                        {d.points.map(([x, y], i) => (
                          <circle key={i} cx={8 + x * 0.88} cy={64 - y * 0.64} r="2.6" fill="#6B4FD8" opacity="0.75" />
                        ))}
                      </svg>
                      <div>
                        <strong>
                          {d.label}, r = {d.r.toFixed(2)}
                        </strong>
                        <span className="ct-small">{d.strength}</span>
                        <p>{d.explanation}</p>
                      </div>
                    </div>
                  );
                })()}
              </Panel>
            </div>
          </div>
        )}

        {tab === "Audit" && (
          <Panel title="Audit log" sub="Every action taken in this study, newest last.">
            <div className="table-wrap ct-rs-table">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Who</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {state.audit.map((a) => (
                    <tr key={a.id} className={a.action.includes("SAFETY FLAG") ? "ct-audit-flag" : ""}>
                      <td className="ct-small">{a.time}</td>
                      <td>{a.user}</td>
                      <td>{a.action.charAt(0) + a.action.slice(1).toLowerCase()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )}
      </section>
    </main>
  );
}
