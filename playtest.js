// Playtest script to verify full game loop and FPS
import { browser } from './src/browser-api.js';

async function playtest() {
  console.log('Starting playtest...');
  
  // Open game in background mode (headless=false to see what's happening)
  const browser = await browser_open({ url: 'http://localhost:3009', headless: false });
  
  // Wait for game to load
  console.log('Waiting for game to load...');
  await new Promise(r => setTimeout(r, 5000));
  
  // Check initial FPS
  const title = await browser_evaluate_js('document.title');
  console.log('Initial title:', title);
  
  // Get self-test data
  const selfTest = await browser_evaluate_js('window.__dgSelfTest');
  console.log('Self-test:', JSON.stringify(selfTest, null, 2));
  
  // Try to find the "Start Race" button or similar
  const startRaceBtn = await browser_query_selector('button, .btn, [onclick], [on-click]');
  console.log('Found clickable elements');
  
  // Look for car selection or start race
  const startBtn = await browser_query_selector('button:has-text("Start Race"), button:has-text("Play"), #start-btn, .start-button');
  if (startBtn) {
    console.log('Found start button, clicking...');
    await browser_click(startBtn);
  } else {
    console.log('No start button found, checking self-test element...');
    const selftest = await browser_query_selector('#dg-selftest');
    if (selftest) {
      const text = await browser_get_text(selftest);
      console.log('Self-test content:', text);
    }
  }
  
  // Wait and check FPS during gameplay
  await new Promise(r => setTimeout(r, 3000));
  const midTitle = document.title;
  console.log('Mid-game title:', midTitle);
  
  await browser_close();
}

playtest().catch(console.error);