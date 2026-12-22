import { useRenderCount } from '../perf/instrumentation.js';
import { METRICS, metricColor } from '../utils/format.js';

export default function FieldHeatmap({ records, rows, cols, metric, selectedId, onSelect }) {
  useRenderCount('FieldHeatmap');
  const m = METRICS[metric];
  // PERF-ISSUE #6: 5 000 <rect> elements, each with its own inline click handler,
  // are re-created on every render of the dashboard (clock ticks, typing, sorting).
  return (
    <section className="panel heatmap">
      <h3>
        Field map · {m.label}
        <small>click a cell to inspect its time series</small>
      </h3>
      <svg viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" className="map" data-testid="map">
        {records.map((r) => (
          <rect
            key={r.id}
            x={r.col}
            y={r.row}
            width={1.02}
            height={1.02}
            fill={metricColor(metric, r[metric])}
            stroke={r.id === selectedId ? '#000' : 'none'}
            strokeWidth={r.id === selectedId ? 0.25 : 0}
            onClick={() => onSelect(r.id)}
          />
        ))}
      </svg>
      <div className="legend">
        <span>{metric === 'zone' ? 'Z1' : m.min}</span>
        <div className={`ramp ramp-${metric}`} />
        <span>{metric === 'zone' ? 'Z6' : m.max}</span>
      </div>
    </section>
  );
}
