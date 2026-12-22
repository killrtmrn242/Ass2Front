/**
 * Spatio-temporal analysis pipeline for variable-rate nitrogen (VRN) application.
 *
 *  1. Temporal stage (per cell, independent of user parameters)
 *     - cloud-gap filling by linear interpolation over the SCL cloud mask
 *     - Savitzky-Golay smoothing (window 5, polynomial order 2)
 *     - phenology metrics: peak NDVI, day of peak, seasonal integral (AUC),
 *       NDRE green-up trend (OLS slope over clear acquisitions 5..12)
 *  2. Management zones: k-means (k-means++ init, seeded) on standardised
 *     temporal features + elevation; zones are ordered by mean peak NDVI.
 *  3. Spatial stage (depends on the selected acquisition date)
 *     - 3x3 focal mean of the smoothed NDRE (removes pixel noise / edge effects)
 *  4. Nitrogen stage (depends on agronomic parameters)
 *     - Sufficiency index SI = NDRE_cell / NDRE_reference, where the reference is
 *       a high percentile of the field ("virtual N-rich strip")
 *     - Holland & Schepers (2010) model:
 *         N = N_opt * sqrt((1 - SI) / dSI),   0 <= N <= N_opt,  N = 0 if SI >= 1
 *
 * The functions are pure; the UI layer decides how often they are executed.
 */
import { mulberry32 } from '../data/generateField.js';

const SG5 = [-3, 12, 17, 12, -3].map((w) => w / 35);

export function fillCloudGaps(series, cloud) {
  const out = series.slice();
  const n = out.length;
  let lastValid = -1;
  for (let i = 0; i < n; i++) {
    if (!cloud[i]) {
      if (lastValid >= 0 && i - lastValid > 1) {
        const a = out[lastValid];
        const b = out[i];
        for (let j = lastValid + 1; j < i; j++) out[j] = a + ((b - a) * (j - lastValid)) / (i - lastValid);
      } else if (lastValid < 0 && i > 0) {
        for (let j = 0; j < i; j++) out[j] = out[i];
      }
      lastValid = i;
    }
  }
  if (lastValid >= 0) for (let j = lastValid + 1; j < n; j++) out[j] = out[lastValid];
  return out;
}

export function savitzkyGolay(series) {
  const n = series.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    if (i < 2 || i > n - 3) {
      out[i] = series[i];
      continue;
    }
    let s = 0;
    for (let k = -2; k <= 2; k++) s += SG5[k + 2] * series[i + k];
    out[i] = s;
  }
  return out;
}

function olsSlope(xs, ys) {
  const n = xs.length;
  if (n < 2) return 0;
  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i];
    sy += ys[i];
    sxy += xs[i] * ys[i];
    sxx += xs[i] * xs[i];
  }
  const den = n * sxx - sx * sx;
  return den === 0 ? 0 : (n * sxy - sx * sy) / den;
}

/** SVG polyline path for a 24-point sparkline (width 96, height 22). */
export function sparklinePath(series, width = 96, height = 22) {
  const n = series.length;
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * width;
    const y = height - Math.max(0, Math.min(1, series[i])) * height;
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
  }
  return d;
}

/** Stage 1 - temporal features for every cell. */
export function computeTemporalFeatures(field) {
  const { cells, dayOfSeason, acquisitionDates } = field;
  return cells.map((cell) => {
    const ndviFilled = fillCloudGaps(cell.ndvi, cell.cloud);
    const ndreFilled = fillCloudGaps(cell.ndre, cell.cloud);
    const ndviSmooth = savitzkyGolay(ndviFilled);
    const ndreSmooth = savitzkyGolay(ndreFilled);

    let peak = -Infinity;
    let peakIdx = 0;
    let auc = 0;
    for (let i = 0; i < ndviSmooth.length; i++) {
      if (ndviSmooth[i] > peak) {
        peak = ndviSmooth[i];
        peakIdx = i;
      }
      if (i > 0) auc += ((ndviSmooth[i] + ndviSmooth[i - 1]) / 2) * (dayOfSeason[i] - dayOfSeason[i - 1]);
    }

    // NDRE green-up slope: clear observations between tillering and stem elongation
    // (acquisitions 5..12, ~25-60 days after green-up) - the N-sensitive window.
    const validIdx = [];
    for (let i = 5; i <= Math.min(12, cell.cloud.length - 1); i++) if (!cell.cloud[i]) validIdx.push(i);
    const slope = olsSlope(
      validIdx.map((i) => dayOfSeason[i]),
      validIdx.map((i) => cell.ndre[i]),
    );

    let cloudy = 0;
    for (const c of cell.cloud) if (c) cloudy++;

    return {
      id: cell.id,
      row: cell.row,
      col: cell.col,
      lat: cell.lat,
      lon: cell.lon,
      soil: cell.soil,
      elevation: cell.elevation,
      organicMatter: cell.organicMatter,
      ndviRaw: cell.ndvi,
      ndreRaw: cell.ndre,
      cloud: cell.cloud,
      ndviSmooth,
      ndreSmooth,
      peakNdvi: peak,
      peakDate: acquisitionDates[peakIdx],
      auc,
      ndreSlope: slope * 1000, // per 1000 days -> readable magnitude
      cloudShare: cloudy / cell.cloud.length,
      spark: sparklinePath(ndviSmooth),
    };
  });
}

