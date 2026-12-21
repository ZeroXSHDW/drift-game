// Core Game Engine - Hyper-Realistic Drift Game with ECC Visual Pipeline
import * as THREE from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { ECCPostProcessingManager } from './ECCPostProcessingManager.js';
import { PostProcessingManager } from './PostProcessingManager.js';
import { ParticleSystem } from './ParticleSystem.js';
import { GPUSmokeSystem } from './GPUSmokeSystem.js';
import { AudioEngine } from './GranularEngineAudio.js';
import { TelemetrySystem } from '../telemetry/TelemetrySystem.js';
import { AdvancedTelemetryHUD } from '../telemetry/AdvancedTelemetryHUD.js';
import { EnvironmentMap } from './EnvironmentMap.js';
import { PhotoMode } from './PhotoMode.js';
import { GhostManager } from '../racing/GhostManager.js';
import { PerformanceManager } from './PerformanceManager.js';
import { LensFlareManager } from './LensFlareManager.js';
import { VolumetricLightManager } from './VolumetricLightManager.js';
import { RainOnLensManager } from './RainOnLensManager.js';
import { AutoExposureManager } from './AutoExposureManager.js';
import { SSRManager } from './SSRManager.js';
import { SnowSystem } from './SnowSystem.js';
import { CarDamageSystem } from '../cars/CarDamageSystem.js';
import { TracksideEnvironment } from './TracksideEnvironment.js';
import { PuddleSystem } from './PuddleSystem.js';
import { CloudSystem } from './CloudSystem.js';
import { TireMarksRenderer } from './TireMarksRenderer.js';
import { PerformanceQualityManager } from './PerformanceQualityManager.js';
import { TrackEvolution } from '../track/TrackEvolution.js';
import { CarSetupUI } from '../ui/CarSetupUI.js';
import { EnhancedWeatherSystem } from './EnhancedWeatherSystem.js';

// Camera presets - defined once as module constant to avoid GC pressure from frame recreation
const CAMERA_PRESETS = {
    0: {
        name: 'Drift Chase',
        dist: 7.4,
        height: 2.55,
        lookAhead: 5.5,
        lookHeight: 0.75,
        baseFov: 62,
    },
    1: {
        name: 'Action Low',
        dist: 5.6,
        height: 1.55,
        lookAhead: 7.0,
        lookHeight: 0.6,
        baseFov: 68,
    },
    2: {
        name: 'Wide Chase',
        dist: 10.5,
        height: 3.8,
        lookAhead: 7.5,
        lookHeight: 0.85,
        baseFov: 60,
    },
    3: {
        name: 'Hood Cam',
        localOffset: new THREE.Vector3(0, 1.12, 0.45),
        lookAhead: 24,
        lookHeight: 0.7,
        baseFov: 70,
    },
    4: {
        name: 'Bumper Cam',
        localOffset: new THREE.Vector3(0, 0.58, 2.35),
        lookAhead: 28,
        lookHeight: 0.5,
        baseFov: 74,
    },
    5: {
        name: 'Top-Down Touge',
        dist: 14,
        height: 36,
        lookAhead: 4.0,
        lookHeight: 0.0,
        baseFov: 52,
    },
    6: {
        name: 'Drift Angle Lock',
        dist: 8.0,
        height: 2.2,
        lookAhead: 0,
        lookHeight: 0.5,
        baseFov: 65,
        lockToDriftVector: true,
    },
    7: {
        name: 'Tandem Chase',
        dist: 12.0,
        height: 3.5,
        lookAhead: 8.0,
        lookHeight: 1.0,
        baseFov: 58,
        tandemOffset: 3.0,
    },
    8: {
        name: 'Cockpit Dashboard',
        localOffset: new THREE.Vector3(0, 1.15, 0.35),
        lookAhead: 30,
        lookHeight: 0.6,
        baseFov: 75,
        showSteeringWheel: true,
        showDials: true,
    },
    9: {
        name: 'Helicopter / Broadcast',
        dist: 25,
        height: 20,
        lookAhead: 15,
        lookHeight: 0,
        baseFov: 45,
        autoTrackLead: true,
    },
    10: {
        name: 'Tire Cam',
        localOffset: new THREE.Vector3(1.2, 0.4, -1.5),
        lookAhead: 0,
        lookHeight: -0.2,
        baseFov: 85,
        fixedToChassis: true,
    },
};

export class Game {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.physics = null;
        this.postProcessing = null;
        this.eccPostProcessing = null;
        this.particles = null;
        this.weather = null;
        this.audio = null;
        this.telemetry = null;
        this.environment = null;
        this.photo = null;
        this.ghosts = null;
        this.performance = null;
        this.rubberMarkMesh = null;
        this.driftTrail = null;
        this.career = null;
        this._driftTrailPoints = [];
        this.clock = new THREE.Clock();
        this.running = false;
        this.sessionActive = false;

        // Camera modes
        this.cameraMode = 0;
        this.cameraOffset = new THREE.Vector3(0, 3, -8);
        this.cameraTarget = new THREE.Vector3();
        this.cameraTransition = null;
        this.lastImpactTime = 0;
        this.lastImpactForce = 0;

        // Game state
        this.score = 0;
        this.driftScore = 0;
        this.comboMultiplier = 1;
        this.lastDriftTime = 0;
        this.conesHit = 0;
        this.lapTime = 0;
        this.bestLap = Infinity;
        this.currentLap = 0;
        this.maxLaps = 3;

        // Environmental
        this.envTime = 0;

        // Skybox / environment
        this.skySphere = null;
        this.sunMesh = null;
        this.trackBarriers = null;
        this.trackLights = null;
        this.environmentProps = null;
        this.headlights = null;
        this.taillights = null;

        // ECC visual settings
        this.eccEnabled = true;

        // Drift analytics
        this.driftAnalytics = {
            maxDriftAngle: 0,
            maxSpeed: 0,
            totalDriftDistance: 0,
            driftDuration: 0,
            lastDriftStart: 0,
        };

        // Performance quality manager
        this.qualityManager = null;
        this.currentQualityPreset = 'high';

