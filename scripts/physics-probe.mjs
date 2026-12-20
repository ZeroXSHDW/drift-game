// Probe: is the physics loop actually stepping? Does the vehicle respond to throttle?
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
await new Promise((r) => server.listen(4177, r));
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e && e.stack || e)));
await page.goto('http://127.0.0.1:4177/', { waitUntil: 'networkidle' });
await page.waitForTimeout(7000);
const dn = page.locator('text=DRIVE NOW').first();
if (await dn.count()) await dn.click({ timeout: 4000 }).catch(() => {});
await page.waitForTimeout(1500);

await page.keyboard.down('w');
await page.waitForTimeout(6000);
await page.keyboard.up('w');

const probe = await page.evaluate(() => {
  const g = window.driftGame;
  const out = { hasG: !!g };
  if (!g) return out;
  out.running = g.game?.running;
  out.inputKeys = g.input ? [...g.input.keys] : null;
  out.throttleInput = g.input?.throttleInput;
  try {
    const v = g.physics?.getVehicle?.();
    out.vehicle = v ? {
      speed: v.getSpeedKmh?.(),
      pos: v.body?.translation ? [...v.body.translation] : v.position ? [...v.position] : null,
      vel: v.body?.linearVelocity ? [...v.body.linearVelocity] : null,
      hasEngine: !!v.engine,
      engineRpm: v.engine?.rpm,
      gear: v.transmission?.currentGear ?? v.gear,
      throttleApplied: v.currentThrottle ?? v.throttle ?? null,
      driftAngle: v.getDriftAngle?.(),
    } : null;
  } catch (e) { out.vehicleErr = String(e); }
  try {
    out.carMeshPos = g.cars?.getCarMesh?.()?.position ? [...g.cars.getCarMesh().position] : null;
  } catch (e) { out.meshErr = String(e); }
  out.aiCount = g.ai?.vehicles?.length ?? g.ai?.meshes?.length ?? null;
  return out;
});
console.log(JSON.stringify(probe, null, 1));
console.log('errors:', errs.length ? errs.slice(0, 5) : '(none)');
await browser.close();
server.close();
process.exit(0);
