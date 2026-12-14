// Performance Quality Manager - Adaptive Quality Presets & Auto-Scaling
export class PerformanceQualityManager {
    constructor(renderer, scene, camera, options = {}) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;

        // Quality presets
        this.presets = {
            ultra: {
                name: 'Ultra',
                pixelRatio: Math.min(window.devicePixelRatio, 2),
                shadowMapSize: { sun: 4096, track: 1024 },
                groundSegments: 256,
                postProcessing: {
                    eccEnabled: true,
                    bloom: { strength: 0.28, radius: 0.38, threshold: 0.88 },
                    chromaticAberration: { enabled: true, offset: 0.0012 },
                    motionBlur: { enabled: false, intensity: 0.25, samples: 4 },
                    colorGrade: { exposure: 1.0, contrast: 1.06, saturation: 1.08, warmth: 0.015 },
                    vignette: { enabled: false, intensity: 0.22, radius: 1.15, feather: 1.2 },
                    filmGrain: { enabled: false, intensity: 0.015 },
                    depthOfField: {
                        enabled: false,
                        focalDistance: 25,
                        focalLength: 0.05,
                        aperture: 0.02,
                    },
                    ssao: { enabled: false, radius: 8, bias: 0.03, samples: 16 },
                    ssr: { enabled: false, samples: 8, thickness: 0.5 },
                    volumetricLight: { enabled: false, samples: 16 },
                    lensFlare: { enabled: false },
                    rainOnLens: { enabled: false },
                    autoExposure: { enabled: false },
                },
                particles: {
                    maxParticles: 5000,
                    tireSmokeRate: 1.0,
                    exhaustRate: 1.0,
                    dustRate: 1.0,
                },
                physics: { subSteps: 3, tireModelUpdates: 1, suspensionUpdates: 1 },
                reflections: { envMapResolution: 512, updateRate: 60 },
                carDetail: { lodDistances: [20, 50, 100], maxMeshVertices: 50000 },
            },
            high: {
                name: 'High',
                pixelRatio: Math.min(window.devicePixelRatio, 1.5),
                shadowMapSize: { sun: 2048, track: 512 },
                groundSegments: 128,
                postProcessing: {
                    eccEnabled: true,
                    bloom: { strength: 0.24, radius: 0.35, threshold: 0.9 },
                    chromaticAberration: { enabled: true, offset: 0.001 },
                    motionBlur: { enabled: false, intensity: 0.25, samples: 4 },
                    colorGrade: { exposure: 1.0, contrast: 1.06, saturation: 1.08, warmth: 0.015 },
                    vignette: { enabled: false, intensity: 0.28, radius: 1.1, feather: 1.2 },
                    filmGrain: { enabled: false, intensity: 0.018 },
                    depthOfField: { enabled: false },
                    ssao: { enabled: false, radius: 8, bias: 0.03, samples: 16 },
                    ssr: { enabled: false, samples: 8, thickness: 0.5 },
                    volumetricLight: { enabled: false, samples: 16 },
                    lensFlare: { enabled: false },
                    rainOnLens: { enabled: false },
                    autoExposure: { enabled: false },
                },
                particles: {
                    maxParticles: 3000,
                    tireSmokeRate: 0.8,
                    exhaustRate: 0.8,
                    dustRate: 0.7,
                },
                physics: { subSteps: 2, tireModelUpdates: 1, suspensionUpdates: 1 },
                reflections: { envMapResolution: 256, updateRate: 30 },
                carDetail: { lodDistances: [15, 40, 80], maxMeshVertices: 35000 },
            },
            medium: {
                name: 'Medium',
                pixelRatio: Math.min(window.devicePixelRatio, 1),
                shadowMapSize: { sun: 1024, track: 256 },
                groundSegments: 64,
                postProcessing: {
                    eccEnabled: false,
                    bloom: { strength: 0.22, radius: 0.32, threshold: 0.9 },
                    chromaticAberration: { enabled: false },
                    motionBlur: { enabled: false },
                    colorGrade: { exposure: 1.0, contrast: 1.1, saturation: 1.1, warmth: 0.03 },
                    vignette: { enabled: true, intensity: 0.3, radius: 1.0, feather: 1.0 },
                    filmGrain: { enabled: false },
                    depthOfField: { enabled: false },
                    ssao: { enabled: false },
                    ssr: { enabled: false },
                    volumetricLight: { enabled: false },
                    lensFlare: { enabled: false },
                    rainOnLens: { enabled: false },
                    autoExposure: { enabled: false },
                },
                particles: {
                    maxParticles: 1500,
                    tireSmokeRate: 0.5,
                    exhaustRate: 0.5,
                    dustRate: 0.3,
                },
                physics: { subSteps: 2, tireModelUpdates: 1, suspensionUpdates: 0.5 },
                reflections: { envMapResolution: 128, updateRate: 15 },
                carDetail: { lodDistances: [10, 30, 60], maxMeshVertices: 20000 },
            },
            low: {
                name: 'Low',
                pixelRatio: Math.min(window.devicePixelRatio, 0.75),
                shadowMapSize: { sun: 512, track: 128 },
                groundSegments: 32,
                postProcessing: {
                    eccEnabled: false,
                    bloom: { strength: 0.18, radius: 0.28, threshold: 0.92 },
                    chromaticAberration: { enabled: false },
                    motionBlur: { enabled: false },
                    colorGrade: { exposure: 1.0, contrast: 1.0, saturation: 1.0, warmth: 0 },
                    vignette: { enabled: false },
                    filmGrain: { enabled: false },
                    depthOfField: { enabled: false },
                    ssao: { enabled: false },
                    ssr: { enabled: false },
                    volumetricLight: { enabled: false },
                    lensFlare: { enabled: false },
                    rainOnLens: { enabled: false },
                    autoExposure: { enabled: false },
                },
                particles: {
                    maxParticles: 500,
                    tireSmokeRate: 0.2,
                    exhaustRate: 0.2,
                    dustRate: 0.1,
                },
                physics: { subSteps: 1, tireModelUpdates: 0.5, suspensionUpdates: 0.5 },
                reflections: { envMapResolution: 64, updateRate: 10 },
                carDetail: { lodDistances: [8, 20, 40], maxMeshVertices: 10000 },
            },
            potato: {
                name: 'Potato',
                pixelRatio: 0.5,
                shadowMapSize: { sun: 256, track: 64 },
                groundSegments: 16,
                postProcessing: {
                    eccEnabled: false,
                    bloom: { strength: 0, radius: 0, threshold: 1 },
                    chromaticAberration: { enabled: false },
                    motionBlur: { enabled: false },
                    colorGrade: { exposure: 1.0, contrast: 1.0, saturation: 1.0, warmth: 0 },
                    vignette: { enabled: false },
                    filmGrain: { enabled: false },
                    depthOfField: { enabled: false },
                    ssao: { enabled: false },
                    ssr: { enabled: false },
                    volumetricLight: { enabled: false },
                    lensFlare: { enabled: false },
                    rainOnLens: { enabled: false },
                    autoExposure: { enabled: false },
                },
                particles: { maxParticles: 100, tireSmokeRate: 0, exhaustRate: 0, dustRate: 0 },
                physics: { subSteps: 1, tireModelUpdates: 0.5, suspensionUpdates: 0.25 },
                reflections: { envMapResolution: 32, updateRate: 5 },
                carDetail: { lodDistances: [5, 15, 30], maxMeshVertices: 5000 },
            },
        };

