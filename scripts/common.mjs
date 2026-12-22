import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RESULTS = path.join(ROOT, 'results');
export const SHOTS = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(RESULTS, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].filter(Boolean);
export const CHROME = CANDIDATES.find((p) => fs.existsSync(p));

export const VERSIONS = [
  { name: 'initial', dir: path.join(ROOT, 'initial') },
  { name: 'optimized', dir: path.join(ROOT, 'optimized') },
];

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function median(values) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function ping(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/' }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

/** Starts `vite preview` for a given app/outDir and waits until it answers. */
export async function startServer(appDir, outDir, port) {
  const vite = path.join(appDir, 'node_modules', 'vite', 'bin', 'vite.js');
  const proc = spawn(process.execPath, [vite, 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1', '--outDir', outDir], {
    cwd: appDir,
    stdio: 'ignore',
  });
  for (let i = 0; i < 60; i++) {
    if (await ping(port)) return proc;
    await sleep(250);
  }
  proc.kill();
  throw new Error(`preview server on ${port} did not start`);
}

export function writeJson(name, data) {
  fs.writeFileSync(path.join(RESULTS, name), JSON.stringify(data, null, 2));
}
