import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, ResponsiveContainer, Scatter, ComposedChart } from 'recharts';
import { useRenderCount } from '../perf/instrumentation.js';
import { fmt } from '../utils/format.js';

export default function DetailPanel({ record, dates }) {
  useRenderCount('DetailPanel');
  if (!record) {
    return (
      <section className="panel detail empty">
        <h3>Cell time series</h3>
        <p>Select a cell on the map or in the table to see its Sentinel-2 time series, the cloud-gap filling and the N recommendation.</p>
      </section>
    );
  }
  // PERF-ISSUE #5: chart data array rebuilt on every render
  const data = dates.map((d, i) => ({
    date: d.slice(5),
    ndviRaw: record.cloud[i] ? null : record.ndviRaw[i],
    ndviSmooth: record.ndviSmooth[i],
    ndreSmooth: record.ndreSmooth[i],
    cloud: record.cloud[i] ? record.ndviRaw[i] : null,
  }));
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
      <div style={{ width: '100%', height: 230 }}>
        <ResponsiveContainer>
          <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e3e8e3" />
            <XAxis dataKey="date" fontSize={11} interval={3} />
            <YAxis domain={[0, 1]} fontSize={11} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="ndviRaw" name="NDVI (clear obs.)" stroke="#9e9e9e" dot={{ r: 2 }} strokeWidth={1} connectNulls={false} isAnimationActive={false} />
            <Line type="monotone" dataKey="ndviSmooth" name="NDVI gap-filled + SG" stroke="#2e7d32" dot={false} strokeWidth={2} isAnimationActive={false} />
            <Line type="monotone" dataKey="ndreSmooth" name="NDRE gap-filled + SG" stroke="#6a1b9a" dot={false} strokeWidth={2} isAnimationActive={false} />
            <Scatter dataKey="cloud" name="Cloud-masked" fill="#ef5350" isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
