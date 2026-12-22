import { useEffect, useState } from 'react';
import { Routes, Route } from 'react-router-dom';
import { generateField } from './data/generateField.js';
import { analyzeField, DEFAULT_PARAMS } from './analytics/pipeline.js';
import { useRenderCount } from './perf/instrumentation.js';
import Header from './components/Header.jsx';
// PERF-ISSUE #8 (bundle): every page and every heavy library (recharts, jsPDF, lodash)
// is imported eagerly, so the user downloads and parses everything before first paint.
import Dashboard from './pages/Dashboard.jsx';
import Analytics from './pages/Analytics.jsx';
import Prescription from './pages/Prescription.jsx';
import Methodology from './pages/Methodology.jsx';

const field = generateField({ rows: 50, cols: 100, dates: 24, seed: 42 });

export default function App() {
  useRenderCount('App');

  // PERF-ISSUE #1: a "live" clock lives in the root component. Every tick (1 s)
  // re-renders the whole tree, including 5 000 table rows and 5 000 map cells.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [onlyNeedsN, setOnlyNeedsN] = useState(false);
  const [metric, setMetric] = useState('rate');
  const [sort, setSort] = useState({ key: 'id', dir: 'asc' });
  const [selectedId, setSelectedId] = useState(null);

  // PERF-ISSUE #3: the complete spatio-temporal pipeline (gap filling, smoothing,
  // k-means, focal statistics, N model) runs on EVERY render - also on clock ticks,
  // keystrokes in the search box and row selection.
  const records = analyzeField(field, params);

  return (
    <div className="app">
      <Header now={now} sceneDate={field.acquisitionDates[params.dateIndex]} />
      <main className="content">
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
      </main>
    </div>
  );
}
