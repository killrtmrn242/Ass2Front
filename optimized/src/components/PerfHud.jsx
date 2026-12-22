import { useEffect, useState } from 'react';

/** Small overlay (enable with ?hud) showing React commit statistics. Rendered outside the profiled tree. */
export default function PerfHud() {
  const [s, setS] = useState({ commits: 0, last: 0, total: 0, rows: 0, nodes: 0 });
  useEffect(() => {
    const t = setInterval(() => {
      const p = window.__PERF__;
      const last = p.commits[p.commits.length - 1];
      setS({
        commits: p.commits.length,
        last: last ? last.actualDuration : 0,
        total: p.commits.reduce((a, c) => a + c.actualDuration, 0),
        rows: p.renders.TableRow || 0,
        nodes: document.getElementsByTagName('*').length,
      });
    }, 500);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="hud">
      <b>React Profiler HUD</b>
      <span>commits: {s.commits}</span>
      <span>last commit: {s.last.toFixed(1)} ms</span>
      <span>Σ render time: {s.total.toFixed(0)} ms</span>
      <span>TableRow renders: {s.rows.toLocaleString('en')}</span>
      <span>DOM nodes: {s.nodes.toLocaleString('en')}</span>
    </div>
  );
}
