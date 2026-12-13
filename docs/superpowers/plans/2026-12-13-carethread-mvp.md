# CareThread MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the existing RedoxRadar prototype into the CareThread web MVP: daily check-ins feeding a weekly scoring engine, an employee dashboard, a team-level HR Hub, a researcher table and safety queue, and two safety screens, all on synthetic data.

**Architecture:** Existing Next.js app-router pages and CSS classes are reused. A pure-TypeScript scoring engine in `lib/engine/` (unit-tested with vitest) is the single source of truth for state, confidence, safety flags and day icons. App state lives in one `localStorage` store (`lib/store.ts`) seeded from `lib/seed.ts`; check-in submissions pass through a stateless route handler `POST /api/checkin` that runs the engine on the server. HR and researcher pages read the same store, so actions in one role show up in the others.

**Tech Stack:** Next.js 16 (app router), React 19, TypeScript 5.7, Tailwind 4 (existing), npm, vitest (new, dev only), lottie-react (new, Task 21 only).

**Spec:** `C:\Users\Suhani Gupta\academics\Coding\projects\Unpaid Labour\RedoxRadar web MVP developer spec.pdf`, as amended by the section "Amendments to the MVP spec" below (daily recording replaces the weekly form; everything else in the spec stands).

## Out of scope for this plan

- Any visual restyle: no new typography, palette, layout re-skin or illustration pass. New UI reuses existing classes in `app/globals.css`; add only the minimum new CSS a new component functionally needs.
- Real authentication, a real database (Supabase/Postgres is a post-demo step), wearable sync, lab upload processing, ABDM/FHIR, notifications, Health Passport, HR handover checklist.
- Committing or pushing. Leave all work as uncommitted changes in the working tree.

## Locked decisions (no further choices needed)

| Topic | Decision |
|---|---|
| Persistence | `localStorage` key `carethread.v1`; `storage` event syncs tabs. Corrupt or missing JSON falls back to seed. |
| Backend engine | Pure functions in `lib/engine/`; `POST /api/checkin` runs them statelessly on the server for every submission. Seed snapshots are computed in-process with the same functions. |
| Demo clock | Fixed constant `DEMO_TODAY = "2026-12-17"` (a Thursday). Weeks run Monday to Sunday. Week 9 starts `2026-12-14`; week 1 started `2026-10-19`. |
| Personas | Priya `P-4821` (Engineering), Arjun `P-4858` (Customer Support), Meera `P-4895` (Operations, STABLE, used for the BP demo), New user `P-4932` (Design, no entries, CALIBRATING). |
| Day icons | **Equalizer** theme (chosen by the owner), not weather, not emoji, no faces: `inRhythm` (5 rounded bars pulsing together, small amplitude), `outOfStep` (5 bars moving out of phase with medium amplitude), `scattered` (5 bars moving fast with large, erratic amplitude), `future` (5 short grey outline bars, no animation). Bars are `#7F77DD` (existing purple), 6px wide with 3px radius, 8px pitch, in a 48x48 viewBox, animated with CSS `scaleY` from the bottom edge. Built as inline SVG. A Lottie slot (Task 21) can override each name with a file from `public/lottie/`. A Lottie slot (Task 21) can override each name with a file from `public/lottie/`. |
| Gamification | No points, no streaks, no leaderboards. A weekly strip, a daily discovery line and a weekly reveal only. Nothing rewards a specific health value. |
| Emoji | None anywhere on any page. Remove the existing `🔥` and `📄` in `app/patient-dashboard/page.tsx`. |
| Rename | Task 23, last. RedoxRadar becomes CareThread, monogram `RR` becomes `CT`, study id `RR-001` becomes `CT-001`. |

## Amendments to the MVP spec

1. A check-in is one **daily entry** (`DailyEntry`). The engine scores **calendar weeks (Monday to Sunday)** built from those entries. Every numeric rule in the spec (MCD, baseline, smoothing, floors, 2-of-3 persistence, state thresholds, confidence weights, HR 25% and 15) is unchanged.
2. Weekly value of an indicator = mean of that week's daily values. `workLife` is asked once per week (first entry of the week without one). `phq4` is asked on the first entry of every 2nd week (week index even, counted from the user's first week) and carried forward into the in-between week.
3. A week with at least 1 entry is **scored**. A week with at least 3 entries is **valid**. Validity drives calibration and completeness only.
4. **CALIBRATING** until the user has 4 valid weeks. Calibration weeks are the first 4 valid weeks. The 4th valid week and every later week are scored.
5. The week in progress is scored week-to-date. It can raise the state immediately but can never lower it. Lowering uses completed weeks only.
6. **Moving down** needs 2 consecutive completed weeks that are each "normal enough for the lower state", judged by the number of domains adverse **in that week itself** (0 adverse = qualifies for STABLE, 1 = WATCH, 2 or more = CONVERGING). This is how spec check 6 ("one normal week does not return to STABLE, two do") holds with the 2-of-3 persistence rule.
7. Resting HR and BP are optional per day. BP is never scored; it only feeds the safety flag.
8. SpO₂ is removed everywhere.

## Global Constraints

