// Probe sessionActive / countdown / loop calls / in-page errors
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
await new Promise((r) => server.listen(4178, r));
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://127.0.0.1:4178/', { waitUntil: 'networkidle' });
await page.waitForTimeout(7000);
const dn = page.locator('text=DRIVE NOW').first();
if (await dn.count()) await dn.click({ timeout: 4000 }).catch(() => {});
await page.waitForTimeout(2500);

const p1 = await page.evaluate(() => {
  const g = window.driftGame;
  return {
    loopCalls: g?.__loopCalls,
    sessionActive: g?.game?.sessionActive,
    countdownActive: g?.countdownActive,
    running: g?.game?.running,
    dgErrs: (window.__dgErrs || []).slice(-6),
    banner: document.querySelector('[class*=error-banner], #start-error')?.textContent?.slice(0, 300) || null,
    vPos: g?.physics?.getVehicle?.()?.position ? [...g.physics.getVehicle().position] : null,
  };
});
await page.waitForTimeout(1500);
const p2 = await page.evaluate(() => ({
  loopCalls: window.driftGame?.__loopCalls,
  vPos: window.driftGame?.physics?.getVehicle?.()?.position ? [...window.driftGame.physics.getVehicle().position] : null,
}));
console.log('T1:', JSON.stringify(p1, null, 1));
console.log('T2 (1.5s later):', JSON.stringify(p2, null, 1));
await browser.close();
server.close();
process.exit(0);
