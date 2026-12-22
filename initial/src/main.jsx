import { StrictMode, Profiler } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import PerfHud from './components/PerfHud.jsx';
import { onRenderCallback } from './perf/instrumentation.js';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Profiler id="App" onRender={onRenderCallback}>
        <App />
      </Profiler>
    </BrowserRouter>
    {new URLSearchParams(location.search).has('hud') && <PerfHud />}
  </StrictMode>,
);