        // Current settings
        this.currentPreset = options.preset || 'high';
        this.currentSettings = { ...this.presets[this.currentPreset] };

        // Performance monitoring
        this.fpsHistory = [];
        this.fpsHistorySize = 120; // 2 seconds at 60fps
        this.targetFPS = options.targetFPS || 60;
        this.minFPS = options.minFPS || 45;
        this.autoAdjust = options.autoAdjust !== false;
        this.adjustmentCooldown = 0;
        this.adjustmentCooldownMax = 120; // frames

        // Frame timing
        this.frameTime = 0;
        this.lastFrameTime = performance.now();

        // Detailed performance metrics
        this.metrics = {
            gpuTime: 0,
            cpuTime: 0,
            drawCalls: 0,
            triangles: 0,
            textures: 0,
            geometries: 0,
            memoryUsed: 0,
        };

        // Frame time graph data
        this.frameTimeHistory = [];
        this.frameTimeHistorySize = 300; // 5 seconds at 60fps

        // LOD system
        this.lodEnabled = true;
        this.lodDistances = [20, 50, 100]; // Default, will be overridden by preset

        // Memory management
        this.texturePool = new Map();
        this.geometryPool = new Map();
        this.maxTextureMemory = 512 * 1024 * 1024; // 512MB
        this.maxGeometryMemory = 256 * 1024 * 1024; // 256MB

        // Callbacks for applying settings
        this.onQualityChange = options.onQualityChange || (() => {});

