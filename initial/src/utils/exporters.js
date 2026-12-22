import { CELL_AREA_HA, CELL_SIZE_M } from '../data/generateField.js';
import { metricColor } from './format.js';

export const PRODUCTS = {
  uan32: { label: 'UAN-32 (liquid, 32 % N, 1.32 kg/L)', nShare: 0.32, density: 1.32, unit: 'L' },
  an344: { label: 'Ammonium nitrate (34.4 % N)', nShare: 0.344, density: 1, unit: 'kg' },
  urea46: { label: 'Urea (46 % N)', nShare: 0.46, density: 1, unit: 'kg' },
};

export function productRate(nRate, product) {
  const p = PRODUCTS[product];
  return nRate / p.nShare / p.density;
}

export function zoneSummary(records, product) {
  const map = new Map();
  for (const r of records) {
    const z = map.get(r.zone) || { zone: r.zone, cells: 0, nSum: 0, min: Infinity, max: -Infinity };
    z.cells++;
    z.nSum += r.rate;
    z.min = Math.min(z.min, r.rate);
    z.max = Math.max(z.max, r.rate);
    map.set(r.zone, z);
  }
  return [...map.values()]
    .sort((a, b) => a.zone - b.zone)
    .map((z) => {
      const area = z.cells * CELL_AREA_HA;
      const mean = z.nSum / z.cells;
      return {
        zone: z.zone,
        area,
        mean,
        min: z.min,
        max: z.max,
        totalN: mean * area,
        product: productRate(mean, product),
        productTotal: productRate(mean, product) * area,
      };
    });
}

export function toCSV(records, product) {
  const head = 'cell_id,row,col,lat,lon,zone,si,n_rate_kg_ha,product_rate\n';
  return head + records
    .map((r) => [r.id, r.row, r.col, r.lat.toFixed(6), r.lon.toFixed(6), r.zone, r.si.toFixed(4), r.rate.toFixed(1), productRate(r.rate, product).toFixed(1)].join(','))
    .join('\n');
}

/** GeoJSON prescription grid (one polygon per 20 x 20 m cell), readable by most VRA terminals/FMIS. */
export function toGeoJSON(records, product) {
  const dLat = 0.00018;
  const dLon = 0.00029;
  return JSON.stringify({
    type: 'FeatureCollection',
    name: `precision_n_prescription_${CELL_SIZE_M}m`,
    features: records.map((r) => ({
      type: 'Feature',
      properties: { id: r.id, zone: r.zone, N_kg_ha: r.rate, product_rate: Number(productRate(r.rate, product).toFixed(1)) },
      geometry: {
        type: 'Polygon',
        coordinates: [[[r.lon, r.lat], [r.lon + dLon, r.lat], [r.lon + dLon, r.lat - dLat], [r.lon, r.lat - dLat], [r.lon, r.lat]]],
      },
    })),
  });
}

export function downloadBlob(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Builds the PDF prescription report. The jsPDF constructor is injected by the caller. */
export function buildPdf(JsPDF, { records, field, params, product }) {
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  doc.setFontSize(16);
  doc.text('Precision-N - variable-rate nitrogen prescription', 14, 18);
  doc.setFontSize(10);
  doc.text(`Scene: Sentinel-2 L2A ${field.acquisitionDates[params.dateIndex]}   Nopt = ${params.nOpt} kg/ha   dSI = ${params.deltaSi}   ref = P${params.refPercentile}`, 14, 26);
  doc.text(`Product: ${PRODUCTS[product].label}`, 14, 32);

  const cell = 180 / field.cols;
  for (const r of records) {
    const rgb = metricColor('rate', r.rate).match(/\d+/g).map(Number);
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.rect(14 + r.col * cell, 40 + r.row * cell, cell + 0.05, cell + 0.05, 'F');
  }
  let y = 40 + field.rows * cell + 10;
  doc.setFontSize(11);
  doc.text('Zone   Area, ha   Mean N, kg/ha   Total N, kg   Product/ha   Product total', 14, y);
  doc.setFontSize(10);
  for (const z of zoneSummary(records, product)) {
    y += 6;
    doc.text(
      `Z${z.zone}     ${z.area.toFixed(2).padStart(7)}     ${z.mean.toFixed(1).padStart(8)}       ${z.totalN.toFixed(0).padStart(7)}      ${z.product.toFixed(1).padStart(7)}    ${z.productTotal.toFixed(0).padStart(8)}`,
      14,
      y,
    );
  }
  return doc;
}
