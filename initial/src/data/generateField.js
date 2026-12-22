/**
 * Synthetic Sentinel-2 time-series generator for a winter-wheat field.
 *
 * The field is a regular grid of elementary cells (default 50 x 100 = 5 000 cells,
 * 20 m x 20 m each = 0.04 ha, 200 ha in total). For every cell we simulate a
 * season of Sentinel-2 L2A acquisitions (revisit = 5 days) and store
 *   - NDVI  (B8 - B4) / (B8 + B4)
 *   - NDRE  (B8 - B5) / (B8 + B5)  - red-edge index, more sensitive to canopy N
 *   - a cloud / shadow mask (SCL classes 3, 8, 9, 10) for each acquisition.
 *
 * The spatial structure is produced by smooth latent fields (sums of Gaussian
 * blobs): soil fertility, nitrogen deficiency patches and elevation. The
 * temporal structure is a double-logistic phenology curve. Everything is
 * driven by a seeded PRNG, so every run (and every performance measurement)
 * works on exactly the same data set.
 */

export const CELL_SIZE_M = 20;
export const CELL_AREA_HA = (CELL_SIZE_M * CELL_SIZE_M) / 10000; // 0.04 ha

const SEASON_START = Date.UTC(2025, 3, 1); // 1 April 2025
const REVISIT_DAYS = 5;
const DAY_MS = 86400000;

/** Deterministic PRNG (mulberry32). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianNoise(rand) {
  // Box-Muller
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Builds a smooth latent field in [0, 1] as a normalised sum of Gaussian blobs. */
function latentField(rows, cols, blobs, rand, minSigma, maxSigma) {
  const centres = Array.from({ length: blobs }, () => ({
    r: rand() * rows,
    c: rand() * cols,
    s: minSigma + rand() * (maxSigma - minSigma),
    a: rand() * 2 - 0.6,
  }));
  const values = new Float64Array(rows * cols);
  let min = Infinity;
  let max = -Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let v = 0;
      for (const b of centres) {
        const dr = r - b.r;
        const dc = c - b.c;
        v += b.a * Math.exp(-(dr * dr + dc * dc) / (2 * b.s * b.s));
      }
      values[r * cols + c] = v;
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  const span = max - min || 1;
  for (let i = 0; i < values.length; i++) values[i] = (values[i] - min) / span;
  return values;
}

/** Double-logistic phenology model (green-up at t1, senescence at t2, in days). */
function doubleLogistic(t, vMin, vMax, t1, k1, t2, k2) {
  return vMin + (vMax - vMin) * (1 / (1 + Math.exp(-k1 * (t - t1))) - 1 / (1 + Math.exp(-k2 * (t - t2))));
}

const SOILS = ['Chernozem', 'Loam', 'Sandy loam', 'Clay loam'];

export function generateField({ rows = 50, cols = 100, dates = 24, seed = 42 } = {}) {
  const rand = mulberry32(seed);

  const fertility = latentField(rows, cols, 14, rand, 6, 22);
  const nDeficit = latentField(rows, cols, 9, rand, 4, 12);
  const elevation = latentField(rows, cols, 6, rand, 15, 40);
  const soilField = latentField(rows, cols, 8, rand, 10, 25);

  const acquisitionDates = Array.from({ length: dates }, (_, i) => {
    const d = new Date(SEASON_START + i * REVISIT_DAYS * DAY_MS);
    return d.toISOString().slice(0, 10);
  });
  const dayOfSeason = acquisitionDates.map((_, i) => i * REVISIT_DAYS);

  // Cloud events: each acquisition has a probability to be (partly) cloudy; a cloud
  // is a circular blob with its own centre and radius, shadows are ignored.
  const clouds = acquisitionDates.map(() => {
    if (rand() > 0.35) return null;
    return { r: rand() * rows, c: rand() * cols, radius: 6 + rand() * 25 };
  });

  const cells = new Array(rows * cols);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const fert = fertility[i];
      // N deficiency appears only where the latent field is high (patches)
      const def = Math.max(0, (nDeficit[i] - 0.55) / 0.45);
      const vMax = 0.7 + 0.16 * fert - 0.12 * def + gaussianNoise(rand) * 0.015;
      const t1 = 22 + (1 - fert) * 10 + gaussianNoise(rand) * 2;
      const t2 = 108 + fert * 6 + gaussianNoise(rand) * 2;

      const ndvi = new Array(dates);
      const ndre = new Array(dates);
      const cloud = new Array(dates);
      for (let d = 0; d < dates; d++) {
        const t = dayOfSeason[d];
        let v = doubleLogistic(t, 0.18, vMax, t1, 0.12, t2, 0.09);
        // Red-edge index saturates later and reacts to the N deficit after tillering
        const nEffect = t > 35 ? def * 0.09 * Math.min(1, (t - 35) / 30) : 0;
        let re = 0.62 * v - 0.04 - nEffect;
        v += gaussianNoise(rand) * 0.012;
        re += gaussianNoise(rand) * 0.01;

        const cl = clouds[d];
        let isCloud = false;
        if (cl) {
          const dr = r - cl.r;
          const dc = c - cl.c;
          isCloud = dr * dr + dc * dc < cl.radius * cl.radius;
        }
        if (isCloud) {
          // Clouds have a flat spectrum -> indices collapse towards zero
          v = 0.05 + rand() * 0.08;
          re = 0.02 + rand() * 0.05;
        }
        ndvi[d] = Math.round(v * 10000) / 10000;
        ndre[d] = Math.round(re * 10000) / 10000;
        cloud[d] = isCloud;
      }

      const soilIdx = Math.min(SOILS.length - 1, Math.floor(soilField[i] * SOILS.length));
      cells[i] = {
        id: `C-${String(i + 1).padStart(4, '0')}`,
        row: r,
        col: c,
        lat: 52.0 + (rows - r) * 0.00018,
        lon: 39.5 + c * 0.00029,
        soil: SOILS[soilIdx],
        elevation: Math.round((142 + elevation[i] * 18) * 10) / 10,
        organicMatter: Math.round((2.5 + fert * 3.2) * 100) / 100,
        ndvi,
        ndre,
        cloud,
      };
    }
  }

  return { rows, cols, cells, acquisitionDates, dayOfSeason };
}
