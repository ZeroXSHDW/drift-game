// Performance Benchmark System - Automated performance testing and optimization suggestions
// Features: GPU/CPU profiling, quality preset recommendations, regression detection

export class PerformanceBenchmark {
    constructor(options = {}) {
        this.options = {
            // Test duration
            warmupFrames: 60,
            testFrames: 300,           // 5 seconds at 60fps
            cooldownFrames: 30,
            
            // Scenes to test
            testScenes: ['track', 'garage', 'replay'],
            
            // Quality presets to test
            qualityPresets: ['low', 'medium', 'high', 'ultra'],
            
            // Targets
            targetFPS: 60,
            targetFrameTime: 16.67,    // ms
            targetGPUTime: 12,         // ms
            targetCPUTime: 10,         // ms
            
            // Regression
            regressionThreshold: 0.15, // 15% slower = regression
            
            ...options,
        };

        this.results = {};
        this.currentTest = null;
        this.frameTimes = [];
        this.gpuTimes = [];
        this.cpuTimes = [];
        this.drawCalls = [];
        this.triangles = [];
        
        // Quality settings per preset
        this.qualitySettings = {
            low: {
                shadowMapSize: 512,
                ssao: false,
                bloom: false,
                motionBlur: false,
                particleCount: 500,
                reflectionQuality: 0,
                textureQuality: 0.5,
            },
            medium: {
                shadowMapSize: 1024,
                ssao: true,
                bloom: true,
                motionBlur: false,
                particleCount: 2000,
                reflectionQuality: 0.5,
                textureQuality: 0.75,
            },
            high: {
                shadowMapSize: 2048,
                ssao: true,
                bloom: true,
                motionBlur: true,
                particleCount: 5000,
                reflectionQuality: 1,
                textureQuality: 1,
            },
            ultra: {
                shadowMapSize: 4096,
                ssao: true,
                bloom: true,
                motionBlur: true,
                particleCount: 10000,
                reflectionQuality: 1,
                textureQuality: 1,
            },
        };
    }

    // Run full benchmark suite
    async runFullBenchmark(game) {
        console.log('Starting performance benchmark...');
        const results = {
            timestamp: Date.now(),
            userAgent: navigator.userAgent,
            gpu: this.getGPUInfo(),
            tests: {},
            summary: {},
            recommendations: [],
        };

        // Save original settings
        const originalSettings = this.captureCurrentSettings(game);

        try {
            // Test each quality preset
            for (const preset of this.options.qualityPresets) {
                console.log(`Testing ${preset} preset...`);
                
                await this.applyQualityPreset(game, preset);
                await this.waitForStabilization(game, 2000);
                
                const testResult = await this.runSceneTests(game, preset);
                results.tests[preset] = testResult;
            }

            // Analyze results
            results.summary = this.analyzeResults(results.tests);
            results.recommendations = this.generateRecommendations(results.summary, results.tests);

            // Restore original settings
            await this.restoreSettings(game, originalSettings);

            // Save results
            this.saveResults(results);

            console.log('Benchmark complete:', results.summary);
            return results;

        } catch (e) {
            console.error('Benchmark failed:', e);
            await this.restoreSettings(game, originalSettings);
            throw e;
        }
    }

    async runSceneTests(game, preset) {
        const sceneResults = {};
        
        for (const scene of this.options.testScenes) {
            console.log(`  Testing ${scene} scene...`);
            
            // Load scene
            await this.loadTestScene(game, scene);
            await this.waitForStabilization(game, 1000);
            
            // Run measurement
            const metrics = await this.measurePerformance(game, this.options.testFrames);
            
            sceneResults[scene] = {
                preset,
                scene,
                avgFPS: metrics.avgFPS,
                minFPS: metrics.minFPS,
                maxFPS: metrics.maxFPS,
                avgFrameTime: metrics.avgFrameTime,
                p99FrameTime: metrics.p99FrameTime,
                avgGPUTime: metrics.avgGPUTime,
                avgCPUTime: metrics.avgCPUTime,
                avgDrawCalls: metrics.avgDrawCalls,
                avgTriangles: metrics.avgTriangles,
                memoryUsed: metrics.memoryUsed,
                meetsTarget: metrics.avgFPS >= this.options.targetFPS * 0.95,
            };
        }
        
        return sceneResults;
    }

    async measurePerformance(game, frames) {
        this.frameTimes = [];
        this.gpuTimes = [];
        this.cpuTimes = [];
        this.drawCalls = [];
        this.triangles = [];
        
        return new Promise((resolve) => {
            let frameCount = 0;
            let lastTime = performance.now();
            
            const measureFrame = () => {
                if (frameCount >= frames) {
                    resolve(this.calculateMetrics());
                    return;
                }
                
                const now = performance.now();
                const frameTime = now - lastTime;
                lastTime = now;
                
                this.frameTimes.push(frameTime);
                
                // Get renderer stats
                if (game.renderer && game.renderer.info) {
                    const info = game.renderer.info.render;
                    this.drawCalls.push(info.calls);
                    this.triangles.push(info.triangles);
                }
                
                // Get GPU/CPU timing if available
                if (game.renderer && game.renderer.getContext) {
                    const gl = game.renderer.getContext();
                    // Would need EXT_disjoint_timer_query for GPU timing
                }
                
                frameCount++;
                requestAnimationFrame(measureFrame);
            };
            
            requestAnimationFrame(measureFrame);
        });
    }

