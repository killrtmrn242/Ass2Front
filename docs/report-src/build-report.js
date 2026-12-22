/* Generates docs/Assignment2_Report.docx from results/*.json, docs/figures and docs/screenshots. */
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType,
  ShadingType, ImageRun, LevelFormat, BorderStyle, Footer, PageNumber, PageBreak,
} = require('docx');

const ROOT = path.resolve(__dirname, '..', '..');
const RES = path.join(ROOT, 'results');
const FIG = path.join(ROOT, 'docs', 'figures');
const SHOT = path.join(ROOT, 'docs', 'screenshots');
const J = (f) => JSON.parse(fs.readFileSync(path.join(RES, f), 'utf8'));
const M = J('measure-summary.json');
const B = J('bundles.json');
const LH = fs.existsSync(path.join(RES, 'lighthouse-summary.json')) ? J('lighthouse-summary.json') : null;
const I = M.initial;
const O = M.optimized;

// ---------- helpers ----------
const FONT = 'Calibri';
const n0 = (v) => Math.round(v).toLocaleString('en-US');
const n1 = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const red = (a, b) => (a ? ((a - b) / a) * 100 : 0);
const pct = (a, b) => `${n1(red(a, b))} %`;
const fac = (a, b) => (b > 0 ? `×${a / b >= 100 ? n0(a / b) : n1(a / b)}` : '—');

function runs(text, opts = {}) {
  // **bold** and `code` inline markup
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|(?<![\w])_[^_]+_(?![\w]))/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...opts }));
    const t = m[0];
    if (t.startsWith('**')) out.push(new TextRun({ text: t.slice(2, -2), bold: true, ...opts }));
    else if (t.startsWith('`')) out.push(new TextRun({ text: t.slice(1, -1), font: 'Consolas', size: 19, ...opts }));
    else out.push(new TextRun({ text: t.slice(1, -1), italics: true, ...opts }));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...opts }));
  return out;
}
const P = (text, o = {}) => new Paragraph({ children: runs(text), spacing: { after: 100, line: 264 }, alignment: AlignmentType.JUSTIFIED, ...o });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const BL = (t) => new Paragraph({ numbering: { reference: 'bullets', level: 0 }, children: runs(t), spacing: { after: 50, line: 252 } });
const CAP = (t) => new Paragraph({ children: [new TextRun({ text: t, italics: true, size: 18, color: '555555' })], alignment: AlignmentType.CENTER, spacing: { after: 160 } });
const CODE = (lines) =>
  lines.map(
    (l, i) =>
      new Paragraph({
        children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 17 })],
        shading: { type: ShadingType.CLEAR, fill: 'F3F5F2', color: 'auto' },
        spacing: { after: i === lines.length - 1 ? 120 : 0, line: 228 },
        indent: { left: 140 },
      }),
  );

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
function IMG(file, widthPx, caption) {
  const s = pngSize(file);
  const h = Math.round((widthPx * s.h) / s.w);
  return [
    new Paragraph({
      children: [new ImageRun({ type: 'png', data: fs.readFileSync(file), transformation: { width: widthPx, height: h } })],
      alignment: AlignmentType.CENTER,
      spacing: { before: 60, after: 40 },
      keepNext: true,
    }),
    CAP(caption),
  ];
}

const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFC8BC' };
const borders = { top: border, bottom: border, left: border, right: border };
function TABLE(header, rows, widths, opts = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (t, i, head, shade) =>
    new TableCell({
      borders,
      width: { size: widths[i], type: WidthType.DXA },
      shading: head ? { type: ShadingType.CLEAR, fill: '1F4D25', color: 'auto' } : shade ? { type: ShadingType.CLEAR, fill: 'F4F7F2', color: 'auto' } : undefined,
      margins: { top: 40, bottom: 40, left: 80, right: 80 },
      children: [
        new Paragraph({
          alignment: i > 0 && opts.numeric !== false && i >= (opts.firstNumeric ?? 1) ? AlignmentType.RIGHT : AlignmentType.LEFT,
          children: runs(String(t), { size: opts.size || 18, color: head ? 'FFFFFF' : undefined, bold: head || undefined }),
        }),
      ],
    });
  return new Table({
    width: { size: total, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: header.map((h, i) => cell(h, i, true)) }),
      ...rows.map((r, ri) => new TableRow({ children: r.map((t, i) => cell(t, i, false, ri % 2 === 1)) })),
    ],
  });
}

