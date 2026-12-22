import { memo, useCallback } from 'react';
import { useRenderCount } from '../perf/instrumentation.js';
import { METRICS, metricColor } from '../utils/format.js';

/**
 * OPT #6: the 5 000 <rect> layer is a separate memoised component that depends only on
 * (records, metric). Selection is drawn by a one-element overlay, and a single delegated
 * click handler on <svg> replaces 5 000 inline closures.
 */
const HeatmapCells = memo(function HeatmapCells({ records, metric }) {
  useRenderCount('HeatmapCells');
  return (
    <g>
      {records.map((r, i) => (
        <rect key={r.id} data-i={i} x={r.col} y={r.row} width={1.02} height={1.02} fill={metricColor(metric, r[metric])} />
      ))}
    </g>
  );
});

function SelectionOverlay({ record }) {
  if (!record) return null;
  return (
    <rect x={record.col} y={record.row} width={1} height={1} fill="none" stroke="#000" strokeWidth={0.25} pointerEvents="none" />
  );
}

function FieldHeatmap({ records, rows, cols, metric, selected, onSelect }) {
  useRenderCount('FieldHeatmap');
  const m = METRICS[metric];
  const handleClick = useCallback(
    (e) => {
      const i = e.target.dataset?.i;
      if (i !== undefined) onSelect(records[Number(i)].id);
    },
    [records, onSelect],
  );
  return (
    <section className="panel heatmap">
      <h3>
        Field map · {m.label}
        <small>click a cell to inspect its time series</small>
      </h3>
      <svg viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" className="map" data-testid="map" onClick={handleClick}>
        <HeatmapCells records={records} metric={metric} />
        <SelectionOverlay record={selected} />
      </svg>
      <div className="legend">
        <span>{metric === 'zone' ? 'Z1' : m.min}</span>
        <div className={`ramp ramp-${metric}`} />
        <span>{metric === 'zone' ? 'Z6' : m.max}</span>
      </div>
    </section>
  );
}

export default memo(FieldHeatmap);
