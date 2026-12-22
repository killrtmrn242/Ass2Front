import { useRenderCount } from '../perf/instrumentation.js';
import ControlsPanel from '../components/ControlsPanel.jsx';
import SummaryStats from '../components/SummaryStats.jsx';
import FieldHeatmap from '../components/FieldHeatmap.jsx';
import DataTable from '../components/DataTable.jsx';
import DetailPanel from '../components/DetailPanel.jsx';

export default function Dashboard(props) {
  useRenderCount('Dashboard');
  const { field, records, params, setParams, search, setSearch, zoneFilter, setZoneFilter, onlyNeedsN, setOnlyNeedsN } = props;
  const { metric, setMetric, sort, setSort, selectedId, setSelectedId } = props;

  // PERF-ISSUE #4: filtering + sorting runs on every render without memoisation and
  // uses String#localeCompare with options (a new collator per comparison).
  const q = search.trim().toLowerCase();
  const rows = records
    .filter((r) => {
      if (zoneFilter !== 'all' && String(r.zone) !== zoneFilter) return false;
      if (onlyNeedsN && r.rate <= 0) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) || r.soil.toLowerCase().includes(q) || `z${r.zone}` === q
      );
    })
    .sort((a, b) => {
      const res = String(a[sort.key]).localeCompare(String(b[sort.key]), 'en', { numeric: true, sensitivity: 'base' });
      return sort.dir === 'asc' ? res : -res;
    });

  const selected = records.find((r) => r.id === selectedId);

  return (
    <div className="dashboard">
      <ControlsPanel
        dates={field.acquisitionDates}
        params={params}
        setParams={setParams}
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
          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id)}
        />
        <DetailPanel record={selected} dates={field.acquisitionDates} />
      </div>
      <DataTable
        rows={rows}
        sort={sort}
        onSort={(key) => setSort({ key, dir: sort.key === key && sort.dir === 'asc' ? 'desc' : 'asc' })}
        selectedId={selectedId}
        onSelect={(id) => setSelectedId(id)}
      />
    </div>
  );
}