        // Showroom orbit controls
        this.showroomOrbitActive = false;
        this._showroomHandlers = null;
        this._showroomDragging = false;
        this._showroomAngle = 0;
        this._showroomPitch = 0.28;
        this._showroomZoom = 6.8;
        this._showroomLastInteract = 0;
        this._wasInShowroom = false;
    }

    async init() {
        // Initialize quality manager first (before renderer)
        this.qualityManager = new PerformanceQualityManager(null, null, null, {
            preset: 'high',
            targetFPS: 60,
            minFPS: 45,
            autoAdjust: true,
            onQualityChange: (preset, settings, oldPreset) =>
                this.onQualityChange(preset, settings, oldPreset),
        });
        this.currentQualityPreset = this.qualityManager.getCurrentPreset();

        this.createRenderer();
        this.createScene();
        this.createCamera();
        this.createLights();
        this.createSkybox();
        this.createGround();
        this.createTrackEnvironment();

        // Trackside environment (360 mountain panorama, skyline, trees, grandstands, fences, banners)
        this.trackside = new TracksideEnvironment(this.scene);
        if (this.isSoftwareGL && this.trackside.envGroup) {
            this.trackside.envGroup.visible = false;
        }

        // Cloud system (animated skybox clouds)
        this.clouds = new CloudSystem(this.scene);

        // Puddle system (wet track during rain) - weather created below
        this.puddles = new PuddleSystem(this.scene);
        this.physics = new PhysicsWorld();
        await this.physics.init();

        // Car damage system
        this.damageSystem = new CarDamageSystem(null);
        this.damageSystem.init();

        // Apply quality settings to post-processing
        const qSettings = this.qualityManager.getCurrentSettings();
        const ppSettings = qSettings.postProcessing;

        // ECC Post-processing (primary - hyper-realistic cinematic pipeline)
        this.eccPostProcessing = new ECCPostProcessingManager(
            this.renderer,
            this.scene,
            this.camera,
            ppSettings.eccEnabled
                ? {
                      bloom: ppSettings.bloom,
                      chromaticAberration: ppSettings.chromaticAberration,
                      motionBlur: ppSettings.motionBlur,
                      colorGrade: ppSettings.colorGrade,
                      vignette: ppSettings.vignette,
                      filmGrain: ppSettings.filmGrain,
                      depthOfField: ppSettings.depthOfField,
                      ssao: ppSettings.ssao,
                  }
                : null
        );

        // Fallback post-processing
        this.postProcessing = new PostProcessingManager(this.renderer, this.scene, this.camera, {
            bloomStrength: ppSettings.bloom.strength,
            bloomRadius: ppSettings.bloom.radius,
            bloomThreshold: ppSettings.bloom.threshold,
        });

        // Advanced SSR with Temporal Accumulation (only when explicitly enabled on Ultra hardware GPU)
        if (!this.isSoftwareGL && ppSettings.ssr && ppSettings.ssr.enabled === true) {
            this.ssr = new SSRManager(this.renderer, this.scene, this.camera, {
                resolutionScale: qSettings.postProcessing.ssrResolution || 0.5,
                maxSteps: qSettings.postProcessing.ssrMaxSteps || 64,
                numRays: qSettings.postProcessing.ssrNumRays || 4,
                maxDistance: 100.0,
                thickness: 0.5,
                fadeDistance: 80.0,
                fadeStrength: 1.0,
                temporalWeight: 0.9,
                roughnessThreshold: 0.3,
                metalnessThreshold: 0.1,
                normalBias: 0.01,
                viewBias: 2.0,
                bilateralUpsample: true,
                bilateralSigma: 10.0,
                temporalStability: 0.95,
                historyRejectionThreshold: 0.1,
                groundPlaneY: 0.0,
                puddleMaskThreshold: 0.5,
            });
            this.ssr.setQuality(this.currentQualityPreset);
        }

        // Particle system (quality-adjusted)
        this.particles = new ParticleSystem(this.scene, {
            maxParticles: qSettings.particles.maxParticles,
            camera: this.camera,
            lodDistances: qSettings.carDetail.lodDistances,
        });

        // GPU Instanced Smoke System (for hardware-GPU high-quality tire smoke plumes)
        if (!this.isSoftwareGL && qSettings.particles.maxParticles >= 1500) {
            this.gpuSmoke = new GPUSmokeSystem(this.scene, {
                maxParticles: Math.min(10000, qSettings.particles.maxParticles * 3),
            });
            this.gpuSmoke.setCamera(this.camera);
        }

        // Tire marks renderer
        this.tireMarksRenderer = new TireMarksRenderer(this.scene, { maxMarks: 800 });

        // Dynamic Track Evolution (rubber buildup, marbles, groove)
        this.trackEvolution = new TrackEvolution(this.scene, this.ground, {
            trackWidth: 40,
            trackLength: 2000,
            gridResolution: 128,
            maxMarbles: 400,
            rubberDepositionRate: 0.002,
            rubberDegradationRate: 0.00002,
            maxGripBonus: 0.18,
            useCompute: false,
        });

        // Connect track evolution to physics
        if (this.physics) {
            this.physics.setTrackEvolution(this.trackEvolution);
        }

        // Car Setup UI with Live Physics Preview
        this.carSetupUI = new CarSetupUI(this.renderer, this.physics, {
            enabled: true,
            visible: false,
        });

        // Interactive 360° pointer-drag orbit & wheel zoom in Showroom / Garage [G]
        this.initShowroomOrbitControls();

        // Keyboard shortcut for setup UI (F3)
        document.addEventListener('keydown', e => {
            if (e.key === 'F3' && !e.ctrlKey && !e.altKey && !e.metaKey) {
                e.preventDefault();
                this.carSetupUI.toggle();
            }
        });

        // Weather system (realistic day/night, rain, wet surfaces, puddles, aquaplaning, spray)
        this.weather = new EnhancedWeatherSystem(this.scene, this.particles, {
            rainEnabled: true,
            wetness: 0,
            rainIntensity: 0,
            timeOfDay: 'day',
            puddleEnabled: true,
            sprayEnabled: true,
            aquaplaningEnabled: true,
        });
        this.weather.setSunLight(this.sunLight);
        this.weather.setAmbientLight(this.ambientLight);
        this.weather.setClock(this.clock);

        // Audio engine - Granular synthesis for hyper-realistic engine sounds
        this.audio = new AudioEngine({ enabled: true, masterVolume: 0.6 });

        // Environment map (reflections/PBR) - quality adjusted
        this.environment = new EnvironmentMap(this.scene, this.renderer, {
            resolution: qSettings.reflections.envMapResolution,
            updateRate: qSettings.reflections.updateRate,
        });

        // Wire environment map to wet surface reflections
        this.weather.setEnvironmentMap(this.environment.getTexture());

        // Lens flare manager (sun glare) - quality gated
        if (ppSettings.lensFlare.enabled) {
            this.lensFlare = new LensFlareManager(
                this.renderer,
                this.scene,
                this.camera,
                this.sunLight
            );
        }

        // Volumetric light manager (god rays) - quality gated
        if (ppSettings.volumetricLight.enabled) {
            this.volumetricLight = new VolumetricLightManager(
                this.renderer,
                this.scene,
                this.camera,
                this.sunLight,
                {
                    samples: ppSettings.volumetricLight.samples,
                }
            );
        }

        // Rain on lens manager (water droplets on camera) - quality gated
        if (ppSettings.rainOnLens.enabled) {
            this.rainOnLens = new RainOnLensManager(this.scene, this.camera);
        }

        // Snow system
        this.snow = new SnowSystem(this.scene, this.camera);

        // Auto exposure manager (eye adaptation) - quality gated
        if (ppSettings.autoExposure.enabled) {
            this.autoExposure = new AutoExposureManager(this.renderer, this.scene, this.camera);
        }

        // Screen-space reflections (wet surfaces, car body) - quality gated
        if (ppSettings.ssr.enabled) {
            this.ssr = new SSRManager(this.renderer, this.scene, this.camera, {
                samples: ppSettings.ssr.samples,
                thickness: ppSettings.ssr.thickness,
            });
        }

        // Rubber mark system (tire marks from drifting)
        this.initRubberMarks();

        // Drift trail (visual drift path)
        this.initDriftTrail();

        // Photo mode
        this.photo = new PhotoMode(this);

        // Ghost racing
        this.ghosts = new GhostManager(this.scene, this.telemetry);

        // Performance manager
        this.performance = new PerformanceManager(this.renderer, this.scene, this.camera);

        // Telemetry
        this.telemetry = new TelemetrySystem({ maxFrames: 7200 });

        // Advanced Telemetry HUD (hidden by default; toggle with F2 or HUD Telemetry button)
        this.advancedTelemetry = new AdvancedTelemetryHUD(this.renderer, {
            enabled: true,
            visible: false,
            bufferSize: 600,
            layout: 'compact',
            activeCharts: [
                'speed',
                'rpm',
                'throttle',
                'brake',
                'slipAngle',
                'driftScore',
                'tireTemp',
                'gForce',
                'boost',
            ],
        });

        // Render loop is now driven by main.js gameLoop() - single render loop
    }

    createRenderer() {
        const qSettings = this.qualityManager?.getCurrentSettings() || {
            pixelRatio: Math.min(window.devicePixelRatio, 1.5),
            shadowMapSize: { sun: 2048, track: 512 },
        };

        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance',
            precision: 'highp',
        });
        // Detect CPU software rasterizer (SwiftShader in headless CI) so software GL runs at 30-60 FPS,
        // while real hardware GPUs get full 2048x2048 PCFSoftShadowMap + ECC bloom/color-grade pipeline!
        let isSoftwareGL = false;
        try {
            const gl = this.renderer.getContext();
            const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
            const rendererName = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
            isSoftwareGL = /SwiftShader|llvmpipe|Software/i.test(rendererName);
        } catch {}
        this.isSoftwareGL = isSoftwareGL;

        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(isSoftwareGL ? 1 : Math.min(qSettings.pixelRatio || 1.5, 2));
        this.renderer.shadowMap.enabled = !isSoftwareGL;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.shadowMap.autoUpdate = !isSoftwareGL;
        this.renderer.shadowMap.needsUpdate = !isSoftwareGL;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.12;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        if (isSoftwareGL) {
            this.eccEnabled = false;
        }
        // autoReset=true (default) makes each EffectComposer pass reset renderer.info,
        // so post-frame reads only show the final fullscreen pass. Disable it and call
        // renderer.info.reset() manually at frame start in gameLoop() so stats accumulate
        // across all ECC pipeline passes.
        this.renderer.info.autoReset = false;
        document.getElementById('game-container').appendChild(this.renderer.domElement);

        // Update quality manager with actual renderer
        if (this.qualityManager) {
            this.qualityManager.renderer = this.renderer;
            this.qualityManager.scene = this.scene;
            this.qualityManager.camera = this.camera;
        }
    }

    createScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x284b73);
        this.scene.fog = new THREE.FogExp2(0x3a5575, 0.00085);
    }

    createCamera() {
        this.camera = new THREE.PerspectiveCamera(
            65,
            window.innerWidth / window.innerHeight,
            0.1,
            4000
        );
        this.camera.position.set(0, 6, -12);
    }

    createLights() {
        const qSettings = this.qualityManager?.getCurrentSettings() || {
            shadowMapSize: { sun: 2048, track: 512 },
        };
        const sunShadowSize = Math.min(qSettings.shadowMapSize.sun || 2048, 2048);

        // Ambient light - rich cool shadow fill
        this.ambientLight = new THREE.AmbientLight(0x556688, 0.55);
        this.scene.add(this.ambientLight);

        // Sun / directional key light - dynamic tight shadow frustum tracks the player car
        this.sunLightOffset = new THREE.Vector3(75, 130, 55);
        this.sunLight = new THREE.DirectionalLight(0xfff0dd, 2.6);
        this.sunLight.position.copy(this.sunLightOffset);
        this._lastSunShadowPos = { x: this.sunLight.position.x, z: this.sunLight.position.z };
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = sunShadowSize;
        this.sunLight.shadow.mapSize.height = sunShadowSize;
        this.sunLight.shadow.camera.near = 10;
        this.sunLight.shadow.camera.far = 320;
        this.sunLight.shadow.camera.left = -36;
        this.sunLight.shadow.camera.right = 36;
        this.sunLight.shadow.camera.top = 36;
        this.sunLight.shadow.camera.bottom = -36;
        this.sunLight.shadow.bias = -0.00025;
        this.sunLight.shadow.normalBias = 0.014;
        this.sunLight.shadow.autoUpdate = true;
        this.scene.add(this.sunLight);
        this.scene.add(this.sunLight.target);

        // Sun visual (glowing golden-hour orb)
        const sunGeo = new THREE.SphereGeometry(16, 32, 32);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xffeedd });
        this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
        this.sunMesh.position.set(300, 420, 220);
        this.scene.add(this.sunMesh);

        // Rim / counter-fill directional lights (no shadow samplers to stay well below 16 WebGL sampler cap)
        const fill1 = new THREE.DirectionalLight(0x6699ff, 0.45);
        fill1.position.set(-120, 90, -110);
        this.scene.add(fill1);

        const fill2 = new THREE.DirectionalLight(0xff8855, 0.25);
        fill2.position.set(110, 55, -130);
        this.scene.add(fill2);

        // Hemisphere sky/asphalt bounce
        this.hemiLight = new THREE.HemisphereLight(0x99bbff, 0x222533, 0.85);
        this.scene.add(this.hemiLight);

        // Car headlight projection SpotLight (single efficient forward beam for night/dusk tracks)
        this.carBeamLight = new THREE.SpotLight(0xeef6ff, 0, 75, Math.PI / 4.2, 0.55, 1.2);
        this.carBeamLight.castShadow = false;
        this.scene.add(this.carBeamLight);
        this.scene.add(this.carBeamLight.target);

        this.headlights = [];
        this.taillights = [];

        // Stadium / Touge floodlight towers (4 key non-shadow SpotLights + emissive bloom heads)
        this.trackLights = [];
        const lightPositions = [
            [-75, 28, -75],
            [75, 28, -75],
            [-75, 28, 75],
            [75, 28, 75],
        ];

        lightPositions.forEach(pos => {
            const light = new THREE.SpotLight(0xfff4e0, 1.2, 220, Math.PI / 3.5, 0.65, 1.0);
            light.position.set(pos[0], pos[1], pos[2]);
            light.target.position.set(pos[0] * 0.45, 0, pos[2] * 0.45);
            light.castShadow = false;
            this.scene.add(light);
            this.scene.add(light.target);

            const towerGroup = new THREE.Group();
            const poleMat = new THREE.MeshStandardMaterial({
                color: 0x2a2f3a,
                metalness: 0.7,
                roughness: 0.4,
            });
            const pole = new THREE.Mesh(
                new THREE.CylinderGeometry(0.28, 0.45, pos[1], 10),
                poleMat
            );
            pole.position.set(pos[0], pos[1] * 0.5, pos[2]);
            pole.castShadow = true;
            towerGroup.add(pole);

            const headMat = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                emissive: 0xffeed0,
                emissiveIntensity: 2.2,
                roughness: 0.2,
            });
            const fixture = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 0.7), headMat);
            fixture.position.set(pos[0], pos[1], pos[2]);
            fixture.lookAt(pos[0] * 0.45, 0, pos[2] * 0.45);
            towerGroup.add(fixture);
            this.scene.add(towerGroup);

            this.trackLights.push({ light, fixture });
        });
    }

    createSkybox() {
        const skyGeo = new THREE.SphereGeometry(1500, 64, 32);

        const skyVert = `
            varying vec3 vWorldPosition;
            void main() {
                vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `;

        const skyFrag = `
            uniform vec3 topColor;
            uniform vec3 bottomColor;
            uniform float offset;
            uniform float sunIntensity;
            uniform float starIntensity;
            uniform float time;
            varying vec3 vWorldPosition;

            void main() {
                vec3 dir = normalize(vWorldPosition);
                float h = dir.y;
                float t = smoothstep(-0.3, 0.9, h * 1.4 + offset);
                vec3 skyColor = mix(bottomColor, topColor, t);

                // Sun glow
                vec3 sunDir = normalize(vec3(0.4, 0.7, 0.2));
                float sunGlow = pow(max(dot(dir, sunDir), 0.0), 200.0);
                skyColor += sunGlow * sunIntensity * 5.0;

                // Stars at night
                float star = starIntensity * pow(max(dot(dir, normalize(vec3(0.3, 0.6, 0.9))), 0.0), 300.0);
                star += starIntensity * 0.4 * fract(sin(dir.x * 127.1 + dir.y * 311.7 + dir.z * 73.4) * 43758.5453);
                star += starIntensity * 0.3 * fract(sin(dir.x * 83.4 + dir.y * 219.3 + dir.z * 173.1) * 43758.5453);
                skyColor += star * 4.0;

                // Moon
                vec3 moonDir = normalize(vec3(-0.6, 0.5, -0.3));
                float moonGlow = pow(max(dot(dir, moonDir), 0.0), 500.0);
                skyColor += moonGlow * starIntensity * 2.0 * vec3(0.8, 0.9, 1.0);

                gl_FragColor = vec4(skyColor, 1.0);
            }
        `;

        const skyMat = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(0x1b4b8a) },
                bottomColor: { value: new THREE.Color(0x9ec5e8) },
                offset: { value: 0.12 },
                sunIntensity: { value: 0.85 },
                starIntensity: { value: 0.0 },
                time: { value: 0.0 },
            },
            vertexShader: skyVert,
            fragmentShader: skyFrag,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
        });

        this.skySphere = new THREE.Mesh(skyGeo, skyMat);
        // EnhancedWeatherSystem manages the active 2400m dynamic cloud/sun sky dome
        this.skySphere.visible = false;
        this.scene.add(this.skySphere);
    }

    createGround() {
        // High-resolution 1024x1024 motorsport paddock apron with subtle concrete expansion joints & fine aggregate (zero blocky pixels)
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');

        // Smooth dark slate-asphalt base
        const baseGrad = ctx.createLinearGradient(0, 0, 1024, 1024);
        baseGrad.addColorStop(0, '#191d26');
        baseGrad.addColorStop(0.5, '#1c212b');
        baseGrad.addColorStop(1, '#181c25');
        ctx.fillStyle = baseGrad;
        ctx.fillRect(0, 0, 1024, 1024);

        // Subtle paddock concrete expansion grid joints
        ctx.strokeStyle = 'rgba(10, 13, 19, 0.45)';
        ctx.lineWidth = 2;
        for (let g = 0; g < 1024; g += 256) {
            ctx.beginPath();
            ctx.moveTo(g, 0);
            ctx.lineTo(g, 1024);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, g);
            ctx.lineTo(1024, g);
            ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.lineWidth = 1;
        for (let g = 2; g < 1024; g += 256) {
            ctx.beginPath();
            ctx.moveTo(g, 0);
            ctx.lineTo(g, 1024);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, g);
            ctx.lineTo(1024, g);
            ctx.stroke();
        }

        // Ultra-fine low-contrast micro-speckle (1px, subtle alpha so close-up tarmac looks smooth & natural)
        for (let i = 0; i < 18000; i++) {
            const lum = 28 + ((Math.random() * 22) | 0);
            ctx.fillStyle = `rgba(${lum},${lum + 3},${lum + 7},0.16)`;
            ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 1.4, 1.4);
        }

        const groundTex = new THREE.CanvasTexture(canvas);
        groundTex.wrapS = THREE.RepeatWrapping;
        groundTex.wrapT = THREE.RepeatWrapping;
        groundTex.repeat.set(110, 110);
        const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy?.() || 8;
        groundTex.anisotropy = Math.min(16, maxAniso);

        const groundGeo = new THREE.PlaneGeometry(4000, 4000, 32, 32);
        const groundMat = new THREE.MeshStandardMaterial({
            map: groundTex,
            color: 0xffffff,
            roughness: 0.86,
            metalness: 0.06,
            envMapIntensity: 0.45,
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.02;
        ground.receiveShadow = true;
        ground.name = 'ground';
        this.ground = ground;
        this.scene.add(ground);
    }

    createProceduralCar() {
        // Legacy placeholder disabled: CarManager renders the active sculpted 3D drift car
    }

    createTrackEnvironment() {
        // Outer arena perimeter wall + emissive safety chevrons (zero expensive PointLights)
        const barrierGroup = new THREE.Group();
        const barrierGeo = new THREE.BoxGeometry(3.0, 1.1, 14);
        const barrierMat = new THREE.MeshStandardMaterial({
            color: 0x222631,
            roughness: 0.82,
            metalness: 0.25,
        });
        const beaconMatOrange = new THREE.MeshStandardMaterial({
            color: 0xff6b2b,
            emissive: 0xff5500,
            emissiveIntensity: 1.6,
            roughness: 0.3,
        });
        const beaconMatWhite = new THREE.MeshStandardMaterial({
            color: 0xeef4ff,
            emissive: 0x88bbff,
            emissiveIntensity: 0.9,
            roughness: 0.3,
        });
        const stripGeo = new THREE.BoxGeometry(0.35, 0.22, 12.5);

        const barrierCount = 64;
        const trackRadius = 340;
        for (let i = 0; i < barrierCount; i++) {
            const angle = (i / barrierCount) * Math.PI * 2;
            const x = Math.cos(angle) * trackRadius;
            const z = Math.sin(angle) * trackRadius;

            const barrier = new THREE.Mesh(barrierGeo, barrierMat);
            barrier.position.set(x, 0.55, z);
            barrier.rotation.y = -angle;
            barrier.receiveShadow = true;

            const strip = new THREE.Mesh(stripGeo, i % 2 === 0 ? beaconMatOrange : beaconMatWhite);
            strip.position.set(-1.38, 0.3, 0);
            barrier.add(strip);
            barrierGroup.add(barrier);
        }

        // Architectural glass-curtain skyline clusters with open valley vistas to the 360° mountain peaks
        const skylineGroup = new THREE.Group();
        const facadeCanvas = document.createElement('canvas');
        facadeCanvas.width = 128;
        facadeCanvas.height = 256;
        const fctx = facadeCanvas.getContext('2d');
        const glassGrad = fctx.createLinearGradient(0, 0, 0, 256);
        glassGrad.addColorStop(0, '#2a3b54');
        glassGrad.addColorStop(1, '#182232');
        fctx.fillStyle = glassGrad;
        fctx.fillRect(0, 0, 128, 256);

        // Architectural mullions & lit warm/cool curtain-wall window bays
        for (let r = 0; r < 24; r++) {
            fctx.fillStyle = '#0f1724';
            fctx.fillRect(0, r * 10.5, 128, 2.2);
            for (let c = 0; c < 8; c++) {
                const lit = (r * 7 + c * 13) % 11 < 5;
                fctx.fillStyle = lit ? ((r + c) % 4 === 0 ? '#bae6fd' : '#fde68a') : '#24344d';
                fctx.fillRect(4 + c * 15.5, r * 10.5 + 3, 12, 6.2);
            }
        }
        const facadeTex = new THREE.CanvasTexture(facadeCanvas);
        facadeTex.wrapS = THREE.RepeatWrapping;
        facadeTex.wrapT = THREE.RepeatWrapping;

        const skylineMat = new THREE.MeshStandardMaterial({
            map: facadeTex,
            color: 0xdbeafe,
            roughness: 0.42,
            metalness: 0.48,
        });
        const roofBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });

        for (let i = 0; i < 32; i++) {
            // Leave open scenic mountain valley gaps so horizon feels expansive and natural
            if (i % 7 === 2 || i % 7 === 3) {
                continue;
            }
            const angle = (i / 32) * Math.PI * 2;
            const dist = 510 + (i % 4) * 44;
            const h = 28 + ((i * 23) % 66);
            const w = 20 + ((i * 9) % 18);
            const bld = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), skylineMat);
            bld.position.set(Math.cos(angle) * dist, h * 0.5 - 1, Math.sin(angle) * dist);
            bld.rotation.y = -angle;

            // Rooftop crown parapet & aviation beacon
            const crown = new THREE.Mesh(
                new THREE.BoxGeometry(w * 0.72, 2.6, w * 0.72),
                barrierMat
            );
            crown.position.y = h * 0.5 + 1.3;
            bld.add(crown);
            if (h > 62) {
                const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), roofBeaconMat);
                beacon.position.set(0, h * 0.5 + 4.2, 0);
                bld.add(beacon);
            }
            skylineGroup.add(bld);
        }

        this.trackBarriers = barrierGroup;
        this.environmentProps = skylineGroup;
        this.scene.add(barrierGroup);
        this.scene.add(skylineGroup);
    }

    onQualityChange(preset, settings, oldPreset) {
        console.warn(`[Quality] Changed from ${oldPreset} to ${preset}`);
        this.currentQualityPreset = preset;

        // Update renderer pixel ratio
        if (this.renderer) {
            this.renderer.setPixelRatio(settings.pixelRatio);
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        }

        // Update post-processing settings
        if (
            this.eccPostProcessing &&
            settings.postProcessing.eccEnabled &&
            typeof this.eccPostProcessing.updateSettings === 'function'
        ) {
            this.eccPostProcessing.updateSettings(settings.postProcessing);
        }
        if (this.postProcessing && typeof this.postProcessing.setBloom === 'function') {
            this.postProcessing.setBloom(
                settings.postProcessing.bloom.strength,
                settings.postProcessing.bloom.radius,
                settings.postProcessing.bloom.threshold
            );
        }

        // Update particle system max particles
        if (this.particles && typeof this.particles.setMaxParticles === 'function') {
            this.particles.setMaxParticles(settings.particles.maxParticles);
            if (settings.carDetail && settings.carDetail.lodDistances) {
                this.particles.lodDistances = settings.carDetail.lodDistances;
            }
        }

        // Update physics sub-steps
        if (this.physics && this.physics.vehicle) {
            this.physics.vehicle.maxSubSteps = settings.physics.subSteps;
        }

        // Update environment map resolution
        if (this.environment && typeof this.environment.setResolution === 'function') {
            this.environment.setResolution(settings.reflections.envMapResolution);
        }
        if (this.environment && typeof this.environment.setUpdateRate === 'function') {
            this.environment.setUpdateRate(settings.reflections.updateRate);
        }

        // Enable/disable optional effects
        const pp = settings.postProcessing;

        // Lens flare
        if (pp.lensFlare.enabled && !this.lensFlare) {
            this.lensFlare = new LensFlareManager(
                this.renderer,
                this.scene,
                this.camera,
                this.sunLight
            );
        } else if (!pp.lensFlare.enabled && this.lensFlare) {
            this.lensFlare.dispose();
            this.lensFlare = null;
        }

        // Volumetric light
        if (pp.volumetricLight.enabled && !this.volumetricLight) {
            this.volumetricLight = new VolumetricLightManager(
                this.renderer,
                this.scene,
                this.camera,
                this.sunLight,
                {
                    samples: pp.volumetricLight.samples,
                }
            );
        } else if (!pp.volumetricLight.enabled && this.volumetricLight) {
            this.volumetricLight.dispose();
            this.volumetricLight = null;
        }

        // Rain on lens
        if (pp.rainOnLens.enabled && !this.rainOnLens) {
            this.rainOnLens = new RainOnLensManager(this.scene, this.camera);
        } else if (!pp.rainOnLens.enabled && this.rainOnLens) {
            this.rainOnLens.dispose();
            this.rainOnLens = null;
        }

        // Auto exposure
        if (pp.autoExposure.enabled && !this.autoExposure) {
            this.autoExposure = new AutoExposureManager(this.renderer, this.scene, this.camera);
        } else if (!pp.autoExposure.enabled && this.autoExposure) {
            this.autoExposure.dispose();
            this.autoExposure = null;
        }

        // SSR
        if (pp.ssr.enabled && !this.ssr) {
            this.ssr = new SSRManager(this.renderer, this.scene, this.camera, {
                samples: pp.ssr.samples,
                thickness: pp.ssr.thickness,
            });
        } else if (!pp.ssr.enabled && this.ssr) {
            this.ssr.dispose();
            this.ssr = null;
        }

        // Recreate shadows if shadow map size changed
        this.recreateShadows(settings.shadowMapSize);
    }

    recreateShadows(shadowMapSize) {
        if (!this.sunLight) {
            return;
        }

        // Update sun shadow
        this.sunLight.shadow.mapSize.width = shadowMapSize.sun;
        this.sunLight.shadow.mapSize.height = shadowMapSize.sun;
        if (this.sunLight.shadow.map) {
            this.sunLight.shadow.map.dispose();
            this.sunLight.shadow.map = null; // Will be recreated on next render
        }

        // Update track light shadows
        this.trackLights.forEach(({ light }) => {
            light.shadow.mapSize.width = shadowMapSize.track;
            light.shadow.mapSize.height = shadowMapSize.track;
            if (light.shadow.map) {
                light.shadow.map.dispose();
                light.shadow.map = null;
            }
        });
    }

    updateSkybox(delta) {
        if (!this.skySphere) {
            return;
        }

        const timeOfDay = this.weather.getTimeOfDay();
        const skyMat = this.skySphere.material;

        let topColor, bottomColor, sunIntensity, starIntensity, offset;
        switch (timeOfDay) {
            case 'day':
                topColor = new THREE.Color(0x446688);
                bottomColor = new THREE.Color(0x1a2a4a);
                sunIntensity = 1.0;
                starIntensity = 0.0;
                offset = 0.15;
                break;
            case 'sunset':
                topColor = new THREE.Color(0xff6644);
                bottomColor = new THREE.Color(0x2a1a1a);
                sunIntensity = 0.5;
                starIntensity = 0.3;
                offset = 0.4;
                break;
            case 'night':
                topColor = new THREE.Color(0x05050a);
                bottomColor = new THREE.Color(0x010103);
                sunIntensity = 0.02;
                starIntensity = 1.0;
                offset = 0.0;
                break;
            case 'dawn':
            default:
                topColor = new THREE.Color(0xffaa66);
                bottomColor = new THREE.Color(0x1a2a4a);
                sunIntensity = 0.35;
                starIntensity = 0.5;
                offset = 0.25;
                break;
        }

        skyMat.uniforms['topColor'].value.lerp(topColor, delta * 0.5);
        skyMat.uniforms['bottomColor'].value.lerp(bottomColor, delta * 0.5);
        skyMat.uniforms['sunIntensity'].value = sunIntensity;
        skyMat.uniforms['starIntensity'].value = starIntensity;
        skyMat.uniforms['offset'].value = offset;
        skyMat.uniforms['time'].value = this.envTime;
    }

    updateTrackLights() {
        const timeOfDay = this.weather.getTimeOfDay();
        const isNight = timeOfDay === 'night' || timeOfDay === 'sunset';
        const intensity = isNight ? 4.0 : 0.15;

        this.trackLights.forEach(({ light }) => {
            light.intensity = intensity;
        });

        // Update environment prop lights
        this.environmentProps.traverse(child => {
            if (child.isPointLight) {
                child.intensity = isNight ? 1.0 : 0.05;
            }
        });
    }

    updateCarLights(vehicle) {
        if (!vehicle) {
            return;
        }
        const pos = vehicle.position;
        const quat = vehicle.quaternion;
        if (!pos || !quat) {
            return;
        }

        // Keep sun shadow frustum centered on the player vehicle for crisp under-car & wheel shadows
        if (this.sunLight && this.sunLightOffset) {
            // Use smaller snap increment (0.1m) instead of 1m to prevent visible jumping
            const snapX = THREE.MathUtils.lerp(this._lastSunShadowPos?.x ?? pos.x, pos.x, 0.1);
            const snapZ = THREE.MathUtils.lerp(this._lastSunShadowPos?.z ?? pos.z, pos.z, 0.1);
            this._lastSunShadowPos = { x: snapX, z: snapZ };
            this.sunLight.target.position.set(snapX, 0, snapZ);
            this.sunLight.position.set(
                snapX + this.sunLightOffset.x,
                this.sunLightOffset.y,
                snapZ + this.sunLightOffset.z
            );
            this.sunLight.target.updateMatrixWorld();
        }

        const timeOfDay = this.weather ? this.weather.getTimeOfDay() : 'day';
        const isDark = timeOfDay === 'night' || timeOfDay === 'sunset' || timeOfDay === 'dawn';

        if (this.carBeamLight) {
            const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
            this.carBeamLight.intensity = isDark ? 4.5 : 0.0;
            this.carBeamLight.position
                .copy(pos)
                .addScaledVector(forward, 2.2)
                .setY(pos.y + 0.55);
            this.carBeamLight.target.position.copy(pos).addScaledVector(forward, 28).setY(0.1);
            this.carBeamLight.target.updateMatrixWorld();
        }
    }

    /**
     * Update all world/environment systems (weather, lights, effects, etc.)
     * Called once per frame from the main game loop in main.js
     * This replaces the old animate() loop - now called from main.js single game loop
     */
    updateWorld(delta) {
        if (!this.running) {
            return;
        }

        // Update quality manager for auto-scaling
        if (this.qualityManager) {
            this.qualityManager.update(delta);
        }

        // Always update weather (day/night cycle, rain, puddles, spray, aquaplaning)
        this.envTime += delta;
        const vehicle = this.physics?.getVehicle();
        this.weather.update(delta, this.camera, vehicle);

        // Update track lights based on time of day (EnhancedWeatherSystem handles sky/lighting)
        this.updateTrackLights();

        // Update car lights
        if (vehicle) {
            this.updateCarLights(vehicle);
        }

        // Update environment map for reflections
        if (this.environment) {
            this.environment.update(this.envTime, this.weather.getTimeOfDay());
        }

        // Update sun mesh position
        if (this.sunMesh && this.sunLight) {
            this.sunMesh.position.copy(this.sunLight.position);
        }

        // Update lens flare
        if (this.lensFlare) {
            this.lensFlare.update(delta);
        }

        // Update volumetric lights
        if (this.volumetricLight) {
            this.volumetricLight.update(delta);
        }

        // Update rain on lens
        if (this.rainOnLens) {
            this.rainOnLens.update(delta, this.weather.getWetness());
        }

        // Update snow
        if (this.snow) {
            this.snow.update(delta);
        }

        // Update trackside environment
        if (this.trackside) {
            this.trackside.update(delta);
        }

        // Update puddles
        if (this.puddles) {
            this.puddles.update(delta);
        }

        // Track evolution is updated in main.js with opponent vehicles

        // Update tire deformation visualizer
        if (this.tireDeformationManager) {
            const vehicle = this.physics.getVehicle();
            if (vehicle) {
                this.tireDeformationManager.vehicle = vehicle;
            }
            this.tireDeformationManager.update(delta);

            // Update tire deformation visualizer camera/light/time
            if (this.tireDeformationManager) {
                this.tireDeformationManager.setCamera(this.camera);
                const lightDir =
                    (this.sunLight && this.sunLight.direction) || new THREE.Vector3(0, 0, -1);
                this.tireDeformationManager.setLightDirection(lightDir);
                this.tireDeformationManager.setTime(this.clock.getElapsedTime());
            }
        }

        // Update clouds
        if (this.clouds) {
            this.clouds.update(delta);
        }

        // Update auto exposure
        if (this.autoExposure) {
            this.autoExposure.update(delta);
        }

        // Update SSR
        if (this.ssr) {
            this.ssr.update(delta);
        }

        // Update particle system camera for LOD
        if (this.particles) {
            this.particles.setCamera(this.camera);
        }

        // Update GPU smoke system
        if (this.gpuSmoke) {
            this.gpuSmoke.update(delta);
        }

        // Handle camera transitions
        if (this.cameraTransition) {
            this.updateCameraTransition(delta);
        }
    }

    update(delta) {
        const vehicle = this.physics.getVehicle();
        if (!vehicle || !vehicle.position || !vehicle.velocity) {
            return;
        }
        // Increment damage determinism frame counter
        if (this.damageSystem) {
            this.damageSystem._frameCount = (this.damageSystem._frameCount || 0) + 1;
        }

        const rearWheels = ['rl', 'rr'];

        // Update drift analytics
        this.updateDriftAnalytics(vehicle, delta);

        // Audio - Granular engine synthesis
        this.audio.setVehicle(vehicle);
        this.audio.update(delta);

        // Advanced Telemetry HUD (only when visible)
        if (this.advancedTelemetry && this.advancedTelemetry.options?.visible) {
            this.advancedTelemetry.update(vehicle, delta);
            this.advancedTelemetry.recordFrameTime(delta * 1000);
        }

        // Particles - billowing tire smoke when drifting or lighting up rear tires
        const speedKmhNow = vehicle.getSpeedKmh();
        const driftDeg = Math.abs(vehicle.getDriftAngle());
        const rearSpinSlip = Math.max(
            Math.abs(vehicle.wheels?.rl?.slipRatio || 0),
            Math.abs(vehicle.wheels?.rr?.slipRatio || 0)
        );
        if (
            (vehicle?.isDrifting && speedKmhNow > 18) ||
            (driftDeg > 10 && speedKmhNow > 22) ||
            (rearSpinSlip > 0.35 && (vehicle.throttle || 0) > 0.45)
        ) {
            rearWheels.forEach(key => {
                const wheel = vehicle.wheels[key];
                if (wheel && wheel.contact) {
                    if (
                        !vehicle.wheelPositions?.[key] ||
                        !vehicle.quaternion ||
                        !vehicle.position
                    ) {
                        return;
                    }

                    const wheelPos = vehicle.wheelPositions[key]
                        .clone()
                        .applyQuaternion(vehicle.quaternion)
                        .add(vehicle.position);
                    wheelPos.y = Math.max(0.08, wheelPos.y - 0.22);

                    const wheelVel = vehicle.velocity
                        .clone()
                        .add(
                            new THREE.Vector3().crossVectors(
                                vehicle.angularVelocity,
                                vehicle.wheelPositions[key]
                                    .clone()
                                    .applyQuaternion(vehicle.quaternion)
                            )
                        );

                    const intensity = Math.min(
                        2.5,
                        Math.max(
                            Math.abs(wheel.slipAngle) * 1.8,
                            Math.abs(wheel.slipRatio) * 1.3,
                            driftDeg / 28
                        )
                    );
                    const temps = vehicle.getTireTemperatures?.() || { rl: 90, rr: 90 };
                    const tireTemp = key === 'rl' ? temps.rl : temps.rr;

                    const compoundData = this.physics.getTireCompoundData?.();
                    const compoundId = compoundData ? compoundData.id : 'medium';

                    if (this.gpuSmoke) {
                        this.gpuSmoke.spawnContactPatchSmoke(
                            wheelPos,
                            wheelVel,
                            wheel.slipAngle,
                            wheel.slipRatio,
                            intensity,
                            tireTemp,
                            compoundId
                        );
                    }
                    // Also layer soft volumetric CPU smoke puffs right at the rear contact patch
                    this.particles.spawnTireSmokeContactPatch(
                        wheelPos,
                        wheelVel,
                        wheel.slipAngle,
                        wheel.slipRatio,
                        intensity,
                        tireTemp,
                        compoundId
                    );
                }
            });
        }

        // Donut/burnout detection - spinning rear wheels while stationary or low speed
        let avgRearSpin = 0;
        rearWheels.forEach(key => {
            const wheel = vehicle.wheels[key];
            if (wheel) {
                avgRearSpin += Math.abs(wheel.spin);
            }
        });
        avgRearSpin /= 2;

        const speedKmh = vehicle.getSpeedKmh();
        const isDonut = speedKmh < 15 && avgRearSpin > 50 && vehicle.throttle > 0.5;
        if (isDonut) {
            if (!vehicle.position) {
                return;
            }
            const rearPos = vehicle.position.clone();
            const compoundData = this.physics.getTireCompoundData?.();
            const compoundId = compoundData ? compoundData.id : 'medium';
            this.particles.spawnDonutSmoke(rearPos, vehicle.throttle, compoundId);
        }

        // Surface dust on loose surfaces (gravel, dirt, sand, grass)
        rearWheels.forEach(key => {
            const wheel = vehicle.wheels[key];
            if (wheel && wheel.contact) {
                if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) {
                    return;
                }

                const wheelPos = vehicle.wheelPositions[key]
                    .clone()
                    .applyQuaternion(vehicle.quaternion)
                    .add(vehicle.position);

                const surfaceProps = this.physics.getSurfaceProperties(wheelPos.x, wheelPos.z);
                const dustMult = surfaceProps.dustMultiplier || 0;

                // Spawn dust if surface produces dust and wheel is slipping
                if (
                    dustMult > 0.5 &&
                    (Math.abs(wheel.slipAngle) > 0.1 || Math.abs(wheel.slipRatio) > 0.15)
                ) {
                    const intensity = Math.max(
                        Math.abs(wheel.slipAngle),
                        Math.abs(wheel.slipRatio)
                    );
                    const dustVel = new THREE.Vector3(
                        -vehicle.velocity.x * 0.2 + (Math.random() - 0.5) * 2,
                        0.5 + Math.random() * 1.5,
                        -vehicle.velocity.z * 0.2 + (Math.random() - 0.5) * 2
                    );
                    this.particles.spawnSurfaceDust(wheelPos, dustVel, surfaceProps, intensity);
                }
            }
        });

        // Exhaust particles - continuous streams with RPM variation
        if (vehicle && vehicle.throttle > 0.3) {
            const exhaustPos = new THREE.Vector3(
                vehicle.position.x + (Math.random() - 0.5) * 0.4,
                0.25,
                vehicle.position.z - 2.2
            );
            const exhaustVel = new THREE.Vector3(
                (Math.random() - 0.5) * 0.4,
                0.8 + (vehicle.engineRPM || 0) / 8000, // Higher speed at higher RPM
                -(vehicle.velocity?.z || 0) * 0.4 + 2.5
            );
            this.particles.spawnExhaust(
                exhaustPos,
                exhaustVel,
                vehicle.throttle,
                vehicle.engineRPM || 0,
                vehicle.specs?.hasTurbo || false
            );
        }

        // Speed line particles at high speed
        if (vehicle.getSpeedKmh() > 120) {
            this.particles.spawnSpeedLines(
                vehicle.position,
                vehicle.velocity,
                vehicle.getSpeedKmh()
            );
        }

        // Rubber buildup on racing line - visual darkening over laps
        this.updateRacingLineRubberBuildup(vehicle, delta);

        // Update drift trail visual
        this.updateDriftTrail(vehicle, delta);

        // Update particles
        this.particles.update(delta);

        // Collision damage detection
        this.updateCollisionDamage(delta);

        // Update photo mode
        if (this.photo && this.photo.isActive()) {
            this.photo.update(delta);
        }

        // Update ghosts
        if (this.ghosts) {
            this.ghosts.update(delta);
        }

        // Update performance manager
        if (this.performance) {
            this.performance.update(delta);
        }

        // Update rubber marks
        this.updateRubberMarks();

        // Telemetry recording
        if (this.telemetry.isRecording() && vehicle) {
            const input = {
                throttle: vehicle.throttle,
                brake: vehicle.brake,
                handbrake: vehicle.handbrake,
                steering: vehicle.steeringAngle,
            };
            this.telemetry.recordFrame(vehicle, input, delta);
        }
    }

    updateDriftAnalytics(vehicle, delta) {
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const speed = vehicle.getSpeedKmh();

        if (driftAngle > this.driftAnalytics.maxDriftAngle) {
            this.driftAnalytics.maxDriftAngle = driftAngle;
        }
        if (speed > this.driftAnalytics.maxSpeed) {
            this.driftAnalytics.maxSpeed = speed;
        }

        if (driftAngle > 15 && speed > 30) {
            this.driftAnalytics.totalDriftDistance += speed * delta * 0.001;
            if (this.driftAnalytics.lastDriftStart === 0) {
                this.driftAnalytics.lastDriftStart = this.envTime || performance.now();
            }
            this.driftAnalytics.driftDuration =
                (this.envTime || performance.now()) - this.driftAnalytics.lastDriftStart;

            // Accumulate drift score points continuously while drifting
            this.addDriftPoints(driftAngle, speed, delta);
        } else {
            this.driftAnalytics.lastDriftStart = 0;
        }
    }

    updateCollisionDamage(_delta) {
        const vehicle = this.physics.getVehicle();
        if (!vehicle || !this.damageSystem) {
            return;
        }
        if (!vehicle.position || !vehicle.velocity) {
            return;
        }

        const speed = vehicle.getSpeedKmh();
        const pos = vehicle.position;

        // Soft rubber clipping cones: knock cone + emit scuff sparks without wrecking structural chassis
        this.physics.coneBodies.forEach(cone => {
            const dist = pos.distanceTo(cone.position);
            if (dist < 2.0 && speed > 10) {
                // Properly remove cone from physics rather than using magic number position
                const idx = this.physics.coneBodies.indexOf(cone);
                if (idx > -1) {
                    if (!cone.userData) {
                        cone.userData = {};
                    }
                    cone.userData.markedForRemoval = true;
                    this.physics.coneBodies.splice(idx, 1);
                }
                this.particles.spawnSparks(pos.clone().setY(0.18), new THREE.Vector3(0, 1, 0), 3);
            }
        });

        // Remove marked cones
        this.physics.coneBodies = this.physics.coneBodies.filter(
            c => !c.userData?.markedForRemoval
        );

        // Barrier/wall collisions matched to 340m arena wall (with 450ms cooldown to prevent multi-frame spike)
        const trackRadius = 336;
        const distFromCenter = Math.sqrt(pos.x * pos.x + pos.z * pos.z);
        if (distFromCenter > trackRadius - 10 && speed > 15) {
            const now = performance.now();
            const impactNormal = new THREE.Vector3(pos.x, 0, pos.z).normalize();
            if (!this._lastBarrierHitTime || now - this._lastBarrierHitTime > 450) {
                this._lastBarrierHitTime = now;
                const impactPoint = pos.clone().addScaledVector(impactNormal, 2.2);
                this.damageSystem.applyCollisionDamage(
                    speed * 0.45,
                    impactPoint,
                    impactNormal,
                    null
                );
            }
            // Bounce off barrier
            const reflect = vehicle.velocity.clone().reflect(impactNormal);
            vehicle.velocity.copy(reflect.multiplyScalar(0.4));
        }
    }

    initShowroomOrbitControls() {
        let lastX = 0;
        let lastY = 0;

        if (typeof document === 'undefined') {
            return;
        }
        const stage = document.getElementById('menu-car-preview');
        if (!stage) {
            return;
        }

        // Store handlers for cleanup
        this._showroomHandlers = {
            onPointerDown: e => {
                if (!this.showroomOrbitActive) {
                    return;
                }
                if (e.target && e.target.closest && e.target.closest('.showroom-car-specs')) {
                    return;
                }
                this._showroomDragging = true;
                this._showroomLastInteract = performance.now();
                lastX = e.clientX;
                lastY = e.clientY;
                stage.classList.add('is-dragging');
                try {
                    stage.setPointerCapture(e.pointerId);
                } catch (_) {}
            },
            onPointerMove: e => {
                if (!this._showroomDragging || !this.showroomOrbitActive) {
                    return;
                }
                const dx = e.clientX - lastX;
                const dy = e.clientY - lastY;
                lastX = e.clientX;
                lastY = e.clientY;
                this._showroomAngle = (this._showroomAngle || 0) - dx * 0.0075;
                this._showroomPitch = THREE.MathUtils.clamp(
                    (this._showroomPitch || 0.28) + dy * 0.0045,
                    0.08,
                    0.65
                );
                this._showroomLastInteract = performance.now();
            },
            onPointerUp: e => {
                if (!this._showroomDragging) {
                    return;
                }
                this._showroomDragging = false;
                this._showroomLastInteract = performance.now();
                stage.classList.remove('is-dragging');
                try {
                    stage.releasePointerCapture(e.pointerId);
                } catch (_) {}
            },
            onWheel: e => {
                if (!this.showroomOrbitActive) {
                    return;
                }
                e.preventDefault();
                this._showroomZoom = THREE.MathUtils.clamp(
                    (this._showroomZoom || 6.8) + e.deltaY * 0.004,
                    4.4,
                    10.5
                );
                this._showroomLastInteract = performance.now();
            },
            onPointerLeave: e => {
                if (this._showroomDragging) {
                    this._showroomDragging = false;
                    stage.classList.remove('is-dragging');
                }
            },
            onPointerOut: e => {
                if (this._showroomDragging) {
                    this._showroomDragging = false;
                    stage.classList.remove('is-dragging');
                }
            },
        };

        stage.addEventListener('pointerdown', this._showroomHandlers.onPointerDown);
        stage.addEventListener('pointermove', this._showroomHandlers.onPointerMove);
        stage.addEventListener('pointerup', this._showroomHandlers.onPointerUp);
        stage.addEventListener('pointercancel', this._showroomHandlers.onPointerUp);
        // Also add pointerleave/pointerout to ensure dragging state is reset
        // even if pointer leaves the stage element
        stage.addEventListener('pointerleave', this._showroomHandlers.onPointerLeave);
        stage.addEventListener('pointerout', this._showroomHandlers.onPointerOut);
        stage.addEventListener('wheel', this._showroomHandlers.onWheel, { passive: false });
    }

    destroyShowroomOrbitControls() {
        const stage = document.getElementById('menu-car-preview');
        if (!stage || !this._showroomHandlers) {
            return;
        }
        stage.removeEventListener('pointerdown', this._showroomHandlers.onPointerDown);
        stage.removeEventListener('pointermove', this._showroomHandlers.onPointerMove);
        stage.removeEventListener('pointerup', this._showroomHandlers.onPointerUp);
        stage.removeEventListener('pointercancel', this._showroomHandlers.onPointerUp);
        stage.removeEventListener('wheel', this._showroomHandlers.onWheel);
        stage.removeEventListener('pointerleave', this._showroomHandlers.onPointerLeave);
        stage.removeEventListener('pointerout', this._showroomHandlers.onPointerOut);
        this._showroomHandlers = null;
    }

    setShowroomOrbitActive(active) {
        if (active && !this.showroomOrbitActive) {
            this.showroomOrbitActive = true;
            this.initShowroomOrbitControls();
        } else if (!active && this.showroomOrbitActive) {
            this.showroomOrbitActive = false;
            this.destroyShowroomOrbitControls();
            this._wasInShowroom = false;
        }
    }

    updateCamera(delta) {
        const vehicle = this.physics.getVehicle();
        if (!vehicle || !vehicle.position || !vehicle.quaternion) {
            return;
        }

        // Showroom orbit camera when Garage / Menu overlay is open
        if (this.showroomOrbitActive) {
            const forward = new THREE.Vector3(0, 0, 1)
                .applyQuaternion(vehicle.quaternion)
                .normalize();
            const baseYaw = Math.atan2(forward.x, forward.z);
            if (!this._wasInShowroom) {
                this._showroomAngle = baseYaw + 0.68; // Start at dramatic 3/4 front-quarter angle
                this._showroomPitch = 0.28;
                this._showroomZoom = 6.8;
                this._wasInShowroom = true;
            } else if (
                !this._showroomDragging &&
                performance.now() - (this._showroomLastInteract || 0) > 2400
            ) {
                this._showroomAngle += delta * 0.32;
            }
            const radius = this._showroomZoom || 6.8;
            const pitch = this._showroomPitch || 0.28;
            const horizR = Math.cos(pitch) * radius;
            const camY = Math.max(0.65, Math.sin(pitch) * radius + 0.15);
            const targetPos = new THREE.Vector3(
                vehicle.position.x + Math.sin(this._showroomAngle) * horizR,
                vehicle.position.y + camY,
                vehicle.position.z + Math.cos(this._showroomAngle) * horizR
            );
            this.camera.position.lerp(
                targetPos,
                Math.min(1, delta * (this._showroomDragging ? 18 : 9))
            );
            this.camera.lookAt(vehicle.position.x, vehicle.position.y + 0.42, vehicle.position.z);
            this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 46, Math.min(1, delta * 7));
            this.camera.updateProjectionMatrix();
            return;
        }
        this._wasInShowroom = false;

        const pos = vehicle.position;
        const quat = vehicle.quaternion;

        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();
        const up = new THREE.Vector3(0, 1, 0);
        const right = new THREE.Vector3().crossVectors(up, forward).normalize();

        const speedKmh = vehicle.getSpeedKmh();
        const velLen = vehicle.velocity ? vehicle.velocity.length() : 0;

        // Velocity-aligned travel direction so during a 45° slide the chase cam swings around
        // to show the side profile, counter-steered front wheels, and rear tire smoke plumes
        const travelDir = forward.clone();
        if (velLen > 2.5) {
            const velHoriz = new THREE.Vector3(vehicle.velocity.x, 0, vehicle.velocity.z);
            if (velHoriz.lengthSq() > 0.5) {
                velHoriz.normalize();
                // Blend 68% toward velocity vector when moving forward/drifting
                if (velHoriz.dot(forward) > -0.35) {
                    travelDir.lerp(velHoriz, Math.min(0.72, (velLen - 2.5) * 0.08)).normalize();
                }
            }
        }

        if (!this._smoothCamDir) {
            this._smoothCamDir = forward.clone();
        }
        const dirStiffness = 1 - Math.exp(-delta * 6.5);
        this._smoothCamDir.lerp(travelDir, dirStiffness).normalize();

        const cameraPresets = CAMERA_PRESETS;

        const modeIdx = this.cameraMode % Object.keys(cameraPresets).length;
        const preset = cameraPresets[modeIdx] || cameraPresets[0];

        let targetPos;
        let targetLook;

        // Special handling for new drift-focused camera modes
        // vehicle is already declared at line 1512
        const driftAngleRad = vehicle ? vehicle.driftAngle : 0;
        const driftAngleDeg = THREE.MathUtils.radToDeg(Math.abs(driftAngleRad));
        const isDrifting = vehicle && vehicle.isDrifting;

        // Drift Angle Lock (mode 6): Camera locks to drift angle vector, shows side profile
        if (preset.lockToDriftVector && vehicle && isDrifting && driftAngleDeg > 8) {
            // Build a yaw-only quaternion and rotate the forward vector (0,0,1) into world space
            const driftYaw = vehicle.euler.y + driftAngleRad;
            const driftQuat = new THREE.Quaternion().setFromAxisAngle(
                new THREE.Vector3(0, 1, 0),
                driftYaw
            );
            const driftDir = new THREE.Vector3(0, 0, 1).applyQuaternion(driftQuat);
            if (driftDir.lengthSq() < 1e-6) {
                driftDir.set(0, 0, 1);
            }
            driftDir.normalize();
            const right = new THREE.Vector3().crossVectors(up, driftDir).normalize();

            targetPos = pos
                .clone()
                .addScaledVector(driftDir, -preset.dist)
                .addScaledVector(up, preset.height)
                .addScaledVector(right, 1.5); // Offset to see side

            targetLook = pos
                .clone()
                .addScaledVector(driftDir, 10)
                .addScaledVector(up, preset.lookHeight);

            if (!this._camInitialized) {
                this.camera.position.copy(targetPos);
                this._camInitialized = true;
            } else {
                const posLerp = 1 - Math.exp(-delta * 8.0);
                this.camera.position.lerp(targetPos, posLerp);
            }
        }
        // Tandem Chase (mode 7): Offset to see both cars in tandem
        else if (
            preset.tandemOffset &&
            this.driftGame?.tandemLead?.enabled &&
            this.driftGame.tandemLead.position
        ) {
            const leadPos = this.driftGame.tandemLead.position;
            const midPoint = new THREE.Vector3().addVectors(pos, leadPos).multiplyScalar(0.5);

            targetPos = midPoint
                .clone()
                .addScaledVector(this._smoothCamDir, -(preset.dist + preset.tandemOffset))
                .addScaledVector(up, preset.height);

            targetLook = midPoint
                .clone()
                .addScaledVector(this._smoothCamDir, preset.lookAhead)
                .addScaledVector(up, preset.lookHeight);

            if (!this._camInitialized) {
                this.camera.position.copy(targetPos);
                this._camInitialized = true;
            } else {
                const posLerp = 1 - Math.exp(-delta * 6.0);
                this.camera.position.lerp(targetPos, posLerp);
            }
        }
        // Helicopter/Broadcast (mode 9): Auto-tracks lead car in multi-car scenarios
        else if (preset.autoTrackLead && this.driftGame?.ai?.opponents?.length > 0) {
            let targetVehicle = vehicle;
            // Find the car ahead on track
            if (this.driftGame.ai.opponents.length > 0) {
                const opponent = this.driftGame.ai.opponents[0];
                if (opponent.position && opponent.position.distanceTo(pos) < 50) {
                    targetVehicle = opponent;
                }
            }

            const targetPosVec = targetVehicle.position || pos;
            targetPos = targetPosVec
                .clone()
                .addScaledVector(this._smoothCamDir, -preset.dist)
                .addScaledVector(up, preset.height);

            targetLook = targetPosVec
                .clone()
                .addScaledVector(this._smoothCamDir, preset.lookAhead)
                .addScaledVector(up, preset.lookHeight);

            if (!this._camInitialized) {
                this.camera.position.copy(targetPos);
                this._camInitialized = true;
            } else {
                const posLerp = 1 - Math.exp(-delta * 4.0); // Smooth helicopter movement
                this.camera.position.lerp(targetPos, posLerp);
            }
        }
        // Standard cameras (including Tire Cam with localOffset)
        else if (preset.localOffset) {
            const worldOffset = preset.localOffset.clone().applyQuaternion(quat);
            targetPos = pos.clone().add(worldOffset);
            targetLook = pos
                .clone()
                .addScaledVector(forward, preset.lookAhead)
                .addScaledVector(up, preset.lookHeight);
            this.camera.position.copy(targetPos);
        } else {
            // Dynamic distance stretch under boost/throttle
            const speedStretch = Math.min(1.4, (speedKmh / 140) * 1.1);
            targetPos = pos
                .clone()
                .addScaledVector(this._smoothCamDir, -(preset.dist + speedStretch))
                .addScaledVector(up, preset.height);

            // Subtle lateral framing into the drift apex
            const driftRad = THREE.MathUtils.degToRad(vehicle.getDriftAngle());
            const driftSwing = THREE.MathUtils.clamp(driftRad, -0.85, 0.85);
            targetLook = pos
                .clone()
                .addScaledVector(this._smoothCamDir, preset.lookAhead)
                .addScaledVector(right, driftSwing * 1.1)
                .addScaledVector(up, preset.lookHeight);

            if (!this._camInitialized) {
                this.camera.position.copy(targetPos);
                this._camInitialized = true;
            } else {
                const posLerp = 1 - Math.exp(-delta * 11.0);
                this.camera.position.lerp(targetPos, posLerp);
            }
        }

        this.camera.lookAt(targetLook);

        // Subtle high-frequency road/drift vibration without disorienting random teleports
        this.updateCameraShake(delta, vehicle);

        // Speed + drift FOV kick - use consolidated calculateTargetFOV method
        const targetFov = this.calculateTargetFOV(vehicle, preset);
        this.camera.fov = THREE.MathUtils.lerp(
            this.camera.fov,
            targetFov,
            1 - Math.exp(-delta * 5)
        );
        this.camera.updateProjectionMatrix();

        this.updateCameraEffects(delta, vehicle);
    }

    updateCameraShake(delta, vehicle) {
        const driftAngle = Math.abs(vehicle.driftAngle || 0);
        const speed = vehicle.getSpeedKmh();

        // Base shake from drifting
        let shakeIntensity = 0;
        if (driftAngle > 0.25) {
            shakeIntensity += driftAngle * 0.08;
        }

        // High speed vibration
        if (speed > 150) {
            shakeIntensity += (speed - 150) / 1000;
        }

        // Surface vibration (rough roads, rumble strips)
        const surfaceRoughness = this.getSurfaceRoughness(vehicle);
        shakeIntensity += surfaceRoughness * 0.05;

        // Impact shake (from collisions)
        if (this.lastImpactTime && performance.now() - this.lastImpactTime < 500) {
            const impactAge = (performance.now() - this.lastImpactTime) / 500;
            shakeIntensity += (1 - impactAge) * this.lastImpactForce * 0.1;
        }

        shakeIntensity = Math.min(shakeIntensity, 0.5);

        if (shakeIntensity > 0.01) {
            const shakeX = (Math.random() - 0.5) * shakeIntensity;
            const shakeY = (Math.random() - 0.5) * shakeIntensity * 0.7;
            const shakeZ = (Math.random() - 0.5) * shakeIntensity * 0.3;

            this.camera.position.x += shakeX;
            this.camera.position.y += shakeY;
            this.camera.position.z += shakeZ;

            // Rotational shake
            const rotX = (Math.random() - 0.5) * shakeIntensity * 0.02;
            const rotY = (Math.random() - 0.5) * shakeIntensity * 0.02;
            this.camera.rotateX(rotX);
            this.camera.rotateY(rotY);
        }
    }

    getSurfaceRoughness(vehicle) {
        if (!vehicle.wheels || !this.physics || !vehicle.wheelPositions) {
            return 0;
        }
        let maxRoughness = 0;
        Object.entries(vehicle.wheels).forEach(([key, wheel]) => {
            if (wheel.contact && this.physics.getSurfaceProperties) {
                const wheelPos = vehicle.wheelPositions[key];
                if (wheelPos) {
                    const worldPos = wheelPos
                        .clone()
                        .applyQuaternion(vehicle.quaternion)
                        .add(vehicle.position);
                    const surfaceProps = this.physics.getSurfaceProperties(worldPos.x, worldPos.z);
                    if (surfaceProps && surfaceProps.roughness !== undefined) {
                        maxRoughness = Math.max(maxRoughness, surfaceProps.roughness);
                    }
                }
            }
        });
        return maxRoughness;
    }

    calculateTargetFOV(vehicle, preset) {
        const speed = vehicle.getSpeedKmh();
        const driftAngle = Math.abs(vehicle.driftAngle || 0);

        let baseFov = preset.baseFov || 65;

        // Speed-based FOV
        baseFov += Math.min(speed / 180, 20);

        // Drift-based FOV (wider when drifting for better peripheral vision)
        if (driftAngle > 0.3) {
            baseFov += Math.min(driftAngle * 10, 15);
        }

        // Preset-specific adjustments
        if (preset.name === 'Cockpit') {
            baseFov -= 5;
        }
        if (preset.name === 'Bumper') {
            baseFov += 10;
        }
        if (preset.name === 'Helicopter') {
            baseFov -= 10;
        }

        return THREE.MathUtils.clamp(baseFov, 45, 110);
    }

    updateCameraEffects(_delta, vehicle) {
        // Chromatic aberration intensity based on speed
        if (this.eccPostProcessing && this.eccPostProcessing.uniforms) {
            const speed = vehicle.getSpeedKmh();
            const chromaticIntensity = Math.min(speed / 400, 0.01);
            if (this.eccPostProcessing.uniforms.chromaticAberration) {
                this.eccPostProcessing.uniforms.chromaticAberration.value = chromaticIntensity;
            }
        }

        // Vignette intensity when drifting
        if (this.eccPostProcessing && this.eccPostProcessing.uniforms) {
            const driftAngle = Math.abs(vehicle.driftAngle || 0);
            const vignetteIntensity = driftAngle > 0.3 ? Math.min(driftAngle * 0.3, 0.5) : 0.15;
            if (this.eccPostProcessing.uniforms.vignette) {
                this.eccPostProcessing.uniforms.vignette.value = vignetteIntensity;
            }
        }
    }

    // Camera transition system
    setCameraMode(mode, duration = 1.0) {
        if (mode === this.cameraMode) {
            return;
        }

        this.cameraTransition = {
            from: this.cameraMode,
            to: mode,
            startTime: performance.now(),
            duration: duration * 1000,
            fromPos: this.camera.position.clone(),
            fromTarget: new THREE.Vector3()
                .copy(this.camera.getWorldDirection(new THREE.Vector3()))
                .add(this.camera.position),
            fromFov: this.camera.fov,
        };
        this.cameraMode = mode;
    }

    // Replay camera system
    getReplayCameraState() {
        const vehicle = this.physics.getVehicle();
        if (!vehicle) {
            return null;
        }

        const chassis = vehicle.chassisBody;
        if (!chassis) {
            return null;
        }

        const pos = new THREE.Vector3().copy(chassis.position);
        const quat = new THREE.Quaternion().copy(chassis.quaternion);

        return {
            position: this.camera.position.clone(),
            target: new THREE.Vector3()
                .copy(this.camera.getWorldDirection(new THREE.Vector3()))
                .add(this.camera.position),
            fov: this.camera.fov,
            vehiclePosition: pos.clone(),
            vehicleRotation: quat.clone(),
            vehicleSpeed: vehicle.getSpeedKmh(),
            vehicleDriftAngle: vehicle.driftAngle,
            timestamp: performance.now(),
        };
    }

    applyReplayCameraState(state) {
        if (!state) {
            return;
        }
        this.camera.position.copy(state.position);
        this.camera.lookAt(state.target);
        this.camera.fov = state.fov;
        this.camera.updateProjectionMatrix();
    }

    registerImpact(force) {
        this.lastImpactTime = performance.now();
        this.lastImpactForce = force;
    }

    updateCameraTransition(_delta) {
        if (!this.cameraTransition) {
            return;
        }

        const elapsed = performance.now() - this.cameraTransition.startTime;
        const progress = Math.min(elapsed / this.cameraTransition.duration, 1.0);

        // Smooth easing
        const _eased = this.easeInOutCubic(progress);

        // For now, just complete the transition instantly since we're already using lerp in updateCamera
        // This could be expanded for more complex transitions
        if (progress >= 1.0) {
            this.cameraTransition = null;
        }
    }

    easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    updateHUD() {
        const vehicle = this.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        const speed = vehicle.getSpeedKmh();
        const rpm = vehicle.getRPM();
        const gear = vehicle.getGear();
        const driftAngle = Math.abs(vehicle.getDriftAngle());

        const speedEl = document.getElementById('speed-value');
        const rpmEl = document.getElementById('rpm-value');
        const gearEl = document.getElementById('gear-value');
        const driftEl = document.getElementById('drift-angle');
        const scoreEl = document.getElementById('score-value');

        if (speedEl) {
            speedEl.innerHTML = Math.round(speed) + '<span class="hud-unit">km/h</span>';
        }
        if (rpmEl) {
            rpmEl.innerHTML = (rpm / 1000).toFixed(1) + '<span class="hud-unit">k</span>';
        }
        if (gearEl) {
            gearEl.textContent = gear === 0 ? 'N' : gear === -1 ? 'R' : gear;
        }
        if (driftEl) {
            driftEl.textContent = Math.round(driftAngle) + '°';
            // Color-code drift angle by grade
            let driftColor = '#ff6b35';
            if (driftAngle > 45) {
                driftColor = '#ff00ff';
            } else if (driftAngle > 35) {
                driftColor = '#ff4400';
            } else if (driftAngle > 25) {
                driftColor = '#ffaa00';
            } else if (driftAngle > 15) {
                driftColor = '#ffff00';
            } else if (driftAngle > 8) {
                driftColor = '#00ff88';
            } else {
                driftColor = '#888';
            }
            driftEl.style.color = driftColor;
        }
        if (scoreEl) {
            scoreEl.textContent = this.score;
        }

        // Lap timer
        const lapEl = document.getElementById('lap-time');
        if (lapEl) {
            lapEl.textContent = (this.lapTime / 1000).toFixed(2) + 's';
        }

        // Cone counter
        const coneEl = document.getElementById('cone-count');
        if (coneEl) {
            coneEl.textContent = this.conesHit;
        }

        // Combo multiplier
        const comboEl = document.getElementById('combo-value');
        if (comboEl) {
            comboEl.textContent = this.comboMultiplier.toFixed(1) + 'x';
        }

        // Boost pressure gauge (turbo cars only)
        const boostPanel = document.getElementById('boost-panel');
        const boostEl = document.getElementById('boost-value');
        if (boostPanel && boostEl && vehicle.hasTurbo !== undefined) {
            const boostPsi = Math.round((vehicle.boostPressure || 0) * 14.5);
            boostPanel.style.display = 'block';
            boostEl.textContent = boostPsi;
            if (boostPsi > 5) {
                boostEl.style.color = '#ff4444';
                boostEl.style.textShadow = '0 0 10px rgba(255,68,68,0.8)';
            } else if (boostPsi > 0) {
                boostEl.style.color = '#ffaa00';
                boostEl.style.textShadow = 'none';
            } else {
                boostEl.style.color = '#888';
                boostEl.style.textShadow = 'none';
            }
        } else if (boostPanel) {
            boostPanel.style.display = 'none';
        }

        if (this.ui && this.ui.updateComboDisplay) {
            this.ui.updateComboDisplay(this.comboMultiplier);
        }

        // Update drift grade
        if (this.ui && this.ui.updateDriftGrade) {
            let grade = 'E';
            if (driftAngle > 45) {
                grade = 'S';
            } else if (driftAngle > 35) {
                grade = 'A';
            } else if (driftAngle > 25) {
                grade = 'B';
            } else if (driftAngle > 15) {
                grade = 'C';
            } else if (driftAngle > 8) {
                grade = 'D';
            }
            this.ui.updateDriftGrade(grade, driftAngle);
        }

        // Update shift lights
        if (this.ui && this.ui.updateShiftLights) {
            const rpmPct = rpm / vehicle.redline;
            this.ui.updateShiftLights(rpmPct);
        }
    }

    render() {
        if (this.isSoftwareGL) {
            this.renderer.render(this.scene, this.camera);
            return;
        }
        const dt = 1 / 60;
        if (this.eccEnabled !== false && this.eccPostProcessing) {
            this.eccPostProcessing.render(dt);
        } else if (this.postProcessing) {
            this.postProcessing.render(dt);
        } else {
            this.renderer.render(this.scene, this.camera);
        }
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        if (this.eccPostProcessing) {
            this.eccPostProcessing.setSize(window.innerWidth, window.innerHeight);
        }
        if (this.postProcessing) {
            this.postProcessing.setSize(window.innerWidth, window.innerHeight);
        }
        if (this.ssr) {
            this.ssr.setSize(window.innerWidth, window.innerHeight);
        }
        if (this.qualityManager) {
            this.qualityManager.renderer.setSize(window.innerWidth, window.innerHeight);
        }
    }

    _renderGBuffer() {
        if (!this.gBufferTargets) {
            this._createGBufferTargets();
        }

        if (!this.gBufferMaterial) {
            this._createGBufferMaterial();
        }

        // Render scene with G-Buffer material
        this.scene.overrideMaterial = this.gBufferMaterial;
        this.renderer.setRenderTarget(this.gBufferTargets.color);
        this.renderer.clear();
        this.renderer.render(this.scene, this.camera);

        // Also render depth, normal, metalness, roughness to separate targets
        // For simplicity, we pack them in the G-Buffer material
        this.scene.overrideMaterial = null;
    }

    _createGBufferTargets() {
        const width = this.renderer.domElement.width;
        const height = this.renderer.domElement.height;

        const params = {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            format: THREE.RGBAFormat,
            type: THREE.HalfFloatType,
            depthBuffer: true,
            stencilBuffer: false,
        };

        this.gBufferTargets = {
            color: new THREE.WebGLRenderTarget(width, height, params),
            depth: new THREE.WebGLRenderTarget(width, height, {
                ...params,
                format: THREE.DepthFormat,
            }),
            normal: new THREE.WebGLRenderTarget(width, height, params),
            metalness: new THREE.WebGLRenderTarget(width, height, {
                ...params,
                format: THREE.RedFormat,
            }),
            roughness: new THREE.WebGLRenderTarget(width, height, {
                ...params,
                format: THREE.RedFormat,
            }),
        };
    }

    _createGBufferMaterial() {
        this.gBufferMaterial = new THREE.ShaderMaterial({
            vertexShader: `
                varying vec2 vUv;
                varying vec3 vWorldPos;
                varying vec3 vNormal;
                
                void main() {
                    vUv = uv;
                    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
                    vNormal = normalize(normalMatrix * normal);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec2 vUv;
                varying vec3 vWorldPos;
                varying vec3 vNormal;
                
                uniform vec3 cameraPosition;
                
                #include <packing>
                
                void main() {
                    // Pack normal into RGB (world space)
                    vec3 normal = normalize(vNormal);
                    gl_FragData[0] = vec4(normal * 0.5 + 0.5, 1.0); // normal
                    
                    // Depth in alpha or separate target
                    float depth = length(vWorldPos - cameraPosition) / 500.0;
                    
                    // Metalness and roughness would come from material
                    // For now, use defaults
                    float metalness = 0.0;
                    float roughness = 0.5;
                    
                    // Output to multiple render targets via MRT
                    // This is simplified - real implementation needs MRT extension
                }
            `,
            uniforms: {
                cameraPosition: { value: new THREE.Vector3() },
            },
        });
    }

    _renderSSR() {
        if (!this.ssr) {
            return;
        }

        // Update camera position for G-Buffer material
        if (this.gBufferMaterial) {
            this.gBufferMaterial.uniforms.cameraPosition.value.copy(this.camera.position);
        }

        // For now, use a simplified approach - render SSR using the color buffer as input
        // Full G-Buffer implementation would require WebGL 2 MRT
        const gBuffer = {
            color: this.renderer.getRenderTarget(), // Current render target
            depth: null, // Would come from depth prepass
            normal: null,
            metalness: null,
            roughness: null,
        };

        // Render SSR
        this.ssr.render(gBuffer, null);

        // Apply SSR result to scene (would need a combine pass)
        // For now, SSR is rendered but not composited - needs integration with post-processing
    }

    setQualityPreset(preset) {
        if (this.qualityManager) {
            return this.qualityManager.setPreset(preset);
        }
        return false;
    }

    getQualityPreset() {
        return this.currentQualityPreset;
    }

    getQualityManager() {
        return this.qualityManager;
    }

    getPerformanceStats() {
        if (this.qualityManager) {
            return this.qualityManager.getPerformanceStats();
        }
        return null;
    }

    initRubberMarks() {
        // Initialize tire marks renderer (replaces old instanced mesh system)
        this.tireMarksRenderer = new TireMarksRenderer(this.scene, { maxMarks: 800 });
    }

    initDriftTrail() {
        // Legacy 1px cyan wireframe line disabled in favor of authentic dual-shoulder TireMarksRenderer asphalt rubber skidmarks
        this.driftTrail = null;
    }

    updateDriftTrail() {
        // Handled by updateRubberMarks()
    }

    updateRubberMarks() {
        if (!this.tireMarksRenderer || !this.physics) {
            return;
        }

        const marks = this.physics.drainRubberMarks
            ? this.physics.drainRubberMarks()
            : this.physics.getRubberMarks();

        marks.forEach(mark => {
            this.tireMarksRenderer.addMark(
                mark.x,
                mark.z,
                mark.angle || 0,
                mark.intensity,
                mark.color,
                0.18,
                mark.temp,
                mark.prevX ?? null,
                mark.prevZ ?? null
            );
        });

        this.tireMarksRenderer.update();
    }

    // Racing line rubber buildup - visual darkening of track surface over laps
    updateRacingLineRubberBuildup(vehicle, delta) {
        if (!this.trackRubberTexture) {
            // Create a render target for rubber buildup
            this.initRacingLineRubber();
            return;
        }

        const track = this.physics.trackSurfaceManager;
        if (!track || !track.racingLinePoints || track.racingLinePoints.length < 2) {
            return;
        }

        const speedKmh = vehicle.getSpeedKmh();
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const rearSpin = Math.max(
            Math.abs(vehicle.wheels?.rl?.slipRatio || 0),
            Math.abs(vehicle.wheels?.rr?.slipRatio || 0)
        );

        // Only deposit rubber when drifting or spinning rear tires at speed
        const isDepositing = speedKmh > 25 && (driftAngle > 12 || rearSpin > 0.3);
        if (!isDepositing) {
            return;
        }

        // Deposit rubber along racing line near vehicle
        const pos = vehicle.position;
        const linePoints = track.racingLinePoints;

        // Find nearest point on racing line
        let nearestDist = Infinity;
        let nearestIdx = 0;
        for (let i = 0; i < linePoints.length; i++) {
            const dist = pos.distanceTo(linePoints[i]);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestIdx = i;
            }
        }

        // Only deposit if close to racing line
        if (nearestDist > 8) {
            return;
        }

        // Intensity based on drift angle and wheel spin
        const depositIntensity = Math.min(1.0, (driftAngle / 45) * 0.6 + (rearSpin / 1.0) * 0.4);

        // Accumulate rubber on racing line texture
        this.accumulateRacingLineRubber(nearestIdx, depositIntensity * delta);
    }

    initRacingLineRubber() {
        // Create a data texture for rubber buildup along racing line
        // This will be sampled in the track shader to darken the surface
        this.trackRubberTexture = {
            width: 512, // Resolution along track
            data: new Float32Array(512), // 0-1 rubber amount
            maxRubber: 1.0,
            decayRate: 0.0001, // Slow fade over time
        };
    }

    accumulateRacingLineRubber(lineIndex, amount) {
        if (!this.trackRubberTexture) {
            return;
        }

        const data = this.trackRubberTexture.data;
        const width = this.trackRubberTexture.width;

        // Spread deposit over several texture pixels
        const spread = 3;
        for (let i = -spread; i <= spread; i++) {
            const idx = (lineIndex + i + width) % width;
            const falloff = 1 - Math.abs(i) / (spread + 1);
            data[idx] = Math.min(this.trackRubberTexture.maxRubber, data[idx] + amount * falloff);
        }
    }

    // Call this in render loop to apply rubber texture to track material
    applyRacingLineRubberToTrack() {
        if (!this.trackRubberTexture || !this.trackMesh) {
            return;
        }

        // Update track material uniform with rubber texture
        // This would require the track material to sample the rubber texture
        // For now, we'll use a simpler approach: darken vertex colors on racing line

        const track = this.physics.trackSurfaceManager;
        if (!track || !track.racingLineMesh) {
            return;
        }

        // Simple approach: modify track mesh vertex colors near racing line
        // This is a placeholder - full implementation would use a shader
    }

    start() {
        this.running = true;
    }

    stop() {
        this.running = false;
    }

    startSession() {
        this.sessionActive = true;
        this.score = 0;
        this.driftScore = 0;
        this.comboMultiplier = 1;
        this.lastDriftTime = 0;
        this.conesHit = 0;
        this.currentLap = 0;
        this.lapTime = 0;

        // Reset drift analytics
        this.driftAnalytics = {
            maxDriftAngle: 0,
            maxSpeed: 0,
            totalDriftDistance: 0,
            driftDuration: 0,
            lastDriftStart: 0,
        };

        // Validate session start - ensure physics is ready
        if (this.physics && this.physics.getVehicle) {
            const vehicle = this.physics.getVehicle();
            if (vehicle && !Number.isFinite(vehicle.position?.x)) {
                console.error('Invalid vehicle position at session start');
                this.sessionActive = false;
                return;
            }
        }

        if (this.audio) {
            this.audio.init();
        }
        if (this.telemetry) {
            this.telemetry.start();
        }
    }

    endSession() {
        this.sessionActive = false;
        if (this.telemetry) {
            this.telemetry.stop();
        }

        if (this.career && this.physics) {
            const vehicle = this.physics.getVehicle();
            const driftDistance =
                vehicle && Number.isFinite(vehicle.getSpeedKmh())
                    ? vehicle.getSpeedKmh() * 0.1 || 0
                    : 0;
            this.career.recordSession(
                this.score,
                driftDistance,
                this.conesHit,
                this.lapTime,
                this.driftAnalytics
            );
        }
    }

    addDriftPoints(angle, speed, delta = 0.016) {
        if (!Number.isFinite(angle) || !Number.isFinite(speed)) {
            return;
        }
        const clampedAngle = Math.min(Math.max(angle, 0), 85);
        const clampedSpeed = Math.min(Math.max(speed, 0), 260);
        const dt = Math.min(Math.max(delta, 0.001), 0.1);
        const basePoints = Math.max(1, Math.round(clampedAngle * clampedSpeed * 1.4 * dt));
        this.driftScore += Math.round(basePoints * (this.comboMultiplier || 1));
        this.score = this.driftScore;
        this.lastDriftTime = Date.now();

        if (this.career) {
            const expGain = Math.max(1, Math.floor(basePoints / 8));
            const moneyGain = Math.max(1, Math.floor(basePoints / 14));
            this.career.addExperience(expGain);
            this.career.addMoney(moneyGain);
        }
    }

    onConeHit(cone) {
        this.conesHit++;
        this.comboMultiplier = Math.min(this.comboMultiplier + 0.5, 10);
        this.addDriftPoints(cone.driftAngle || 30, 60);

        if (this.particles && cone.position) {
            this.particles.spawnSparks(cone.position, new THREE.Vector3(0, 2, 0), 1);
        }
    }

    onConeMiss() {
        this.comboMultiplier = 1;
    }

    nextCameraMode() {
        const maxMode = 7; // 8 camera modes (0-7)
        const newMode = (this.cameraMode + 1) % (maxMode + 1);
        this.setCameraMode(newMode, 0.5);
    }

    dispose() {
        if (this.eccPostProcessing) {
            this.eccPostProcessing.dispose();
        }
        if (this.postProcessing) {
            this.postProcessing.dispose();
        }
        if (this.particles) {
            this.particles.dispose();
        }
        if (this.weather) {
            this.weather.dispose();
        }
        if (this.audio) {
            this.audio.dispose();
        }
        if (this.renderer) {
            this.renderer.dispose();
        }
        if (this.lensFlare) {
            this.lensFlare.dispose();
        }
        if (this.volumetricLight) {
            this.volumetricLight.dispose();
        }
        if (this.rainOnLens) {
            this.rainOnLens.dispose();
        }
        if (this.autoExposure) {
            this.autoExposure.dispose();
        }
        if (this.ssr) {
            this.ssr.dispose();
        }
        if (this.snow) {
            this.snow.dispose();
        }
        if (this.trackside) {
            this.trackside.dispose();
        }
        if (this.puddles) {
            this.puddles.dispose();
        }
        if (this.clouds) {
            this.clouds.dispose();
        }
    }
}
