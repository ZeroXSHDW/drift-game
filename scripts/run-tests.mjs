#!/usr/bin/env node

/**
 * Test runner for Drift Game
 * Runs unit tests, physics tests, and integration tests
 */

import { execSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const TEST_PATTERNS = [
  '*.test.js',
  '*.spec.js',
  'e2e/*.test.js',
  'e2e/*.spec.js'
];

// Find all test files
function findTestFiles(dir, patterns) {
  const results = [];
  const entries = readdirSync(dir);
  
  for (const entry of entries) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);
    
    if (stat.isDirectory()) {
      results.push(...findTestFiles(fullPath, patterns));
    } else if (stat.isFile()) {
      const matches = patterns.some(pattern => {
        const regex = new RegExp(pattern.replace(/\*/g, '.*').replace(/\?/g, '.'));
        return regex.test(entry);
      });
      if (matches) results.push(fullPath);
    }
  }
  
  return results;
}

console.log('🔍 Finding test files...\n');

const testFiles = findTestFiles('./src', TEST_PATTERNS);
console.log(`✓ Found ${testFiles.length} test files:\n`);

testFiles.forEach(f => {
  console.log(`  - ${f.replace('./src/', 'src/')}`);
});

console.log('\n🧪 Running tests...\n');

try {
  // Run vitest with coverage
  const result = execSync('npx vitest run --coverage --reporter=verbose', {
    stdio: 'inherit',
    env: {
      ...process.env,
      CI: 'true'
    }
  });
  
  console.log('\n✅ All tests passed!');
  process.exit(0);
} catch (error) {
  console.error('\n❌ Some tests failed');
  process.exit(1);
}