function standardise(matrix) {
  const dims = matrix[0].length;
  const mean = new Array(dims).fill(0);
  const sd = new Array(dims).fill(0);
  for (const v of matrix) for (let d = 0; d < dims; d++) mean[d] += v[d];
  for (let d = 0; d < dims; d++) mean[d] /= matrix.length;
  for (const v of matrix) for (let d = 0; d < dims; d++) sd[d] += (v[d] - mean[d]) ** 2;
  for (let d = 0; d < dims; d++) sd[d] = Math.sqrt(sd[d] / matrix.length) || 1;
  return matrix.map((v) => v.map((x, d) => (x - mean[d]) / sd[d]));
}

/** Stage 2 - k-means management zones (returns zone index 1..k per cell). */
export function computeZones(features, k = 4, iterations = 40, seed = 7) {
  const rand = mulberry32(seed);
  const X = standardise(features.map((f) => [f.peakNdvi, f.auc, f.ndreSlope, f.elevation]));
  const n = X.length;
  const dims = X[0].length;
  const dist2 = (a, b) => {
    let s = 0;
    for (let d = 0; d < dims; d++) s += (a[d] - b[d]) ** 2;
    return s;
  };

  // k-means++ initialisation
  const centroids = [X[Math.floor(rand() * n)].slice()];
  const minD = new Float64Array(n).fill(Infinity);
  while (centroids.length < k) {
    let total = 0;
    const last = centroids[centroids.length - 1];
    for (let i = 0; i < n; i++) {
      minD[i] = Math.min(minD[i], dist2(X[i], last));
      total += minD[i];
    }
    let target = rand() * total;
    let idx = 0;
    for (; idx < n - 1; idx++) {
      target -= minD[idx];
      if (target <= 0) break;
    }
    centroids.push(X[idx].slice());
  }

  const assign = new Int32Array(n);
  for (let it = 0; it < iterations; it++) {
    let changed = 0;
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = dist2(X[i], centroids[c]);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      if (assign[i] !== best) {
        assign[i] = best;
        changed++;
      }
    }
    const sums = Array.from({ length: k }, () => new Array(dims).fill(0));
    const counts = new Array(k).fill(0);
    for (let i = 0; i < n; i++) {
      counts[assign[i]]++;
      for (let d = 0; d < dims; d++) sums[assign[i]][d] += X[i][d];
    }
    for (let c = 0; c < k; c++) if (counts[c]) centroids[c] = sums[c].map((s) => s / counts[c]);
    if (changed === 0 && it > 0) break;
  }

  // order zones by mean peak NDVI: Z1 = weakest canopy ... Zk = strongest
  const meanPeak = new Array(k).fill(0);
  const cnt = new Array(k).fill(0);
  for (let i = 0; i < n; i++) {
    meanPeak[assign[i]] += features[i].peakNdvi;
    cnt[assign[i]]++;
  }
  const order = meanPeak
    .map((s, c) => ({ c, m: cnt[c] ? s / cnt[c] : 0 }))
    .sort((a, b) => a.m - b.m)
    .map((o) => o.c);
  const rank = new Array(k);
  order.forEach((c, r) => (rank[c] = r + 1));
  return Array.from(assign, (a) => rank[a]);
}

/** Stage 3 - 3x3 focal mean of the smoothed NDRE at the selected acquisition. */
export function computeSpatialNdre(features, rows, cols, dateIndex) {
  const raw = new Float64Array(rows * cols);
  for (let i = 0; i < features.length; i++) raw[i] = features[i].ndreSmooth[dateIndex];
  const out = new Float64Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let s = 0;
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) {
        const rr = r + dr;
        if (rr < 0 || rr >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const cc = c + dc;
          if (cc < 0 || cc >= cols) continue;
          s += raw[rr * cols + cc];
          n++;
        }
      }
      out[r * cols + c] = s / n;
    }
  }
  return out;
}

export function percentile(values, p) {
  const sorted = Array.from(values).sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))));
  return sorted[idx];
}

/** Holland & Schepers (2010) N recommendation for a single sufficiency index. */
export function hollandSchepersRate(si, nOpt, deltaSi) {
  if (si >= 1) return 0;
  const r = nOpt * Math.sqrt((1 - si) / deltaSi);
  return Math.min(nOpt, Math.max(0, r));
}

/** Stage 4 - sufficiency index and N rate for every cell. */
export function computeNitrogen(features, zones, focalNdre, dateIndex, params) {
  const reference = percentile(focalNdre, params.refPercentile);
  return features.map((f, i) => {
    const si = focalNdre[i] / reference;
    const rate = hollandSchepersRate(si, params.nOpt, params.deltaSi);
    return {
      ...f,
      zone: zones[i],
      ndviNow: f.ndviSmooth[dateIndex],
      ndreNow: focalNdre[i],
      si,
      rate: Math.round(rate * 10) / 10,
    };
  });
}

/** Full pipeline in one call (stages 1-4). */
export function analyzeField(field, params) {
  const features = computeTemporalFeatures(field);
  const zones = computeZones(features, params.zones);
  const focal = computeSpatialNdre(features, field.rows, field.cols, params.dateIndex);
  return computeNitrogen(features, zones, focal, params.dateIndex, params);
}

export const DEFAULT_PARAMS = {
  dateIndex: 13, // 5 June 2025 - typical BBCH 31-32 top-dressing window
  nOpt: 90, // kg N / ha - agronomic optimum for the top-dressing
  deltaSi: 0.3, // Holland & Schepers response range
  refPercentile: 95, // virtual N-rich reference strip
  zones: 4,
};
