import { useMemo, useState } from 'react';
import { useRenderCount } from '../perf/instrumentation.js';
import { PRODUCTS, zoneSummary, toCSV, toGeoJSON, downloadBlob, buildPdf } from '../utils/exporters.js';
import { fmt } from '../utils/format.js';

export default function Prescription({ field, records, params }) {
  useRenderCount('Prescription');
  const [product, setProduct] = useState('uan32');
  const zones = useMemo(() => zoneSummary(records, product), [records, product]);
  const totalN = zones.reduce((s, z) => s + z.totalN, 0);
  const totalProduct = zones.reduce((s, z) => s + z.productTotal, 0);
  const [busy, setBusy] = useState(false);

  // OPT #7: jsPDF (+ html2canvas, DOMPurify) is fetched on demand, only when the user exports a PDF.
  const exportPdf = async () => {
    setBusy(true);
    try {
      const { jsPDF } = await import('jspdf');
      buildPdf(jsPDF, { records, field, params, product }).save('prescription.pdf');
    } finally {
      setBusy(false);
    }
  };
  const unit = PRODUCTS[product].unit;

  return (
    <div className="page prescription">
      <h2>Prescription map · Holland &amp; Schepers model</h2>
      <section className="panel controls">
        <label>
          Fertiliser product
          <select value={product} onChange={(e) => setProduct(e.target.value)}>
            {Object.entries(PRODUCTS).map(([k, p]) => (
              <option key={k} value={k}>{p.label}</option>
            ))}
          </select>
        </label>
        <div className="buttons">
          <button onClick={exportPdf} disabled={busy} data-testid="pdf">
            {busy ? 'Preparing PDF…' : 'Export PDF report'}
          </button>
          <button onClick={() => downloadBlob(toCSV(records, product), 'prescription.csv', 'text/csv')}>Export CSV</button>
          <button onClick={() => downloadBlob(toGeoJSON(records, product), 'prescription.geojson', 'application/geo+json')}>
            Export GeoJSON grid
          </button>
        </div>
      </section>
      <section className="panel">
        <h3>
          Zone-level application plan <small>total {fmt(totalN, 0)} kg N · {fmt(totalProduct, 0)} {unit} product</small>
        </h3>
        <table className="simple">
          <thead>
            <tr><th>Zone</th><th>Area, ha</th><th>Mean N, kg/ha</th><th>Min–max</th><th>Total N, kg</th><th>Product, {unit}/ha</th><th>Product total, {unit}</th></tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.zone}>
                <td>Z{z.zone}</td><td>{fmt(z.area, 2)}</td><td>{fmt(z.mean, 1)}</td><td>{fmt(z.min, 0)}–{fmt(z.max, 0)}</td>
                <td>{fmt(z.totalN, 0)}</td><td>{fmt(z.product, 1)}</td><td>{fmt(z.productTotal, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">
          Uniform application of N<sub>opt</sub> = {params.nOpt} kg/ha would require {fmt(params.nOpt * records.length * 0.04, 0)} kg N;
          the variable-rate plan saves {fmt(100 - (totalN / (params.nOpt * records.length * 0.04)) * 100, 1)} %.
        </p>
      </section>
    </div>
  );
}
