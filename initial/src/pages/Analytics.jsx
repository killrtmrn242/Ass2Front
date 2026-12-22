import _ from 'lodash';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, LineChart, Line, Legend, ScatterChart, Scatter, Cell,
} from 'recharts';
import { useRenderCount } from '../perf/instrumentation.js';
import { CELL_AREA_HA } from '../data/generateField.js';
import { ZONE_COLORS, fmt } from '../utils/format.js';

export default function Analytics({ field, records, params }) {
  useRenderCount('Analytics');
  const hist = _.range(0, params.nOpt + 10, 10).map((b) => ({
    bin: `${b}–${b + 10}`,
    cells: records.filter((r) => r.rate >= b && r.rate < b + 10).length,
  }));
  const zones = _.sortBy(Object.entries(_.groupBy(records, 'zone')), ([z]) => Number(z)).map(([z, rs]) => ({
    zone: `Z${z}`,
    area: rs.length * CELL_AREA_HA,
    rate: _.meanBy(rs, 'rate'),
    si: _.meanBy(rs, 'si'),
    peak: _.meanBy(rs, 'peakNdvi'),
  }));
  const series = field.acquisitionDates.map((d, i) => {
    const row = { date: d.slice(5) };
    for (const [z, rs] of Object.entries(_.groupBy(records, 'zone'))) row[`Z${z}`] = _.meanBy(rs, (r) => r.ndviSmooth[i]);
    return row;
  });
  const scatter = records.filter((_r, i) => i % 5 === 0).map((r) => ({ si: r.si, peak: r.peakNdvi, zone: r.zone }));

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