// ---------- data ----------
const S = (k) => [I.steps[k], O.steps[k]];
const [idleI, idleO] = S('idle5s');
const [srI, srO] = S('search');
const [soI, soO] = S('sort');
const [seI, seO] = S('select');
const [noI, noO] = S('nOpt');
const [daI, daO] = S('date');
const [scI, scO] = S('scroll');
const [naI, naO] = S('navigate');
const [clI, clO] = S('clearSearch');
const TI = B.initial.totals;
const TO = B.optimized.totals;
const lhm = LH && LH.mobile ? [LH.mobile.initial.median, LH.mobile.optimized.median] : null;
const lhd = LH && LH.desktop ? [LH.desktop.initial.median, LH.desktop.optimized.median] : null;
const interactive = ['search', 'clearSearch', 'sort', 'select', 'nOpt', 'date'];
const sumI = interactive.reduce((a, k) => a + I.steps[k].renderTime, 0);
const sumO = interactive.reduce((a, k) => a + O.steps[k].renderTime, 0);
const tbtI = interactive.reduce((a, k) => a + I.steps[k].tbt, 0);
const tbtO = interactive.reduce((a, k) => a + O.steps[k].tbt, 0);
const worstI = Math.max(...interactive.map((k) => I.steps[k].maxInput));
const worstO = Math.max(...interactive.map((k) => O.steps[k].maxInput));
const rowsPerIdleCommit = idleI.renders.TableRow / Math.max(1, idleI.commits);

// ---------- content ----------
const children = [];
const add = (...x) => x.flat().forEach((e) => children.push(e));

add(
  new Paragraph({ children: [new TextRun({ text: 'ASSIGNMENT 2', bold: true, size: 20, color: '2E7D32' })], spacing: { after: 40 } }),
  new Paragraph({
    children: [new TextRun({ text: 'Performance Profiling and Optimization of a Data-Intensive Frontend Application', bold: true, size: 34, font: FONT })],
    spacing: { after: 80 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Case study: “Precision-N” — a Sentinel-2 dashboard for variable-rate nitrogen fertilisation (React 19)', size: 22, color: '444444' })],
    spacing: { after: 60 },
  }),
  new Paragraph({
    children: [new TextRun({ text: 'Student: ____________________     Group: ________     Date: December 2026', size: 20, color: '444444' })],
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '2E7D32', space: 4 } },
    spacing: { after: 200 },
  }),
);

// 1. Introduction
add(
  H1('1. Application and context'),
  P(
    'The application is the frontend of my dissertation project **“Development of methods for spatio-temporal analysis of satellite data for variable-rate nitrogen fertilisation”**. ' +
      'An agronomist uses it to turn a season of Sentinel-2 L2A observations into a variable-rate nitrogen (VRN) prescription map. The demo field (200 ha of winter wheat) is divided into ' +
      '**5 000 elementary 20 × 20 m cells**; each cell stores 24 acquisitions (5-day revisit, April–July) of NDVI, the red-edge index NDRE and a cloud mask — 240 000 observations in total. ' +
      'Data are synthetic but physically plausible (double-logistic phenology, red-edge response to N deficiency, cloud events) and generated with a fixed seed, so every measurement works on identical data.',
  ),
  P('The client-side analysis pipeline is the computational core that the dissertation develops:'),
  BL('**Temporal stage:** cloud-gap filling (linear interpolation over the mask), Savitzky–Golay smoothing (window 5, order 2), phenology metrics — peak NDVI and its date, seasonal NDVI integral (AUC), NDRE green-up slope.'),
  BL('**Zoning:** k-means++ on standardised temporal features and elevation → 3–6 management zones ranked by canopy vigour.'),
  BL('**Spatial stage:** 3 × 3 focal mean of NDRE at the selected acquisition date.'),
  BL('**Nitrogen stage:** sufficiency index SI = NDRE / NDRE_ref (virtual N-rich strip = field percentile) and the Holland & Schepers (2010) model N = N_opt·√((1 − SI)/ΔSI).'),
  P(
    'The UI (React 19 + Vite 8, React Router 7, recharts, jsPDF) consists of a dashboard (filters and agronomic parameters, KPI cards, a 5 000-cell SVG field map, a per-cell time-series chart and a **sortable/filterable 5 000-row data grid** with SVG sparklines), an analytics view with four charts, a prescription view with PDF/CSV/GeoJSON export and a methodology page. ' +
      'The repository contains the **initial** version with deliberate, realistic problems (`PERF-ISSUE #n` comments) and the **optimized** version (`OPT #n` comments).',
  ),
);

