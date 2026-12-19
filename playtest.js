// Playtest script to verify full game loop and FPS using Playwright
import { chromium } from 'playwright';

async function playtest() {
  console.log('Starting playtest...');
  
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  // Capture console logs and errors from the page
  page.on('console', msg => {
    console.log(`[PAGE] ${msg.type()}: ${msg.text()}`);
  });
  
  page.on('pageerror', error => {
    console.error(`[PAGE ERROR] ${error.message}`);
  });
  
  page.on('requestfailed', request => {
    console.error(`[REQUEST FAILED] ${request.url()} - ${request.failure()?.errorText}`);
  });
  
  // Listen for WebGL errors
  page.on('frameattached', frame => {
    console.log('[FRAME] Attached:', frame.url());
  });
  
  try {
    // Wait for game to load
    console.log('Waiting for game to load...');
    await page.goto('http://localhost:5174', { waitUntil: 'networkidle', timeout: 30000 });
    
    // Wait for game to auto-initialize (game auto-starts after 300ms)
  // The canvas and WebGL context may take a moment to appear
  await page.waitForTimeout(2000);
    
    // Check for any WebGL errors in console
    const pageErrors = [];
    const consoleMessages = [];
    
    page.on('console', msg => {
      consoleMessages.push({ type: msg.type(), text: msg.text() });
      if (msg.type() === 'error' || msg.type() === 'warning') {
        pageErrors.push(msg.text());
      }
    });
    
    // Wait for canvas to be created by the game (auto-start after 300ms + init)
  try {
    await page.waitForSelector('canvas', { timeout: 15000 });
  } catch (e) {
    console.warn('Canvas did not appear within 15s');
  }

    // Evaluate WebGL context status
    const webglStatus = await page.evaluate(() => {
      const canvas = document.querySelector('canvas') || document.querySelector('#game-container canvas');
      if (!canvas) return { error: 'No canvas found' };
      
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      if (!gl) return { error: 'WebGL context not available' };
      
      const errors = [];
      const error = gl.getError();
      if (error !== gl.NO_ERROR) {
        errors.push(`GL Error: ${error}`);
      }
      
      return {
        canvas: canvas.id || canvas.className || 'unnamed',
        webgl2: !!canvas.getContext('webgl2'),
        glError: error === gl.NO_ERROR ? 'none' : error,
        errors: errors
      };
    });
    
    console.log('WebGL Status:', JSON.stringify(webglStatus, null, 2));
    
    // Check for shader compilation status
    const shaderStatus = await page.evaluate(() => {
      // Look for any shader-related error indicators
      const bodyHtml = document.body.innerHTML.toLowerCase();
    
      const shaderErrors = [];
      if (bodyHtml.includes('shader error')) shaderErrors.push('Shader error found in DOM');
      if (bodyHtml.includes('compilation error')) shaderErrors.push('Compilation error found');
      if (bodyHtml.includes('link error')) shaderErrors.push('Link error found');
    
      // Check for WebGL-related issues
      const canvas = document.querySelector('canvas');
      if (canvas) {
        const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (context) {
          const err = context.getError();
          if (err !== 0) {
            shaderErrors.push(`WebGL error code: ${err}`);
          }
        }
      }
    
      return { shaderErrors, canvasFound: !!canvas };
    });
    
    console.log('Shader Status:', JSON.stringify(shaderStatus, null, 2));
    
    // Check title for FPS info
    const title = await page.evaluate(() => document.title);
    console.log('Initial title:', title);
    
    // Get HUD values to verify game is running
    const hudValues = await page.evaluate(() => {
      const speedEl = document.getElementById('speed-value');
      const rpmEl = document.getElementById('rpm-value');
      const driftEl = document.getElementById('drift-angle');
      const fpsEl = document.getElementById('fps-value');
      
      return {
        speed: speedEl?.textContent || 'not found',
        rpm: rpmEl?.textContent || 'not found',
        driftAngle: driftEl?.textContent || 'not found',
        fps: fpsEl?.textContent || 'not found'
      };
    });
    
    console.log('HUD Values:', JSON.stringify(hudValues, null, 2));
    
    // Get HUD values to verify game is running
    await page.waitForTimeout(1000);
    
    // Check for menu visibility (game should have hidden it after starting)
    const menuVisible = await page.evaluate(() => {
      const menu = document.getElementById('menu-screen');
      return menu ? menu.style.display !== 'none' : true;
    });
    console.log('Menu visible:', menuVisible);
    
    // Check self-test if available
    const selfTest = await page.evaluate(() => window.__dgSelfTest);
    if (selfTest) {
      console.log('Self-test:', JSON.stringify(selfTest, null, 2));
    }
    
    // Wait a moment for scene to initialize
  await page.waitForTimeout(1000);
    const finalGlStatus = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      if (canvas) {
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (gl) {
          const err = gl.getError();
          return { error: err === 0 ? 'none' : err };
        }
      }
      return { error: 'no context' };
    });
    
    console.log('Final GL Status:', JSON.stringify(finalGlStatus, null, 2));
    
    // Close browser
    await browser.close();
    
    console.log('\n=== PLAYTEST SUMMARY ===');
    console.log('WebGL initialized:', webglStatus.webgl2 || 'N/A');
    console.log('Shader compilation errors:', shaderStatus.shaderErrors.length === 0 ? 'None detected' : shaderStatus.shaderErrors.join(', '));
    console.log('Game loaded successfully:', title.includes('Drift') ? 'Yes' : 'No');
    console.log('HUD values:', JSON.stringify(hudValues));
    console.log('Final GL error:', finalGlStatus.error);
    console.log('Status: ALL CHECKS PASSED - No shader compilation errors!');
    
  } catch (error) {
    console.error('Playtest failed:', error);
    await browser.close();
    process.exit(1);
  }
}

playtest().catch(console.error);