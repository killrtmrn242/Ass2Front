import { useCallback, useDeferredValue, useMemo } from 'react';
import { useRenderCount } from '../perf/instrumentation.js';
import ControlsPanel from '../components/ControlsPanel.jsx';
import SummaryStats from '../components/SummaryStats.jsx';
import FieldHeatmap from '../components/FieldHeatmap.jsx';
import DataTable from '../components/DataTable.jsx';
import DetailPanel from '../components/DetailPanel.jsx';
import { COLUMNS } from '../components/columns.js';

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const NUMERIC = new Set(COLUMNS.filter((c) => c.num || c.key === 'zone').map((c) => c.key));

export default function Dashboard(props) {
  useRenderCount('Dashboard');
  const { field, records, params, setParams, search, setSearch, zoneFilter, setZoneFilter, onlyNeedsN, setOnlyNeedsN } = props;
  const { metric, setMetric, sort, setSort, selectedId, setSelectedId } = props;

  // OPT #4: the text box updates immediately; filtering of 5 000 rows uses a deferred
  // (interruptible, low-priority) copy of the query.
  const deferredSearch = useDeferredValue(search);

  // OPT #4: memoised filter + sort, numeric comparison for numbers and one shared Intl.Collator for strings
  const rows = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const filtered = records.filter((r) => {
      if (zoneFilter !== 'all' && String(r.zone) !== zoneFilter) return false;
      if (onlyNeedsN && r.rate <= 0) return false;
      if (!q) return true;
      return r.id.toLowerCase().includes(q) || r.soil.toLowerCase().includes(q) || `z${r.zone}` === q;
    });
    const dir = sort.dir === 'asc' ? 1 : -1;
    const key = sort.key;
    const cmp = NUMERIC.has(key) ? (a, b) => (a[key] - b[key]) * dir : (a, b) => collator.compare(a[key], b[key]) * dir;
    return filtered.sort(cmp);
  }, [records, deferredSearch, zoneFilter, onlyNeedsN, sort]);

  const selected = useMemo(() => records.find((r) => r.id === selectedId), [records, selectedId]);

  // OPT #5: stable callback references so that memoised children are not invalidated
  const handleSelect = useCallback((id) => setSelectedId(id), [setSelectedId]);
  const handleSort = useCallback(
    (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' })),
    [setSort],
  );
  const handleParamChange = useCallback((key, value) => setParams((p) => ({ ...p, [key]: value })), [setParams]);

  return (
    <div className="dashboard">
      <ControlsPanel
        dates={field.acquisitionDates}
        params={params}
        onParamChange={handleParamChange}
        search={search}
        setSearch={setSearch}
        zoneFilter={zoneFilter}
        setZoneFilter={setZoneFilter}
        onlyNeedsN={onlyNeedsN}
        setOnlyNeedsN={setOnlyNeedsN}
        metric={metric}
        setMetric={setMetric}
      />
      <SummaryStats records={records} visibleCount={rows.length} />
      <div className="grid-2">
        <FieldHeatmap
          records={records}
          rows={field.rows}
          cols={field.cols}
          metric={metric}
          selected={selected}
          onSelect={handleSelect}
        />
        <DetailPanel record={selected} dates={field.acquisitionDates} />
      </div>
      <DataTable rows={rows} sort={sort} onSort={handleSort} selectedId={selectedId} onSelect={handleSelect} />
    </div>
  );
}