// 2. Method
add(
  H1('2. Measurement methodology'),
  P(
    'All measurements use production builds. Runtime metrics use a _profiling_ production build (`react-dom/client` aliased to `react-dom/profiling`) so that the React `<Profiler>` API works in minified code; Lighthouse uses the normal build. ' +
      'Both versions contain identical instrumentation (`src/perf/instrumentation.js`): Profiler commits (`actualDuration`), a per-component render counter hook, the Long Tasks API (> 50 ms) and an **input → next frame latency** probe (from the hardware timestamp of the event, including queueing behind other work, to the first animation frame after the handlers and the synchronous React update) — an INP-like metric. The Event Timing API was recorded as well but proved unreliable in headless Chrome, which often delivers no paint feedback after an update, so the event duration stretched to the next user input. ' +
      `A Puppeteer script (\`scripts/measure.mjs\`) drives headless Chrome (1440 × 900, no CPU throttling, cache disabled) through the same scenario: load → idle 5 s → type “loam” → clear → sort by N rate twice → select 3 rows → N_opt slider × 5 → date slider × 2 → scroll the grid → open Analytics. ` +
      `Each version was run **${M.meta.runs} times** (alternating order) and the **median** is reported. A Chrome performance trace is recorded for the search step. ` +
      `Lighthouse 13 (\`scripts/lighthouse.mjs\`) was run ${LH ? LH.meta.runs : 3} times per preset (mobile: 4× CPU slowdown + slow 4G; desktop), bundles were analysed with rollup-plugin-visualizer and \`scripts/bundles.mjs\`. ` +
      '`docs/PROFILING_GUIDE.md` describes how to reproduce the same findings interactively with the React DevTools Profiler and the Chrome Performance panel (used for the oral defence).',
  ),
);

// 3. Task 1
add(
  H1('3. Task 1 — Initial performance analysis'),
  P(
    `The initial build already looks slow on load: the dashboard is committed after **${n0(I.load.firstCommit)} ms**, the first render alone takes ${n0(I.load.mountRender)} ms (Profiler), the page contains **${n0(I.load.domNodes)} DOM nodes** and ${n1(I.load.heapMB)} MB of JS heap.` +
      (lhm ? ` Lighthouse (mobile) scores it **${lhm[0].score}/100** with LCP ${n1(lhm[0].lcp / 1000)} s and TBT ${n0(lhm[0].tbt)} ms.` : '') +
      ` Interaction is worse: typing four letters in the search box produces a worst input → next-frame latency of **${n0(srI.maxInput)} ms**, sorting ${n0(soI.maxInput)} ms and moving a slider ${n0(noI.maxInput)} ms (INP “good” threshold: 200 ms). Even with **no user input** the main thread is blocked for ${n0(idleI.tbt)} ms out of 5 s.`,
  ),
  P(
    'The React Profiler API data (the same data the React DevTools Profiler visualises), the per-component render counters, the long-task log and the Chrome trace show where the time goes. Table 1 lists the bottlenecks found, the evidence and the responsible components.',
  ),
  TABLE(
    ['#', 'Bottleneck (initial)', 'Evidence from profiling', 'Component'],
    [
      ['1', 'Clock state (`setInterval` 1 s) in the root component', `${idleI.commits} commits in 5 s idle, each re-renders ~${n0(rowsPerIdleCommit)} TableRows + 5 000 map rects`, 'App → everything'],
      ['2', 'No virtualisation: 5 000 rows × ~16 nodes with SVG sparklines', `${n0(I.load.domNodes)} DOM nodes; scrolling at ${n1(scI.scroll.avgFps)} FPS, p95 frame ${n0(scI.scroll.p95FrameMs)} ms`, 'DataTable / TableRow'],
      ['3', 'Whole analysis pipeline (gap filling, SG, k-means, focal, N) executed in render', `the pipeline re-runs on every commit incl. clock ticks; mount render ${n0(I.load.mountRender)} ms`, 'App'],
      ['4', 'Unmemoised filter + sort with `localeCompare(…, {numeric})`; 6 lodash passes for KPIs', `sort step: max commit ${n0(soI.maxCommit)} ms, input latency ${n0(soI.maxInput)} ms`, 'Dashboard, SummaryStats'],
      ['5', 'Inline callbacks / new objects as props, no `React.memo`', 'Every child renders on every commit (render count = commit count for all panels)', 'all panels'],
      ['6', '5 000 SVG `<rect>`s with 5 000 inline click handlers', 'Map re-rendered on clock ticks, typing, sorting, selection', 'FieldHeatmap'],
      ['7–8', 'All routes, recharts, jsPDF, lodash in one eager bundle', `${n0(TI.initialJsRawKB)} KB JS (${n0(TI.initialJsGzipKB)} KB gzip) on the critical path in one file${lhm ? `; Lighthouse “unused JavaScript” ${n0(lhm[0].unusedJs)} KB` : ''}`, 'App imports'],
    ],
    [450, 3000, 3900, 1700],
    { numeric: false },
  ),
  CAP('Table 1 — Bottlenecks identified in the initial version.'),
  P(
    `Fig. 1 shows the render counts per component. In 5 seconds of idling the initial version renders every panel ${idleI.renders.App || 0} times and **${n0(idleI.renders.TableRow || 0)} table rows**, although nothing visible except a countdown changes. ` +
      'The issues reinforce each other: because one commit (pipeline + 5 000 rows + 5 000 rects + layout of ~80 000 nodes) takes longer than the clock period, timer callbacks queue up and the application enters a “render storm” in which user input waits behind clock-driven renders — this is why the interaction latencies reach seconds.',
  ),
  ...IMG(path.join(FIG, 'fig3-render-counts.png'), 600, 'Fig. 1 — Renders per component (Profiler render counter), median of runs. Initial vs optimized.'),
);

