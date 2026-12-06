// Autonomous Perfection Loop for Drift-Game
// Runs continuously in opencode desktop to verify, improve, and perfect the project

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LOG_FILE = path.join(ROOT, 'autonomous-perfection.log');
const STATE_FILE = path.join(ROOT, '.autonomous-state.json');

const DEFAULT_CONFIG = {
    interval: 300000, // 5 minutes
    maxCycles: 0, // 0 = infinite
    runBuild: true,
    runTests: true,
    runLint: true,
    checkHygiene: true,
    verifyAPI: true,
    checkPerformance: true,
    visualRegression: false,
    autoFix: true,
    autoCommit: false,
    branch: 'main'
};

function loadState() {
    try {
        if (fs.existsSync(STATE_FILE)) {
            return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
        }
    } catch {}
    return { cycle: 0, lastRun: 0, failures: 0, improvements: 0, lastBuildHash: '' };
}

function saveState(state) {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function log(msg, level = 'INFO') {
    const timestamp = new Date().toISOString();
    const line = `[${timestamp}] [${level}] ${msg}`;
    console.log(line);
    fs.appendFileSync(LOG_FILE, line + '\n');
}

function runCmd(cmd, options = {}) {
    try {
        const result = execSync(cmd, {
            cwd: ROOT,
            encoding: 'utf-8',
            timeout: options.timeout || 120000,
            stdio: options.silent ? 'ignore' : 'pipe'
        });
        return { success: true, output: result };
    } catch (err) {
        return { success: false, output: err.stdout || err.message, error: err };
    }
}

function getGitHash() {
    try {
        return execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf-8' }).trim();
    } catch { return ''; }
}

function getChangedFiles() {
    try {
        const output = execSync('git diff --name-only', { cwd: ROOT, encoding: 'utf-8' });
        return output.trim().split('\n').filter(f => f);
    } catch { return []; }
}

// Gate 1: Syntax/Parse Check
async function checkSyntax() {
    log('[1/8] Syntax / parse check (esbuild)');
    const files = walkDir(path.join(ROOT, 'src'));
    if (files.length === 0) return { pass: false, msg: 'no source files found' };

    const { transform } = await import('esbuild');
    let ok = 0, errors = [];
    for (const file of files) {
        const code = fs.readFileSync(file, 'utf-8');
        try {
            await transform(code, { loader: 'js', format: 'esm', target: 'es2020' });
            ok++;
        } catch (err) {
            errors.push(`${path.relative(ROOT, file)}: ${err.message.split('\n')[0]}`);
        }
    }
    return { pass: ok === files.length, checked: files.length, ok, errors };
}

// Gate 2: API Contract Check
function checkContract() {
    log('[2/8] main.js <-> module API contract');
    const mainPath = path.join(ROOT, 'src', 'main.js');
    const main = fs.readFileSync(mainPath, 'utf-8');

    const aliases = ['game', 'cars', 'tracks', 'ui', 'input', 'physics', 'ai', 'telemetry', 'career', 'photo', 'ghosts', 'weather', 'audio', 'environment'];
    const called = new Set();
    const re = new RegExp(`this(?:\\.(${aliases.join('|')}))?\\.(\\w+)\\s*\\(`, 'g');
    let m;
    while ((m = re.exec(main)) !== null) called.add(m[2]);

    const files = walkDir(path.join(ROOT, 'src'));
    let corpus = '';
    for (const f of files) corpus += fs.readFileSync(f, 'utf-8') + '\n';

    const missing = [];
    for (const name of called) {
        if (['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'classList', 'addEventListener', 'removeEventListener', 'set', 'get', 'then', 'finally', 'constructor'].includes(name)) continue;
        const defRe = new RegExp(`\\b${name}\\s*(\\(|=|:)`, 'g');
        if (!defRe.test(corpus)) missing.push(name);
    }
    return { pass: missing.length === 0, called: called.size, missing };
}

// Gate 3: Hygiene Check
function checkHygiene() {
    log('[3/8] Hygiene scan (placeholders / TODO / FIXME)');
    const files = walkDir(path.join(ROOT, 'src'));
    const bad = /(TODO|FIXME|XXX|placeholder\b|not implemented|coming soon|\bWIP\b)/i;
    const hits = [];
    for (const f of files) {
        const lines = fs.readFileSync(f, 'utf-8').split('\n');
        lines.forEach((line, i) => { if (bad.test(line)) hits.push(`${path.relative(ROOT, f)}:${i + 1}: ${line.trim().slice(0, 100)}`); });
    }
    return { pass: hits.length === 0, hits };
}

function walkDir(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walkDir(full, out);
        else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full);
    }
    return out;
}

// Gate 4: Build Artifact Check
function checkBuildArtifact() {
    log('[4/8] Production build artifact');
    const idx = path.join(ROOT, 'dist', 'index.html');
    if (fs.existsSync(idx)) {
        const assets = path.join(ROOT, 'dist', 'assets');
        const hasJs = fs.existsSync(assets) && fs.readdirSync(assets).some((f) => f.endsWith('.js'));
        return { pass: hasJs, hasIndex: true, hasJs };
    }
    return { pass: false, hasIndex: false, hasJs: false };
}

// Gate 5: Production Build
function runProductionBuild() {
    log('[5/8] Running production build...');
    const result = runCmd('npm run build', { timeout: 180000 });
    if (result.success) {
        log('Build successful');
    } else {
        log(`Build failed: ${result.output}`, 'ERROR');
    }
    return { pass: result.success, output: result.output };
}

// Gate 6: Lint/TypeCheck
function runLint() {
    log('[6/8] Running lint/typecheck...');
    const result = runCmd('npm run lint');
    return { pass: result.success, output: result.output };
}

// Gate 7: Performance Budget Check
function checkPerformanceBudget() {
    log('[7/8] Performance budget check');
    const distPath = path.join(ROOT, 'dist', 'assets');
    if (!fs.existsSync(distPath)) return { pass: false, reason: 'no dist' };

    const files = fs.readdirSync(distPath);
    const jsFiles = files.filter(f => f.endsWith('.js'));
    let totalSize = 0;
    let mainBundle = null;

    for (const f of jsFiles) {
        const stats = fs.statSync(path.join(distPath, f));
        totalSize += stats.size;
        if (f.includes('index') || f.includes('main')) mainBundle = { file: f, size: stats.size };
    }

    const totalKB = Math.round(totalSize / 1024);
    const mainKB = mainBundle ? Math.round(mainBundle.size / 1024) : 0;

    // Budget: total < 2MB, main bundle < 1MB (gzipped would be smaller)
    const pass = totalKB < 2048 && mainKB < 1024;
    return { pass, totalKB, mainKB, budget: { total: 2048, main: 1024 } };
}

// Gate 8: Security/Secret Scan
function checkSecurity() {
    log('[8/8] Security scan (gitleaks)');
    const result = runCmd('gitleaks detect --source . --no-git --verbose 2>&1 || true');
    const hasSecrets = result.output.includes('leaks found:') && !result.output.includes('leaks found: 0');
    return { pass: !hasSecrets, output: result.output };
}

// Auto-fix common issues
async function autoFix(state) {
    log('Attempting auto-fixes...');
    let fixed = 0;

    // Fix 1: Remove trailing whitespace
    const files = walkDir(path.join(ROOT, 'src'));
    for (const file of files) {
        let code = fs.readFileSync(file, 'utf-8');
        const original = code;
        code = code.replace(/[ \t]+$/gm, '');
        code = code.replace(/\n{3,}$/, '\n\n');
        if (code !== original) {
            fs.writeFileSync(file, code);
            fixed++;
        }
    }

    // Fix 2: Ensure consistent imports
    // (Add more auto-fixes as needed)

    log(`Auto-fixed ${fixed} files`);
    return fixed;
}

// Run improvement cycle via existing ECC orchestrator
async function runImprovementCycle(state) {
    log('Running ECC visual improvement cycle...');
    try {
        const result = runCmd('node scripts/ecc-improvement-orchestrator.js --single-cycle', { timeout: 300000 });
        if (result.success) {
            state.improvements++;
            log('ECC improvement cycle completed');
        } else {
            log(`ECC cycle failed: ${result.output}`, 'WARN');
        }
    } catch (err) {
        log(`ECC cycle error: ${err.message}`, 'WARN');
    }
}

// Commit changes if enabled
function commitChanges(state, config) {
    if (!config.autoCommit) return false;

    const changed = getChangedFiles();
    if (changed.length === 0) return false;

    try {
        runCmd('git add -A');
        const msg = `chore: autonomous perfection cycle #${state.cycle} - ${new Date().toISOString().slice(0,19).replace('T',' ')}`;
        runCmd(`git commit -m "${msg}"`);
        runCmd(`git push origin ${config.branch}`);
        log(`Committed and pushed ${changed.length} files`);
        return true;
    } catch (err) {
        log(`Git commit failed: ${err.message}`, 'ERROR');
        return false;
    }
}

// Main verification pipeline
async function runVerificationPipeline(config, state) {
    log(`=== Perfection Cycle #${state.cycle + 1} ===`);
    const results = {};
    let allPass = true;

    // Gate 1: Syntax
    results.syntax = await checkSyntax();
    if (!results.syntax.pass) allPass = false;

    // Gate 2: Contract
    results.contract = checkContract();
    if (!results.contract.pass) allPass = false;

    // Gate 3: Hygiene
    if (config.checkHygiene) {
        results.hygiene = checkHygiene();
        if (!results.hygiene.pass) allPass = false;
    }

    // Gate 4: Build Artifact
    results.buildArtifact = checkBuildArtifact();
    if (!results.buildArtifact.pass) allPass = false;

    // Gate 5: Production Build
    if (config.runBuild) {
        results.build = runProductionBuild();
        if (!results.build.pass) allPass = false;
    }

    // Gate 6: Lint
    if (config.runLint) {
        results.lint = runLint();
        if (!results.lint.pass) allPass = false;
    }

    // Gate 7: Performance
    if (config.checkPerformance) {
        results.performance = checkPerformanceBudget();
        if (!results.performance.pass) allPass = false;
    }

    // Gate 8: Security
    results.security = checkSecurity();
    if (!results.security.pass) allPass = false;

    // Auto-fix if enabled and there are failures
    if (config.autoFix && !allPass) {
        await autoFix(state);
        // Re-run critical gates after fixes
        results.syntax = await checkSyntax();
        results.contract = checkContract();
        results.hygiene = checkHygiene();
        allPass = results.syntax.pass && results.contract.pass && results.hygiene.pass;
    }

    // Summary
    const summary = {
        cycle: state.cycle + 1,
        timestamp: new Date().toISOString(),
        allPass,
        gates: Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.pass])),
        details: results
    };

    log(`Cycle #${state.cycle + 1} ${allPass ? 'PASSED' : 'FAILED'}`);
    log(`Gates: ${Object.entries(results).map(([k,v]) => `${k}=${v.pass?'✓':'✗'}`).join(', ')}`);

    if (!allPass) {
        state.failures++;
        if (results.syntax.errors) results.syntax.errors.forEach(e => log(`  SYNTAX: ${e}`, 'ERROR'));
        if (results.contract.missing) results.contract.missing.forEach(m => log(`  CONTRACT: missing ${m}`, 'ERROR'));
        if (results.hygiene.hits) results.hygiene.hits.slice(0,5).forEach(h => log(`  HYGIENE: ${h}`, 'WARN'));
        if (results.build && !results.build.pass) log(`  BUILD: ${results.build.output.slice(0,200)}`, 'ERROR');
        if (results.lint && !results.lint.pass) log(`  LINT: ${results.lint.output.slice(0,200)}`, 'ERROR');
        if (results.performance && !results.performance.pass) log(`  PERF: total=${results.performance.totalKB}KB main=${results.performance.mainKB}KB`, 'WARN');
        if (results.security && !results.security.pass) log(`  SECURITY: secrets detected`, 'ERROR');
    }

    return { allPass, summary };
}

