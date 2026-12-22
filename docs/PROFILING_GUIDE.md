# Manual profiling guide (React DevTools / Chrome DevTools / Lighthouse)

The numbers in the report are collected automatically by `scripts/` (React `<Profiler>` API,
Long Tasks API, Event Timing API, Chrome traces and Lighthouse). For the oral defence it is
useful to reproduce the key findings interactively with the browser tools. All steps below
use the **same production profiling builds** as the benchmark.

## 0. Start both versions

```bash
cd initial   && npm install && npm run build:profiling && npm run preview:profiling   # http://localhost:4183
cd optimized && npm install && npm run build:profiling && npm run preview:profiling   # http://localhost:4184
```

Add `?hud` to the URL to show the in-app Profiler HUD (commits, last commit duration,
Σ render time, number of `TableRow` renders, DOM size).

## 1. React DevTools Profiler (Task 1 – unnecessary renders)

1. Install the *React Developer Tools* extension, open DevTools → **⚛ Profiler**.
2. ⚙ Settings → *Profiler* → enable **“Record why each component rendered while profiling”**;
   *Components* → enable **“Highlight updates when components render”**.
3. Initial version (`:4183`): press ● Record, wait 3 s without touching anything, type `loam`
   in the search box, stop.
   - Flamegraph: every second there is a commit where `App → Dashboard → DataTable → TableRow ×5000`
     and `FieldHeatmap` re-render; *“Why did this render?” → “Hook 1 changed”* (the clock state in `App`).
   - Ranked chart: `DataTable`/`TableRow` and `App` (pipeline in render) are at the top.
   - Screenshot: flamegraph of one clock-tick commit + the “why did this render” tooltip.
4. Optimized version (`:4184`): same recording.
   - Clock-tick commits contain only `SyncClock` (≈0.1 ms).
   - Typing re-renders `ControlsPanel` immediately and `DataTable` + ~20 visible `TableRow`s
     in a deferred commit; `FieldHeatmap`/`HeatmapCells`, `SummaryStats` and `DetailPanel` are greyed out (memoised).

## 2. Chrome DevTools Performance panel

1. DevTools → **Performance**, CPU: *No throttling* (or 4× for a mobile-like profile), ● Record.
2. Type `loam` in the search box, stop.
3. Initial: a series of red-flagged *Long tasks* (≈ 0.4–1 s each); bottom-up view shows
   `analyzeField → computeZones / computeTemporalFeatures`, `localeCompare`, React `commitRoot`
   and huge *Recalculate Style / Layout* blocks (≈ 80 000 DOM nodes).
4. Optimized: no long tasks; short `Event: keydown/input` tasks (< 16 ms).
5. The traces recorded by the benchmark can be loaded directly:
   *Performance → ⤒ Load profile* → `results/traces/initial-search.json.gz` / `optimized-search.json.gz`.

Memory: *Memory → Heap snapshot* after load (initial ≈ 60+ MB, optimized ≈ 15–25 MB).

## 3. Lighthouse

Use the **non-profiling** production builds (`npm run build && npm run preview`,
ports 4173 / 4174), DevTools → **Lighthouse** → *Performance*, mode *Navigation*, device
*Mobile* and *Desktop*. HTML reports of the median automated runs are in `results/lighthouse/`.

## 4. Bundle analysis

`npm run build` writes `stats/bundle-treemap.html` (rollup-plugin-visualizer) in each app;
copies are in `docs/bundle/`. Compare the single 1.2 MB `index-*.js` of the initial build
with the split output (entry + `react-vendor` on the critical path; `charts`, `jspdf`,
route chunks loaded on demand) of the optimized build.
