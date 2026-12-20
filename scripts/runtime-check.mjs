// Headless runtime check: load the built game, capture console errors,
// page errors, WebGL status, and whether the game actually enters play state.
import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

// Minimal static server for dist/
const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};
const server = createServer((req, res) => {
  let p = path.join(DIST, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!existsSync(p)) {
    res.writeHead(404);
    res.end('not found: ' + req.url);
    return;
  }
  const ext = path.extname(p);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(readFileSync(p));
});

await new Promise((r) => server.listen(4173, r));
console.log('Serving dist on :4173');

const browser = await chromium.launch({
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--enable-webgpu',
  ],
});

const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const consoleErrors = [];
const pageErrors = [];
const failedReqs = [];

page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => pageErrors.push(String(err && err.stack || err)));
page.on('requestfailed', (req) =>
  failedReqs.push(req.url() + ' -> ' + (req.failure() && req.failure().errorText))
);

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });

// Give the game time to auto-start (docs say ~550ms after loading screen)
await page.waitForTimeout(8000);

const state = await page.evaluate(() => {
  const out = {};
  // Try to reach the game instance if exposed
  out.title = document.title;
  const canvas = document.querySelector('canvas');
  out.hasCanvas = !!canvas;
  out.canvasSize = canvas ? `${canvas.width}x${canvas.height}` : null;
  // Peek at DOM state: loading screen, HUD, menus
  out.loadingVisible = !!document.getElementById('loading-screen')?.offsetParent ||
    !![...document.querySelectorAll('[id*=loading],[class*=loading]')].find((e) =>
      getComputedStyle(e).display !== 'none' && e.offsetWidth > 0
    );
  const bodyText = (document.body.innerText || '').slice(0, 400);
  out.bodyText = bodyText;
  // WebGPU / WebGL support in this browser
  const gl = canvas && (canvas.getContext('webgl2') || canvas.getContext('webgl'));
  out.webglWorks = !!gl;
  try {
    out.webgpu = typeof navigator.gpu !== 'undefined';
  } catch {
    out.webgpu = false;
  }
  return out;
});

console.log('\n=== PAGE STATE ===');
console.log(JSON.stringify(state, null, 2));
console.log('\n=== FAILED REQUESTS ===');
console.log(failedReqs.join('\n') || '(none)');
console.log('\n=== PAGE ERRORS (uncaught exceptions) ===');
for (const e of pageErrors) console.log('---\n' + e.slice(0, 1500));
console.log('\n=== CONSOLE ERRORS ===');
for (const e of consoleErrors.slice(0, 40)) console.log('- ' + e.slice(0, 500));
if (!pageErrors.length && !consoleErrors.length) console.log('(none)');

await page.screenshot({ path: path.join(DIST, '..', 'runtime-check.png') });
console.log('\nScreenshot: runtime-check.png');

await browser.close();
server.close();
process.exit(0);
