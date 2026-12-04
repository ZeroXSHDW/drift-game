// Improvement Loop - Continuous visual and feature improvements via freellmapi
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { FreellmapiClient } from './freellmapi-client.js';

const WORKDIR = process.cwd();
const LOG_FILE = '/var/folders/22/sw_w869d4msd312xmrx6hp2m0000gn/T/kilo/drift-improvement.log';
const INTERVAL = parseInt(process.env.IMPROVEMENT_INTERVAL || '600000'); // 10 minutes
const MAX_IMPROVEMENTS = parseInt(process.env.MAX_IMPROVEMENTS || '100');
const API_KEY = process.env.FREELLMAPI_API_KEY || '';

const VISUAL_FILES = [
    'src/core/Game.js',
    'src/core/ECCPostProcessingManager.js',
    'src/core/PostProcessingManager.js',
    'src/core/EnvironmentMap.js',
    'src/core/ParticleSystem.js',
    'src/core/WeatherSystem.js',
    'src/cars/CarManager.js',
    'src/shaders/ECCShaders.js',
    'src/ui/UIManager.js'
];

let improvementCount = 0;
let client = null;

function log(msg) {
    const timestamp = new Date().toISOString();
    const line = `[${timestamp}] ${msg}`;
    console.log(line);
    fs.appendFileSync(LOG_FILE, line + '\n');
}

function initClient() {
    if (!API_KEY) {
        log('WARNING: FREELLMAPI_API_KEY not set, improvement loop will run in simulation mode');
        client = null;
        return;
    }
    client = new FreellmapiClient({ apiKey: API_KEY });
    log('freellmapi client initialized');
}

function readFile(filePath) {
    try {
        return fs.readFileSync(path.join(WORKDIR, filePath), 'utf-8');
    } catch (err) {
        log(`Error reading ${filePath}: ${err.message}`);
        return null;
    }
}

function writeFile(filePath, content) {
    try {
        fs.writeFileSync(path.join(WORKDIR, filePath), content);
        log(`Updated ${filePath}`);
    } catch (err) {
        log(`Error writing ${filePath}: ${err.message}`);
    }
}

function runBuild() {
    try {
        log('Running production build...');
        const result = execSync('npm run build 2>&1', { cwd: WORKDIR, timeout: 120000 });
        log('Build successful');
        return true;
    } catch (err) {
        log(`Build failed: ${err.stdout ? err.stdout.toString() : err.message}`);
        return false;
    }
}

function commitAndPush(message) {
    try {
        execSync('git add -A', { cwd: WORKDIR });
        const status = execSync('git diff --cached --quiet', { cwd: WORKDIR });
        if (status.status === 0) {
            log('No changes to commit');
            return false;
        }
        execSync(`git commit -m "${message}"`, { cwd: WORKDIR });
        execSync('git push origin main', { cwd: WORKDIR });
        log(`Committed and pushed: ${message}`);
        return true;
    } catch (err) {
        log(`Git error: ${err.message}`);
        return false;
    }
}

async function improveFile(filePath) {
    const code = readFile(filePath);
    if (!code) return false;

    const context = `Drift game visual improvement cycle #${improvementCount + 1}. Focus on ECC-style cinematic visuals, Three.js post-processing, PBR materials, and performance.`;

    let improved;
    if (client) {
        try {
            improved = await client.improveCode(code, context, filePath);
        } catch (err) {
            log(`freellmapi error for ${filePath}: ${err.message}`);
            return false;
        }
    } else {
        // Simulation mode - apply deterministic improvements
        improved = applySimulationImprovements(code, filePath);
    }

    if (!improved || improved === code) {
        log(`No changes for ${filePath}`);
        return false;
    }

    writeFile(filePath, improved);
    return true;
}

function applySimulationImprovements(code, filePath) {
    // Deterministic visual improvements when freellmapi is not available
    let result = code;

    if (filePath.includes('Game.js')) {
        // Enhance lighting
        result = result.replace(
            'this.renderer.toneMappingExposure = 1.4;',
            'this.renderer.toneMappingExposure = 1.6;'
        );
        result = result.replace(
            'this.sunLight = new THREE.DirectionalLight(0xffeecc, 3.0);',
            'this.sunLight = new THREE.DirectionalLight(0xffeecc, 3.5);'
        );
    }

    if (filePath.includes('CarManager.js')) {
        // Enhance car materials
        result = result.replace(
            'clearcoatRoughness: car.paint.clearcoatRoughness,',
            'clearcoatRoughness: car.paint.clearcoatRoughness,\n            anisotropicFiltering: true'
        );
    }

    if (filePath.includes('ECCShaders.js')) {
        // Enhance shader intensity
        result = result.replace(/offset: \{ value: 0\.0025 \}/g, 'offset: { value: 0.003 }');
    }

    if (filePath.includes('ParticleSystem.js')) {
        // More particles
        result = result.replace(/maxParticles: 1500/g, 'maxParticles: 2500');
    }

    return result;
}

async function runImprovementCycle() {
    log(`=== Improvement cycle #${improvementCount + 1} ===`);

    let changed = false;
    for (const file of VISUAL_FILES) {
        const wasChanged = await improveFile(file);
        if (wasChanged) changed = true;
    }

    if (changed) {
        const buildOk = runBuild();
        if (buildOk) {
            const commitMsg = `Visual improvement #${improvementCount + 1}: ECC visual enhancements via freellmapi $(date '+%Y-%m-%d %H:%M:%S')`;
            commitAndPush(commitMsg);
        }
    } else {
        log('No visual changes this cycle');
    }

    improvementCount++;
    log(`=== Cycle complete. Total improvements: ${improvementCount} ===`);
}

async function main() {
    log('Starting drift game improvement loop...');
    log(`Interval: ${INTERVAL / 1000 / 60} minutes, Max improvements: ${MAX_IMPROVEMENTS}`);
    initClient();

    while (improvementCount < MAX_IMPROVEMENTS) {
        try {
            await runImprovementCycle();
        } catch (err) {
            log(`Cycle error: ${err.message}`);
        }

        if (improvementCount < MAX_IMPROVEMENTS) {
            log(`Waiting ${INTERVAL / 1000 / 60} minutes until next cycle...`);
            await new Promise(resolve => setTimeout(resolve, INTERVAL));
        }
    }

    log('Improvement loop completed max iterations');
}

main().catch(err => {
    log(`Fatal error: ${err.message}`);
    process.exit(1);
});
