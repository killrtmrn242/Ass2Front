import { memo, useCallback } from 'react';
import { List } from 'react-window';
import { useRenderCount } from '../perf/instrumentation.js';
import { COLUMNS } from './columns.js';

const ROW_HEIGHT = 34;

/** OPT #2: memoised row; receives stable props from react-window. */
const TableRow = memo(function TableRow({ index, style, rows, selectedId, onSelect, ariaAttributes }) {
  useRenderCount('TableRow');
  const record = rows[index];
  const selected = record.id === selectedId;
  return (
    <div
      {...ariaAttributes}
      role="row"
      className={`tr${selected ? ' selected' : ''}${index % 2 ? ' odd' : ''}`}
      style={style}
      data-id={record.id}
      onClick={onSelect}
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
});

function DataTable({ rows, sort, onSort, selectedId, onSelect }) {
  useRenderCount('DataTable');
  // one stable delegated handler for all rows (reads the id from data-id)
  const handleRowClick = useCallback((e) => onSelect(e.currentTarget.dataset.id), [onSelect]);
  const rowKey = useCallback((index, props) => props.rows[index].id, []);

  return (
    <section className="panel table-panel">
      <h3>
        Elementary cells <small>{rows.length.toLocaleString('en')} rows · virtualised</small>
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
        {/* OPT #2: list virtualisation - only the ~17 visible rows (+ overscan) are mounted. */}
        <List
          className="tbody"
          data-testid="tbody"
          rowComponent={TableRow}
          rowCount={rows.length}
          rowHeight={ROW_HEIGHT}
          rowKey={rowKey}
          rowProps={{ rows, selectedId, onSelect: handleRowClick }}
          overscanCount={6}
          style={{ height: 560 }}
        />
      </div>
    </section>
  );
}

export default memo(DataTable);
