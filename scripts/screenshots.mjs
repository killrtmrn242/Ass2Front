/**
 * Captures the screenshots used in the report (docs/screenshots):
 * application views with the Profiler HUD, bundle treemaps and Lighthouse reports.
 */
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { CHROME, VERSIONS, RESULTS, SHOTS, sleep, startServer } from './common.mjs';

const PORTS = { initial: 4183, optimized: 4184 };

async function shot(page, name, opts = {}) {
  await page.screenshot({ path: path.join(SHOTS, name), ...opts });
  console.log('saved', name);
}

async function main() {
  const servers = [];
  for (const v of VERSIONS) servers.push(await startServer(v.dir, 'dist-profiling', PORTS[v.name]));
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1440, height: 900 } });
  try {
    const page = await browser.newPage();

    // 1-2: dashboards with HUD after the same interaction (idle 6 s, select one row)
    for (const [i, v] of VERSIONS.entries()) {
      await page.goto(`http://127.0.0.1:${PORTS[v.name]}/?hud`, { waitUntil: 'load' });
      await page.waitForSelector('.tbody .tr');
      await sleep(6000);
      const rows = await page.$$('.tbody .tr');
      await rows[2].click();
      await sleep(2500);
      await page.evaluate(() => window.scrollTo(0, 0));
      await sleep(800);
      await shot(page, `0${i + 1}-${v.name}-dashboard-hud.png`);
      await page.evaluate(() => document.querySelector('.table-panel').scrollIntoView());
      await sleep(1200);
      await shot(page, `0${i + 1}b-${v.name}-table-hud.png`);
    }

    // 3-4: secondary views (optimized build)
    await page.goto(`http://127.0.0.1:${PORTS.optimized}/analytics`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.querySelectorAll('.recharts-wrapper').length >= 4);
    await sleep(800);
    await shot(page, '03-analytics.png', { fullPage: true });
    await page.goto(`http://127.0.0.1:${PORTS.optimized}/prescription`, { waitUntil: 'load' });
    await page.waitForSelector('table.simple');
    await sleep(500);
    await shot(page, '04-prescription.png');

    // 5-6: bundle treemaps
    await page.setViewport({ width: 1400, height: 820 });
    for (const [i, v] of VERSIONS.entries()) {
      await page.goto(pathToFileURL(path.join(v.dir, 'stats', 'bundle-treemap.html')).href, { waitUntil: 'load' });
      await sleep(1500);
      await shot(page, `0${5 + i}-bundle-treemap-${v.name}.png`);
    }

    // 7-10: Lighthouse reports (top of the report: score + metrics)
    await page.setViewport({ width: 1100, height: 1150 });
    let n = 7;
    for (const preset of ['mobile', 'desktop']) {
      for (const v of VERSIONS) {
        const file = path.join(RESULTS, 'lighthouse', `${v.name}-${preset}.html`);
        if (!fs.existsSync(file)) continue;
        await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
        await sleep(1500);
        await shot(page, `${String(n++).padStart(2, '0')}-lighthouse-${preset}-${v.name}.png`);
      }
    }
  } finally {
    await browser.close();
    servers.forEach((s) => s.kill());
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