        // Load saved preference
        this.loadPreference();
    }

    getPreset(name) {
        return this.presets[name] ? { ...this.presets[name] } : null;
    }

    getCurrentPreset() {
        return this.currentPreset;
    }

    getCurrentSettings() {
        return { ...this.currentSettings };
    }

    setPreset(name, force = false) {
        if (!this.presets[name] && !force) {
            return false;
        }

        const newSettings = force ? name : { ...this.presets[name] };
        const oldPreset = this.currentPreset;

        this.currentPreset = force ? 'custom' : name;
        this.currentSettings = newSettings;

        // Update LOD distances from preset
        if (newSettings.carDetail?.lodDistances) {
            this.lodDistances = newSettings.carDetail.lodDistances;
        }

        // Apply settings
        this.applySettings();

        // Save preference
        this.savePreference();

        // Notify
        this.onQualityChange(this.currentPreset, this.currentSettings, oldPreset);

        return true;
    }

    applySettings() {
        const s = this.currentSettings;

        // Renderer pixel ratio
        if (this.renderer) {
            this.renderer.setPixelRatio(s.pixelRatio);
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        }

        // Shadow map sizes (requires re-creation of shadow maps)
        if (this.onQualityChange) {
            // Will be handled by callback
        }
    }

    // Memory management
    registerTexture(texture, sizeBytes) {
        const id = texture.uuid || Math.random().toString(36).substr(2, 9);
        this.texturePool.set(id, { texture, size: sizeBytes, lastUsed: Date.now() });
        this.updateMemoryStats();
    }

    registerGeometry(geometry, sizeBytes) {
        const id = geometry.uuid || Math.random().toString(36).substr(2, 9);
        this.geometryPool.set(id, { geometry, size: sizeBytes, lastUsed: Date.now() });
        this.updateMemoryStats();
    }

    unregisterTexture(texture) {
        const id = texture.uuid;
        if (id && this.texturePool.has(id)) {
            this.texturePool.delete(id);
            this.updateMemoryStats();
        }
    }

    unregisterGeometry(geometry) {
        const id = geometry.uuid;
        if (id && this.geometryPool.has(id)) {
            this.geometryPool.delete(id);
            this.updateMemoryStats();
        }
    }

    updateMemoryStats() {
        let textureMemory = 0;
        let geometryMemory = 0;

        for (const entry of this.texturePool.values()) {
            textureMemory += entry.size;
        }
        for (const entry of this.geometryPool.values()) {
            geometryMemory += entry.size;
        }

        this.metrics.textures = this.texturePool.size;
        this.metrics.geometries = this.geometryPool.size;
        this.metrics.memoryUsed = textureMemory + geometryMemory;

        // Auto-cleanup if over budget
        if (textureMemory > this.maxTextureMemory) {
            this.cleanupOldTextures();
        }
        if (geometryMemory > this.maxGeometryMemory) {
            this.cleanupOldGeometries();
        }
    }

    cleanupOldTextures() {
        const entries = Array.from(this.texturePool.entries()).sort(
            (a, b) => a[1].lastUsed - b[1].lastUsed
        );

        // Remove oldest 25%
        const removeCount = Math.ceil(entries.length * 0.25);
        for (let i = 0; i < removeCount; i++) {
            const [id, entry] = entries[i];
            if (entry.texture) {
                entry.texture.dispose();
            }
            this.texturePool.delete(id);
        }
        console.warn(`[Performance] Cleaned up ${removeCount} old textures`);
    }

    cleanupOldGeometries() {
        const entries = Array.from(this.geometryPool.entries()).sort(
            (a, b) => a[1].lastUsed - b[1].lastUsed
        );

        // Remove oldest 25%
        const removeCount = Math.ceil(entries.length * 0.25);
        for (let i = 0; i < removeCount; i++) {
            const [id, entry] = entries[i];
            if (entry.geometry) {
                entry.geometry.dispose();
            }
            this.geometryPool.delete(id);
        }
        console.warn(`[Performance] Cleaned up ${removeCount} old geometries`);
    }

    getLODLevel(distance) {
        if (!this.lodEnabled) {
            return 0;
        }
        if (distance < this.lodDistances[0]) {
            return 0;
        }
        if (distance < this.lodDistances[1]) {
            return 1;
        }
        if (distance < this.lodDistances[2]) {
            return 2;
        }
        return 3; // Culled
    }

    shouldRenderObject(distance, maxDistance = this.lodDistances[2]) {
        return distance <= maxDistance;
    }

    update(_delta) {
        // Calculate FPS
        const now = performance.now();
        this.frameTime = now - this.lastFrameTime;
        this.lastFrameTime = now;

        const fps = 1000 / this.frameTime;
        this.fpsHistory.push(fps);
        if (this.fpsHistory.length > this.fpsHistorySize) {
            this.fpsHistory.shift();
        }

        // Frame time history for graphing
        this.frameTimeHistory.push(this.frameTime);
        if (this.frameTimeHistory.length > this.frameTimeHistorySize) {
            this.frameTimeHistory.shift();
        }

        // Update metrics from renderer if available
        if (this.renderer && this.renderer.info) {
            this.metrics.drawCalls = this.renderer.info.render.calls;
            this.metrics.triangles = this.renderer.info.render.triangles;
            this.metrics.textures = this.renderer.info.memory.textures;
            this.metrics.geometries = this.renderer.info.memory.geometries;
        }

        // Auto-adjust quality based on performance
        if (this.autoAdjust && this.adjustmentCooldown <= 0) {
            this.checkAutoAdjust();
        }
        if (this.adjustmentCooldown > 0) {
            this.adjustmentCooldown--;
        }
    }

    getAverageFPS() {
        if (this.fpsHistory.length === 0) {
            return this.targetFPS;
        }
        const sum = this.fpsHistory.reduce((a, b) => a + b, 0);
        return sum / this.fpsHistory.length;
    }

    getMinFPS() {
        if (this.fpsHistory.length === 0) {
            return this.targetFPS;
        }
        return Math.min(...this.fpsHistory);
    }

    getFrameTimeStats() {
        if (this.frameTimeHistory.length === 0) {
            return { min: 0, max: 0, avg: 0, p99: 0 };
        }
        const sorted = [...this.frameTimeHistory].sort((a, b) => a - b);
        return {
            min: sorted[0],
            max: sorted[sorted.length - 1],
            avg: sorted.reduce((a, b) => a + b, 0) / sorted.length,
            p99: sorted[Math.floor(sorted.length * 0.99)],
        };
    }

    getPerformanceStats() {
        const frameStats = this.getFrameTimeStats();
        return {
            currentFPS: Math.round(1000 / this.frameTime),
            averageFPS: Math.round(this.getAverageFPS()),
            minFPS: Math.round(this.getMinFPS()),
            frameTime: Math.round(this.frameTime * 100) / 100,
            frameTimeStats: {
                min: Math.round(frameStats.min * 100) / 100,
                max: Math.round(frameStats.max * 100) / 100,
                avg: Math.round(frameStats.avg * 100) / 100,
                p99: Math.round(frameStats.p99 * 100) / 100,
            },
            preset: this.currentPreset,
            pixelRatio: this.currentSettings.pixelRatio,
            metrics: { ...this.metrics },
            memoryMB: Math.round((this.metrics.memoryUsed / (1024 * 1024)) * 100) / 100,
        };
    }

    checkAutoAdjust() {
        const avgFPS = this.getAverageFPS();
        const minFPS = this.getMinFPS();

        // If consistently below target, lower quality
        if (avgFPS < this.minFPS || minFPS < this.minFPS * 0.7) {
            this.lowerQuality();
            this.adjustmentCooldown = this.adjustmentCooldownMax;
        }
        // If well above target, raise quality
        else if (avgFPS > this.targetFPS * 1.1 && minFPS > this.targetFPS * 0.95) {
            this.raiseQuality();
            this.adjustmentCooldown = this.adjustmentCooldownMax;
        }
    }

    lowerQuality() {
        const presets = ['ultra', 'high', 'medium', 'low', 'potato'];
        const currentIndex = presets.indexOf(this.currentPreset);
        if (currentIndex < presets.length - 1) {
            this.setPreset(presets[currentIndex + 1]);
            console.warn(
                `[Performance] Lowered quality to ${presets[currentIndex + 1]} (avg FPS: ${this.getAverageFPS().toFixed(1)})`
            );
        }
    }

    raiseQuality() {
        const presets = ['ultra', 'high', 'medium', 'low', 'potato'];
        const currentIndex = presets.indexOf(this.currentPreset);
        if (currentIndex > 0) {
            this.setPreset(presets[currentIndex - 1]);
            console.warn(
                `[Performance] Raised quality to ${presets[currentIndex - 1]} (avg FPS: ${this.getAverageFPS().toFixed(1)})`
            );
        }
    }

    // Specific setting overrides
    setSetting(category, key, value) {
        if (this.currentSettings[category]) {
            this.currentSettings[category][key] = value;
            this.currentPreset = 'custom';
            this.applySettings();
            this.onQualityChange(this.currentPreset, this.currentSettings, this.currentPreset);
        }
    }

    getSetting(category, key) {
        return this.currentSettings[category]?.[key];
    }

    // Manual quality controls for UI
    getQualityLevels() {
        return Object.entries(this.presets).map(([key, preset]) => ({
            id: key,
            name: preset.name,
            description: this.getPresetDescription(key),
        }));
    }

    getPresetDescription(key) {
        const p = this.presets[key];
        return `${p.postProcessing.eccEnabled ? 'ECC Pipeline' : 'Basic PP'} | ${p.shadowMapSize.sun}px Shadows | ${p.groundSegments}² Ground | ${p.particles.maxParticles} Particles`;
    }

    savePreference() {
        try {
            localStorage.setItem('driftGame_qualityPreset', this.currentPreset);
            localStorage.setItem('driftGame_qualitySettings', JSON.stringify(this.currentSettings));
        } catch (e) {
            console.warn('Failed to save quality preference:', e);
        }
    }

    loadPreference() {
        try {
            const savedPreset = localStorage.getItem('driftGame_qualityPreset');
            const savedSettings = localStorage.getItem('driftGame_qualitySettings');
            if (savedPreset && this.presets[savedPreset]) {
                this.currentPreset = savedPreset;
                this.currentSettings = savedSettings
                    ? JSON.parse(savedSettings)
                    : { ...this.presets[savedPreset] };
            }
        } catch (e) {
            console.warn('Failed to load quality preference:', e);
        }
    }

    // Force disable specific heavy features
    disableFeature(feature) {
        const featureMap = {
            ssao: () => this.setSetting('postProcessing', 'ssao', { enabled: false }),
            ssr: () => this.setSetting('postProcessing', 'ssr', { enabled: false }),
            volumetricLight: () =>
                this.setSetting('postProcessing', 'volumetricLight', { enabled: false }),
            motionBlur: () => this.setSetting('postProcessing', 'motionBlur', { enabled: false }),
            depthOfField: () =>
                this.setSetting('postProcessing', 'depthOfField', { enabled: false }),
            lensFlare: () => this.setSetting('postProcessing', 'lensFlare', { enabled: false }),
            rainOnLens: () => this.setSetting('postProcessing', 'rainOnLens', { enabled: false }),
            autoExposure: () =>
                this.setSetting('postProcessing', 'autoExposure', { enabled: false }),
            filmGrain: () => this.setSetting('postProcessing', 'filmGrain', { enabled: false }),
            chromaticAberration: () =>
                this.setSetting('postProcessing', 'chromaticAberration', { enabled: false }),
            particles: () => this.setSetting('particles', 'maxParticles', 500),
            trackLights: () => this.setSetting('shadowMapSize', 'track', 128),
            highResShadows: () => this.setSetting('shadowMapSize', 'sun', 1024),
            envMapUpdates: () => this.setSetting('reflections', 'updateRate', 10),
        };

        if (featureMap[feature]) {
            featureMap[feature]();
            this.currentPreset = 'custom';
        }
    }

    // Get recommended preset based on hardware
    static getRecommendedPreset() {
        // Check GPU info if available
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        let renderer = 'unknown';
        if (gl) {
            const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
            if (debugInfo) {
                renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
            }
        }

        // Check device memory
        const memory = navigator.deviceMemory || 4;
        const cores = navigator.hardwareConcurrency || 4;

        // Heuristics
        const isMobile = /Mobi|Android/i.test(navigator.userAgent);
        const isIntegrated = /intel|amd.*vega|amd.*radeon.*graphics|apple.*gpu/i.test(
            renderer.toLowerCase()
        );

        if (isMobile || memory < 4 || cores < 4 || isIntegrated) {
            return 'low';
        } else if (memory >= 8 && cores >= 8 && !isIntegrated) {
            return 'ultra';
        } else if (memory >= 6 && cores >= 6) {
            return 'high';
        }
        return 'medium';
    }
}

// Export singleton instance getter
let _instance = null;
export function getPerformanceQualityManager(renderer, scene, camera, options) {
    if (!_instance) {
        _instance = new PerformanceQualityManager(renderer, scene, camera, options);
    }
    return _instance;
}
