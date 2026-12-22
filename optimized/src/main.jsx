import { StrictMode, Profiler, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { onRenderCallback } from './perf/instrumentation.js';
import './styles.css';

// The diagnostic HUD is only fetched when ?hud is present.
const PerfHud = lazy(() => import('./components/PerfHud.jsx'));
const showHud = new URLSearchParams(location.search).has('hud');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Profiler id="App" onRender={onRenderCallback}>
        <App />
      </Profiler>
    </BrowserRouter>
    {showHud && (
      <Suspense fallback={null}>
        <PerfHud />
      </Suspense>
    )}
  </StrictMode>,
);
