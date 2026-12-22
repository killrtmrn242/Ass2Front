export const fmt = (v, digits = 2) => (Number.isFinite(v) ? v.toFixed(digits) : '—');

export const ZONE_COLORS = ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#1e8449', '#145a32'];

/** Red -> yellow -> green ramp for vegetation indices, t in [0, 1]. */
export function vegetationColor(t) {
  const x = Math.max(0, Math.min(1, t));
  const stops = [
    [165, 0, 38],
    [244, 109, 67],
    [254, 224, 139],
    [166, 217, 106],
    [26, 152, 80],
    [0, 104, 55],
  ];
  const pos = x * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(pos));
  const f = pos - i;
  const c = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** White -> deep purple ramp for nitrogen rates. */
export function rateColor(t) {
  const x = Math.max(0, Math.min(1, t));
  const r = Math.round(247 - x * (247 - 84));
  const g = Math.round(244 - x * (244 - 39));
  const b = Math.round(249 - x * (249 - 143));
  return `rgb(${r},${g},${b})`;
}

export const METRICS = {
  ndviNow: { label: 'NDVI (selected date)', min: 0.15, max: 0.9, color: vegetationColor },
  ndreNow: { label: 'NDRE, 3x3 focal (selected date)', min: 0.05, max: 0.55, color: vegetationColor },
  si: { label: 'Sufficiency index', min: 0.7, max: 1.05, color: vegetationColor },
  rate: { label: 'N rate, kg/ha', min: 0, max: 120, color: rateColor },
  zone: { label: 'Management zone', min: 1, max: 6, color: null },
};

export function metricColor(metric, value) {
  const m = METRICS[metric];
  if (metric === 'zone') return ZONE_COLORS[(value - 1) % ZONE_COLORS.length];
  return m.color((value - m.min) / (m.max - m.min));
}