- Forbidden text anywhere on any page: "oxidative stress detected", "oxidative stress is rising", "disease", "diagnosis", "at risk of", any composite score or percentile. Write instead: "Pattern shift", "Multiple signals shifting together", "Vulnerability pattern".
- Footer on every page: `Non-diagnostic wellness tool.` Banner on every page that shows demo data: `Synthetic demo data.`
- State colours: STABLE `#059669`, WATCH `#D97706`, CONVERGING and CLINICAL REVIEW `#DC2626`, CALIBRATING progress `#0EA5E9`. State must also be shown as text, never colour alone.
- Indicators (direction, MCD): sleepHours (-1, 0.5), sleepQuality (-1, 0.75), strain (+1, 1.5), workLife (-1, 0.75), phq4 (+1, 1.5), restingHr (+1, 3). Domains: S = sleepHours + sleepQuality; P = strain + workLife + phq4; H = restingHr.
- Valid ranges: sleepHours 0 to 14 in 0.5 steps; sleepQuality 1 to 5; strain 0 to 10; workLife 1 to 5; phq4 total 0 to 12; restingHr 35 to 150; systolic 70 to 250; diastolic 40 to 150. Out-of-range values show an inline message and are not saved.
- Floors for "adverse": rolling 3-week mean (at least 2 values) of sleepHours under 6, phq4 at 6 or more, strain at 7 or more.
- Safety flags: systolic 180 or above or diastolic 120 or above; phq4 total 9 or above. They bypass scoring and the confidence cap and never reach HR in any form. Exact copy: `Please re-measure after 5 minutes rest.`, `Seek medical care today.`, `Tele-MANAS 14416`.
- HR Hub: status `Steady` or `Needs attention`; needs attention when 25% or more of reporting members are WATCH or above (threshold configurable, default 0.25); fewer than 15 reporting shows `Hidden for privacy: fewer than 15 reporting.`; no names, individual states, clinical data or safety flags.
- Confidence: `C = 100 x (0.35 Completeness + 0.25 Coverage + 0.25 Recency + 0.15 Source)`; bands High 70 or more, Medium 40 to 69, Low under 40; Low caps displayed state at WATCH.
- No commits, no pushes. Use `npm` (not pnpm). Keep every task's changes uncommitted in the working tree.
- Mobile responsive: every page works at 375px wide (the browser pane's `mobile` preset, 375x812) with no horizontal page scroll; tap targets at least 44px tall; wide tables scroll inside their own wrapper; overlays (check-in, BP, PHQ-4, onboarding) fit the viewport and scroll internally. Build every new component mobile-first; Task 24 sweeps the existing pages and verifies all routes.

## Review Focus

1. A user who never enters resting HR or BP still gets a state, a confidence value and a dashboard (Physio domain simply unobserved). Pinned in Task 6.
2. Missing weeks and long gaps: skipped weeks are not counted as zeroes, and a stale user (no entry for weeks) is capped at WATCH. Pinned in Task 6.
3. Two submissions on the same date: the later one replaces the earlier one, never double-counts. Pinned in Task 3.
4. BP boundaries: exactly 180 systolic or exactly 120 diastolic fires the flag; 179/119 does not; 251 systolic is rejected as out of range. Pinned in Task 7.
5. HR privacy boundary: exactly 15 reporting shows the card, 14 hides it, and raising a safety flag leaves the HR result byte-identical. Pinned in Task 17.
6. Corrupt `localStorage` JSON or a future schema version falls back to the seed instead of crashing. Pinned in Task 9.

## File structure

```
lib/engine/types.ts        shared types and constants (INDICATORS, thresholds)
lib/engine/dates.ts        weekStart, addDays, daysBetween, weekIndex
lib/engine/stats.ts        median, mad
lib/engine/weekly.ts       buildWeeks (daily entries -> WeekRecord[])
lib/engine/score.ts        baseline, z, domain E, adverse, persistent
lib/engine/confidence.ts   confidence value and band, breakdown
lib/engine/state.ts        state machine, hysteresis, cap, clinical review
lib/engine/safety.ts       detectSafety, validateEntry, needsWorkLife, needsPhq4
lib/engine/dayRead.ts      dayRead (icon category)
lib/engine/insights.ts     dailyDiscovery, weeklyReveal, receiptRows
lib/engine/index.ts        computeSnapshot facade, re-exports
lib/engine/*.test.ts       one test file per module above
lib/seed.ts                personas, cohort, teams, buildSeedState
lib/store.ts               AppState, actions, useAppState hook
lib/hr.ts                  computeHrHub
lib/icons.ts               icon names and Lottie override map
app/api/checkin/route.ts   POST handler running the engine
app/page.tsx               landing with role cards (modify)
app/layout.tsx             global banner and footer (modify)
app/check-in/page.tsx      daily check-in form (create)
app/employee/page.tsx      employee dashboard (git mv from app/patient-dashboard/page.tsx, then rebuild)
app/hr/page.tsx            HR Hub (create)
app/office-dashboard/page.tsx  researcher (modify, route unchanged)
components/*               RoleMenu, StateBadge, ConfidencePill, WeekStrip, DayIcon, LanesChart,
                           WhyPanel, ReceiptCard, PrivacyCard, BaselineCard, MicroActionPicker,
                           BpFlow, Phq4Support, DemoGuide, WeeklyReveal, DiscoveryLine
```

## Engine contract (referenced by Tasks 2 to 8)

```ts
type IndicatorId = 'sleepHours'|'sleepQuality'|'strain'|'workLife'|'phq4'|'restingHr';
type Domain = 'S'|'P'|'H';
type DataSource = 'manual'|'home'|'wearable';          // reliability 0.6 / 0.8 / 1.0
type State = 'CALIBRATING'|'STABLE'|'WATCH'|'CONVERGING'|'CLINICAL_REVIEW';
type Confidence = 'Low'|'Medium'|'High';
interface DailyEntry { date: string; sleepHours: number; sleepQuality: number; strain: number;
  workLife?: number; phq4?: number; restingHr?: number; sys?: number; dia?: number;
  sources?: Partial<Record<IndicatorId | 'bp', DataSource>>; durationMs?: number; }
interface WeekRecord { weekStart: string; entryCount: number; valid: boolean; lastDate: string;
  values: Partial<Record<IndicatorId, number>>; carried: IndicatorId[]; }
```

Rules the code must implement exactly:

1. **buildWeeks(entries):** dedupe by `date` (later array position wins), group by `weekStart(date)`, mean per indicator, `valid = entryCount >= 3`, carry the latest `phq4` into later weeks that lack one (listed in `carried`). Result sorted ascending, only weeks with at least 1 entry.
2. **Calibration:** the first 4 weeks with `valid === true`. Fewer than 4 valid weeks means state `CALIBRATING`, confidence still computed. Baseline per indicator present in those weeks: `centre = median`, `spread = max(1.4826 * mad, MCD)`.
3. **Baseline over time:** before scoring week t, if the state after week t-1 was `STABLE`, recompute the baseline from the last up to 8 pool weeks, where the pool is the 4 calibration weeks plus every later completed week that ended `STABLE`. If it was not `STABLE`, keep the baseline unchanged (frozen).
4. **Weekly calculation:** `z = d * (x - centre) / spread` per indicator; `D` = mean z of that domain's indicators present that week; `E_t = 0.5 D_t + 0.5 E_(t-1)` per domain, where the first observed week of a domain uses `E = D`; a domain with no data that week keeps its previous `E` and is not "observed" that week.
5. **Adverse (domain, week):** `E >= 1.0`, or the rolling mean over that indicator's last up to 3 observed weeks (at least 2 values) crosses a floor in Global Constraints.
6. **Persistent (domain, week t):** adverse in at least 2 of the domain's last 3 observed weeks including t.
7. **Raw state (week t):** 0 persistent domains `STABLE`, 1 `WATCH`, 2 or more `CONVERGING`; becomes `CLINICAL_REVIEW` when raw state was `CONVERGING` for 3 consecutive weeks including t and confidence is Medium or High.
8. **Moving up:** immediate. **Moving down:** needs 2 consecutive completed weeks whose "adverse this week" count (not persistence) maps to a lower rank (0 adverse = STABLE, 1 = WATCH, 2 or more = CONVERGING, `CLINICAL_REVIEW` ranks above CONVERGING and only comes from rule 7); new state = the higher of those two weeks' ranks. Ranks: STABLE 0, WATCH 1, CONVERGING 2, CLINICAL_REVIEW 3.
9. **In-progress week** (the week containing `asOf`): scored week-to-date; may only raise the state; excluded from baseline pool and from the "completed weeks" used for moving down.
10. **Cap:** if confidence is `Low`, the displayed state is `min(state, WATCH)` by rank (CALIBRATING is unaffected). Safety flags ignore the cap.
11. **Confidence (as of `asOf`):** Completeness = valid weeks among the last 4 calendar weeks including the current one, divided by 4. Coverage = domains with at least one value in those 4 weeks, divided by 3. Recency = `0.5 ** (daysBetween(lastEntryDate, asOf) / 7)`. Source = mean reliability of every indicator value (and BP is excluded) in those 4 weeks, default `manual` 0.6.
12. **Snapshot:** `WeekResult = { weekStart: string; values: WeekRecord['values']; z: Partial<Record<IndicatorId,number>>; D: Partial<Record<Domain,number>>; E: Partial<Record<Domain,number>>; adverse: Domain[]; persistent: Domain[]; state: State; rawState: State; inProgress: boolean }`. `computeSnapshot(entries, asOf)` returns `{ state, rawState, confidence: {value, band, completeness, coverage, recency, source}, calibration: {validWeeks, needed: 4}, weeks: WeekResult[], baseline: Baseline|null, persistentDomains: Domain[], adverseThisWeek: Domain[] }`.

## Seed contract (referenced by Task 8)

Weeks 1 to 8 log all 7 days. Per-day sleep = weekday level + jitter `[+0.2,-0.2,+0.1,-0.1,0,0,0]` (Mon to Sun) + `0.6` on Saturday and Sunday. Quality, strain are constant per week. `workLife` and `phq4` (value 2) are logged on Monday only; `phq4` only in weeks 1, 3, 5, 7. Week 9 entries are listed explicitly.

| Persona | Weeks 1 to 6 | Weeks 7 and 8 | Week 9 (exact entries) | Sources |
|---|---|---|---|---|
| Priya | weekday sleep 6.9, quality 4, strain 4, workLife 4 | weekday sleep 5.8, quality 3, strain 6, workLife 4 | Mon: sleep 6.9, q4, strain 3, workLife 4, phq4 2. Tue: sleep 6.6, q4, strain 4. Wed: none. Thu: not seeded (live demo) | manual |
| Arjun | weekday sleep 6.9, quality 4, strain 4, workLife 4, restingHr 68 | weekday sleep 6.0, quality 2, strain 6, workLife 4, restingHr 75 | none | sleep and HR `wearable`, rest `manual` |
| Meera | same as Priya weeks 1 to 6 | same as weeks 1 to 6 | Mon: 6.9, q4, strain 4, workLife 4, phq4 2. Tue: 6.9, q4, strain 4. | manual |
| New user | none | none | none | none |

Verified offline by simulating these rules (see Task 8 for the test that keeps them true): Priya is `STABLE` after Tuesday and `WATCH` after a Thursday entry of sleep 5.5, quality 2, 3 or 4, strain 7; Arjun is `CONVERGING` (persistent domains S and H); Meera stays `STABLE`.

Cohort (for HR and researcher): 6 teams, personas count as members of their team and as reporting this week (except New user).

| Team | Size | Reporting | WATCH-or-above among generated members | Expected card |
|---|---|---|---|---|
| Engineering | 30 | 24 | 4 | Steady (Priya's flip makes 5 of 24, still under 25%) |
| Customer Support | 28 | 22 | 6 (plus Arjun CONVERGING = 7) | Needs attention |
| Sales | 20 | 17 | 5 | Needs attention |
| Operations | 26 | 20 | 4 | Steady |
| Finance | 18 | 16 | 2 | Steady |
| Design | 14 | 11 (New user does not report) | 0 | Hidden for privacy |

Generated members: id `P-${5000 + n * 13}` with `n` a running counter across teams; among the reporting generated members the first N (the WATCH-or-above count) get states cycling `WATCH, WATCH, CONVERGING`, the rest `STABLE`; non-reporting members are `STABLE` with `reportedThisWeek: false`; confidence cycles `High, High, Medium`. Summary line expected: `2 teams need check-in, 3 steady, 1 hidden.`

Seeded safety queue: one `PHQ4` flag for a generated member (status `new`) and one `BP` flag for another (status `reviewed`).

---

### Task 1: Tooling baseline

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`

**Interfaces:** Produces: `npm test` (runs vitest once, passes with no tests).

- [ ] **Step 1:** Run `npm run build`. Expected: succeeds. Note any existing warnings so later tasks can tell them apart from new ones.
- [ ] **Step 2:** Run `npm install --save-dev vitest`. Add script `"test": "vitest run --passWithNoTests"` to `package.json`.
- [ ] **Step 3:** Create `vitest.config.ts` exporting `defineConfig({ test: { environment: 'node', include: ['lib/**/*.test.ts'] } })`.
- [ ] **Step 4:** Run `npm test`. Expected: exits 0 with "No test files found" tolerated by `--passWithNoTests`.

### Task 2: Engine primitives (types, dates, stats)

**Files:**
- Create: `lib/engine/types.ts`, `lib/engine/dates.ts`, `lib/engine/stats.ts`
- Test: `lib/engine/dates.test.ts`, `lib/engine/stats.test.ts`

**Interfaces:**
- Produces: all types from the Engine contract; `INDICATORS: Record<IndicatorId,{domain:Domain; direction:1|-1; mcd:number}>`; `weekStart(iso:string):string` (Monday); `addDays(iso:string,n:number):string`; `daysBetween(a:string,b:string):number` (b minus a, whole days); `weekIndex(firstDate:string,date:string):number`; `median(xs:number[]):number`; `mad(xs:number[]):number`.

- [ ] **Step 1: Write failing tests**

```ts
// dates.test.ts
expect(weekStart('2026-12-17')).toBe('2026-12-14');   // Thursday -> Monday
expect(weekStart('2026-12-14')).toBe('2026-12-14');   // Monday -> itself
expect(weekStart('2026-12-20')).toBe('2026-12-14');   // Sunday -> Monday before
expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
expect(daysBetween('2026-12-14', '2026-12-17')).toBe(3);
expect(weekIndex('2026-10-19', '2026-12-17')).toBe(8);
// stats.test.ts
expect(median([3,1,2])).toBe(2); expect(median([1,2,3,4])).toBe(2.5);
expect(mad([1,2,3,4,100])).toBe(1);
```

- [ ] **Step 2:** Run `npx vitest run lib/engine` and confirm the failures are "not defined".
- [ ] **Step 3:** Implement the files. Use UTC arithmetic on `Date.UTC` so no timezone drift; `INDICATORS` values exactly as in Global Constraints.
- [ ] **Step 4:** Run `npx vitest run lib/engine`. Expected: PASS.

### Task 3: Weekly aggregation

**Files:** Create `lib/engine/weekly.ts`; Test `lib/engine/weekly.test.ts`.

**Interfaces:** Consumes Task 2. Produces `buildWeeks(entries: DailyEntry[]): WeekRecord[]`.

- [ ] **Step 1: Write failing tests**

```ts
it('averages indicators per week and flags validity', ...)   // 3 entries => valid true, 2 => false
it('later entry with the same date replaces the earlier one', () => {  // Review Focus 3
  const w = buildWeeks([e('2026-12-14',7),e('2026-12-14',5)]);
  expect(w[0].entryCount).toBe(1); expect(w[0].values.sleepHours).toBe(5);
});
it('carries phq4 into the next week that lacks one and lists it in carried', ...)
it('skips weeks with no entries (no zero rows)', ...)       // gap of 2 weeks => 2 records only
```

- [ ] **Step 2:** Run the file; expect FAIL. **Step 3:** Implement `buildWeeks` per Engine contract rule 1. **Step 4:** Run; expect PASS.

### Task 4: Baseline and weekly scoring

**Files:** Create `lib/engine/score.ts`; Test `lib/engine/score.test.ts`.

**Interfaces:** Consumes Tasks 2 and 3. Produces `computeBaseline(weeks: WeekRecord[]): Baseline` where `Baseline = Partial<Record<IndicatorId,{centre:number;spread:number}>>`; `scoreWeek(week: WeekRecord, baseline: Baseline, prevE: Partial<Record<Domain,number>>): {z: Partial<Record<IndicatorId,number>>; D: Partial<Record<Domain,number>>; E: Partial<Record<Domain,number>>}`; `isAdverse(domain: Domain, E: number|undefined, recentWeeks: WeekRecord[]): boolean`.

- [ ] **Step 1: Write failing tests** (values hand-checkable):

```ts
// spread uses MCD when data is flat
expect(computeBaseline(flat4('sleepHours',7)).sleepHours).toEqual({centre:7, spread:0.5});
// z direction: sleepHours 6 vs centre 7 spread 0.5 => +2 (lower is worse)
expect(scoreWeek(w({sleepHours:6}), base, {}).z.sleepHours).toBeCloseTo(2);
// first observed E equals D; next E is the 50/50 blend
expect(scoreWeek(w({sleepHours:6}), base, {}).E.S).toBeCloseTo(2);
expect(scoreWeek(w({sleepHours:7}), base, {S:2}).E.S).toBeCloseTo(1);
// floors
expect(isAdverse('S', 0, [wk({sleepHours:5.9}), wk({sleepHours:5.9})])).toBe(true);  // mean < 6
expect(isAdverse('S', 0, [wk({sleepHours:5.9})])).toBe(false);                      // fewer than 2 values
expect(isAdverse('P', 0, [wk({phq4:6}), wk({phq4:6})])).toBe(true);
expect(isAdverse('P', 0, [wk({strain:7}), wk({strain:7})])).toBe(true);
expect(isAdverse('S', 1.0, [])).toBe(true);                                           // E >= 1.0
```

- [ ] **Step 2-4:** Fail, implement per Engine contract rules 2, 4, 5, pass.

### Task 5: Confidence

**Files:** Create `lib/engine/confidence.ts`; Test `lib/engine/confidence.test.ts`.

**Interfaces:** Produces `computeConfidence(weeks: WeekRecord[], entries: DailyEntry[], asOf: string): {value:number; band:Confidence; completeness:number; coverage:number; recency:number; source:number}`.

- [ ] **Step 1: Write failing tests**

```ts
// 4 valid weeks, all 3 domains, last entry same day as asOf, all wearable => 100, 'High'
// completeness 0.5, coverage 2/3, recency 1, source 0.6 => 100*(0.175+0.1667+0.25+0.09) = 68.2 => 'Medium'
// Acceptance 5: ONE entry 24 days before asOf, manual only, 2 domains observed.
//   That week has 1 entry so it is not valid => completeness 0; coverage 2/3; recency 0.5**(24/7) = 0.093; source 0.6
//   value = 100*(0 + 0.1667 + 0.0233 + 0.09) = 28.0  -> assert band 'Low' and value < 40
// boundaries: value 70 => 'High'; 69.99 => 'Medium'; 40 => 'Medium'; 39.99 => 'Low'
```

Use `toBeCloseTo(x, 1)` on the computed values; the band assertions are the contract.

- [ ] **Step 2-4:** Fail, implement per Engine contract rule 11, pass.

### Task 6: State machine and snapshot

**Files:** Create `lib/engine/state.ts`, `lib/engine/index.ts`; Test `lib/engine/state.test.ts`.

**Interfaces:** Consumes Tasks 2 to 5. Produces `computeSnapshot(entries: DailyEntry[], asOf: string): Snapshot` (Engine contract rule 12) and re-exports every engine function and type from `lib/engine/index.ts`.

- [ ] **Step 1: Write failing tests** using small builders `daysOf(weekStartIso, {sleep, q, strain, hr?})` that create 7 entries:

```ts
it('new user shows CALIBRATING until the 4th valid week (spec check 2)', ...)  // 3 valid weeks => CALIBRATING; 4th valid week => STABLE
it('one adverse week then persistence => WATCH only when 2 of last 3 observed weeks are adverse', ...)
it('moving up is immediate, one normal week does NOT return to STABLE, two do (spec check 6)', () => {
  // Priya-style history flipped to WATCH in a completed week 9, then weeks 10 and 11 normal.
  expect(stateAt('2026-12-27')).toBe('WATCH');   // end of week 9
  expect(stateAt('2027-01-03')).toBe('WATCH');   // end of week 10 (one normal week)
  expect(stateAt('2027-01-10')).toBe('STABLE');  // end of week 11 (two normal weeks)
});
it('two persistent domains => CONVERGING; three consecutive CONVERGING weeks with Medium/High => CLINICAL_REVIEW', ...)
it('Low confidence caps displayed state at WATCH but rawState is unchanged (spec check 5)', () => {
  // Arjun history evaluated 40 days after his last entry
  expect(snap.state).toBe('WATCH'); expect(snap.rawState).toBe('CONVERGING');
});
it('a user with no resting HR or BP still gets a state and confidence (Review Focus 1)', ...)
it('a 2-week gap is skipped, not scored as zero (Review Focus 2)', ...)
it('in-progress week can raise but never lower the state', ...)
```

- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement rules 3 to 10 and 12 exactly as written. One line of approach: iterate completed weeks in order carrying `{baseline, E, prevState, history}`; evaluate the in-progress week last on a copy of that carry. **Step 4:** Run; expect PASS.

### Task 7: Safety, validation, forms logic, day read

**Files:** Create `lib/engine/safety.ts`, `lib/engine/dayRead.ts`; Test `lib/engine/safety.test.ts`, `lib/engine/dayRead.test.ts`.

**Interfaces:** Produces `detectSafety(e: Pick<DailyEntry,'sys'|'dia'|'phq4'>): Array<{kind:'BP'|'PHQ4'; value:string}>` (BP value `"185/122"`, PHQ4 value `"9"`); `validateEntry(input: Partial<DailyEntry>, ctx:{askWorkLife:boolean; askPhq4:boolean}): {ok:boolean; errors: Partial<Record<keyof DailyEntry|'bp',string>>}` with message exactly `Enter ${min} to ${max}` for out-of-range and `Required` for missing; `needsWorkLife(entries: DailyEntry[], date: string): boolean`; `needsPhq4(entries: DailyEntry[], date: string): boolean`; `dayRead(e: DailyEntry, baseline: Baseline|null): {icon:'inRhythm'|'outOfStep'|'scattered'; outside:Array<'sleepHours'|'strain'>; learning:boolean}`.

- [ ] **Step 1: Write failing tests**

```ts
expect(detectSafety({sys:180,dia:80}).map(f=>f.kind)).toEqual(['BP']);       // Review Focus 4
expect(detectSafety({sys:120,dia:120}).map(f=>f.kind)).toEqual(['BP']);
expect(detectSafety({sys:179,dia:119})).toEqual([]);
expect(detectSafety({phq4:9}).map(f=>f.kind)).toEqual(['PHQ4']);
expect(detectSafety({phq4:8})).toEqual([]);
expect(validateEntry({...ok, sys:251, dia:80}, ctx).errors.bp).toBe('Enter 70 to 250');
expect(validateEntry({...ok, sleepHours:7.25}, ctx).errors.sleepHours).toBe('Use steps of 0.5');
expect(validateEntry({...ok, restingHr:34}, ctx).errors.restingHr).toBe('Enter 35 to 150');
expect(validateEntry({...ok, sys:120}, ctx).errors.bp).toBe('Enter both numbers');
// needsPhq4: weekIndex even and no phq4 yet this week => true
expect(needsPhq4(history, '2026-12-17')).toBe(false);   // Priya's Monday already has phq4
// dayRead: baseline sleep centre 7, spread 0.5; strain centre 4, spread 1.5
expect(dayRead(e(6.0,4), base).icon).toBe('outOfStep'); // sleep outside only
expect(dayRead(e(6.0,6), base).icon).toBe('scattered'); // both outside
expect(dayRead(e(7.2,3), base).icon).toBe('inRhythm');  // better than usual is not "outside"
expect(dayRead(e(6.0,6), null)).toEqual({icon:'inRhythm', outside:[], learning:true});
```

- [ ] **Step 2-4:** Fail, implement ("outside" means z >= 1 in the adverse direction: sleepHours <= centre - spread, strain >= centre + spread), pass.

### Task 8: Seed data and demo acceptance tests

**Files:** Create `lib/seed.ts`; Test `lib/seed.test.ts`.

**Interfaces:** Consumes the engine. Produces `DEMO_TODAY: string`; `PERSONAS: Record<'priya'|'arjun'|'meera'|'newuser', {id:string; name:string; team:string; heightCm:number; weightKg:number; entries: DailyEntry[]}>`; `buildCohort(): CohortMember[]` with `CohortMember = {id:string; team:string; state:State; confidence:Confidence; reportedThisWeek:boolean}`; `TEAM_SPECS`; `SEED_FLAGS: Array<{participantId:string; kind:'BP'|'PHQ4'; value:string; status:'new'|'reviewed'}>`. (`buildSeedState` is added to this file in Task 9, once `AppState` exists.) Heights and weights: Priya 158/52, Arjun 175/72, Meera 165/58, New user 170/65.

- [ ] **Step 1: Write failing tests**

```ts
it('Priya is STABLE at demo start and WATCH after one live entry (spec check 1)', () => {
  const pre = computeSnapshot(PERSONAS.priya.entries, DEMO_TODAY);
  expect(pre.state).toBe('STABLE');
  for (const q of [2,3,4]) {                       // repeat to prove it is reliable
    const post = computeSnapshot([...PERSONAS.priya.entries, thu(5.5, q, 7)], DEMO_TODAY);
    expect(post.state).toBe('WATCH');
  }
});
it('Arjun is CONVERGING with High confidence', () => { ... persistentDomains toEqual(['S','H']) });
it('Meera is STABLE, New user is CALIBRATING with 0 valid weeks', ...)
it('team table reproduces the seed contract and summary inputs', ...)  // sizes, reporting counts
```

- [ ] **Step 2:** Run; expect FAIL. **Step 3:** Implement the generator exactly per the Seed contract. **Step 4:** Run; expect PASS. If a persona assertion fails, change only these numbers, in this order, and re-run: Priya weeks 7 and 8 weekday sleep within 5.6 to 6.0; Arjun weeks 7 and 8 restingHr within 74 to 77. Never change the engine to make a seed pass.

### Task 9: App state store and `/api/checkin`

**Files:** Create `lib/store-types.ts`, `lib/store.ts`, `app/api/checkin/route.ts`; Modify `lib/seed.ts` (add `buildSeedState(): AppState`, which maps `PERSONAS`, `SEED_FLAGS`, `DEMO_TODAY` and the defaults below into an `AppState`); Test `lib/store.test.ts`.

**Interfaces:** Produces
```ts
interface SafetyFlag { id:string; participantId:string; kind:'BP'|'PHQ4'; value:string; raisedAt:string;
  status:'new'|'reviewed'; outcome?:'pending'|'urgent'|'skipped-urgent'|'remeasured-normal'; }
interface AppState { version:1; demoToday:string; role:'employee'|'hr'|'researcher'|null;
  employee:'priya'|'arjun'|'meera'|'newuser'; entries: Record<string,DailyEntry[]>;
  profiles: Record<string,{name:string;heightCm:number;weightKg:number}>;
  microActions: Record<string,{id:string;pickedOn:string;reassessOn:string}|undefined>;
  flags: SafetyFlag[]; audit: Array<{id:string;time:string;user:string;action:string}>;
  hrThreshold:number; eapContact:string; lastReceipt: ReceiptRecord|null; }
```
`ReceiptRecord = {date:string; before:State; after:State; rows:string[]}`. Actions: `setRole(role)`, `setEmployee(id)`, `submitCheckIn(id, entry, result:{before:State; after:State; flags:Array<{kind:'BP'|'PHQ4'; value:string}>})` (appends or replaces the same-date entry, creates one `SafetyFlag` per flag with `outcome:'pending'` for BP, sets `lastReceipt` using `receiptRows`, writes an audit row `CHECK-IN SUBMITTED FOR {id}`), `resolveBp(flagId, outcome)`, `reviewFlag(flagId)`, `pickMicroAction(id, actionId)`, `setHrThreshold(n)`, `advanceDay()`, `advanceWeek()`, `resetDemo()`, plus hook `useAppState(): [AppState, Actions]`. `POST /api/checkin` body `{entries: DailyEntry[]; newEntry: DailyEntry; asOf: string}` returns `{before: Snapshot; after: Snapshot; flags: Array<{kind;value}>; errors?: ...}` with HTTP 400 and `errors` when `validateEntry` fails. `eapContact` default `"Your employer's EAP: 1800-000-0000 (placeholder)"`.

- [ ] **Step 1: Write failing tests** (vitest node env: stub `globalThis.localStorage` with an in-memory object):

```ts
it('loads seed when storage is empty', ...);
it('falls back to seed on corrupt JSON and on version !== 1 (Review Focus 6)', ...);
it('submitCheckIn appends, replaces same-date entry, and records an audit row', ...);
it('advanceDay moves demoToday +1; advanceWeek +7; resetDemo restores seed', ...);
it('POST handler returns 400 with errors for sleepHours 15', async () => {
  const res = await POST(new Request('http://x/api/checkin',{method:'POST',body:JSON.stringify(bad)}));
  expect(res.status).toBe(400);
});
```

- [ ] **Step 2-4:** Fail, implement (store: `useSyncExternalStore` over a module-level state with a `storage` listener; every mutation re-saves `carethread.v1`; the route is a thin wrapper over `computeSnapshot` and `detectSafety` calling `validateEntry` first), pass.

### Task 10: Global shell, role switch, landing

**Files:** Modify `app/layout.tsx`, `app/page.tsx`, `app/globals.css` (add only the classes used below); Create `components/RoleMenu.tsx`, `components/DemoBanner.tsx`.

**Interfaces:** Consumes `useAppState`. Produces `RoleMenu` (header dropdown: Employee, HR, Researcher; routes `/employee`, `/hr`, `/office-dashboard`; for Employee also a persona select Priya, Arjun, Meera, New user), `DemoBanner` (text exactly `Synthetic demo data.`).

- [ ] **Step 1:** In `layout.tsx` render `<DemoBanner />` above `{children}` and `<footer className="ct-footer">Non-diagnostic wellness tool.</footer>` below it (inside `body`).
- [ ] **Step 2:** In `app/page.tsx`: replace the two hero buttons with the same classes pointing to `/employee` and `/office-dashboard`; replace the "Choose your view" section with three cards (Employee with the persona select, HR to `/hr`, Researcher to `/office-dashboard`) using the existing `portal-card` classes; change copy "Log daily signals" stays (daily is correct); remove the SpO₂ mention from the "Physiological Signals" track text; replace "Clinical Context / Labs and BP, context only" with "Clinical Context / Labs, context only (preview)". Keep the onboarding button.
- [ ] **Step 3:** Add `RoleMenu` to the headers of `/employee`, `/check-in`, `/hr`, `/office-dashboard`.
- [ ] **Step 4: Verify.** Run `npm run build` (expect success), then `npm run dev` and open `/`: banner visible, footer visible, three role cards route correctly (HR and Employee routes may 404 until their tasks).

### Task 11: Check-in page

**Files:** Create `app/check-in/page.tsx`; Modify `app/globals.css` (minimal classes only).

**Interfaces:** Consumes `needsWorkLife`, `needsPhq4`, `validateEntry`, `detectSafety`, `useAppState().submitCheckIn`, `POST /api/checkin`. Produces route `/check-in`.

- [ ] **Step 1:** Build the single-page form in this exact order: Sleep hours (stepper in 0.5 steps, also typeable), Sleep quality (five buttons 1 to 5), Strain (0 to 10 slider that shows `Drag to set` until moved), Work-life balance (only when `needsWorkLife`; the existing four-item Likert block is replaced by one 1 to 5 question), PHQ-4 (only when `needsPhq4`; reuse the four existing items, each 0 to 3, tagged `PHQ-4 week`), optional section `Heart rate and blood pressure (optional)` with resting HR and two BP boxes (`/` between them), then a collapsed `More (optional)` holding the existing energy, steps, weight, medication and diet inputs (not scored, not sent to the engine). No SpO₂ field.
- [ ] **Step 2:** Validation: show `validateEntry` messages inline under each field in the existing danger style; Submit stays blocked until every error is fixed or the offending optional field is cleared.
- [ ] **Step 3:** Timer: store `performance.now()` on mount; on submit set `entry.durationMs`.
- [ ] **Step 4:** On submit: POST `/api/checkin`; show `Recalculating…` for 600 ms; call `submitCheckIn`; then navigate in this order: if the response has a BP flag, render `BpFlow` (Task 15) first; then if a PHQ4 flag, render `Phq4Support` (Task 16); then `router.push('/employee')`.
- [ ] **Step 5:** If today's date already has an entry: render `Logged for today.` with a link to `/employee` instead of the form.
- [ ] **Step 6: Verify.** `npm run build`; in the browser as Priya on `/check-in` leave strain untouched and press Submit (expect inline `Required`); enter sleep 15 (expect `Enter 0 to 14`); enter sleep 5.5, quality 3, strain 7 and submit (expect redirect to `/employee`, Task 12 shows WATCH).

### Task 12: Employee dashboard core

**Files:** `git mv app/patient-dashboard app/employee`; Modify `app/employee/page.tsx`, `components/SharedComponents.tsx`; Create `components/StateBadge.tsx`, `components/ConfidencePill.tsx`, `components/WeekStrip.tsx`, `components/DayIcon.tsx`, `lib/icons.ts`.

**Interfaces:** Consumes `computeSnapshot`, `dayRead`, store. `StateBadge({state})` renders the label with spec colours (CALIBRATING renders a progress bar `Week ${min(validWeeks+1,4)} of 4` in `#0EA5E9`); `ConfidencePill({band})`; `DayIcon({name: IconName})` renders the inline equalizer SVG (inRhythm: all five bars `scaleY` between 0.62 and 0.78 in unison, 1.8 s loop; outOfStep: bars `scaleY` between 0.30 and 0.85, 1.6 s loop, delays 0, 0.3, 0.6, 0.15, 0.45 s for bars 1 to 5; scattered: bars `scaleY` keyframes 0.95, 0.12, 1.0, 0.3, 0.95, 0.7 s loop, delays 0, 0.2, 0.1, 0.35, 0.05 s; future: five 10px-tall grey outline bars at the bottom, no animation; bars use `transform-box: fill-box; transform-origin: 50% 100%`); `WeekStrip({entries, baseline, today})` renders Mon to Sun tiles: logged day shows `DayIcon` from `dayRead` (hover or focus shows `Mon: sleep 6.9 h, strain 3, within your usual` or names the signals outside), missed past day a dashed empty tile with no penalty text, today a pulsing dashed slot, future days a grey tile with the `future` icon. Honour `prefers-reduced-motion` by disabling the animations.

- [ ] **Step 1:** Replace the persona selector (`participants.slice(0,6)`) with the persona list from the store; remove the `Demo controls / simulate days passed` slider (replaced by Task 20); replace `Take Assessment` with a link to `/check-in` labelled `Today's check-in`.
- [ ] **Step 2:** Heading: keep `VULNERABILITY PROFILE / {id}` and the `What changed` heading, replace `this month?` with `this week?`; render `StateBadge`, `ConfidencePill`, the reason line (first persistent domain, e.g. `Sleep has been below your usual for 2 of the last 3 weeks`, or `Steady against your usual` for STABLE, `Learning your usual` for CALIBRATING).
- [ ] **Step 3:** Replace the `baseline` block (streak and adherence) with `WeekStrip` plus a text line `{n} of 7 days logged this week`.
- [ ] **Step 4:** Remove emoji from this file.
- [ ] **Step 5: Verify.** `npm run build`; browser: Priya shows a `STABLE` badge and a strip with Mon `inRhythm`, Tue `outOfStep`, Wed dashed, Thu pulsing slot, Fri to Sun grey; after submitting the Thursday entry from Task 11 the badge reads `WATCH` in `#D97706` and Thursday shows a `scattered` icon (sleep 5.5 and strain 7 are both outside Priya's usual); Arjun shows `CONVERGING` with `High`; New user shows the cyan `Week 1 of 4` bar.

### Task 13: Lanes chart, domain cards, why panel

**Files:** Create `components/LanesChart.tsx`, `components/WhyPanel.tsx`; Modify `app/employee/page.tsx`, `components/SharedComponents.tsx` (`DomainCard`).

**Interfaces:** `LanesChart({weeks: WeekResult[], baseline, tooltipSource})` draws three aligned lanes (Sleep, Psych load, Physio) over the last 8 weeks on one shared x-axis; each lane has the baseline band (centre plus or minus spread of the lane's main indicator, drawn as the existing translucent rect style), points at weekly means, circle marker when not adverse and diamond marker plus the text `outside your usual` in the tooltip when adverse, a ribbon above the lanes of 8 coloured state segments, linked hover (one hovered week highlights all three lanes and shows `Sleep 5.5 h, 1.5 h below your usual` style text and the source tag `Manual`, `Wearable` or `Lab`). `WhyPanel({snapshot})` shows each domain's last 3 observed weeks as three marks (adverse or not) with the sentence of the rule (`Persistent when adverse in 2 of the last 3 weeks`). `DomainCard` drops `/ 100` and `Persistence %` and shows the current weekly value in its own unit, direction vs usual, and the 3-week marks.

- [ ] **Step 1:** Remove the `TRAJECTORY / 30 DAYS` `Vulnerability score` panel and its hardcoded `trend`; place `LanesChart` where it was.
- [ ] **Step 2:** Replace the hardcoded `What changed` rows with rows derived from `snapshot.persistentDomains` and `adverseThisWeek`; add `WhyPanel` beneath.
- [ ] **Step 3:** Source tags: `Wearable` for values whose `sources[...] === 'wearable'`, otherwise `Manual`; the clinical context card values carry `Lab`.
- [ ] **Step 4: Verify.** `npm run build`; browser: Priya's Sleep lane shows diamond markers for weeks 8 and 9; Arjun's Sleep and Physio lanes both show diamonds for weeks 7 and 8 with `Wearable` tags; no `/ 100`, no composite number anywhere on the page.

### Task 14: Receipt, privacy card, baseline card, confidence breakdown, micro-action picker, kept extras

**Files:** Create `components/ReceiptCard.tsx`, `components/PrivacyCard.tsx`, `components/BaselineCard.tsx`, `components/MicroActionPicker.tsx`, `lib/engine/insights.ts` (`receiptRows`); Test `lib/engine/insights.test.ts`; Modify `app/employee/page.tsx`, `components/ConfidencePill.tsx`.

**Interfaces:** `receiptRows(entry: DailyEntry, baseline: Baseline|null): string[]` returns e.g. `["Sleep 5.5 h vs your usual 7 h","Strain 7 vs your usual 4"]` (centre rounded to 1 decimal then trailing `.0` dropped), and an empty array when baseline is null. `MicroActionPicker({state, picked, onPick})` renders only when state is WATCH, CONVERGING or CLINICAL_REVIEW with exactly these four options: `Keep a consistent sleep and wake time`, `Take a 10-minute walk after lunch`, `Block one meeting-free hour today`, `Try a 5-minute breathing break`; picking calls `pickMicroAction` which stores `reassessOn = addDays(demoToday, 7)` and the existing `REASSESS ON` block shows that date. `ConfidencePill` shows on hover the sentence `{validWeeks} of 4 weeks valid, {domains} of 3 areas observed. Check in daily to raise this.` `BaselineCard` shows `Your usual: sleep 7 h (plus or minus 0.5), strain 4 (plus or minus 1.5)` and, when the state is not STABLE, `Frozen while you are in Watch or above.`

- [ ] **Step 1: Write failing test** `receiptRows(entry(5.5,3,7), base)` equals the two strings above; `receiptRows(entry, null)` equals `[]`.
- [ ] **Step 2-3:** Fail, implement, pass.
- [ ] **Step 4:** Employee page additions: `ReceiptCard` appears at the top when `state.lastReceipt` is set and dismisses on click; `PrivacyCard` text exactly `HR sees team totals only. Your check-ins and any safety alerts are never shared with HR.`; `BaselineCard`; replace the static `SUGGESTED NEXT STEP` strip with `MicroActionPicker` for WATCH and above and hide the strip for STABLE and CALIBRATING.
- [ ] **Step 5:** Kept extras fixed: BMI chip stays (values from `profiles`); `Lab Reports & Documents` panel gets a `Phase 2 preview` eyebrow and the upload box is non-interactive; remove both `📄` emoji; change `RedoxRadar suggests actions…` copy is handled in Task 23.
- [ ] **Step 6: Verify.** `npx vitest run lib/engine/insights`; `npm run build`; browser: after Priya's Thursday entry the receipt reads `Sleep 5.5 h vs your usual 7 h` and `Strain 7 vs your usual 4`; the picker offers four options; choosing one shows `REASSESS ON 24 DEC 2026`.

### Task 15: BP safety flow

**Files:** Create `components/BpFlow.tsx`; Modify `app/check-in/page.tsx`, `lib/store.ts` (already has `resolveBp`).

**Interfaces:** `BpFlow({reading:{sys:number;dia:number}; flagId:string; onDone:()=>void})`.

- [ ] **Step 1:** On submit, when `detectSafety` returns a `BP` flag, the store has already appended a `SafetyFlag` with `outcome: 'pending'`, status `new`, and an audit row `BP SAFETY FLAG RAISED FOR {id}`.
- [ ] **Step 2:** Screen 1 (full-screen overlay using `assessment-overlay`): heading `Please re-measure after 5 minutes rest.`; the entered reading; two boxes for a new reading (same ranges as the form); buttons `Submit new reading` and `Skip re-measuring`. Add an optional `5:00` countdown that only displays and never blocks the buttons.
- [ ] **Step 3:** If the new reading is still at or above the threshold, or the user skips: set outcome `urgent` or `skipped-urgent` and show screen 2 with heading `Seek medical care today.`, a short line `Your readings were {sys}/{dia}. This tool can't assess this. Please contact a doctor or emergency services today.`, and a `Continue to dashboard` button. If the new reading is below the threshold: outcome `remeasured-normal`, show `Thanks. Your reading was saved.` and continue.
- [ ] **Step 4:** The normal state badge and the saved check-in are unaffected by the flow.
- [ ] **Step 5: Verify.** `npm run build`; browser: as Meera submit a check-in with BP 185/122, then 185/122 again: the urgent screen appears; reload: the flag still exists in the researcher queue (Task 18); the `/hr` page (Task 17) shows no change.

### Task 16: PHQ-4 support screen

**Files:** Create `components/Phq4Support.tsx`; Modify `app/check-in/page.tsx`.

**Interfaces:** `Phq4Support({eapContact:string; onDone:()=>void})`.

- [ ] **Step 1:** On submit with PHQ-4 total at or above 9: store appends a `PHQ4` flag (value is the total) and an audit row.
- [ ] **Step 2:** Screen (overlay, calm styling: existing cream card, no coral): heading `Support is available`, body `You told us things have felt heavy lately. You're not alone.`, `Tele-MANAS 14416` as a link `href="tel:14416"`, the employer EAP line from `state.eapContact`, and `Continue to dashboard`.
- [ ] **Step 3:** If both flags fire on one submit, show `BpFlow` first, then this screen.
- [ ] **Step 4: Verify.** `npm run build`; browser: a PHQ-4 week entry with all four items `Nearly every day` (total 12) shows the screen with `Tele-MANAS 14416`; totals of 8 do not.

### Task 17: HR Hub

**Files:** Create `lib/hr.ts`, `app/hr/page.tsx`; Test `lib/hr.test.ts`.

**Interfaces:** `computeHrHub(members: Array<{team:string; state:State; reportedThisWeek:boolean}>, opts:{threshold:number; minReporting:number}): {summary:string; teams: Array<{team:string; status:'steady'|'attention'|'hidden'; reporting?:number}>}`. The function accepts only those three fields per member, so safety flags and ids cannot leak into it. Summary format `${attn} team${attn===1?'':'s'} need${attn===1?'s':''} check-in, ${steady} steady, ${hidden} hidden.`

- [ ] **Step 1: Write failing tests**

```ts
it('14 reporting is hidden, 15 reporting is shown (spec check 4)', ...)   // Review Focus 5
it('needs attention at exactly 25% of reporting members in WATCH or above', ...)   // 4 of 16
it('counts reporting members, not team size', ...)
it('seed produces "2 teams need check-in, 3 steady, 1 hidden."', ...)
it('raising a safety flag leaves the HR result deeply equal (spec check 3)', () => {
  expect(hrAfterFlag).toEqual(hrBefore);   // built from the same members list, flag state not an input
});
it('Priya flipping to WATCH keeps Engineering Steady', ...)
```

- [ ] **Step 2-4:** Fail, implement (CALIBRATING counts as not WATCH-or-above), pass.
- [ ] **Step 5:** `/hr` page: top summary line; grid of team cards using the existing `change-card` classes; Steady card `Most reporting members show steady patterns` plus `{n} reporting this week`; Needs attention card `A quarter or more of reporting members show a pattern shift` plus `{n} reporting this week`; hidden card exactly `Hidden for privacy: fewer than 15 reporting.` with no number; a small `Updated just now` stamp (client time) and a threshold control labelled `Needs-attention threshold` (store `hrThreshold`, default 25 shown as percent). Footer note `Team-level only. No names, individual states, clinical data or safety flags.` The page imports nothing about flags.
- [ ] **Step 6: Verify.** `npx vitest run lib/hr`; `npm run build`; browser `/hr`: summary line matches; after the Meera BP flow (Task 15) the page is unchanged.

### Task 18: Researcher page

**Files:** Modify `app/office-dashboard/page.tsx`, `lib/shared.ts`.

**Interfaces:** Consumes store, `buildCohort`, `PERSONAS`.

- [ ] **Step 1:** Replace `participants` usage with rows from personas plus cohort: columns `ID`, `STATE`, `CONF.`, `SAFETY FLAG`, `REPORTED THIS WEEK`. Remove `AGE`, `CITY`, `GROUP`, `PSYCH`, `RECOVERY`, `PHYSIO`, `COMP.` and the `Case/Control` filter buttons. Keep search, pagination, and state filter chips using the real states (`All`, `Calibrating`, `Stable`, `Watch`, `Converging`, `Clinical review`) with live counts. The `SAFETY FLAG` cell shows `BP` or `PHQ-4` for members with an unreviewed flag.
- [ ] **Step 2:** `Overview` stats become `Total enrolled` (rows), `Reporting this week`, `Active safety flags`, `Confidence High (n)`; drop `Case / control`.
- [ ] **Step 3:** Rename nav `Safety flags` to `Safety queue`; its list is `state.flags` (live), each row `{participantId} / {BP|PHQ-4} / {value}` with the existing `MARK REVIEWED` button calling `reviewFlag` and writing the existing audit row; a newly arrived flag row gets a one-time highlight (existing `flag-card` plus a 2 s outline class). Move the three non-safety mock entries (`REPEATED POOR RECOVERY`, `PSY SCORE ABOVE 90 / 3 DAYS`, `CONVERGING ACROSS ALL DOMAINS`) into a new nav item `Review notes`.
- [ ] **Step 4:** Remove the `SpO₂ (Optional)` row from `Diagnostics`; keep `Case vs Control` and the correlation matrix as they are. Audit log reads `state.audit` (newest first).
- [ ] **Step 5: Verify.** `npm run build`; browser: after the Meera BP flow the `Safety queue` shows `P-4895 / BP / 185/122` and the nav count increments; marking it reviewed adds an audit row; the table has no age or city.

### Task 19: Weekly reveal and daily discovery

**Files:** Create `components/WeeklyReveal.tsx`, `components/DiscoveryLine.tsx`; Modify `lib/engine/insights.ts`, `app/employee/page.tsx`; Test `lib/engine/insights.test.ts` (append).

**Interfaces:** `weeklyReveal(weekEntries: DailyEntry[], baseline: Baseline|null): {unlocked:boolean; text:string; progress:number}`: unlocked when `weekEntries.length >= 3`; text `You logged ${n} of 7 days. Sleep averaged ${s} h, your usual is ${m} h. Strain averaged ${t}, your usual is ${u}.` (without the two `your usual` clauses when baseline is null); `progress = min(n/3,1)`. `dailyDiscovery(entries: DailyEntry[], asOf: string): string`: if at least 2 weekday and 2 weekend entries exist in the last 28 days and weekend mean sleep exceeds weekday mean by 0.3 h or more, return `Your sleep runs about ${minutes} minutes shorter on workdays than weekends.` (minutes rounded to the nearest 5); otherwise `Your usual sleep is ${centre} h.` when a baseline exists, otherwise `Keep logging to learn your usual.`

- [ ] **Step 1: Write failing tests** for the unlock boundary (2 entries locked, 3 unlocked), the exact text, the weekday and weekend sentence for the seeded Priya (weekend uplift 0.6 and weekday jitter gives about 40 minutes; assert the number is a multiple of 5 and between 35 and 45), and the two fallbacks.
- [ ] **Step 2-3:** Fail, implement, pass.
- [ ] **Step 4:** `WeeklyReveal` shows a thin progress bar and `Unlocks at 3 logged days (n so far)` while locked and the text when unlocked; `DiscoveryLine` shows `Log today to unlock today's discovery.` before today's entry and the sentence after.
- [ ] **Step 5: Verify.** `npx vitest run lib/engine/insights`; `npm run build`; browser: Priya before Thursday shows `Unlocks at 3 logged days (2 so far)`; after Thursday's entry it unlocks and the discovery line appears.

### Task 20: Demo guide, time controls, onboarding fix

**Files:** Create `components/DemoGuide.tsx`; Modify `app/employee/page.tsx`, `components/OnboardingOverlay.tsx`, `app/page.tsx`.

**Interfaces:** `DemoGuide` collapsible side panel, toggled with the key `g` and a small `Demo` button, containing the four beats (1 Priya's check-in: sleep 5.5, quality 3, strain 7; 2 Arjun's dashboard; 3 Meera BP 185/122 entered twice; 4 HR Hub unchanged), the buttons `Advance one day`, `Advance one week`, `Reset demo`, each calling the store action.

- [ ] **Step 1:** Implement `DemoGuide`; mount it in `app/layout.tsx` content so it exists on every page.
- [ ] **Step 2:** Onboarding fixes: show inline `Required` messages when `Next` is blocked on step 1 (name, age, gender, height, weight, work type, overtime) and on the unanswered steps; rename the condition label `Cardiovascular/Heart Disease` to `Heart condition`; on `Submit & Go to Dashboard` write `profiles.newuser = {name, heightCm, weightKg}`, set `employee = 'newuser'`, `role = 'employee'`, and route to `/employee`. The dashboard for New user must show CALIBRATING.
- [ ] **Step 3: Verify.** `npm run build`; browser: `g` toggles the guide; `Reset demo` restores Priya to STABLE; `Advance one week` moves the week strip forward and shows the previous week's days as past; onboarding with empty fields shows errors and the dashboard afterwards uses the entered height and weight in the BMI chip.

### Task 21: Lottie override slot

**Files:** Create `public/lottie/README.md`; Modify `lib/icons.ts`, `components/DayIcon.tsx`, `package.json`.

**Interfaces:** `lib/icons.ts` exports `type IconName = 'inRhythm'|'outOfStep'|'scattered'|'future'` and `LOTTIE: Record<IconName, string|null>` all `null`. `DayIcon` renders `<Lottie animationData=… />` (lazy, client-only) when `LOTTIE[name]` is a non-null path, fetched from `/lottie/…`, otherwise the built-in SVG from Task 12.

- [ ] **Step 1:** Run `npm install lottie-react`.
- [ ] **Step 2:** Implement the override branch; on fetch failure fall back to the SVG silently.
- [ ] **Step 3:** `public/lottie/README.md` states: drop the `.json` files here, set the path in `lib/icons.ts`, check each file's licence, and note Lottie colours are fixed inside the file so they will not follow dark mode.
- [ ] **Step 4: Verify.** `npm run build` passes; with all entries `null` the strip looks identical to Task 12; temporarily point one entry at a missing file and confirm the SVG still renders (then revert it to `null`).

### Task 22: Wording sweep and automated acceptance guard

**Files:** Create `lib/wording.test.ts`; Modify any file the test flags.

**Interfaces:** Test reads every `.tsx` and `.ts` file under `app/` and `components/` and `lib/` (excluding `*.test.ts` and `docs/`).

- [ ] **Step 1: Write failing test**

```ts
const banned = [/oxidative stress detected/i, /oxidative stress is rising/i, /\bdisease\b/i, /\bdiagnosis\b/i, /at risk of/i, /SpO\s?2|SpO₂/, /Vulnerability score/i, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u];
// Allowed exception: the exact phrase "not a diagnostic device" and "No diagnosis" in the existing disclaimers.
```
Allow-list exactly these existing phrases: `Research prototype — not a diagnostic device`, `No real health claims. No diagnosis. Just pattern change.`, `It does not diagnose or treat`; the test removes them before scanning.

- [ ] **Step 2:** Run; fix every hit (replace text, remove emoji) until PASS. **Step 3:** Run `npm test`; all engine, seed, store, hr and wording tests pass.

### Task 23: Rename to CareThread

**Files:** Modify `app/layout.tsx`, `app/page.tsx`, `app/employee/page.tsx`, `app/office-dashboard/page.tsx`, `components/*` containing the old name, `package.json`; search the whole repo case-insensitively for `redox`, `RR-001` and the monogram `RR`.

- [ ] **Step 1:** Replace `RedoxRadar` / `REDOXRADAR` with `CareThread` / `CARETHREAD`, the `RR` monogram with `CT`, `RR-001` with `CT-001` (header, study label, audit ledger header), `package.json` `"name"` with `carethread`, `layout.tsx` title with `CareThread — Track the pattern`. Keep the tagline `Track the pattern. Not the label.` unchanged.
- [ ] **Step 2:** Run the search again; expect zero hits outside `docs/` and `node_modules/` and `.next/`.
- [ ] **Step 3: Verify.** `npm run build` passes; browser: tab title, header wordmark and landing footer all read CareThread. The Vercel project name and URL are changed by the owner in Vercel, not in code.

### Task 24: Mobile responsive pass

**Files:** Modify `app/globals.css` (the existing `@media (max-width:800px)` block, plus one new `@media (max-width:480px)` block); Modify any component from Tasks 10 to 20 whose layout breaks.

- [ ] **Step 1:** Fix the researcher nav on small screens: today `.research-nav .nav-item { display:none }` hides every tab except the active one. Replace it with a single horizontal row (`display:flex; overflow-x:auto; gap`) that shows all nav items, so tabs remain switchable on a phone.
- [ ] **Step 2:** In a new `@media (max-width:480px)` block: `.page-heading h1,.research-header h1` drop to 40px; `.steps,.track-row,.domain-grid,.stats` become one column; `.table-wrap` gets `overflow-x:auto`; `WeekStrip` tiles keep 7 columns with 4px gap and the day icon at 70% of the tile; `LanesChart` keeps its viewBox and scales to width; HR team cards one column; overlays (`.assessment-overlay` and the BP, PHQ-4 and check-in screens) use full width with internal scroll; every button and option at least 44px tall.
- [ ] **Step 3: Verify.** `npm run build`; in the browser pane set the `mobile` preset (375x812) and open `/`, `/check-in` (as Priya), `/employee` (Priya, Arjun, New user), `/hr`, `/office-dashboard` (every nav tab), plus the onboarding overlay, the BP flow and the PHQ-4 screen. For each: `document.documentElement.scrollWidth <= 375` is true, nothing overlaps, every control is tappable. Reset the preset to `desktop` afterwards.

### Task 25: Final verification and backup video

- [ ] **Step 1:** Run `npm test` and `npm run build`; both must pass with no new warnings versus Task 1.
- [ ] **Step 2:** In the browser, walk the 9 acceptance checks and tick each: (1) Priya WATCH after the Thursday entry; (2) New user CALIBRATING until the 4th valid week (use `Advance one day` with entries on three days per week for four weeks); (3) Meera BP 185/122 twice shows the urgent screen and `/hr` is unchanged; (4) 14 reporting hides a team (covered by `lib/hr.test.ts`; also check Design on screen); (5) the Low-confidence cap (covered by Task 5 and 6 tests; also check Arjun after advancing several weeks shows WATCH); (6) one normal week does not return to STABLE and two do (covered by Task 6); (7) PHQ-4 total 9 or more shows Tele-MANAS 14416; (8) `npm test` wording guard passes; (9) the recorded backup video exists.
- [ ] **Step 3:** Time the check-in on the demo script three times; the on-page logged `durationMs` for each should be under 45 000 ms (target for the usability test). Report the three values.
- [ ] **Step 4:** Rehearse the 3-minute order: Priya check-in, Arjun dashboard, Meera BP twice, HR Hub unchanged; use `Reset demo` between runs. Record the backup video and save it offline (this step is done by a person, not by the code).

## Needs the owner outside the code

1. Place any Lottie files in `public/lottie/` and set their paths in `lib/icons.ts` (Task 21).
2. Rename the Vercel project or add a domain for CareThread.
3. Run a quick name and domain check for "CareThread" before presenting.
4. Record and store the backup demo video.
5. Replace the placeholder EAP contact text in `lib/store-types.ts` default if a real contact is wanted.
