// ECC Improvement Orchestrator - Main loop for continuous visual improvements
// Architecture: Skills + Instincts + Memory + Security + Research-first + freellmapi

import { FreellmapiClient } from './freellmapi-client.js';
import { ECCInstincts } from '../.ecc/instincts.js';
import { ECCMemory } from '../.ecc/memory.js';
import { ECCSecurity } from '../.ecc/security.js';
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const WORKDIR = process.cwd();
const LOG_FILE = '/var/folders/22/sw_w869d4msd312xmrx6hp2m0000gn/T/kilo/drift-ecc-improvement.log';

const VISUAL_FILES = [
    'src/core/Game.js',
    'src/core/ECCPostProcessingManager.js',
    'src/core/PostProcessingManager.js',
    'src/core/EnvironmentMap.js',
    'src/core/ParticleSystem.js',
    'src/core/WeatherSystem.js',
    'src/cars/CarManager.js',
    'src/shaders/ECCShaders.js',
    'src/ui/UIManager.js',
    'src/main.js'
];

let improvementCount = 0;
let client = null;
let instincts = null;
let memory = null;
let security = null;

function log(msg) {
    const timestamp = new Date().toISOString();
    const line = `[${timestamp}] ${msg}`;
    console.log(line);
    try {
        fs.appendFileSync(LOG_FILE, line + '\n');
    } catch (err) {}
}

function initECC() {
    instincts = new ECCInstincts();
    memory = new ECCMemory({ memoryDir: path.join(WORKDIR, '.ecc/memory') });
    security = new ECCSecurity();

    const apiKey = process.env.FREELLMAPI_API_KEY || '';
    if (apiKey) {
        client = new FreellmapiClient({ apiKey: apiKey });
        log('ECC: freellmapi client initialized');
    } else {
        log('ECC: WARNING - FREELLMAPI_API_KEY not set, running in simulation mode');
        client = null;
    }

    log('ECC: Improvement orchestrator initialized');
}

function readFile(filePath) {
    try {
        return fs.readFileSync(path.join(WORKDIR, filePath), 'utf-8');
    } catch (err) {
        log(`ECC: Error reading ${filePath}: ${err.message}`);
        return null;
    }
}

function writeFile(filePath, content) {
    try {
        fs.writeFileSync(path.join(WORKDIR, filePath), content);
        log(`ECC: Updated ${filePath}`);
    } catch (err) {
        log(`ECC: Error writing ${filePath}: ${err.message}`);
    }
}

function runBuild() {
    try {
        log('ECC: Running production build...');
        const result = execSync('npm run build 2>&1', { cwd: WORKDIR, timeout: 120000 });
        log('ECC: Build successful');
        return true;
    } catch (err) {
        log(`ECC: Build failed: ${err.stdout ? err.stdout.toString() : err.message}`);
        return false;
    }
}

function commitAndPush(message) {
    try {
        execSync('git add -A', { cwd: WORKDIR });

        // Check if there are changes to commit
        const diffResult = execSync('git diff --cached --quiet', { cwd: WORKDIR });
        if (diffResult.status === 0) {
            log('ECC: No changes to commit');
            return false;
        }

        execSync(`git commit -m "${message}"`, { cwd: WORKDIR });
        execSync('git push origin main', { cwd: WORKDIR });
        log(`ECC: Committed and pushed: ${message}`);
        return true;
    } catch (err) {
        log(`ECC: Git error: ${err.message}`);
        return false;
    }
}

async function researchFile(filePath) {
    // ECC Research-first: Analyze current code before improving
    const code = readFile(filePath);
    if (!code) return null;

    const analysis = {
        filePath,
        size: code.length,
        lines: code.split('\n').length,
        hasThreeJS: code.includes('import * as THREE'),
        hasPostProcessing: code.includes('EffectComposer') || code.includes('UnrealBloomPass'),
        hasShader: code.includes('ShaderMaterial') || code.includes('glsl') || code.includes('uniforms'),
        hasParticles: code.includes('ParticleSystem') || code.includes('spawn'),
        hasLighting: code.includes('DirectionalLight') || code.includes('AmbientLight') || code.includes('SpotLight'),
        hasPBR: code.includes('metalness') || code.includes('roughness') || code.includes('clearcoat'),
        lastModified: fs.statSync(path.join(WORKDIR, filePath)).mtime.toISOString()
    };

    log(`ECC: Research on ${filePath} - ${analysis.lines} lines, ThreeJS: ${analysis.hasThreeJS}, PBR: ${analysis.hasPBR}, Particles: ${analysis.hasParticles}`);
    return analysis;
}

