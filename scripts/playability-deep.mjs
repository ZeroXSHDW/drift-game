// Deep playability: inspect window.driftGame state, drive the car, confirm HUD updates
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
await new Promise((r) => server.listen(4175, r));

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e && e.stack || e)));

await page.goto('http://127.0.0.1:4175/', { waitUntil: 'networkidle' });
await page.waitForTimeout(7000);

// Click DRIVE NOW if present
const driveNow = page.locator('text=DRIVE NOW').first();
if (await driveNow.count()) await driveNow.click({ timeout: 5000 }).catch(() => {});
await page.waitForTimeout(2000);

// Sample 1: initial HUD
const sample = () =>
  page.evaluate(() => {
    const g = window.driftGame;
    const speedOf = (id) => document.getElementById(id)?.textContent;
    return {
      gameExists: !!g,
      running: g?.game?.running,
      started: g?.started ?? g?.game?.running,
      startError: document.getElementById('start-error')?.textContent ||
        [...document.querySelectorAll('div')].find((d) =>
          /START ERROR/.test(d.textContent || '')
        )?.textContent?.slice(0, 120) ||
        null,
      panelsVisible: [...document.querySelectorAll('.livery-editor-panel,.replay-editor-panel,.ghost-leaderboard-panel,.replay-import-panel,.systems-dashboard,.driving-coach-hud')].filter(
        (p) => !p.classList.contains('hidden')
      ).map((p) => p.className),
      speedEl: speedOf('hud-speed') || speedOf('speed-value'),
      fps: speedOf('fps-value'),
      score: speedOf('hud-score'),
    };
  });

const s1 = await sample();
// Drive: hold throttle
await page.keyboard.down('w');
await page.waitForTimeout(4000);
await page.keyboard.up('w');
const s2 = await sample();
// Steer
await page.keyboard.down('d');
await page.waitForTimeout(2000);
await page.keyboard.up('d');
const s3 = await sample();

console.log('SAMPLE 1 (after start):');
console.log(JSON.stringify(s1, null, 1));
console.log('SAMPLE 2 (after 4s throttle):');
console.log(JSON.stringify(s2, null, 1));
console.log('SAMPLE 3 (after steer):');
console.log(JSON.stringify(s3, null, 1));
console.log('PAGE ERRORS:');
pageErrors.slice(0, 15).forEach((e) => console.log('---\n' + e.slice(0, 500)));
if (!pageErrors.length) console.log('(none)');

await page.screenshot({ path: path.join(DIST, '..', 'playability-deep.png') });
console.log('screenshot: playability-deep.png');
await browser.close();
server.close();
process.exit(0);
