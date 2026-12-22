import { memo } from 'react';
import { useRenderCount } from '../perf/instrumentation.js';
import { METRICS } from '../utils/format.js';

function ControlsPanel({
  dates,
  params,
  onParamChange,
  search,
  setSearch,
  zoneFilter,
  setZoneFilter,
  onlyNeedsN,
  setOnlyNeedsN,
  metric,
  setMetric,
}) {
  useRenderCount('ControlsPanel');
  return (
    <section className="panel controls">
      <label>
        Search cell / soil / zone
        <input
          type="search"
          placeholder="e.g. C-01, loam, Z2"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          data-testid="search"
        />
      </label>
      <label>
        Zone
        <select value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)} data-testid="zone">
          <option value="all">All zones</option>
          {Array.from({ length: params.zones }, (_, i) => (
            <option key={i} value={String(i + 1)}>
              Z{i + 1}
            </option>
          ))}
        </select>
      </label>
      <label>
        Map layer
        <select value={metric} onChange={(e) => setMetric(e.target.value)} data-testid="metric">
          {Object.entries(METRICS).map(([k, m]) => (
            <option key={k} value={k}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={onlyNeedsN} onChange={(e) => setOnlyNeedsN(e.target.checked)} />
        Only cells that need N
      </label>
      <label className="wide">
        <span>Acquisition date: <b>{dates[params.dateIndex]}</b></span>
        <input
          type="range"
          min={4}
          max={dates.length - 1}
          value={params.dateIndex}
          onChange={(e) => onParamChange('dateIndex', Number(e.target.value))}
          data-testid="date"
        />
      </label>
      <label>
        <span>N<sub>opt</sub>: <b>{params.nOpt} kg/ha</b></span>
        <input
          type="range"
          min={30}
          max={150}
          step={5}
          value={params.nOpt}
          onChange={(e) => onParamChange('nOpt', Number(e.target.value))}
          data-testid="nopt"
        />
      </label>
      <label>
        <span>ΔSI: <b>{params.deltaSi.toFixed(2)}</b></span>
        <input
          type="range"
          min={0.1}
          max={0.5}
          step={0.05}
          value={params.deltaSi}
          onChange={(e) => onParamChange('deltaSi', Number(e.target.value))}
        />
      </label>
      <label>
        <span>Reference percentile: <b>P{params.refPercentile}</b></span>
        <input
          type="range"
          min={80}
          max={99}
          value={params.refPercentile}
          onChange={(e) => onParamChange('refPercentile', Number(e.target.value))}
        />
      </label>
      <label>
        <span>Zones (k-means): <b>{params.zones}</b></span>
        <input
          type="range"
          min={3}
          max={6}
          value={params.zones}
          onChange={(e) => onParamChange('zones', Number(e.target.value))}
        />
      </label>
    </section>
  );
}

// OPT #5: memoised - re-renders only when filter values or parameters change.
export default memo(ControlsPanel);
