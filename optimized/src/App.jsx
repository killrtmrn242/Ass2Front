import { lazy, Suspense, useMemo, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { generateField } from './data/generateField.js';
import {
  computeTemporalFeatures,
  computeZones,
  computeSpatialNdre,
  computeNitrogen,
  DEFAULT_PARAMS,
} from './analytics/pipeline.js';
import { useRenderCount } from './perf/instrumentation.js';
import Header from './components/Header.jsx';
import Dashboard from './pages/Dashboard.jsx';

// OPT #7: route-level code splitting - secondary views (and the heavy libraries they
// use: recharts, jsPDF) are downloaded only when the user navigates to them.
const Analytics = lazy(() => import('./pages/Analytics.jsx'));
const Prescription = lazy(() => import('./pages/Prescription.jsx'));
const Methodology = lazy(() => import('./pages/Methodology.jsx'));

const field = generateField({ rows: 50, cols: 100, dates: 24, seed: 42 });

export default function App() {
  useRenderCount('App');

  // OPT #1: the 1-second clock now lives inside <Header>/<SyncClock>; App no longer re-renders every second.
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [onlyNeedsN, setOnlyNeedsN] = useState(false);
  const [metric, setMetric] = useState('rate');
  const [sort, setSort] = useState({ key: 'id', dir: 'asc' });
  const [selectedId, setSelectedId] = useState(null);

  // OPT #3: layered memoisation of the pipeline - each stage re-runs only when its own inputs change.
  //   temporal features: once per data set; zones: when k changes; focal NDRE: when the date
  //   changes; N model: when agronomic parameters change. Typing/sorting/selecting re-runs nothing.
  const features = useMemo(() => computeTemporalFeatures(field), []);
  const zones = useMemo(() => computeZones(features, params.zones), [features, params.zones]);
  const focal = useMemo(
    () => computeSpatialNdre(features, field.rows, field.cols, params.dateIndex),
    [features, params.dateIndex],
  );
  const { dateIndex, nOpt, deltaSi, refPercentile } = params;
  const records = useMemo(
    () => computeNitrogen(features, zones, focal, dateIndex, { nOpt, deltaSi, refPercentile }),
    [features, zones, focal, dateIndex, nOpt, deltaSi, refPercentile],
  );

  return (
    <div className="app">
      <Header sceneDate={field.acquisitionDates[params.dateIndex]} />
      <main className="content">
        <Suspense fallback={<div className="page-loading">Loading view…</div>}>
          <Routes>
            <Route
              path="/"
              element={
                <Dashboard
                  field={field}
                  records={records}
                  params={params}
                  setParams={setParams}
                  search={search}
                  setSearch={setSearch}
                  zoneFilter={zoneFilter}
                  setZoneFilter={setZoneFilter}
                  onlyNeedsN={onlyNeedsN}
                  setOnlyNeedsN={setOnlyNeedsN}
                  metric={metric}
                  setMetric={setMetric}
                  sort={sort}
                  setSort={setSort}
                  selectedId={selectedId}
                  setSelectedId={setSelectedId}
                />
              }
            />
            <Route path="/analytics" element={<Analytics field={field} records={records} params={params} />} />
            <Route path="/prescription" element={<Prescription field={field} records={records} params={params} />} />
            <Route path="/methodology" element={<Methodology />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}
