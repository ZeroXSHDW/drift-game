import { chromium } from 'playwright';

async function testShaders() {
  console.log('Starting shader test...');
  
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Listen for console errors
  page.on('console', msg => {
    if (msg.type() === 'error') {
      console.log('CONSOLE ERROR:', msg.text());
    }
  });
  
  // Listen for page errors
  page.on('pageerror', err => {
    console.log('PAGE ERROR:', err.message);
  });
  
  try {
    console.log('Navigating to game...');
    await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 30000 });
    
    // Wait for self-test to be available
    console.log('Waiting for self-test...');
    await page.waitForFunction(() => window.__dgSelfTest !== undefined, null, 10000);
    
    // Get initial self-test data
    const st = await page.evaluate(() => window.__dgSelfTest);
    console.log('Initial self-test:', JSON.stringify(st, null, 2));
    
    // Check for errors
    const errors = await page.evaluate(() => window.__dgErrs || []);
    console.log('Errors found:', errors.length);
    if (errors.length > 0) {
      console.log('Error details:', errors);
    }
    
    // Wait for a few frames
    console.log('Waiting for gameplay frames...');
    await page.waitForTimeout(3000);
    
    // Get updated self-test data
    const st2 = await page.evaluate(() => window.__dgSelfTest);
    console.log('After gameplay self-test:', JSON.stringify(st2, null, 2));
    
    // Check for new errors
    const errors2 = await page.evaluate(() => window.__dgErrs || []);
    console.log('Errors after gameplay:', errors2.length);
    if (errors2.length > 0) {
      console.log('Error details:', errors2);
    }
    
    // Check title for errors
    const title = await page.evaluate(() => document.title);
    console.log('Final title:', title);
    
    if (errors2.length === 0 && !title.includes('err')) {
      console.log('SUCCESS: No shader compilation errors!');
    } else {
      console.log('FAILURE: Shader errors detected');
    }
    
  } catch (e) {
    console.log('TEST ERROR:', e.message);
  } finally {
    await browser.close();
  }
}

testShaders().catch(console.error);