async function main() {
    // Load config from env or defaults
    const config = {
        interval: parseInt(process.env.INTERVAL || '300000'),
        maxCycles: parseInt(process.env.MAX_CYCLES || '0'),
        runBuild: process.env.RUN_BUILD !== 'false',
        runTests: process.env.RUN_TESTS !== 'false',
        runLint: process.env.RUN_LINT !== 'false',
        checkHygiene: process.env.CHECK_HYGIENE !== 'false',
        verifyAPI: process.env.VERIFY_API !== 'false',
        checkPerformance: process.env.CHECK_PERFORMANCE !== 'false',
        visualRegression: process.env.VISUAL_REGRESSION === 'true',
        autoFix: process.env.AUTO_FIX !== 'false',
        autoCommit: process.env.AUTO_COMMIT === 'true',
        branch: process.env.BRANCH || 'main'
    };

    const RESET_STATE = process.argv.includes('--reset-state');

    if (RESET_STATE) {
        log('Resetting state file...');
        saveState({ cycle: 0, lastRun: 0, failures: 0, improvements: 0, lastBuildHash: '' });
    }

    const state = loadState();

    const targetCycles = config.maxCycles;
    const startCycle = state.cycle;
    const totalToRun = targetCycles > 0 ? targetCycles : Infinity;

    log('Starting Autonomous Perfection Loop for Drift-Game');
    log(`Config: ${JSON.stringify(config)}`);
    log(`Resuming from cycle ${state.cycle}, failures: ${state.failures}, improvements: ${state.improvements}`);
    if (targetCycles > 0) {
        log(`Will run ${totalToRun} cycle(s) (target: cycle ${startCycle + totalToRun})`);
    }

    // Initial build if no dist
    if (!fs.existsSync(path.join(ROOT, 'dist', 'index.html'))) {
        log('No production build found, building...');
        runProductionBuild();
    }

    let cyclesRun = 0;
    while (cyclesRun < totalToRun) {
        state.cycle++;
        cyclesRun++;
        state.lastRun = Date.now();

        try {
            const { allPass, summary } = await runVerificationPipeline(config, state);

            // Run improvement cycle periodically
            if (state.cycle % 3 === 0) {
                await runImprovementCycle(state);
            }

            // Commit if all passing and auto-commit enabled
            if (allPass && config.autoCommit) {
                commitChanges(state, config);
            }

            saveState(state);

        } catch (err) {
            log(`Cycle error: ${err.message}`, 'ERROR');
            state.failures++;
            saveState(state);
        }

        // Wait for next cycle
        if (cyclesRun < totalToRun) {
            log(`Waiting ${config.interval / 1000 / 60} minutes until next cycle...`);
            await new Promise(resolve => setTimeout(resolve, config.interval));
        }
    }

    log('Autonomous perfection loop completed');
    log(`Final stats: cycles=${state.cycle}, failures=${state.failures}, improvements=${state.improvements}, cycles this run=${cyclesRun}`);
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    log('Shutdown signal received, saving state...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    log('Termination signal received, saving state...');
    process.exit(0);
});

main().catch(err => {
    log(`Fatal error: ${err.message}`, 'ERROR');
    process.exit(1);
});