// 4. Task 2
add(
  H1('4. Task 2 — Rendering optimization'),
  H2('4.1 State colocation + React.memo (issue 1)'),
  P('The countdown state was moved from `App` into a dedicated `SyncClock` component inside a memoised `Header`. A clock tick now commits a single text node:'),
  ...CODE([
    'function SyncClock() {                       // only this component owns the timer',
    '  const [now, setNow] = useState(() => Date.now());',
    '  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000);',
    '                    return () => clearInterval(t); }, []);',
    '  return <small>next Sentinel-2 overpass in {countdown(now)}</small>;',
    '}',
    'export default memo(Header);',
  ]),
  H2('4.2 useMemo — layered memoisation of the analysis pipeline (issues 3, 4)'),
  P(
    'Instead of one `analyzeField()` call per render, each stage is cached with exactly the inputs it depends on. Typing, sorting and row selection no longer execute any analysis; moving the N_opt slider recomputes only stage 4 (≈ 1 ms instead of the full pipeline), the date slider only stages 3–4.',
  ),
  ...CODE([
    'const features = useMemo(() => computeTemporalFeatures(field), []);',
    'const zones    = useMemo(() => computeZones(features, k), [features, k]);',
    'const focal    = useMemo(() => computeSpatialNdre(features, rows, cols, dateIndex), [features, dateIndex]);',
    'const records  = useMemo(() => computeNitrogen(features, zones, focal, dateIndex, {nOpt, deltaSi, refPercentile}),',
    '                         [features, zones, focal, dateIndex, nOpt, deltaSi, refPercentile]);',
  ]),
  P(
    'Filtering/sorting is memoised on `[records, deferredSearch, zoneFilter, onlyNeedsN, sort]`, numbers are compared numerically and strings with one shared `Intl.Collator`; the KPI cards use one single-pass `useMemo` instead of six lodash passes. `useDeferredValue(search)` keeps the text box responsive while the grid is filtered in an interruptible low-priority render.',
  ),
  H2('4.3 useCallback + React.memo — stable props (issues 5, 6)'),
  P(
    '`ControlsPanel`, `SummaryStats`, `FieldHeatmap`, `DataTable`, `DetailPanel` and `TableRow` are wrapped in `React.memo`. Their callback props are stabilised with `useCallback` and functional state updates (`setSort(s => …)`, `setParams(p => ({...p, [key]: value}))`), otherwise a new function on every render would defeat memoisation. ' +
      'The field map was split: the 5 000-rect layer `HeatmapCells` depends only on `(records, metric)`, the selected cell is drawn by a one-element overlay, and one delegated `onClick` on `<svg>` (reading `data-i`) replaces 5 000 closures.',
  ),
  H2('4.4 List virtualisation with react-window (issue 2)'),
  P(
    `The grid uses \`react-window\` 2 (\`List\`, fixed 34 px rows, overscan 6, \`rowKey\` by cell id). Only ~23 of 5 000 rows are mounted; DOM size after load fell from ${n0(I.load.domNodes)} to **${n0(O.load.domNodes)} nodes**, and scrolling to the bottom of the grid now runs at ${n0(scO.scroll.avgFps)} FPS (p95 frame ${n1(scO.scroll.p95FrameMs)} ms) instead of ${n1(scI.scroll.avgFps)} FPS.`,
  ),
  ...CODE([
    '<List rowComponent={TableRow} rowCount={rows.length} rowHeight={34} overscanCount={6}',
    '      rowKey={rowKey} rowProps={{ rows, selectedId, onSelect: handleRowClick }} style={{ height: 560 }} />',
  ]),
);

