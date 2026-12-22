import { lazy, memo, Suspense } from 'react';
import { useRenderCount } from '../perf/instrumentation.js';
import { fmt } from '../utils/format.js';

// OPT #7: component-level code splitting - recharts is loaded only when a cell is selected.
const DetailChart = lazy(() => import('./DetailChart.jsx'));

function DetailPanel({ record, dates }) {
  useRenderCount('DetailPanel');
  if (!record) {
    return (
      <section className="panel detail empty">
        <h3>Cell time series</h3>
        <p>Select a cell on the map or in the table to see its Sentinel-2 time series, the cloud-gap filling and the N recommendation.</p>
      </section>
    );
  }
  return (
    <section className="panel detail">
      <h3>
        {record.id} · Z{record.zone} · {record.soil}
        <small>
          row {record.row}, col {record.col} · {record.lat.toFixed(5)}°N {record.lon.toFixed(5)}°E
        </small>
      </h3>
      <div className="detail-kpis">
        <span>SI <b>{fmt(record.si, 3)}</b></span>
        <span>N rate <b>{fmt(record.rate, 1)} kg/ha</b></span>
        <span>Peak NDVI <b>{fmt(record.peakNdvi, 3)}</b> on {record.peakDate}</span>
        <span>Clouds <b>{fmt(record.cloudShare * 100, 0)}%</b></span>
      </div>
      <Suspense fallback={<div className="chart-skeleton">Loading chart…</div>}>
        <DetailChart record={record} dates={dates} />
      </Suspense>
    </section>
  );
}

export default memo(DetailPanel);
