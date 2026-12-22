/**
 * Lighthouse (navigation mode) for the production builds (dist/, no profiling).
 * Two presets: "desktop" (no CPU slowdown, desktop network) and "mobile"
 * (Lighthouse default: 4x CPU slowdown + simulated slow 4G). RUNS per preset,
 * the run with the median performance score is kept as the HTML report.
 *
 *   RUNS=3 node lighthouse.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';
import * as chromeLauncher from 'chrome-launcher';
import { CHROME, VERSIONS, RESULTS, median, startServer, writeJson } from './common.mjs';

const RUNS = Number(process.env.RUNS || 3);
const PORTS = { initial: 4173, optimized: 4174 };
const PRESETS = (process.env.PRESETS || 'desktop,mobile').split(',');
const REPORT_DIR = path.join(RESULTS, 'lighthouse');
fs.mkdirSync(REPORT_DIR, { recursive: true });

const AUDITS = {
  fcp: 'first-contentful-paint',
  lcp: 'largest-contentful-paint',
  tbt: 'total-blocking-time',
  si: 'speed-index',
  cls: 'cumulative-layout-shift',
  maxFid: 'max-potential-fid',
  bootup: 'bootup-time',
  mainThread: 'mainthread-work-breakdown',
  domSize: 'dom-size',
  bytes: 'total-byte-weight',
  unusedJs: 'unused-javascript',
};

function extract(lhr) {
  const a = lhr.audits;
  const o = { score: Math.round(lhr.categories.performance.score * 100) };
  for (const [k, id] of Object.entries(AUDITS)) {
    const audit = a[id];
    if (!audit) continue;
    if (k === 'unusedJs') o[k] = (audit.details?.overallSavingsBytes || 0) / 1024;
    else if (k === 'bytes') o[k] = audit.numericValue / 1024;
    else o[k] = audit.numericValue;
  }
  return o;
}

async function main() {
  const servers = [];
  for (const v of VERSIONS) servers.push(await startServer(v.dir, 'dist', PORTS[v.name]));
  const chrome = await chromeLauncher.launch({
    chromePath: CHROME,
    chromeFlags: ['--headless=new', '--no-first-run', '--disable-extensions'],
  });
  const summary = { meta: { date: new Date().toISOString(), runs: RUNS, lighthouse: '13.x' } };
  try {
    for (const preset of PRESETS) {
      summary[preset] = {};
      for (const v of VERSIONS) {
        const runs = [];
        for (let i = 0; i < RUNS; i++) {
          const res = await lighthouse(
            `http://127.0.0.1:${PORTS[v.name]}/`,
            { port: chrome.port, output: 'html', logLevel: 'error', onlyCategories: ['performance'] },
            preset === 'desktop' ? desktopConfig : undefined,
          );
          const m = extract(res.lhr);
          runs.push({ m, html: res.report });
          console.log(`${preset} ${v.name} run ${i + 1}: score ${m.score}, LCP ${m.lcp.toFixed(0)}, TBT ${m.tbt.toFixed(0)}`);
        }
        const med = {};
        for (const k of Object.keys(runs[0].m)) med[k] = median(runs.map((r) => r.m[k]));
        const rep = [...runs].sort((a, b) => a.m.score - b.m.score)[Math.floor(runs.length / 2)];
        fs.writeFileSync(path.join(REPORT_DIR, `${v.name}-${preset}.html`), rep.html);
        summary[preset][v.name] = { median: med, runs: runs.map((r) => r.m) };
      }
    }
  } finally {
    await chrome.kill();
    servers.forEach((s) => s.kill());
  }
  writeJson('lighthouse-summary.json', summary);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
