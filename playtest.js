// Playtest script to verify full game loop and FPS using Playwright
import { chromium } from 'playwright';

async function playtest() {
  console.log('Starting playtest...');
  
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  
  // Wait for game to load
  console.log('Waiting for game to load...');
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(5000);
  
  // Check initial FPS from document.title
  const title = await page.evaluate(() => document.title);
  console.log('Initial title:', title);
  
  // Get self-test data
  const selfTest = await page.evaluate(() => window.__dgSelfTest);
  console.log('Self-test:', JSON.stringify(selfTest, null, 2));
  
  // Try to find the "Start Race" button or similar
  const buttons = await page.$$('button, .btn, [onclick], [on-click]');
  console.log('Found clickable elements:', buttons.length);
  
  // Look for car selection or start race
  const startBtn = await page.$('button:has-text("Go"), button:has-text("Start"), button:has-text("Play"), #btn-start, .start-button');
  if (startBtn) {
    console.log('Found start button, clicking...');
    await startBtn.click();
  } else {
    console.log('No start button found, checking self-test element...');
    const selftest = await page.$('#dg-selftest');
    if (selftest) {
      const text = await selftest.textContent();
      console.log('Self-test content:', text);
    }
  }
  
  // Wait and check FPS during gameplay
  await page.waitForTimeout(3000);
  const midTitle = await page.evaluate(() => document.title);
  console.log('Mid-game title:', midTitle);
  
  await browser.close();
}

playtest().catch(console.error);