// 5. Task 3
const lazyList = B.optimized.assets.filter((a) => a.type === 'js' && !a.critical).slice(0, 6);
add(
  H1('5. Task 3 — Loading optimization'),
  P(
    'Code splitting was applied at two levels. **Route level:** `Analytics`, `Prescription` and `Methodology` are loaded with `React.lazy` inside one `<Suspense>` boundary. **Component level:** the recharts-based `DetailChart` is lazy (it is needed only after a cell is selected; a skeleton is shown meanwhile), jsPDF is imported with `await import(\'jspdf\')` inside the export button handler, and the diagnostic HUD is fetched only with `?hud`. ' +
      'lodash was removed (native single-pass loops), and the Vite 8/Rolldown `codeSplitting.groups` option puts React/Router into a long-term-cacheable `react-vendor` chunk and the charting stack (recharts, d3, Redux Toolkit) into a `charts` chunk used only by lazy views.',
  ),
  TABLE(
    ['Bundle metric', 'Initial', 'Optimized', 'Change'],
    [
      ['JS files emitted', TI.jsFiles, TO.jsFiles, ''],
      ['JS on critical path (raw)', `${n1(TI.initialJsRawKB)} KB`, `${n1(TO.initialJsRawKB)} KB`, `−${pct(TI.initialJsRawKB, TO.initialJsRawKB)}`],
      ['JS on critical path (gzip)', `${n1(TI.initialJsGzipKB)} KB`, `${n1(TO.initialJsGzipKB)} KB`, `−${pct(TI.initialJsGzipKB, TO.initialJsGzipKB)}`],
      ['JS on critical path (brotli)', `${n1(TI.initialJsBrotliKB)} KB`, `${n1(TO.initialJsBrotliKB)} KB`, `−${pct(TI.initialJsBrotliKB, TO.initialJsBrotliKB)}`],
      ['Deferred (lazy) JS', `${n1(TI.lazyJsRawKB)} KB`, `${n1(TO.lazyJsRawKB)} KB`, ''],
      ['Total JS emitted', `${n1(TI.allJsRawKB)} KB`, `${n1(TO.allJsRawKB)} KB`, `−${pct(TI.allJsRawKB, TO.allJsRawKB)}`],
    ],
    [3700, 1800, 1800, 1700],
  ),
  CAP('Table 2 — Bundle analysis (Vite 8 production build, rollup-plugin-visualizer).'),
  P(
    `The critical path shrank from one ${n0(TI.initialJsRawKB)} KB file to ${TO.initialJsFiles} files of ${n0(TO.initialJsRawKB)} KB (entry ${n1(B.optimized.assets.find((a) => a.critical && a.file.startsWith('index-') && a.type === 'js').rawKB)} KB + react-vendor). ` +
      `The largest deferred chunks are ${lazyList.slice(0, 4).map((a) => `${a.file.replace(/-[\w-]{8}\.js$/, '')} (${n0(a.rawKB)} KB)`).join(', ')}. ` +
      `In the browser this reduced the JS downloaded and parsed on load from ${n0(I.load.jsDecodedKB)} KB to ${n0(O.load.jsDecodedKB)} KB and first contentful paint (profiling build, local server) from ${n0(I.load.fcp)} ms to ${n0(O.load.fcp)} ms.` +
      (lhm ? ` Under Lighthouse mobile conditions FCP went from ${n1(lhm[0].fcp / 1000)} s to ${n1(lhm[1].fcp / 1000)} s and LCP from ${n1(lhm[0].lcp / 1000)} s to ${n1(lhm[1].lcp / 1000)} s.` : ''),
  ),
  ...IMG(path.join(FIG, 'fig4-bundles.png'), 520, 'Fig. 2 — JavaScript on the critical path vs. deferred chunks (treemaps: docs/screenshots/05–06).'),
);

