import { useRenderCount } from '../perf/instrumentation.js';
import { COLUMNS } from './columns.js';

function TableRow({ record, index, selected, onSelect }) {
  useRenderCount('TableRow');
  return (
    <div
      className={`tr${selected ? ' selected' : ''}${index % 2 ? ' odd' : ''}`}
      role="row"
      onClick={() => onSelect(record.id)}
      style={{ height: 34 }}
    >
      {COLUMNS.map((c) => (
        <div key={c.key} role="cell" className={c.num ? 'td num' : 'td'}>
          {c.key === 'rate' ? (
            <span className="rate-bar" style={{ '--w': `${Math.min(100, record.rate / 1.5)}%` }}>
              {c.render(record)}
            </span>
          ) : (
            c.render(record)
          )}
        </div>
      ))}
      <div role="cell" className="td spark">
        <svg width="96" height="22" viewBox="0 0 96 22">
          <path d={record.spark} fill="none" stroke="#2e7d32" strokeWidth="1.3" />
        </svg>
      </div>
    </div>
  );
}

export default function DataTable({ rows, sort, onSort, selectedId, onSelect }) {
  useRenderCount('DataTable');
  return (
    <section className="panel table-panel">
      <h3>
        Elementary cells <small>{rows.length.toLocaleString('en')} rows</small>
      </h3>
      <div className="table" role="table">
        <div className="tr thead" role="row">
          {COLUMNS.map((c) => (
            <div
              key={c.key}
              role="columnheader"
              className={c.num ? 'th num' : 'th'}
              onClick={() => onSort(c.key)}
              data-testid={`sort-${c.key}`}
            >
              {c.label}
              {sort.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
            </div>
          ))}
          <div className="th">NDVI season</div>
        </div>
        {/* PERF-ISSUE #2: no virtualization - all rows (up to 5 000, ~16 DOM nodes
            each incl. an SVG sparkline) are mounted inside the scroll container. */}
        <div className="tbody" data-testid="tbody">
          {rows.map((r, i) => (
            <TableRow key={r.id} record={r} index={i} selected={r.id === selectedId} onSelect={onSelect} />
          ))}
        </div>
      </div>
    </section>
  );
}
