import { memo, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useRenderCount } from '../perf/instrumentation.js';

// Sentinel-2A/2B/2C constellation: the field is revisited every ~5 days around 08:50 UTC.
const REF_PASS = Date.UTC(2025, 3, 1, 8, 50, 0);
const REVISIT_MS = 5 * 86400000;

function countdown(now) {
  const left = REVISIT_MS - ((now - REF_PASS) % REVISIT_MS);
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const hh = String(Math.floor((s % 86400) / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${d}d ${hh}:${mm}:${ss}`;
}

/** OPT #1: state colocation - only this tiny component re-renders every second. */
function SyncClock() {
  useRenderCount('SyncClock');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <small>next Sentinel-2 overpass in {countdown(now)}</small>;
}

function Header({ sceneDate }) {
  useRenderCount('Header');
  return (
    <header className="header">
      <div className="brand">
        <span className="logo">N</span>
        <div>
          <strong>Precision-N</strong>
          <small>Sentinel-2 spatio-temporal analysis for variable-rate nitrogen</small>
        </div>
      </div>
      <nav className="nav">
        <NavLink to="/" end>Dashboard</NavLink>
        <NavLink to="/analytics">Analytics</NavLink>
        <NavLink to="/prescription">Prescription map</NavLink>
        <NavLink to="/methodology">Methodology</NavLink>
      </nav>
      <div className="sync" title="Sentinel-2 acquisition status">
        <span className="dot" /> Active scene: S2 L2A {sceneDate}
        <SyncClock />
      </div>
    </header>
  );
}

export default memo(Header);