// 6. Task 4
const cmp = (label, a, b, unit, d = 0) => [label, `${d ? n1(a) : n0(a)} ${unit}`, `${d ? n1(b) : n0(b)} ${unit}`, b <= a ? `−${pct(a, b)}` : `+${n1(((b - a) / a) * 100)} %`];
const evalRows = [
  cmp('First React commit (dashboard ready)', I.load.firstCommit, O.load.firstCommit, 'ms'),
  cmp('Mount render duration (Profiler)', I.load.mountRender, O.load.mountRender, 'ms', 1),
  cmp('DOM nodes after load', I.load.domNodes, O.load.domNodes, ''),
  cmp('JS heap after load (after GC)', I.load.heapMB, O.load.heapMB, 'MB', 1),
  cmp('Blocking time, 5 s idle', idleI.tbt, idleO.tbt, 'ms'),
  cmp('Search “loam”: worst input latency', srI.maxInput, srO.maxInput, 'ms'),
  cmp('Search: Σ React render time', srI.renderTime, srO.renderTime, 'ms', 1),
  cmp('Clear search: worst input latency', clI.maxInput, clO.maxInput, 'ms'),
  cmp('Sort × 2: worst input latency', soI.maxInput, soO.maxInput, 'ms'),
  cmp('Select 3 rows: worst input latency', seI.maxInput, seO.maxInput, 'ms'),
  cmp('N_opt slider × 5: worst input latency', noI.maxInput, noO.maxInput, 'ms'),
  cmp('Date slider × 2: worst input latency', daI.maxInput, daO.maxInput, 'ms'),
  cmp('All interactions: Σ render time', sumI, sumO, 'ms'),
  cmp('All interactions: total blocking time', tbtI, tbtO, 'ms'),
  ['Scroll grid: average FPS', `${n1(scI.scroll.avgFps)} fps`, `${n1(scO.scroll.avgFps)} fps`, fac(scO.scroll.avgFps, scI.scroll.avgFps).replace('×', '×') + ' faster'],
  cmp('Scroll grid: p95 frame time', scI.scroll.p95FrameMs, scO.scroll.p95FrameMs, 'ms', 1),
  cmp('Open Analytics (4 charts drawn)', naI.navTime, naO.navTime, 'ms'),
];
if (lhm) {
  evalRows.push(
    ['Lighthouse mobile: performance score', `${lhm[0].score}`, `${lhm[1].score}`, `+${lhm[1].score - lhm[0].score} pts`],
    cmp('Lighthouse mobile: LCP', lhm[0].lcp, lhm[1].lcp, 'ms'),
    cmp('Lighthouse mobile: TBT', lhm[0].tbt, lhm[1].tbt, 'ms'),
    cmp('Lighthouse mobile: Speed Index', lhm[0].si, lhm[1].si, 'ms'),
  );
}
if (lhd) {
  evalRows.push(
    ['Lighthouse desktop: performance score', `${lhd[0].score}`, `${lhd[1].score}`, `+${lhd[1].score - lhd[0].score} pts`],
    cmp('Lighthouse desktop: TBT', lhd[0].tbt, lhd[1].tbt, 'ms'),
  );
}
add(
  H1('6. Task 4 — Experimental evaluation'),
  P(
    `Table 3 summarises the key metrics (medians of ${M.meta.runs} runs; the full table with ${fs.readFileSync(path.join(ROOT, 'docs', 'comparison.md'), 'utf8').split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Group')).length} metrics is in \`docs/comparison.md\`). Improvement = (initial − optimized) / initial × 100 %.`,
  ),
  TABLE(['Metric', 'Initial', 'Optimized', 'Improvement'], evalRows, [4300, 1600, 1600, 1500]),
  CAP('Table 3 — Before-and-after comparison.'),
  ...IMG(path.join(FIG, 'fig1-interaction-latency.png'), 560, 'Fig. 3 — Worst interaction latency (input → next frame) per scenario step, log scale.'),
  ...IMG(path.join(FIG, 'fig2-render-time-tbt.png'), 620, 'Fig. 4 — Σ React render time and main-thread blocking time per step (log scale).'),
);
if (fs.existsSync(path.join(FIG, 'fig6-main-thread-trace.png')))
  add(...IMG(path.join(FIG, 'fig6-main-thread-trace.png'), 620, 'Fig. 5 — Renderer main thread while typing “loam” (from the recorded Chrome traces).'));
