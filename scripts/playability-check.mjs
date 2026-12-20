// Full playability check: load, click DRIVE NOW, confirm in-game state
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
    res.end('404 ' + req.url);
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' });
  res.end(readFileSync(p));
});
await new Promise((r) => server.listen(4174, r));

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e && e.stack || e)));
page.on('console', (m) => m.type() === 'error' && pageErrors.push('console: ' + m.text()));

await page.goto('http://127.0.0.1:4174/', { waitUntil: 'networkidle' });
await page.waitForTimeout(6000); // loading screen -> showroom

// Find the start button (text 'DRIVE NOW'); fall back to Enter key
const driveNow = page.locator('text=DRIVE NOW').first();
if (await driveNow.count()) {
  await driveNow.click({ timeout: 5000 }).catch(() => {});
} else {
  await page.keyboard.press('Enter');
}
await page.waitForTimeout(5000); // let game start + a few frames

const inGame = await page.evaluate(() => {
  const out = {};
  out.loadingVisible = [...document.querySelectorAll('[id*=loading]')]
    .filter((e) => getComputedStyle(e).display !== 'none')
    .map((e) => e.id || e.className);
  const canvas = document.querySelector('canvas');
  out.hasCanvas = !!canvas;
  // HUD: does FPS/speed change over time?
  out.hud = {
    speed: document.getElementById('hud-speed')?.textContent,
    fps: document.getElementById('fps-value')?.textContent,
    mode: document.getElementById('hud-mode')?.textContent,
  };
  // Is the game instance reachable?
  const script = document.querySelector('script[src*="index"]');
  out.started =
    !!document.getElementById('start-screen') &&
    document.getElementById('start-screen').offsetParent === null;
  return out;
});

console.log('=== IN-GAME STATE ===');
console.log(JSON.stringify(inGame, null, 2));
console.log('=== ERRORS ===');
for (const e of pageErrors.slice(0, 20)) console.log('---\n' + e.slice(0, 800));
if (!pageErrors.length) console.log('(none)');

await page.screenshot({ path: path.join(DIST, '..', 'playability-check.png') });
console.log('screenshot: playability-check.png');
await browser.close();
server.close();
process.exit(0);
