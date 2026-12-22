/**
 * Runtime benchmark of the initial vs. optimized build (profiling builds, so that the
 * React <Profiler> works in production mode).
 *
 * For every run a fresh browser page executes the same user scenario:
 *   load -> idle 5 s -> type a search query -> clear it -> sort by N rate (x2)
 *   -> select 3 rows -> change N_opt slider (5 steps) -> change acquisition date (2 steps)
 *   -> scroll the table to the bottom -> navigate to the Analytics view
 * and collects, per step: React commits, summed/maximal commit duration, per-component
 * render counts, long tasks (and TBT = sum(duration - 50 ms)), the worst input -> next frame
 * latency (≈ INP of the step; Event Timing is recorded too but is unreliable in headless
 * Chrome), DOM size, JS heap and scroll frame statistics.
 *
 *   RUNS=5 CPU=1 node measure.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import puppeteer from 'puppeteer-core';
import { CHROME, VERSIONS, RESULTS, sleep, median, startServer, writeJson } from './common.mjs';

const RUNS = Number(process.env.RUNS || 5);
const CPU = Number(process.env.CPU || 1);
const PORTS = { initial: 4183, optimized: 4184 };
const TRACE_DIR = path.join(RESULTS, 'traces');
fs.mkdirSync(TRACE_DIR, { recursive: true });

async function settle(page, ms = 500) {
  await sleep(ms);
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))),
  );
}

async function reset(page) {
  await page.evaluate(() => window.__PERF__.reset());
}

async function heap(cdp) {
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  return m.JSHeapUsedSize / 1048576;
}

async function collect(page) {
  return page.evaluate(() => {
    const p = window.__PERF__;
    const c = p.commits;
    return {
      commits: c.length,
      renderTime: c.reduce((a, x) => a + x.actualDuration, 0),
      maxCommit: c.reduce((a, x) => Math.max(a, x.actualDuration), 0),
      renders: { ...p.renders },
      longTasks: p.longTasks.length,
      longTaskTime: p.longTasks.reduce((a, t) => a + t.duration, 0),
      tbt: p.longTasks.reduce((a, t) => a + Math.max(0, t.duration - 50), 0),
      maxEvent: p.events.reduce((a, e) => Math.max(a, e.duration), 0),
      maxInput: p.inputs.reduce((a, e) => Math.max(a, e.latency), 0),
      inputs: p.inputs.length,
      domNodes: document.getElementsByTagName('*').length,
    };
  });
}

const STEPS = [
  {
    name: 'idle5s',
    label: 'Idle 5 s (no user input)',
    run: async (page) => sleep(5000),
  },
  {
    name: 'search',
    label: 'Type "loam" in search (4 keys)',
    run: async (page) => {
      await page.click('[data-testid=search]');
      await page.keyboard.type('loam', { delay: 120 });
      await page.waitForFunction(() => !document.querySelector('.table-panel h3 small').textContent.startsWith('5,000'), {
        timeout: 30000,
      });
    },
  },
  {
    name: 'clearSearch',
    label: 'Clear search (4 × Backspace)',
    run: async (page) => {
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Backspace');
        await sleep(120);
      }
      await page.waitForFunction(() => document.querySelector('.table-panel h3 small').textContent.startsWith('5,000'), {
        timeout: 30000,
      });
    },
  },
  {
    name: 'sort',
    label: 'Sort by N rate (asc, desc)',
    run: async (page) => {
      await page.click('[data-testid=sort-rate]');
      await settle(page, 300);
      await page.click('[data-testid=sort-rate]');
    },
  },
  {
    name: 'select',
    label: 'Select 3 table rows',
    run: async (page) => {
      for (const i of [1, 3, 5]) {
        const rows = await page.$$('.tbody .tr');
        await rows[i].click();
        await settle(page, 250);
      }
    },
  },
  {
    name: 'nOpt',
    label: 'Change N_opt slider (5 steps)',
    run: async (page) => {
      await page.focus('[data-testid=nopt]');
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('ArrowRight');
        await sleep(150);
      }
    },
  },
  {
    name: 'date',
    label: 'Change acquisition date (2 steps)',
    run: async (page) => {
      await page.focus('[data-testid=date]');
      for (let i = 0; i < 2; i++) {
        await page.keyboard.press('ArrowLeft');
        await sleep(150);
      }
    },
  },
  {
    name: 'scroll',
    label: 'Scroll table to bottom (rAF, 3 s max)',
    run: async (page, ctx) => {
      await page.evaluate(() => document.querySelector('.tbody').scrollIntoView({ block: 'center' }));
      await sleep(200);
      ctx.frames = await page.evaluate(
        () =>
          new Promise((resolve) => {
            const el = document.querySelector('.tbody');
            el.scrollTop = 0;
            const frames = [];
            let last = performance.now();
            const start = last;
            function f(t) {
              frames.push(t - last);
              last = t;
              el.scrollTop += 150;
              if (t - start < 3000 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) requestAnimationFrame(f);
              else resolve({ frames, reachedBottom: el.scrollTop + el.clientHeight >= el.scrollHeight - 1, elapsed: t - start });
            }
            requestAnimationFrame(f);
          }),
      );
    },
  },
  {
    name: 'navigate',
    label: 'Navigate to Analytics (until 4 charts drawn)',
    run: async (page, ctx) => {
      await page.evaluate(() => (window.__navStart = performance.now()));
      await page.click('a[href="/analytics"]');
      await page.waitForFunction(() => document.querySelectorAll('.recharts-wrapper').length >= 4, { timeout: 30000 });
      ctx.navTime = await page.evaluate(() => performance.now() - window.__navStart);
    },
  },
];

async function runOnce(browser, version, runIdx) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const cdp = await page.createCDPSession();
  await cdp.send('Performance.enable');
  if (CPU > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });

  const url = `http://127.0.0.1:${PORTS[version.name]}/`;
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('.tbody .tr', { timeout: 60000 });
  await settle(page, 1500);

  const load = await page.evaluate(async () => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const lcp = await new Promise((resolve) => {
      let v = null;
      new PerformanceObserver((l) => {
        const e = l.getEntries();
        v = e[e.length - 1].startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      setTimeout(() => resolve(v), 100);
    });
    const p = window.__PERF__;
    const mount = p.commits.find((c) => c.phase === 'mount');
    const js = performance
      .getEntriesByType('resource')
      .filter((r) => r.name.endsWith('.js'))
      .reduce((a, r) => a + (r.decodedBodySize || 0), 0);
    return {
      domContentLoaded: nav.domContentLoadedEventEnd,
      loadEvent: nav.loadEventEnd,
      fcp: fcp ? fcp.startTime : null,
      lcp,
      firstCommit: mount ? mount.commitTime : null,
      mountRender: mount ? mount.actualDuration : null,
      jsDecodedKB: js / 1024,
      jsRequests: performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.js')).length,
      longTaskTime: p.longTasks.reduce((a, t) => a + t.duration, 0),
      tbt: p.longTasks.reduce((a, t) => a + Math.max(0, t.duration - 50), 0),
      renders: { ...p.renders },
      domNodes: document.getElementsByTagName('*').length,
    };
  });
  load.heapMB = await heap(cdp);

  const steps = {};
  for (const step of STEPS) {
    await reset(page);
    const ctx = {};
    const trace = runIdx === 0 && step.name === 'search';
    if (trace) await page.tracing.start({ path: path.join(TRACE_DIR, `${version.name}-search.json`), screenshots: false });
    const t0 = Date.now();
    await step.run(page, ctx);
    await settle(page, 400);
    const wall = Date.now() - t0;
    if (trace) await page.tracing.stop();
    await sleep(600); // let late Long Task / Event Timing observer callbacks arrive
    const m = await collect(page);
    m.wallMs = wall;
    if (ctx.frames) {
      const fr = ctx.frames.frames.slice(1);
      const sorted = [...fr].sort((a, b) => a - b);
      m.scroll = {
        frames: fr.length,
        avgFps: fr.length ? 1000 / (fr.reduce((a, b) => a + b, 0) / fr.length) : 0,
        p95FrameMs: sorted[Math.floor(sorted.length * 0.95)] || 0,
        maxFrameMs: sorted[sorted.length - 1] || 0,
        jankFrames: fr.filter((x) => x > 50).length,
        reachedBottom: ctx.frames.reachedBottom,
        elapsed: ctx.frames.elapsed,
      };
    }
    if (ctx.navTime !== undefined) m.navTime = ctx.navTime;
    if (step.name === 'scroll') m.heapMB = await heap(cdp);
    steps[step.name] = m;
    await settle(page, 200);
  }
  await page.close();
  return { load, steps };
}

function summarise(runs) {
  const pick = (fn) => median(runs.map(fn));
  const load = {};
  for (const k of Object.keys(runs[0].load)) if (typeof runs[0].load[k] === 'number') load[k] = pick((r) => r.load[k]);
  load.renders = runs[0].load.renders;
  const steps = {};
  for (const s of STEPS) {
    const first = runs[0].steps[s.name];
    const o = { label: s.label };
    for (const k of Object.keys(first)) if (typeof first[k] === 'number') o[k] = pick((r) => r.steps[s.name][k]);
    const names = new Set(runs.flatMap((r) => Object.keys(r.steps[s.name].renders)));
    o.renders = Object.fromEntries([...names].map((n) => [n, pick((r) => r.steps[s.name].renders[n] || 0)]));
    if (first.scroll) {
      o.scroll = {};
      for (const k of Object.keys(first.scroll)) if (typeof first.scroll[k] === 'number') o.scroll[k] = pick((r) => r.steps[s.name].scroll[k]);
      o.scroll.reachedBottom = runs.every((r) => r.steps[s.name].scroll.reachedBottom);
    }
    steps[s.name] = o;
  }
  return { load, steps };
}

async function main() {
  if (!CHROME) throw new Error('Chrome not found - set CHROME_PATH');
  const servers = [];
  for (const v of VERSIONS) servers.push(await startServer(v.dir, 'dist-profiling', PORTS[v.name]));
  const launch = () =>
    puppeteer.launch({
      executablePath: CHROME,
      headless: true,
      protocolTimeout: 600000,
      args: ['--no-first-run', '--disable-extensions', '--window-size=1440,900', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'],
    });
  const PARTIAL = path.join(RESULTS, 'measure-raw-partial.json');
  const raw = fs.existsSync(PARTIAL) && process.env.RESUME ? JSON.parse(fs.readFileSync(PARTIAL, 'utf8')) : { initial: [], optimized: [] };
  try {
    for (let i = 0; i < RUNS; i++) {
      // alternate the order to spread thermal / background noise evenly
      const order = i % 2 ? [...VERSIONS].reverse() : VERSIONS;
      for (const v of order) {
        if (raw[v.name].length > i) continue; // resumed run already done
        for (let attempt = 1; ; attempt++) {
          process.stdout.write(`run ${i + 1}/${RUNS} ${v.name} (attempt ${attempt}) ... `);
          const browser = await launch(); // fresh browser per run: no state leaks between runs
          try {
            const r = await runOnce(browser, v, i);
            raw[v.name].push(r);
            fs.writeFileSync(PARTIAL, JSON.stringify(raw));
            console.log(`load ${r.load.firstCommit?.toFixed(0)} ms, search input latency ${r.steps.search.maxInput.toFixed(0)} ms`);
            break;
          } catch (e) {
            console.log(`failed: ${e.message.split('\n')[0]}`);
            if (attempt >= 3) throw e;
          } finally {
            await browser.close().catch(() => {});
          }
        }
      }
    }
  } finally {
    servers.forEach((s) => s.kill());
  }
  for (const v of VERSIONS) {
    const p = path.join(TRACE_DIR, `${v.name}-search.json`);
    if (fs.existsSync(p)) {
      fs.writeFileSync(`${p}.gz`, zlib.gzipSync(fs.readFileSync(p)));
      fs.unlinkSync(p);
    }
  }
  const meta = { date: new Date().toISOString(), runs: RUNS, cpuThrottling: CPU, chrome: CHROME, node: process.version, viewport: '1440x900' };
  writeJson(`measure-raw${CPU > 1 ? `-cpu${CPU}` : ''}.json`, { meta, raw });
  const summary = { meta, initial: summarise(raw.initial), optimized: summarise(raw.optimized) };
  writeJson(`measure-summary${CPU > 1 ? `-cpu${CPU}` : ''}.json`, summary);
  console.log(JSON.stringify({ initial: summary.initial.load, optimized: summary.optimized.load }, null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
