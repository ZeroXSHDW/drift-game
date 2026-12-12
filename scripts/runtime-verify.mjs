// Runtime verification for the Drift Game (headless Chromium + SwiftShader).
// Usage: node scripts/runtime-verify.mjs [url]
import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:5174/';

function fail(msg) { console.log('FAIL: ' + msg); process.exitCode = 1; }
function pass(msg) { console.log('PASS: ' + msg); }

const browser = await chromium.launch({
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader']
});
const page = await browser.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', e => pageErrors.push(e.message));
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });

try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // 1. Game instance exposed
    try {
        await page.waitForFunction(() => window.driftGame !== undefined, null, { timeout: 30000 });
        pass('window.driftGame exposed');
    } catch { fail('window.driftGame never exposed'); process.exit(1); }

    // 2. Game running
    try {
        await page.waitForFunction(() => { const dg = window.driftGame; return !!(dg && dg.game && dg.game.running); }, null, { timeout: 60000 });
        pass('game running');
    } catch { fail('game never reached running'); process.exit(1); }

    // 3. Canvas + WebGL
    const canvasInfo = await page.evaluate(() => {
        const c = document.querySelector('canvas');
        if (!c) return { ok: false };
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        return { ok: !!gl };
    });
    if (canvasInfo.ok) pass('canvas with WebGL context'); else fail('no canvas/WebGL');

    // 4. Countdown completes (or is skipped if too slow in software GL)
    try {
        await page.waitForFunction(() => { const dg = window.driftGame; return !!(dg && dg.countdownActive === false); }, null, { timeout: 20000 });
        pass('countdown completed');
    } catch { console.log('WARN: countdown did not complete in time (software GL); skipping countdown wait'); }

    // 5. Loop alive: __loopCalls must increase over ~1s
    const c1 = await page.evaluate(() => window.driftGame.__loopCalls || 0);
    await page.waitForTimeout(1000);
    const c2 = await page.evaluate(() => window.driftGame.__loopCalls || 0);
    if (c2 > c1) pass(`game loop alive (loopCalls ${c1} -> ${c2})`); else fail(`game loop stalled (${c1} -> ${c2})`);

    // 6. Throttle: hold W, vehicle speed must rise above 0
    await page.keyboard.down('w');
    await page.waitForTimeout(2000);
    const t1 = await page.evaluate(() => {
        const v = window.driftGame.game.physics.getVehicle();
        return { speed: v.getSpeedKmh(), throttle: v.throttle };
    });
    if (t1.speed > 0) pass(`throttle works (speed ${t1.speed.toFixed(1)} km/h, throttle ${t1.throttle})`); else fail(`throttle had no effect (speed ${t1.speed})`);
    await page.keyboard.up('w');

    // 7. Drift: handbrake + steering must produce a nonzero drift angle
    await page.keyboard.down('Space');
    await page.waitForTimeout(300);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(700);
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(700);
    const d1 = await page.evaluate(() => {
        const v = window.driftGame.game.physics.getVehicle();
        return { drift: v.getDriftAngle(), speed: v.getSpeedKmh() };
    });
    if (Math.abs(d1.drift) > 0.05) pass(`drift works (drift angle ${d1.drift.toFixed(2)} rad, speed ${d1.speed.toFixed(1)} km/h)`); else fail(`no drift (drift angle ${d1.drift})`);
    await page.keyboard.up('Space'); await page.keyboard.up('ArrowRight'); await page.keyboard.up('ArrowLeft');

    // 8. No page errors or caught gameLoop errors
    const loopErrs = await page.evaluate(() => window.__dgErrs || []);
    if (pageErrors.length === 0 && loopErrs.length === 0) pass('no page or loop errors');
    else { fail('errors: ' + [...pageErrors, ...loopErrs].slice(0, 3).join(' | ')); }

    // 9. Screenshot for visual confirmation
    await page.screenshot({ path: '/tmp/drift-game-runtime-verify.png' });
} catch (e) {
    fail('exception: ' + e.message);
}
await browser.close();
process.exit(process.exitCode || 0);