    calculateMetrics() {
        const frameTimes = this.frameTimes;
        const sorted = [...frameTimes].sort((a, b) => a - b);
        
        return {
            avgFPS: 1000 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length),
            minFPS: 1000 / Math.max(...frameTimes),
            maxFPS: 1000 / Math.min(...frameTimes),
            avgFrameTime: frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length,
            p99FrameTime: sorted[Math.floor(sorted.length * 0.99)],
            p95FrameTime: sorted[Math.floor(sorted.length * 0.95)],
            avgGPUTime: 0, // Would need timer query
            avgCPUTime: 0, // Would need performance.now() around CPU work
            avgDrawCalls: this.drawCalls.reduce((a, b) => a + b, 0) / this.drawCalls.length,
            avgTriangles: this.triangles.reduce((a, b) => a + b, 0) / this.triangles.length,
            memoryUsed: performance.memory ? performance.memory.usedJSHeapSize / 1024 / 1024 : 0,
        };
    }

    analyzeResults(tests) {
        const summary = {
            bestPreset: null,
            worstPreset: null,
            recommendedPreset: null,
            fpsRange: { min: Infinity, max: 0 },
            regressionDetected: false,
            scenesTested: [],
        };
        
        let bestAvgFPS = 0;
        let worstAvgFPS = Infinity;
        
        for (const [preset, scenes] of Object.entries(tests)) {
            let totalFPS = 0;
            let sceneCount = 0;
            
            for (const [scene, metrics] of Object.entries(scenes)) {
                summary.scenesTested.push(scene);
                totalFPS += metrics.avgFPS;
                sceneCount++;
                
                summary.fpsRange.min = Math.min(summary.fpsRange.min, metrics.minFPS);
                summary.fpsRange.max = Math.max(summary.fpsRange.max, metrics.maxFPS);
            }
            
            const avgFPS = totalFPS / sceneCount;
            
            if (avgFPS > bestAvgFPS) {
                bestAvgFPS = avgFPS;
                summary.bestPreset = preset;
            }
            if (avgFPS < worstAvgFPS) {
                worstAvgFPS = avgFPS;
                summary.worstPreset = preset;
            }
        }
        
        // Recommend highest preset that maintains 60fps
        const presets = ['ultra', 'high', 'medium', 'low'];
        for (const preset of presets) {
            if (tests[preset]) {
                const allMeetTarget = Object.values(tests[preset]).every(s => s.meetsTarget);
                if (allMeetTarget) {
                    summary.recommendedPreset = preset;
                    break;
                }
            }
        }
        
        // Check for regression (compare with stored baseline)
        const baseline = this.loadBaseline();
        if (baseline) {
            for (const [preset, scenes] of Object.entries(tests)) {
                if (baseline[preset]) {
                    for (const [scene, metrics] of Object.entries(scenes)) {
                        if (baseline[preset][scene]) {
                            const regression = (baseline[preset][scene].avgFPS - metrics.avgFPS) / baseline[preset][scene].avgFPS;
                            if (regression > this.options.regressionThreshold) {
                                summary.regressionDetected = true;
                                summary.regressionDetails = {
                                    preset,
                                    scene,
                                    baselineFPS: baseline[preset][scene].avgFPS,
                                    currentFPS: metrics.avgFPS,
                                    regression: regression * 100,
                                };
                            }
                        }
                    }
                }
            }
        }
        
        return summary;
    }

    generateRecommendations(summary, tests) {
        const recommendations = [];
        
        // Quality recommendation
        if (summary.recommendedPreset) {
            recommendations.push({
                type: 'quality',
                priority: 'high',
                message: `Recommended quality preset: ${summary.recommendedPreset}`,
                action: `Set quality to ${summary.recommendedPreset}`,
            });
        }
        
        // FPS warnings
        if (summary.fpsRange.min < 30) {
            recommendations.push({
                type: 'performance',
                priority: 'critical',
                message: `Minimum FPS dropped to ${summary.fpsRange.min.toFixed(1)} - consider lowering quality`,
                action: 'Reduce shadow quality, disable bloom/motion blur',
            });
        } else if (summary.fpsRange.min < 55) {
            recommendations.push({
                type: 'performance',
                priority: 'warning',
                message: `Minimum FPS is ${summary.fpsRange.min.toFixed(1)} - occasional stuttering possible`,
                action: 'Consider lowering shadow map size or particle count',
            });
        }
        
        // Regression warning
        if (summary.regressionDetected) {
            recommendations.push({
                type: 'regression',
                priority: 'high',
                message: `Performance regression detected: ${summary.regressionDetails.regression.toFixed(1)}% slower in ${summary.regressionDetails.scene} (${summary.regressionDetails.preset})`,
                action: 'Review recent changes to rendering/shaders',
            });
        }
        
        // Draw call optimization
        const maxDrawCalls = Math.max(...Object.values(tests).flatMap(p => Object.values(p).map(s => s.avgDrawCalls)));
        if (maxDrawCalls > 2000) {
            recommendations.push({
                type: 'optimization',
                priority: 'medium',
                message: `High draw call count: ${maxDrawCalls.toFixed(0)}`,
                action: 'Enable frustum culling, combine meshes, use instancing',
            });
        }
        
        // Triangle count
        const maxTriangles = Math.max(...Object.values(tests).flatMap(p => Object.values(p).map(s => s.avgTriangles)));
        if (maxTriangles > 2000000) {
            recommendations.push({
                type: 'optimization',
                priority: 'medium',
                message: `High triangle count: ${(maxTriangles / 1000000).toFixed(1)}M`,
                action: 'Use LODs, reduce car detail at distance',
            });
        }
        
        // Memory
        const maxMemory = Math.max(...Object.values(tests).flatMap(p => Object.values(p).map(s => s.memoryUsed)));
        if (maxMemory > 1024) {
            recommendations.push({
                type: 'memory',
                priority: 'medium',
                message: `High memory usage: ${maxMemory.toFixed(0)}MB`,
                action: 'Compress textures, dispose unused geometries',
            });
        }
        
        return recommendations;
    }

    // Settings management
    captureCurrentSettings(game) {
        return {
            shadows: game.shadowsEnabled,
            shadowMapSize: game.shadowMapSize,
            ssao: game.ssaoEnabled,
            bloom: game.bloomEnabled,
            motionBlur: game.motionBlurEnabled,
            particleCount: game.maxParticles,
            reflectionQuality: game.reflectionQuality,
            textureQuality: game.textureQuality,
        };
    }

    async applyQualityPreset(game, preset) {
        const settings = this.qualitySettings[preset];
        if (!settings) return;
        
        game.shadowMapSize = settings.shadowMapSize;
        game.ssaoEnabled = settings.ssao;
        game.bloomEnabled = settings.bloom;
        game.motionBlurEnabled = settings.motionBlur;
        game.maxParticles = settings.particleCount;
        game.reflectionQuality = settings.reflectionQuality;
        game.textureQuality = settings.textureQuality;
        
        // Apply to renderer
        if (game.renderer && game.renderer.shadowMap) {
            game.renderer.shadowMap.type = settings.shadowMapSize > 1024 ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
        }
        
        // Recreate effects
        if (game.effectsComposer) {
            game.recreateEffectsComposer();
        }
    }

    async restoreSettings(game, settings) {
        for (const [key, value] of Object.entries(settings)) {
            game[key] = value;
        }
        if (game.effectsComposer) {
            game.recreateEffectsComposer();
        }
    }

    async loadTestScene(game, scene) {
        switch (scene) {
            case 'track':
                // Already on track
                break;
            case 'garage':
                if (game.garagePanel) game.garagePanel.show(game.cars.getCurrentCarId());
                break;
            case 'replay':
                if (game.replaySystem && game.replaySystem.frames.length > 0) {
                    const carMeshes = [game.cars.getCarMesh()].filter(Boolean);
                    game.replaySystem.startPlayback(game.game.ghosts, carMeshes);
                }
                break;
        }
    }

    async waitForStabilization(game, ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    getGPUInfo() {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (!gl) return { renderer: 'Unknown', vendor: 'Unknown' };
        
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        return {
            renderer: debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : 'Unknown',
            vendor: debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : 'Unknown',
            version: gl.getParameter(gl.VERSION),
            shadingLanguage: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
        };
    }

    saveResults(results) {
        localStorage.setItem('driftGame_benchmarkResults', JSON.stringify(results));
        localStorage.setItem('driftGame_benchmarkBaseline', JSON.stringify(this.extractBaseline(results)));
    }

    extractBaseline(results) {
        const baseline = {};
        for (const [preset, scenes] of Object.entries(results.tests)) {
            baseline[preset] = {};
            for (const [scene, metrics] of Object.entries(scenes)) {
                baseline[preset][scene] = { avgFPS: metrics.avgFPS };
            }
        }
        return baseline;
    }

    loadBaseline() {
        try {
            return JSON.parse(localStorage.getItem('driftGame_benchmarkBaseline') || 'null');
        } catch {
            return null;
        }
    }

    // Quick benchmark (single preset, single scene)
    async runQuickBenchmark(game, preset = 'high', scene = 'track') {
        const originalSettings = this.captureCurrentSettings(game);
        await this.applyQualityPreset(game, preset);
        await this.loadTestScene(game, scene);
        await this.waitForStabilization(game, 2000);
        const metrics = await this.measurePerformance(game, 180); // 3 seconds
        await this.restoreSettings(game, originalSettings);
        
        return { preset, scene, metrics };
    }
}

// Quick benchmark function for UI
export async function runQuickBenchmark(game) {
    const benchmark = new PerformanceBenchmark();
    return benchmark.runQuickBenchmark(game);
}