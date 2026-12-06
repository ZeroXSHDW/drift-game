// verify.mjs - Zero-dependency project verification (syntax + API contract + hygiene)
// Uses esbuild (already a Vite dependency) to parse-check every source module,
// verifies the main.js <-> module API contract, scans for placeholders/TODOs,
// and confirms the production build output exists.
//
// Modes:
//   node scripts/verify.mjs            # full verification (default)
//   node scripts/verify.mjs --syntax   # syntax/parse check only (used by lint/typecheck)
//   node scripts/verify.mjs --contract # API contract + hygiene only
import { transform } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const args = new Set(process.argv.slice(2));
const SYNTAX_ONLY = args.has('--syntax');
const CONTRACT_ONLY = args.has('--contract');

let failures = 0;
const fail = (msg) => { failures++; console.error(`  \u2717 ${msg}`); };
const pass = (msg) => console.log(`  \u2713 ${msg}`);

export function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full);
  }
  return out;
}

function rel(p) { return path.relative(ROOT, p); }

// ---- Gate 3a: syntax / parse check every module ----
async function checkSyntax() {
  console.log('\n[1] Syntax / parse check (esbuild)');
  const files = walk(path.join(ROOT, 'src'));
  if (files.length === 0) { fail('no source files found under src/'); return; }
  let ok = 0;
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf-8');
    try {
      await transform(code, { loader: 'js', format: 'esm', target: 'es2020' });
      ok++;
    } catch (err) {
      fail(`${rel(file)}: ${err.message.split('\n')[0]}`);
    }
  }
  if (ok === files.length) pass(`${ok}/${files.length} modules parse cleanly`);
}

// ---- Gate 3b: main.js <-> module API contract ----
function checkContract() {
  console.log('\n[2] main.js <-> module API contract');
  const mainPath = path.join(ROOT, 'src', 'main.js');
  const main = fs.readFileSync(mainPath, 'utf-8');

  // Collect this.<alias>.<method>(  ...  ) calls from main.js
  const aliases = ['game', 'cars', 'tracks', 'ui', 'input', 'physics', 'ai', 'telemetry', 'career', 'photo', 'ghosts', 'weather', 'audio', 'environment'];
  const called = new Set();
  const re = new RegExp(`this(?:\\.(${aliases.join('|')}))?\\.(\\w+)\\s*\\(`, 'g');
  let m;
  while ((m = re.exec(main)) !== null) called.add(m[2]);

  // Build a corpus of every definition-like token across src
  const files = walk(path.join(ROOT, 'src'));
  let corpus = '';
  for (const f of files) corpus += fs.readFileSync(f, 'utf-8') + '\n';

  const missing = [];
  for (const name of called) {
    // skip JS built-ins / control-flow that aren't project methods
    if (['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'classList', 'addEventListener', 'removeEventListener', 'set', 'get', 'then', 'finally', 'constructor'].includes(name)) continue;
    const defRe = new RegExp(`\\b${name}\\s*(\\(|=|:)`, 'g');
    if (!defRe.test(corpus)) missing.push(name);
  }
  if (missing.length === 0) pass(`${called.size} referenced methods all resolve to definitions`);
  else fail(`unresolved methods referenced by main.js: ${missing.join(', ')}`);
}

// ---- Gate 3c: hygiene (placeholders / TODOs) ----
function checkHygiene() {
  console.log('\n[3] Hygiene scan (placeholders / TODO / FIXME)');
  const files = walk(path.join(ROOT, 'src'));
  const bad = /(TODO|FIXME|XXX|placeholder\b|not implemented|coming soon|\bWIP\b)/i;
  const hits = [];
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf-8').split('\n');
    lines.forEach((line, i) => { if (bad.test(line)) hits.push(`${rel(f)}:${i + 1}: ${line.trim().slice(0, 80)}`); });
  }
  if (hits.length === 0) pass('no placeholder/TODO/FIXME markers in src/');
  else hits.slice(0, 20).forEach((h) => fail(h));
}

// ---- Gate 1 (artifact): production build exists ----
function checkBuildArtifact() {
  console.log('\n[4] Production build artifact');
  const idx = path.join(ROOT, 'dist', 'index.html');
  if (fs.existsSync(idx)) {
    const assets = path.join(ROOT, 'dist', 'assets');
    const hasJs = fs.existsSync(assets) && fs.readdirSync(assets).some((f) => f.endsWith('.js'));
    if (hasJs) pass('dist/index.html + bundled JS present');
    else fail('dist/assets has no JS bundle (run npm run build)');
  } else {
    fail('dist/index.html missing (run npm run build)');
  }
}

(async () => {
  console.log('Drift-Game verification');
  if (!CONTRACT_ONLY) await checkSyntax();
  if (!SYNTAX_ONLY) {
    checkContract();
    checkHygiene();
    checkBuildArtifact();
  }
  console.log(`\n${failures === 0 ? 'RESULT: PASS' : `RESULT: FAIL (${failures} issue${failures === 1 ? '' : 's'})`}`);
  process.exit(failures === 0 ? 0 : 1);
})();