import { fmt } from '../utils/format.js';

export const COLUMNS = [
  { key: 'id', label: 'Cell', render: (r) => r.id },
  { key: 'soil', label: 'Soil', render: (r) => r.soil },
  { key: 'zone', label: 'Zone', render: (r) => `Z${r.zone}` },
  { key: 'peakNdvi', label: 'Peak NDVI', render: (r) => fmt(r.peakNdvi, 3), num: true },
  { key: 'peakDate', label: 'Peak date', render: (r) => r.peakDate.slice(5) },
  { key: 'auc', label: 'NDVI AUC', render: (r) => fmt(r.auc, 1), num: true },
  { key: 'ndreSlope', label: 'NDRE slope', render: (r) => fmt(r.ndreSlope, 2), num: true },
  { key: 'ndreNow', label: 'NDRE 3×3', render: (r) => fmt(r.ndreNow, 3), num: true },
  { key: 'si', label: 'SI', render: (r) => fmt(r.si, 3), num: true },
  { key: 'rate', label: 'N, kg/ha', render: (r) => fmt(r.rate, 1), num: true },
];
