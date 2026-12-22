import { memo, useMemo } from 'react';
import { useRenderCount } from '../perf/instrumentation.js';
import { CELL_AREA_HA } from '../data/generateField.js';
import { fmt } from '../utils/format.js';

function SummaryStats({ records, visibleCount }) {
  useRenderCount('SummaryStats');
  // OPT #4: one pass over the data instead of six lodash passes, cached per `records` array.
  const s = useMemo(() => {
    let rate = 0;
    let si = 0;
    let cloud = 0;
    let needN = 0;
    const zones = new Set();
    for (const r of records) {
      rate += r.rate;
      si += r.si;
      cloud += r.cloudShare;
      if (r.rate > 0) needN++;
      zones.add(r.zone);
    }
    const n = records.length || 1;
    return { totalN: rate * CELL_AREA_HA, meanRate: rate / n, meanSi: si / n, cloud: cloud / n, needN, zones: zones.size };
  }, [records]);

  return (
    <section className="stats">
      <div className="stat">
        <span>Cells (20 × 20 m)</span>
        <b>{records.length.toLocaleString('en')}</b>
        <small>{visibleCount.toLocaleString('en')} shown after filters</small>
      </div>
      <div className="stat">
        <span>Total N to apply</span>
        <b>{fmt(s.totalN / 1000, 2)} t</b>
        <small>{fmt(records.length * CELL_AREA_HA, 0)} ha field</small>
      </div>
      <div className="stat">
        <span>Mean rate</span>
        <b>{fmt(s.meanRate, 1)} kg/ha</b>
        <small>{s.needN.toLocaleString('en')} cells need N</small>
      </div>
      <div className="stat">
        <span>Mean sufficiency index</span>
        <b>{fmt(s.meanSi, 3)}</b>
        <small>{s.zones} management zones</small>
      </div>
      <div className="stat">
        <span>Cloud-contaminated obs.</span>
        <b>{fmt(s.cloud * 100, 1)} %</b>
        <small>gap-filled + Savitzky–Golay</small>
      </div>
    </section>
  );
}

export default memo(SummaryStats);
