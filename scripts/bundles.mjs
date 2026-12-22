/**
 * Bundle analysis of both production builds (dist/):
 *  - every emitted JS/CSS asset with raw, gzip and brotli size
 *  - which assets are on the critical path (referenced by index.html: entry + modulepreload)
 *  - top npm packages by rendered size (from rollup-plugin-visualizer raw data)
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { VERSIONS, writeJson } from './common.mjs';

const kb = (n) => Math.round((n / 1024) * 10) / 10;

function analyse(version) {
  const dist = path.join(version.dir, 'dist');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const critical = new Set([...html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map((m) => m[1]));
  const assets = fs
    .readdirSync(path.join(dist, 'assets'))
    .filter((f) => /\.(js|css)$/.test(f))
    .map((f) => {
      const buf = fs.readFileSync(path.join(dist, 'assets', f));
      return {
        file: f,
        type: f.endsWith('.css') ? 'css' : 'js',
        critical: critical.has(`assets/${f}`),
        rawKB: kb(buf.length),
        gzipKB: kb(zlib.gzipSync(buf, { level: 9 }).length),
        brotliKB: kb(zlib.brotliCompressSync(buf).length),
      };
    })
    .sort((a, b) => b.rawKB - a.rawKB);

  const sum = (list, k) => Math.round(list.reduce((a, x) => a + x[k], 0) * 10) / 10;
  const js = assets.filter((a) => a.type === 'js');
  const initialJs = js.filter((a) => a.critical);

  // package breakdown from visualizer raw data
  const stats = JSON.parse(fs.readFileSync(path.join(version.dir, 'stats', 'bundle-stats.json'), 'utf8'));
  const pkgs = {};
  for (const meta of Object.values(stats.nodeMetas)) {
    const id = meta.id;
    const m = id.match(/node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)/);
    const name = m ? m[1].replace('\\', '/') : '(application code)';
    for (const partId of Object.values(meta.moduleParts)) {
      const part = stats.nodeParts[partId];
      pkgs[name] = pkgs[name] || { rendered: 0, gzip: 0 };
      pkgs[name].rendered += part.renderedLength;
      pkgs[name].gzip += part.gzipLength;
    }
  }
  const packages = Object.entries(pkgs)
    .map(([name, v]) => ({ name, renderedKB: kb(v.rendered), gzipKB: kb(v.gzip) }))
    .sort((a, b) => b.renderedKB - a.renderedKB)
    .slice(0, 15);

  return {
    assets,
    totals: {
      jsFiles: js.length,
      allJsRawKB: sum(js, 'rawKB'),
      allJsGzipKB: sum(js, 'gzipKB'),
      initialJsFiles: initialJs.length,
      initialJsRawKB: sum(initialJs, 'rawKB'),
      initialJsGzipKB: sum(initialJs, 'gzipKB'),
      initialJsBrotliKB: sum(initialJs, 'brotliKB'),
      lazyJsRawKB: sum(js.filter((a) => !a.critical), 'rawKB'),
    },
    packages,
  };
}

const out = {};
for (const v of VERSIONS) out[v.name] = analyse(v);
writeJson('bundles.json', out);
for (const v of VERSIONS) {
  console.log(`\n${v.name}:`, out[v.name].totals);
  console.table(out[v.name].assets.map((a) => ({ file: a.file, critical: a.critical, raw: a.rawKB, gzip: a.gzipKB })));
}