async function improveFileWithSkill(filePath, skill, instinctAction, context) {
    const code = readFile(filePath);
    if (!code) return false;

    // Research-first: analyze before improving
    const analysis = await researchFile(filePath);

    // Build skill-specific context
    const skillContext = {
        filePath,
        skill,
        instinctAction,
        analysis,
        improvementCycle: improvementCount + 1,
        freellmapiEndpoint: process.env.FREELLMAPI_ENDPOINT || 'https://api.freellmapi.com/v1',
        ...context
    };

    let improved;
    if (client) {
        try {
            improved = await client.improveCode(code, JSON.stringify(skillContext), filePath);
        } catch (err) {
            log(`ECC: freellmapi error for ${filePath}: ${err.message}`);
            memory.recordFailure(filePath, err, { skill, action: instinctAction });
            return false;
        }
    } else {
        // Simulation mode - apply deterministic improvements
        improved = applySimulationImprovements(code, filePath, skill, instinctAction);
    }

    if (!improved || improved === code) {
        log(`ECC: No changes for ${filePath} (skill: ${skill})`);
        return false;
    }

    // Security validation
    const buildPassed = runBuild();
    const secResult = await security.validateChange(filePath, improved, { buildPassed });

    if (!secResult.passed || secResult.blocked) {
        log(`ECC: Security check failed for ${filePath}: ${secResult.errors.join(', ')}`);
        memory.recordFailure(filePath, new Error(secResult.errors.join(', ')), { skill, action: instinctAction });
        return false;
    }

    if (secResult.warnings.length > 0) {
        log(`ECC: Security warnings for ${filePath}: ${secResult.warnings.join(', ')}`);
    }

    // Apply the improvement
    writeFile(filePath, improved);

    // Record in memory
    memory.recordImprovement({
        filePath,
        skill,
        action: instinctAction,
        success: true,
        buildPassed,
        analysis
    });

    return true;
}

function applySimulationImprovements(code, filePath, skill, instinctAction) {
    let result = code;

    switch (skill) {
        case 'shader-craft':
            if (filePath.includes('ECCShaders.js')) {
                result = result.replace(/offset: \{ value: 0\.0025 \}/g, 'offset: { value: 0.003 }');
                result = result.replace(/intensity: \{ value: 0\.45 \}/g, 'intensity: { value: 0.5 }');
            }
            break;
        case 'lighting-engine':
            if (filePath.includes('Game.js')) {
                result = result.replace(
                    'this.sunLight = new THREE.DirectionalLight(0xffeecc, 3.0);',
                    'this.sunLight = new THREE.DirectionalLight(0xffeecc, 3.5);'
                );
            }
            break;
        case 'particle-systems':
            if (filePath.includes('ParticleSystem.js')) {
                result = result.replace(/maxParticles: 1500/g, 'maxParticles: 2500');
            }
            break;
        case 'post-processing':
            if (filePath.includes('ECCPostProcessingManager.js')) {
                result = result.replace(/bloom: \{ strength: 1\.4, radius: 0\.7, threshold: 0\.04 \}/g,
                    'bloom: { strength: 1.6, radius: 0.8, threshold: 0.03 }');
            }
            break;
        case 'car-visuals':
            if (filePath.includes('CarManager.js')) {
                // Add anisotropy to texture sampling (valid for textures, not materials)
                // Instead, enhance clearcoat settings
                result = result.replace(
                    'clearcoatRoughness: car.paint.clearcoatRoughness,',
                    'clearcoatRoughness: car.paint.clearcoatRoughness,\n            iridescence: 0.3,'
                );
            }
            break;
        case 'environment':
            if (filePath.includes('Game.js')) {
                result = result.replace(/this\.scene\.fog = new THREE\.FogExp2\(0x0a0a0f, 0\.0025\);/g,
                    'this.scene.fog = new THREE.FogExp2(0x0a0a0f, 0.002);');
            }
            break;
        case 'ui-visuals':
            // UI improvements would go here
            break;
    }

    return result;
}

