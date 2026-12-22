import _ from 'lodash';
import { useRenderCount } from '../perf/instrumentation.js';
import { CELL_AREA_HA } from '../data/generateField.js';
import { fmt } from '../utils/format.js';

export default function SummaryStats({ records, visibleCount }) {
  useRenderCount('SummaryStats');
  // PERF-ISSUE #4: aggregate statistics recomputed from scratch on every render
  const totalN = _.sumBy(records, (r) => r.rate * CELL_AREA_HA);
  const meanRate = _.meanBy(records, 'rate');
  const meanSi = _.meanBy(records, 'si');
  const needN = _.filter(records, (r) => r.rate > 0).length;
  const byZone = _.groupBy(records, 'zone');
  const cloud = _.meanBy(records, 'cloudShare');
  return (
    <section className="stats">
      <div className="stat">
        <span>Cells (20 × 20 m)</span>
        <b>{records.length.toLocaleString('en')}</b>
        <small>{visibleCount.toLocaleString('en')} shown after filters</small>
      </div>
      <div className="stat">
        <span>Total N to apply</span>
        <b>{fmt(totalN / 1000, 2)} t</b>
        <small>{fmt(records.length * CELL_AREA_HA, 0)} ha field</small>
      </div>
      <div className="stat">
        <span>Mean rate</span>
        <b>{fmt(meanRate, 1)} kg/ha</b>
        <small>{needN.toLocaleString('en')} cells need N</small>
      </div>
      <div className="stat">
        <span>Mean sufficiency index</span>
        <b>{fmt(meanSi, 3)}</b>
        <small>{Object.keys(byZone).length} management zones</small>
      </div>
      <div className="stat">
        <span>Cloud-contaminated obs.</span>
        <b>{fmt(cloud * 100, 1)} %</b>
        <small>gap-filled + Savitzky–Golay</small>
      </div>
    </section>
  );
}