if (fs.existsSync(path.join(FIG, 'fig5-lighthouse.png')))
  add(...IMG(path.join(FIG, 'fig5-lighthouse.png'), 620, 'Fig. 6 — Lighthouse metrics (median), mobile and desktop presets.'));

add(
  P(
    lhd
      ? `One metric did not improve: on the desktop preset FCP/LCP stay at ~${n0(lhd[0].lcp)} → ${n0(lhd[1].lcp)} ms. With a local server and no throttling the first paint is limited by HTML/CSS, not by JavaScript, so splitting cannot help there; the extra request for the vendor chunk is within noise. The gain on desktop comes from blocking time (TBT ${n0(lhd[0].tbt)} → ${n0(lhd[1].tbt)} ms) and Speed Index.`
      : '',
  ),
  H2('6.1 Which techniques had the greatest impact'),
  BL(
    `**Virtualisation (react-window)** had the largest single effect on rendering: it reduced the mounted rows from 5 000 to ~23, DOM size by ${pct(I.load.domNodes, O.load.domNodes)}, heap by ${pct(I.load.heapMB, O.load.heapMB)} and made commits that touch the grid far cheaper (sort step: TableRow renders ${n0(soI.renders.TableRow || 0)} → ${n0(soO.renders.TableRow || 0)}, React render time ${n0(soI.renderTime)} → ${n1(soO.renderTime)} ms).`,
  ),
  BL(
    `**State colocation of the clock** removed the background render storm: blocking time during 5 s of idling fell from ${n0(idleI.tbt)} ms to ${n0(idleO.tbt)} ms. Without this fix all other optimisations would still be disturbed by a full re-render every second.`,
  ),
  BL(
    '**useMemo for the pipeline** removed the analysis from every interaction that does not change its inputs (typing, sorting, selecting); together with `React.memo`/`useCallback` this makes each interaction render only the components whose data changed (Fig. 1).',
  ),
  BL(
    `**Code splitting** is responsible for the loading metrics: −${pct(TI.initialJsGzipKB, TO.initialJsGzipKB)} critical-path JS${lhm ? `, Lighthouse mobile score ${lhm[0].score} → ${lhm[1].score}` : ''}. Its effect on interaction speed is neutral.`,
  ),
  H2('6.2 Trade-offs'),
  BL(
    '**Code complexity.** The optimized version has more moving parts: dependency arrays that must be exact (a missing dependency yields stale N rates — a correctness risk for a fertiliser prescription), stable callbacks, a split heatmap, react-window row props. This was controlled by checking that both versions show identical results on all screens (same totals, zones and rates); in a team setting the `react-hooks/exhaustive-deps` lint rule should enforce it. The React Compiler could automate much of the manual memoisation in the future.',
  ),
  BL(
    '**Memory.** `useMemo` keeps the intermediate stages (features, zones, focal NDRE) alive — a deliberate space-for-time trade; nevertheless total heap fell because 75 000 DOM nodes and their fibres are no longer kept. Memoised components also retain their previous props for comparison.',
  ),
  BL(
    `**Virtualisation limits:** rows are rendered while scrolling (${n0(scO.renders.TableRow || 0)} row renders during the scroll test), very fast scrolling can show blank space for a frame, Ctrl+F browser search does not find off-screen rows, and rows must have a fixed height (34 px) — variable heights would need measurement.`,
  ),
  BL(
    `**Lazy loading latency:** the first click on a cell now downloads and evaluates the 457 KB charts chunk — this is why the “select” step is the slowest optimized interaction (${n0(seO.maxInput)} ms worst latency, ${n0(seO.longTaskTime)} ms of long tasks; a skeleton placeholder is shown meanwhile), and opening Analytics needs a network round-trip (${n0(naO.navTime)} ms incl. rendering locally; more on slow networks). This can be mitigated with prefetching on idle or on hover. Splitting also increases the number of HTTP requests (${TI.jsFiles} → ${TO.jsFiles} JS files).`,
  ),
  BL(
    '**useDeferredValue** shows the old table for a moment after typing (intentional), and memoisation adds a small constant cost for prop comparison, which is negligible compared with the avoided work.',
  ),
  H1('7. Conclusion'),
  P(
    `Profiling with the React Profiler API, render counters, Long Tasks, Chrome traces and Lighthouse identified seven bottlenecks in a realistic 5 000-record agronomic dashboard. Rendering optimisations (state colocation, React.memo, useMemo, useCallback, useDeferredValue, react-window) reduced the summed React render time of the interaction scenario by **${pct(sumI, sumO)}** and the worst interaction latency from ${n0(worstI)} ms to ${n0(worstO)} ms; loading optimisations (React.lazy/Suspense, dynamic imports, vendor chunking) cut critical-path JavaScript by ${pct(TI.initialJsGzipKB, TO.initialJsGzipKB)}${lhm ? ` and raised the Lighthouse mobile score from ${lhm[0].score} to ${lhm[1].score}` : ''}. ` +
      'For the dissertation this means that the full spatio-temporal pipeline can run interactively in the browser on field-scale data, and the same techniques (stage-wise memoisation, virtualised tables, lazily loaded heavy views) will be used when the dashboard is connected to real Sentinel-2 data.',
  ),
  H2('References'),
  P('Holland, K. H., & Schepers, J. S. (2010). Derivation of a variable rate nitrogen application model for in-season fertilization of corn. _Agronomy Journal, 102_(5), 1415–1424.', { alignment: AlignmentType.LEFT }),
  P('Savitzky, A., & Golay, M. J. E. (1964). Smoothing and differentiation of data by simplified least squares procedures. _Analytical Chemistry, 36_(8), 1627–1639.', { alignment: AlignmentType.LEFT }),
  P('React documentation: memo, useMemo, useCallback, useDeferredValue, lazy, Profiler — react.dev/reference/react. react-window 2 documentation — react-window.vercel.app. web.dev: Interaction to Next Paint, Total Blocking Time.', { alignment: AlignmentType.LEFT }),
);

