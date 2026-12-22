/**
 * Lightweight performance instrumentation shared by the initial and the optimized
 * builds (identical code in both, so measurements are comparable).
 *
 *  - React <Profiler> commits (works in production through the `react-dom/profiling`
 *    alias used by `npm run build:profiling`)
 *  - per-component render counters (useRenderCount)
 *  - Long Tasks API (> 50 ms main-thread blocks) and Event Timing API entries
 *  - input -> next frame latency: for every pointerdown/click/keydown/input event the time
 *    from the event's hardware timestamp (incl. queueing delay behind other work) until
 *    the first animation frame after all handlers and the synchronous React update have run.
 *    Unlike Event Timing it does not depend on paint presentation feedback, which headless
 *    Chrome does not deliver reliably.
 *
 * Everything is written to window.__PERF__ and read by scripts/measure.mjs.
 */
const store = (window.__PERF__ = window.__PERF__ || {
  commits: [],
  renders: {},
  longTasks: [],
  events: [],
  inputs: [],
});

export function onRenderCallback(id, phase, actualDuration, baseDuration, startTime, commitTime) {
  store.commits.push({ id, phase, actualDuration, baseDuration, startTime, commitTime });
}

/** Counts how many times a component function body is executed. */
export function useRenderCount(name) {
  store.renders[name] = (store.renders[name] || 0) + 1;
}

export function resetPerf() {
  store.commits.length = 0;
  store.longTasks.length = 0;
  store.events.length = 0;
  store.inputs.length = 0;
  store.renders = {};
}
store.reset = resetPerf;

if (typeof PerformanceObserver !== 'undefined') {
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) store.longTasks.push({ start: e.startTime, duration: e.duration });
    }).observe({ type: 'longtask', buffered: true });
  } catch {
    /* not supported */
  }
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        store.events.push({ name: e.name, start: e.startTime, duration: e.duration, interactionId: e.interactionId });
    }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
  } catch {
    /* not supported */
  }
}

if (typeof window !== 'undefined') {
  for (const type of ['pointerdown', 'click', 'keydown', 'input']) {
    window.addEventListener(
      type,
      (e) => {
        const t0 = e.timeStamp;
        requestAnimationFrame(() =>
          setTimeout(() => store.inputs.push({ type, start: t0, latency: performance.now() - t0 }), 0),
        );
      },
      { capture: true, passive: true },
    );
  }
}
