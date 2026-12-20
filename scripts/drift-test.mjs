// Drift feel test: handbrake initiation, counter-steer hold, score accumulation
import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = createServer((req, res) => {
  let p = path.join(DIST, req.url === '/' ? 'index.html' : req.url.split('?')[0]);
  if (!existsSync(p)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(4180, r));
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e && e.stack || e)));

await page.goto('http://127.0.0.1:4180/', { waitUntil: 'networkidle' });
await page.waitForTimeout(7000);
const dn = page.locator('text=DRIVE NOW').first();
if (await dn.count()) await dn.click({ timeout: 4000 }).catch(() => {});
await page.waitForTimeout(1500);

const state = () =>
  page.evaluate(() => {
    const g = window.driftGame;
    const v = g?.physics?.getVehicle?.();
    return {
      speed: Math.round(v?.getSpeedKmh?.() || 0),
      driftDeg: Math.round((v?.driftAngleDeg || 0) * 10) / 10,
      phase: v?.driftPhase,
      drifting: !!v?.isDrifting,
      score: Math.round(g?.game?.score || 0),
      dgErrs: (window.__dgErrs || []).slice(-3),
    };
  });

console.log('=== PHASE 0: standing ===', JSON.stringify(await state()));

// Phase 1: build speed (hold throttle 5s)
await page.keyboard.down('w');
await page.waitForTimeout(5000);
await page.keyboard.up('w');
console.log('=== PHASE 1: after 5s throttle ===', JSON.stringify(await state()));

// Phase 2: handbrake initiation + steering into a slide
await page.keyboard.down('d');
await page.keyboard.down(' ');
await page.waitForTimeout(1500);
console.log('=== PHASE 2: handbrake+steer 1.5s (initiation) ===', JSON.stringify(await state()));
await page.keyboard.up(' ');
console.log('=== PHASE 2b: handbrake released, holding steer ===', JSON.stringify(await state()));

// Phase 3: counter-steer to hold the slide (car drifting right -> steer left while throttle)
await page.keyboard.down('w');
await page.keyboard.down('a');
await page.waitForTimeout(2000);
console.log('=== PHASE 3: counter-steer hold 2s ===', JSON.stringify(await state()));
await page.keyboard.up('a');
await page.keyboard.up('w');

// Phase 4: release and recover
await page.keyboard.up('d');
await page.waitForTimeout(2000);
console.log('=== PHASE 4: released, recovery ===', JSON.stringify(await state()));

console.log('=== PAGE ERRORS ===');
for (const e of errs.slice(0, 10)) console.log('--- ' + e.slice(0, 300));
if (!errs.length) console.log('(none)');

await page.screenshot({ path: path.join(DIST, '..', 'drift-test.png') });
console.log('screenshot: drift-test.png');
await browser.close();
server.close();
process.exit(0);