// Appendix
add(new Paragraph({ children: [new PageBreak()] }), H1('Appendix A — Profiling screenshots'));
const shots = [
  ['01-initial-dashboard-hud.png', 'A1 — Initial version, dashboard with the in-app Profiler HUD (commits, Σ render time, TableRow renders, DOM nodes).'],
  ['02-optimized-dashboard-hud.png', 'A2 — Optimized version, same scenario.'],
  ['01b-initial-table-hud.png', 'A3 — Initial version: non-virtualised grid (5 000 mounted rows).'],
  ['02b-optimized-table-hud.png', 'A4 — Optimized version: virtualised grid.'],
  ['05-bundle-treemap-initial.png', 'A5 — Bundle treemap, initial (single chunk incl. recharts, jsPDF, lodash).'],
  ['06-bundle-treemap-optimized.png', 'A6 — Bundle treemap, optimized (vendor/chart/jsPDF/route chunks).'],
  ['07-lighthouse-mobile-initial.png', 'A7 — Lighthouse (mobile), initial.'],
  ['08-lighthouse-mobile-optimized.png', 'A8 — Lighthouse (mobile), optimized.'],
  ['03-analytics.png', 'A9 — Analytics view (lazy route).'],
];
for (const [f, c] of shots) if (fs.existsSync(path.join(SHOT, f))) add(...IMG(path.join(SHOT, f), f.includes('lighthouse') ? 430 : 600, c));

const doc = new Document({
  creator: 'Precision-N',
  title: 'Assignment 2 - Performance profiling and optimization',
  styles: {
    default: { document: { run: { font: FONT, size: 22 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 28, bold: true, color: '1F4D25' }, paragraph: { spacing: { before: 220, after: 100 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 23, bold: true, color: '2E7D32' }, paragraph: { spacing: { before: 140, after: 60 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: {
    config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 400, hanging: 260 } } } }] }],
  },
  sections: [
    {
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
      footers: {
        default: new Footer({
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Precision-N · Assignment 2 · page ', size: 16, color: '777777' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '777777' })] })],
        }),
      },
      children,
    },
  ],
});

Packer.toBuffer(doc).then((buf) => {
  const out = path.join(ROOT, 'docs', 'Assignment2_Report.docx');
  fs.writeFileSync(out, buf);
  console.log('written', out);
});
