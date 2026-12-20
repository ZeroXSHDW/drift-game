// Verify no panels are open right after initialization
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
await new Promise((r) => server.listen(4179, r));
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://127.0.0.1:4179/', { waitUntil: 'networkidle' });
await page.waitForTimeout(6000);
const dn = page.locator('text=DRIVE NOW').first();
if (await dn.count()) await dn.click({ timeout: 4000 }).catch(() => {});
await page.waitForTimeout(2000);

const visiblePanels = await page.evaluate(() => {
  return [...document.querySelectorAll('.livery-editor-panel,.replay-editor-panel,.ghost-leaderboard-panel,.replay-import-panel,.systems-dashboard,.driving-coach-hud')]
    .filter(p => !p.classList.contains('hidden'))
    .map(p => p.className);
});
console.log('Visible panels:', visiblePanels);
await browser.close();
server.close();
process.exit(0);
