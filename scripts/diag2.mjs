// Capture the in-page error banner + full pageerror stacks + visible panel list
import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
};
const server = createServer((req, res) => {
  let p = path.join(DIST, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!existsSync(p)) {
    res.writeHead(404);
    res.end('404');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(4176, r));

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e && e.stack || e)));
page.on('console', (m) => {
  if (m.type() === 'error') pageErrors.push('console: ' + m.text().slice(0, 300));
});

await page.goto('http://127.0.0.1:4176/', { waitUntil: 'networkidle' });
await page.waitForTimeout(8000);

const info = await page.evaluate(() => {
  // The in-page error banner (error-guard.js / main.js)
  const banner = [...document.querySelectorAll('body > div, body *')]
    .filter((d) => d.children.length < 3 && /ERRORS?:|START ERROR/.test(d.textContent || ''))
    .slice(0, 3)
    .map((d) => (d.textContent || '').slice(0, 300));
  // Any visible fixed/absolute panels
  const visible = [...document.body.children].filter((el) => {
    const cs = getComputedStyle(el);
    return el.offsetWidth > 100 && cs.display !== 'none';
  });
  return {
    banner,
    topLevelVisible: visible.map((el) => el.id || el.className).slice(0, 20),
    running: window.driftGame?.game?.running,
    vehicleSpeed: (() => {
      try {
        const v = window.driftGame?.physics?.getVehicle?.();
        return v ? { speedKmh: v.getSpeedKmh?.(), rpm: v.engine?.rpm, gear: v.transmission?.currentGear } : null;
      } catch { return 'err'; }
    })(),
  };
});
console.log(JSON.stringify(info, null, 1));
console.log('=== pageErrors ===');
pageErrors.slice(0, 20).forEach((e) => console.log('---\n' + e.slice(0, 1000)));
if (!pageErrors.length) console.log('(none)');

await page.screenshot({ path: path.join(DIST, '..', 'diag2.png') });
await browser.close();
server.close();
process.exit(0);
