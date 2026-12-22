import { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, LineChart, Line, Legend, ScatterChart, Scatter, Cell,
} from 'recharts';
import { useRenderCount } from '../perf/instrumentation.js';
import { CELL_AREA_HA } from '../data/generateField.js';
import { ZONE_COLORS, fmt } from '../utils/format.js';

/** Single-pass aggregation (replaces lodash groupBy/meanBy chains). */
function aggregate(field, records, nOpt) {
  const binCount = Math.floor((nOpt + 10) / 10);
  const hist = Array.from({ length: binCount }, (_, i) => ({ bin: `${i * 10}–${i * 10 + 10}`, cells: 0 }));
  const dates = field.acquisitionDates.length;
  const z = new Map();
  for (const r of records) {
    const b = Math.floor(r.rate / 10);
    if (b < binCount) hist[b].cells++;
    let acc = z.get(r.zone);
    if (!acc) {
      acc = { n: 0, rate: 0, si: 0, peak: 0, ndvi: new Float64Array(dates) };
      z.set(r.zone, acc);
    }
    acc.n++;
    acc.rate += r.rate;
    acc.si += r.si;
    acc.peak += r.peakNdvi;
    for (let i = 0; i < dates; i++) acc.ndvi[i] += r.ndviSmooth[i];
  }
  const keys = [...z.keys()].sort((a, b) => a - b);
  const zones = keys.map((k) => {
    const a = z.get(k);
    return { zone: `Z${k}`, area: a.n * CELL_AREA_HA, rate: a.rate / a.n, si: a.si / a.n, peak: a.peak / a.n };
  });
  const series = field.acquisitionDates.map((d, i) => {
    const row = { date: d.slice(5) };
    for (const k of keys) row[`Z${k}`] = z.get(k).ndvi[i] / z.get(k).n;
    return row;
  });
  const scatter = [];
  for (let i = 0; i < records.length; i += 5) scatter.push({ si: records[i].si, peak: records[i].peakNdvi, zone: records[i].zone });
  return { hist, zones, series, scatter };
}

export default function Analytics({ field, records, params }) {
  useRenderCount('Analytics');
  const { hist, zones, series, scatter } = useMemo(() => aggregate(field, records, params.nOpt), [field, records, params.nOpt]);

  return (
    <div className="page analytics">
      <h2>Field analytics · scene {field.acquisitionDates[params.dateIndex]}</h2>
      <div className="grid-2">
        <section className="panel">
          <h3>Distribution of N rates (cells)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={hist}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="bin" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Bar dataKey="cells" fill="#5e35b1" isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="panel">
          <h3>Management zones: mean N rate (kg/ha)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={zones}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="zone" />
              <YAxis fontSize={11} />
              <Tooltip formatter={(v) => fmt(v, 1)} />
              <Bar dataKey="rate" isAnimationActive={false}>
                {zones.map((z, i) => (
                  <Cell key={z.zone} fill={ZONE_COLORS[i]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="panel">
          <h3>Mean smoothed NDVI per zone (temporal profile)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={series}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" fontSize={11} interval={3} />
              <YAxis domain={[0, 1]} fontSize={11} />
              <Tooltip formatter={(v) => fmt(v, 3)} />
              <Legend />
              {zones.map((z, i) => (
                <Line key={z.zone} dataKey={z.zone} stroke={ZONE_COLORS[i]} dot={false} strokeWidth={2} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </section>
        <section className="panel">
          <h3>Sufficiency index vs. peak NDVI (every 5th cell)</h3>
          <ResponsiveContainer width="100%" height={260}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="si" type="number" domain={['auto', 'auto']} name="SI" fontSize={11} />
              <YAxis dataKey="peak" type="number" domain={['auto', 'auto']} name="Peak NDVI" fontSize={11} />
              <Tooltip />
              <Scatter data={scatter} isAnimationActive={false}>
                {scatter.map((p, i) => (
                  <Cell key={i} fill={ZONE_COLORS[p.zone - 1]} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </section>
      </div>
      <section className="panel">
        <h3>Zone summary</h3>
        <table className="simple">
          <thead>
            <tr><th>Zone</th><th>Area, ha</th><th>Mean peak NDVI</th><th>Mean SI</th><th>Mean N, kg/ha</th></tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.zone}><td>{z.zone}</td><td>{fmt(z.area, 2)}</td><td>{fmt(z.peak, 3)}</td><td>{fmt(z.si, 3)}</td><td>{fmt(z.rate, 1)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
