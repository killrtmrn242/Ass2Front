# Precision-N — performance profiling and optimisation of a data-intensive React dashboard

**Assignment 2 · Rendering Performance, Profiling, Memoization, Virtualization and Code Splitting (LO3)**

Precision-N is the frontend of the dissertation project *“Development of methods for
spatio-temporal analysis of satellite data for variable-rate nitrogen fertilisation”*.
For every 20 × 20 m cell of a 200 ha winter-wheat field (**5 000 records**) it processes a
season of Sentinel-2 L2A observations (24 acquisitions × NDVI/NDRE/cloud mask = 240 000
values) and turns them into a variable-rate nitrogen (VRN) prescription:

1. cloud-gap filling + Savitzky–Golay smoothing, phenology metrics (peak NDVI, AUC, NDRE slope);
2. management zones (k-means++ on temporal features + elevation);
3. 3 × 3 focal mean of NDRE at the selected acquisition date;
4. sufficiency index against a virtual N-rich strip and the Holland & Schepers (2010) N model;
5. field map, sortable/filterable 5 000-row grid, per-cell time-series chart, analytics view,
   prescription export (PDF / CSV / GeoJSON).

The repository contains the same application twice:

| Folder | What it is |
|---|---|
| [`initial/`](initial) | Unoptimised version with realistic performance problems (marked `PERF-ISSUE #n` in the code) |
| [`optimized/`](optimized) | Optimised version (changes marked `OPT #n`) |
| [`scripts/`](scripts) | Automated benchmark: React Profiler, Long Tasks, Event Timing, Chrome traces, Lighthouse, bundle analysis, screenshots, figures |
| [`results/`](results) | Raw and summarised measurements, Lighthouse HTML reports, Chrome traces |
| [`docs/`](docs) | Technical report, comparison table, figures, screenshots, bundle treemaps, profiling guide |

Data are synthetic but physically plausible (double-logistic phenology, red-edge response to N
deficiency, cloud events) and generated with a fixed seed, so every benchmark run uses identical data.

## Run

Requirements: Node.js ≥ 20, Google Chrome (for the benchmark).

```bash
cd initial   && npm install && npm run dev        # http://localhost:5173
cd optimized && npm install && npm run dev
```

Production builds (used for all measurements):

```bash
npm run build && npm run preview                       # initial :4173 / optimized :4174 (Lighthouse)
npm run build:profiling && npm run preview:profiling   # initial :4183 / optimized :4184 (React Profiler enabled)
```

Append `?hud` to the URL to show the in-app Profiler HUD.

### Benchmark

```bash
cd scripts && npm install
node bundles.mjs          # bundle sizes -> results/bundles.json
RUNS=5 node measure.mjs   # runtime scenario -> results/measure-summary.json (+ Chrome traces)
RUNS=3 node lighthouse.mjs
node screenshots.mjs
python figures.py         # docs/figures/*.png + docs/comparison.md
```

## Performance problems (initial) → optimisations (optimized)

| # | Problem in `initial/` | Fix in `optimized/` | Technique |
|---|---|---|---|
| 1 | 1-second “next Sentinel-2 overpass” clock is state of the root `App` → whole tree (5 000 rows + 5 000 map cells) re-renders every second | Clock moved into a tiny `SyncClock` component; `Header` wrapped in `React.memo` | State colocation, `React.memo` |
| 2 | All 5 000 table rows (≈ 16 DOM nodes each incl. an SVG sparkline) are mounted — ≈ 80 000 DOM nodes | `react-window` `List` renders only visible rows (+6 overscan); memoised `TableRow` | Virtualisation, `React.memo` |
| 3 | Complete spatio-temporal pipeline (`analyzeField`) runs in `App` on every render | Pipeline split into 4 stages, each in its own `useMemo` with exact dependencies | `useMemo` (layered memoisation) |
| 4 | Filtering + sorting in render, `localeCompare` with options per comparison; 6 lodash passes for KPIs | Memoised filter/sort, numeric compare + one shared `Intl.Collator`, `useDeferredValue` for the query; single-pass KPIs | `useMemo`, `useDeferredValue` |
| 5 | Inline arrow callbacks / new objects as props, no memoised components | `useCallback` for `onSelect`, `onSort`, `onParamChange`; `React.memo` on panels; delegated click handlers | `useCallback`, `React.memo` |
| 6 | 5 000 `<rect>`s with 5 000 inline click handlers re-created on every render; selection redraws the whole map | Memoised `HeatmapCells` layer depends only on (records, metric); selection is a 1-element overlay; one delegated handler | `React.memo`, component splitting |
| 7 | All routes, recharts, jsPDF eagerly imported | `React.lazy` + `Suspense` for routes and the detail chart; `import('jspdf')` on click | Route- and component-level code splitting |
| 8 | One 1.2 MB JS bundle; full lodash | Vendor chunks (`react-vendor`, `charts`), lodash removed | Bundle optimisation |

## Results

See [`docs/comparison.md`](docs/comparison.md) for the full before/after table and
[`docs/Assignment2_Report.docx`](docs/Assignment2_Report.docx) for the technical report.

| Metric | Initial | Optimized | Change |
|---|---:|---:|---:|
| Load (profiling build) · First React commit (dashboard mounted) | 716 ms | 312 ms | −56.5 % |
| Load (profiling build) · DOM nodes after load | 80,117 | 5,466 | −93.2 % |
| Load (profiling build) · JS heap after load (after GC) | 63.2 MB | 16.5 MB | −73.8 % |
| Type search · Worst interaction latency (input → next frame) | 1,140 ms | 20 ms | −98.3 % |
| Sort ×2 · Worst interaction latency (input → next frame) | 1,686 ms | 16 ms | −99.0 % |
| N_opt slider ×5 · Worst interaction latency (input → next frame) | 3,101 ms | 85 ms | −97.3 % |
| Idle 5 s · Total blocking time | 2,607 ms | 0 ms | −100.0 % |
| Scroll table · Average FPS while scrolling | 5.7 fps | 124.9 fps | ×22 |
| Bundle · JS on critical path (gzip) | 364.0 KB | 93.0 KB | −74.5 % |
| Lighthouse (mobile) · Performance score | 70 /100 | 92 /100 | +22 pts |
| Lighthouse (mobile) · Total Blocking Time | 19,935 ms | 348 ms | −98.3 % |
| Lighthouse (desktop) · Performance score | 69 /100 | 100 /100 | +31 pts |

Medians of 5 runs (runtime, headless Chrome 1440×900) and 3 runs (Lighthouse). Figures: [`docs/figures`](docs/figures), screenshots: [`docs/screenshots`](docs/screenshots).