async function runImprovementCycle(context = {}) {
    log(`=== ECC Improvement cycle #${improvementCount + 1} ===`);

    // Gather context for instincts
    const instinctContext = {
        fps: context.fps || 60,
        driftAngle: context.driftAngle || 0,
        isDrifting: context.isDrifting || false,
        timeOfDay: context.timeOfDay || 'day',
        tireTemp: context.tireTemp || 80,
        speedKmh: context.speedKmh || 0
    };

    // Get instinct recommendations
    const recommendations = instincts.getRecommendations(instinctContext);
    log(`ECC: Instincts triggered ${recommendations.length} recommendations`);

    let changed = false;
    let skillsUsed = new Set();

    // Apply instinct-driven improvements
    for (const rec of recommendations) {
        const skill = rec.skill;
        const action = rec.action;

        // Map skill to relevant files
        const skillFiles = {
            'shader-craft': ['src/shaders/ECCShaders.js', 'src/core/ECCPostProcessingManager.js'],
            'lighting-engine': ['src/core/Game.js', 'src/core/WeatherSystem.js', 'src/core/EnvironmentMap.js'],
            'particle-systems': ['src/core/ParticleSystem.js', 'src/core/Game.js'],
            'post-processing': ['src/core/ECCPostProcessingManager.js', 'src/core/PostProcessingManager.js'],
            'car-visuals': ['src/cars/CarManager.js', 'src/core/Game.js'],
            'environment': ['src/core/Game.js', 'src/core/EnvironmentMap.js'],
            'ui-visuals': ['src/ui/UIManager.js', 'src/main.js']
        };

        const files = skillFiles[skill] || [];
        for (const file of files) {
            const wasChanged = await improveFileWithSkill(file, skill, action, instinctContext);
            if (wasChanged) {
                changed = true;
                skillsUsed.add(skill);
            }
        }
    }

    // Also do a general improvement pass on all visual files every cycle
    if (improvementCount % 3 === 0) {
        for (const file of VISUAL_FILES) {
            const skill = getSkillForFile(file);
            const wasChanged = await improveFileWithSkill(file, skill, 'general_improvement', instinctContext);
            if (wasChanged) {
                changed = true;
                skillsUsed.add(skill);
            }
        }
    }

    // Record performance
    memory.recordPerformance(context.fps || 60, context.frameTime || 16.67, context.memoryMB || 0);

    // Build and commit if changes were made
    if (changed) {
        const buildOk = runBuild();
        if (buildOk) {
            const skillList = Array.from(skillsUsed).join(', ');
            const commitMsg = `ECC visual improvement #${improvementCount + 1}: ${skillList} via freellmapi $(date '+%Y-%m-%d %H:%M:%S')`;
            commitAndPush(commitMsg);
        }
    } else {
        log('ECC: No visual changes this cycle');
    }

    improvementCount++;
    log(`=== ECC Cycle complete. Total improvements: ${improvementCount}. Skills used: ${Array.from(skillsUsed).join(', ')} ===`);
}

function getSkillForFile(filePath) {
    if (filePath.includes('shaders/')) return 'shader-craft';
    if (filePath.includes('ECCPostProcessing') || filePath.includes('PostProcessing')) return 'post-processing';
    if (filePath.includes('Game.js')) return 'lighting-engine';
    if (filePath.includes('WeatherSystem')) return 'lighting-engine';
    if (filePath.includes('EnvironmentMap')) return 'environment';
    if (filePath.includes('ParticleSystem')) return 'particle-systems';
    if (filePath.includes('CarManager')) return 'car-visuals';
    if (filePath.includes('UIManager') || filePath.includes('main.js')) return 'ui-visuals';
    return 'post-processing';
}

const SINGLE_CYCLE = process.argv.includes('--single-cycle');

async function main() {
    log('Starting ECC drift game improvement orchestrator...');
    log(`Interval: ${process.env.IMPROVEMENT_INTERVAL || '600000'}ms, Max improvements: ${process.env.MAX_IMPROVEMENTS || '100'}`);
    log(`Single cycle mode: ${SINGLE_CYCLE}`);
    initECC();

    if (SINGLE_CYCLE) {
        try {
            await runImprovementCycle();
        } catch (err) {
            log(`ECC: Cycle error: ${err.message}`);
            memory.recordFailure('orchestrator', err, { cycle: improvementCount });
            process.exit(1);
        }
        log('ECC: Single cycle complete');
        process.exit(0);
        return;
    }

    while (improvementCount < parseInt(process.env.MAX_IMPROVEMENTS || '100')) {
        try {
            await runImprovementCycle();
        } catch (err) {
            log(`ECC: Cycle error: ${err.message}`);
            memory.recordFailure('orchestrator', err, { cycle: improvementCount });
        }

        if (improvementCount < parseInt(process.env.MAX_IMPROVEMENTS || '100')) {
            const interval = parseInt(process.env.IMPROVEMENT_INTERVAL || '600000');
            log(`ECC: Waiting ${interval / 1000 / 60} minutes until next cycle...`);
            await new Promise(resolve => setTimeout(resolve, interval));
        }
    }

    log('ECC: Improvement loop completed max iterations');
}

main().catch(err => {
    log(`ECC: Fatal error: ${err.message}`);
    process.exit(1);
});
