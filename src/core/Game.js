// Core Game Engine - Hyper-Realistic Drift Game with ECC Visual Pipeline
import * as THREE from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { ECCPostProcessingManager } from './ECCPostProcessingManager.js';
import { PostProcessingManager } from './PostProcessingManager.js';
import { ParticleSystem } from './ParticleSystem.js';
import { GPUSmokeSystem } from './GPUSmokeSystem.js';
import { WeatherSystem } from './WeatherSystem.js';
import { AudioEngine, GranularEngineAudio } from './GranularEngineAudio.js';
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
import { TireDeformationManager, TireDeformationVisualizer } from '../cars/TireDeformationVisualizer.js';
import { EnhancedWeatherSystem } from './EnhancedWeatherSystem.js';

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
            lastDriftStart: 0
        };

        // Performance quality manager
        this.qualityManager = null;
        this.currentQualityPreset = 'high';
    }

    async init() {
        // Initialize quality manager first (before renderer)
        this.qualityManager = new PerformanceQualityManager(null, null, null, {
            preset: 'high',
            targetFPS: 60,
            minFPS: 45,
            autoAdjust: true,
            onQualityChange: (preset, settings, oldPreset) => this.onQualityChange(preset, settings, oldPreset)
        });
        this.currentQualityPreset = this.qualityManager.getCurrentPreset();
        
        this.createRenderer();
        this.createScene();
        this.createCamera();
        this.createLights();
        this.createSkybox();
        this.createGround();
        this.createTrackEnvironment();

        // Trackside environment (trees, grandstands, fences, banners)
        this.trackside = new TracksideEnvironment(this.scene);

        // Puddle system (wet track during rain)
        this.puddles = new PuddleSystem(this.scene, this.weather);

        // Cloud system (animated skybox clouds)
        this.clouds = new CloudSystem(this.scene);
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
            this.renderer, this.scene, this.camera,
            ppSettings.eccEnabled ? {
                bloom: ppSettings.bloom,
                chromaticAberration: ppSettings.chromaticAberration,
                motionBlur: ppSettings.motionBlur,
                colorGrade: ppSettings.colorGrade,
                vignette: ppSettings.vignette,
                filmGrain: ppSettings.filmGrain,
                depthOfField: ppSettings.depthOfField,
                ssao: ppSettings.ssao
            } : null
        );

        // Fallback post-processing
        this.postProcessing = new PostProcessingManager(
            this.renderer, this.scene, this.camera,
            { 
                bloomStrength: ppSettings.bloom.strength, 
                bloomRadius: ppSettings.bloom.radius, 
                bloomThreshold: ppSettings.bloom.threshold 
            }
        );
        
        // Advanced SSR with Temporal Accumulation (for wet surfaces/puddles)
        if (ppSettings.ssr !== false) {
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
                puddleMaskThreshold: 0.5
            });
            this.ssr.setQuality(this.currentQualityPreset);
        }

        // Particle system (quality-adjusted)
        this.particles = new ParticleSystem(this.scene, { 
            maxParticles: qSettings.particles.maxParticles,
            camera: this.camera,
            lodDistances: qSettings.carDetail.lodDistances
        });
        
        // GPU Instanced Smoke System (for high-quality tire smoke)
        if (qSettings.particles.maxParticles >= 1500) {
            this.gpuSmoke = new GPUSmokeSystem(this.scene, { 
                maxParticles: Math.min(10000, qSettings.particles.maxParticles * 3)
            });
            this.gpuSmoke.setCamera(this.camera);
        }

        // Tire marks renderer
        this.tireMarksRenderer = new TireMarksRenderer(this.scene, { maxMarks: 800 });
        
        // Dynamic Track Evolution (rubber buildup, marbles, groove)
        this.trackEvolution = new TrackEvolution(this.scene, this.ground, {
            trackWidth: 40,
            trackLength: 2000,
            gridResolution: 512,
            maxMarbles: 3000,
            rubberDepositionRate: 0.002,
            rubberDegradationRate: 0.00002,
            maxGripBonus: 0.25
        });
        
        // Connect track evolution to physics
        if (this.physics) {
            this.physics.setTrackEvolution(this.trackEvolution);
        }
        
        // Car Setup UI with Live Physics Preview
        this.carSetupUI = new CarSetupUI(this.renderer, this.physics, {
            enabled: true,
            visible: false
        });
        
        // Keyboard shortcut for setup UI (F3)
        document.addEventListener('keydown', (e) => {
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
            aquaplaningEnabled: true
        });
        this.weather.setSunLight(this.sunLight);
        this.weather.setAmbientLight(this.ambientLight);
        this.weather.setClock(this.clock);

        // Audio engine - Granular synthesis for hyper-realistic engine sounds
        this.audio = new AudioEngine({ enabled: true, masterVolume: 0.6 });

        // Environment map (reflections/PBR) - quality adjusted
        this.environment = new EnvironmentMap(this.scene, this.renderer, {
            resolution: qSettings.reflections.envMapResolution,
            updateRate: qSettings.reflections.updateRate
        });

        // Wire environment map to wet surface reflections
        this.weather.setEnvironmentMap(this.environment.getTexture());

        // Lens flare manager (sun glare) - quality gated
        if (ppSettings.lensFlare.enabled) {
            this.lensFlare = new LensFlareManager(this.renderer, this.scene, this.camera, this.sunLight);
        }

        // Volumetric light manager (god rays) - quality gated
        if (ppSettings.volumetricLight.enabled) {
            this.volumetricLight = new VolumetricLightManager(this.renderer, this.scene, this.camera, this.sunLight, {
                samples: ppSettings.volumetricLight.samples
            });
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
                thickness: ppSettings.ssr.thickness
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
        
        // Advanced Telemetry HUD
        this.advancedTelemetry = new AdvancedTelemetryHUD(this.renderer, {
            enabled: true,
            visible: true,
            bufferSize: 600,
            layout: 'full',
            activeCharts: ['speed', 'rpm', 'throttle', 'brake', 'slipAngle', 'driftScore', 'tireTemp', 'gForce', 'aero', 'engineTorque', 'diffLock', 'boost']
        });

        // Start render loop
        this.animate();
    }

    createRenderer() {
        const qSettings = this.qualityManager?.getCurrentSettings() || { 
            pixelRatio: Math.min(window.devicePixelRatio, 1.5),
            shadowMapSize: { sun: 2048, track: 512 }
        };
        
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            precision: 'highp'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(qSettings.pixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.shadowMap.autoUpdate = false;
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.5;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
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
        this.scene.background = new THREE.Color(0x0a0a0f);
        this.scene.fog = new THREE.FogExp2(0x0a0a0f, 0.0018);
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
            shadowMapSize: { sun: 2048, track: 512 } 
        };
        const sunShadowSize = qSettings.shadowMapSize.sun;
        const trackShadowSize = qSettings.shadowMapSize.track;
        
        // Ambient light - soft base
        this.ambientLight = new THREE.AmbientLight(0x444466, 0.45);
        this.scene.add(this.ambientLight);

        // Sun / directional light - strong, high quality shadows
        this.sunLight = new THREE.DirectionalLight(0xffeecc, 3.5);
        this.sunLight.position.set(100, 250, 60);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = sunShadowSize;
        this.sunLight.shadow.mapSize.height = sunShadowSize;
        this.sunLight.shadow.camera.near = 0.5;
        this.sunLight.shadow.camera.far = 2000;
        this.sunLight.shadow.camera.left = -400;
        this.sunLight.shadow.camera.right = 400;
        this.sunLight.shadow.camera.top = 400;
        this.sunLight.shadow.camera.bottom = -400;
        this.sunLight.shadow.bias = -0.0005;
        this.sunLight.shadow.normalBias = 0.02;
        this.sunLight.shadow.autoUpdate = false;
        this.scene.add(this.sunLight);

        // Sun visual (glowing orb)
        const sunGeo = new THREE.SphereGeometry(12, 48, 48);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xffeecc });
        this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
        this.sunMesh.position.copy(this.sunLight.position);
        this.scene.add(this.sunMesh);

        // Fill lights for softer shadows
        const fill1 = new THREE.DirectionalLight(0x4466ff, 0.3);
        fill1.position.set(-120, 100, -120);
        this.scene.add(fill1);

        const fill2 = new THREE.DirectionalLight(0xff4444, 0.2);
        fill2.position.set(120, 100, 120);
        this.scene.add(fill2);

        // Hemisphere light for environment bounce
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444466, 0.7);
        this.scene.add(hemiLight);

        // Practical area lights for atmosphere
        const areaLight = new THREE.RectAreaLight(0xffffff, 10, 100, 60);
        areaLight.position.set(0, 50, -70);
        areaLight.lookAt(0, 0, 0);
        this.scene.add(areaLight);

        // Car headlights (project forward from car)
        this.headlights = [];
        const headlightGeo = new THREE.SphereGeometry(0.3, 16, 16);
        const headlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        for (let i = 0; i < 2; i++) {
            const hl = new THREE.Mesh(headlightGeo, headlightMat);
            hl.position.set(i === 0 ? -0.8 : 0.8, 0.5, 2.2);
            hl.visible = false;
            this.headlights.push(hl);
        }

        // Car taillights (red, at rear)
        this.taillights = [];
        const taillightGeo = new THREE.SphereGeometry(0.25, 16, 16);
        const taillightMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
        for (let i = 0; i < 2; i++) {
            const tl = new THREE.Mesh(taillightGeo, taillightMat);
            tl.position.set(i === 0 ? -0.8 : 0.8, 0.5, -2.2);
            tl.visible = false;
            this.taillights.push(tl);
        }

        // Track floodlights (night racing) - quality adjusted count
        this.trackLights = [];
        const lightPositions = [
            [-100, 30, -100], [100, 30, -100], [-100, 30, 100], [100, 30, 100],
            [-150, 30, 0], [150, 30, 0], [0, 30, -150], [0, 30, 150],
            [-200, 30, -50], [200, 30, -50], [-200, 30, 50], [200, 30, 50]
        ];
        
        // Reduce track lights on lower quality
        const maxTrackLights = trackShadowSize >= 512 ? 12 : (trackShadowSize >= 256 ? 8 : 4);
        const usedPositions = lightPositions.slice(0, maxTrackLights);
        
        usedPositions.forEach((pos, i) => {
            const light = new THREE.SpotLight(0xffffff, 2.5, 250, Math.PI / 6, 0.5, 1);
            light.position.set(pos[0], pos[1], pos[2]);
            light.lookAt(0, 0, 0);
            light.castShadow = true;
            light.shadow.mapSize.width = trackShadowSize;
            light.shadow.mapSize.height = trackShadowSize;
            this.scene.add(light);

            const fixtureGeo = new THREE.CylinderGeometry(0.6, 0.4, 1.2, 8);
            const fixtureMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
            const fixture = new THREE.Mesh(fixtureGeo, fixtureMat);
            fixture.position.set(pos[0], pos[1], pos[2]);
            fixture.lookAt(0, 0, 0);
            this.scene.add(fixture);

            this.trackLights.push({ light, fixture });
        });
    }

    createSkybox() {
        const skyGeo = new THREE.SphereGeometry(1500, 128, 128);
        skyGeo.scale(-1, 1, 1);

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
                topColor: { value: new THREE.Color(0x446688) },
                bottomColor: { value: new THREE.Color(0x0a0a0f) },
                offset: { value: 0.1 },
                sunIntensity: { value: 1.0 },
                starIntensity: { value: 0.0 },
                time: { value: 0.0 }
            },
            vertexShader: skyVert,
            fragmentShader: skyFrag,
            side: THREE.BackSide,
            depthWrite: false
        });

        this.skySphere = new THREE.Mesh(skyGeo, skyMat);
        this.scene.add(this.skySphere);
    }

    createGround() {
        const qSettings = this.qualityManager?.getCurrentSettings() || { groundSegments: 128 };
        const segments = qSettings.groundSegments;
        
        // Main track surface with detailed geometry
        const groundGeo = new THREE.PlaneGeometry(6000, 6000, segments, segments);
        const groundMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a25,
            roughness: 0.88,
            metalness: 0.12,
            envMapIntensity: 1.0
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        ground.name = 'ground';
        this.scene.add(ground);

        // Track inner surface (asphalt)
        const trackGeo = new THREE.CircleGeometry(500, Math.max(64, segments / 2));
        trackGeo.rotateX(-Math.PI / 2);
        const trackMat = new THREE.MeshStandardMaterial({
            color: 0x2a2a35,
            roughness: 0.82,
            metalness: 0.15,
            envMapIntensity: 1.0
        });
        const track = new THREE.Mesh(trackGeo, trackMat);
        track.position.y = 0.04;
        track.name = 'track-surface';
        this.scene.add(track);

        // Track outer markings
        const markGeo = new THREE.RingGeometry(480, 495, Math.max(64, segments / 2));
        markGeo.rotateX(-Math.PI / 2);
        const markMat = new THREE.MeshBasicMaterial({
            color: 0x3a3a4a,
            transparent: true,
            opacity: 0.7
        });
        const trackMark = new THREE.Mesh(markGeo, markMat);
        trackMark.position.y = 0.06;
        trackMark.name = 'track-marks';
        this.scene.add(trackMark);

        // Kerbs / curbing (red and white)
        const kerbGeo = new THREE.RingGeometry(495, 510, Math.max(128, segments));
        kerbGeo.rotateX(-Math.PI / 2);
        const kerbMat = new THREE.MeshStandardMaterial({
            color: 0xff0000,
            roughness: 0.6,
            metalness: 0.1
        });
        const kerb = new THREE.Mesh(kerbGeo, kerbMat);
        kerb.position.y = 0.03;
        kerb.name = 'kerb';
        this.scene.add(kerb);

        // Inner kerb (white)
        const innerKerbGeo = new THREE.RingGeometry(470, 485, Math.max(64, segments / 2));
        innerKerbGeo.rotateX(-Math.PI / 2);
        const innerKerbMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.7,
            metalness: 0.05
        });
        const innerKerb = new THREE.Mesh(innerKerbGeo, innerKerbMat);
        innerKerb.position.y = 0.05;
        innerKerb.name = 'inner-kerb';
        this.scene.add(innerKerb);

        const gridHelper = new THREE.GridHelper(6000, 600, 0x333355, 0x1a1a2e);
        gridHelper.position.y = 0.02;
        this.scene.add(gridHelper);
        
        // Create procedural car for visual representation
        this.createProceduralCar();
    }

    createProceduralCar() {
        // Create a simple car mesh with wheels for tire deformation visualization
        const carGroup = new THREE.Group();
        carGroup.name = 'procedural-car';
        
        // Car body (simple box for now)
        const bodyGeo = new THREE.BoxGeometry(2.8, 0.6, 4.5);
        const bodyMat = new THREE.MeshPhysicalMaterial({
            color: 0xff3366,
            metalness: 0.85,
            roughness: 0.18,
            clearcoat: 1.0,
            clearcoatRoughness: 0.16
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.8;
        body.castShadow = true;
        carGroup.add(body);
        
        // Cockpit
        const cockpitGeo = new THREE.BoxGeometry(1.4, 0.4, 1.8);
        const cockpitMat = new THREE.MeshStandardMaterial({
            color: 0x111111,
            metalness: 0.2,
            roughness: 0.4
        });
        const cockpit = new THREE.Mesh(cockpitGeo, cockpitMat);
        cockpit.position.set(0, 1.2, -0.3);
        cockpit.castShadow = true;
        carGroup.add(cockpit);
        
        // Wheels - 4 wheel groups
        const wheelPositions = [
            { pos: new THREE.Vector3(-1.42, 0.35, 2.05), name: 'fl' },  // Front Left
            { pos: new THREE.Vector3(1.42, 0.35, 2.05), name: 'fr' },   // Front Right
            { pos: new THREE.Vector3(-1.42, 0.35, -2.05), name: 'rl' }, // Rear Left
            { pos: new THREE.Vector3(1.42, 0.35, -2.05), name: 'rr' }  // Rear Right
        ];
        
        const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.22, 32);
        wheelGeo.rotateZ(Math.PI / 2);
        const tireMat = new THREE.MeshStandardMaterial({
            color: 0x080808,
            roughness: 0.98,
            metalness: 0.02
        });
        const rimMat = new THREE.MeshStandardMaterial({
            color: 0x333333,
            metalness: 0.95,
            roughness: 0.12
        });
        
        this.carWheelMeshes = {};
        
        wheelPositions.forEach(({ pos, name }) => {
            const wheelGroup = new THREE.Group();
            wheelGroup.name = `wheel_${name}`;
            
            // Tire
            const tire = new THREE.Mesh(wheelGeo, tireMat);
            tire.castShadow = true;
            tire.receiveShadow = true;
            wheelGroup.add(tire);
            
            // Rim
            const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.24, 32);
            rimGeo.rotateZ(Math.PI / 2);
            const rim = new THREE.Mesh(rimGeo, rimMat);
            rim.castShadow = true;
            wheelGroup.add(rim);
            
            wheelGroup.position.copy(pos);
            carGroup.add(wheelGroup);
            
            this.carWheelMeshes[name] = wheelGroup;
        });
        
        // Position car at start
        carGroup.position.set(0, 0, 0);
        this.scene.add(carGroup);
        
        this.proceduralCar = carGroup;
        
        // Initialize tire deformation manager with procedural car wheels
        this.tireDeformationManager = new TireDeformationManager(
            null, // vehicle reference set later
            carGroup,
            {
                wheelRadius: 0.35,
                wheelWidth: 0.22,
                frontPressure: 2.2,
                rearPressure: 2.2
            }
        );
        
        // Override the wheel meshes in the manager to use our procedural wheels
        this.tireDeformationManager.wheelMeshes = {
            fl: this.carWheelMeshes.fl,
            fr: this.carWheelMeshes.fr,
            rl: this.carWheelMeshes.rl,
            rr: this.carWheelMeshes.rr
        };
        
        // Recreate visualizers with correct meshes
        this.tireDeformationManager.visualizers = {};
        Object.keys(this.tireDeformationManager.wheelMeshes).forEach(key => {
            const mesh = this.tireDeformationManager.wheelMeshes[key];
            if (mesh) {
                // Find the tire mesh inside the wheel group
                mesh.traverse(child => {
                    if (child.isMesh && child.geometry && child.geometry.type === 'CylinderGeometry') {
                        this.tireDeformationManager.visualizers[key] = new TireDeformationVisualizer(child, {
                            wheelRadius: 0.35,
                            wheelWidth: 0.22
                        });
                    }
                });
            }
        });
    }

    createTrackEnvironment() {
        // Track barriers / tire walls around perimeter
        const barrierGroup = new THREE.Group();
        const barrierGeo = new THREE.BoxGeometry(2.5, 1.2, 5);
        const barrierMat = new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            roughness: 0.85,
            metalness: 0.2
        });

        const barrierCount = 96;
        const trackRadius = 680;
        for (let i = 0; i < barrierCount; i++) {
            const angle = (i / barrierCount) * Math.PI * 2;
            const x = Math.cos(angle) * trackRadius;
            const z = Math.sin(angle) * trackRadius;

            const barrier = new THREE.Mesh(barrierGeo, barrierMat);
            barrier.position.set(x, 0.6, z);
            barrier.rotation.y = angle;
            barrier.castShadow = true;
            barrier.receiveShadow = true;
            barrierGroup.add(barrier);

            // Tire stack on top
            const tireGeo = new THREE.CylinderGeometry(0.8, 0.8, 0.5, 24);
            const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.95 });
            const tire = new THREE.Mesh(tireGeo, tireMat);
            tire.position.set(0, 0.85, 0);
            tire.castShadow = true;
            barrier.add(tire);

            // Barrier light on top (for night)
            const barrierLight = new THREE.PointLight(0xffffff, 0.5, 15);
            barrierLight.position.set(0, 1.5, 0);
            barrier.add(barrierLight);
        }
        this.trackBarriers = barrierGroup;
        this.scene.add(barrierGroup);

        // Environment props (cones, light poles, signs)
        const propsGroup = new THREE.Group();

        for (let i = 0; i < 80; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = 500 + Math.random() * 200;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;

            if (Math.random() > 0.5) {
                // Traffic cone
                const coneGeo = new THREE.ConeGeometry(0.5, 1.2, 12);
                coneGeo.translate(0, 0.6, 0);
                const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6600 });
                const cone = new THREE.Mesh(coneGeo, coneMat);
                cone.position.set(x, 0.6, z);
                cone.castShadow = true;
                propsGroup.add(cone);
            } else {
                // Light pole
                const poleGeo = new THREE.CylinderGeometry(0.2, 0.2, 10, 12);
                const poleMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
                const pole = new THREE.Mesh(poleGeo, poleMat);
                pole.position.set(x, 5, z);
                pole.castShadow = true;
                propsGroup.add(pole);

                // Pole light
                const poleLight = new THREE.PointLight(0xffeecc, 0.3, 20);
                poleLight.position.set(x, 10, z);
                propsGroup.add(poleLight);
            }
        }
        this.environmentProps = propsGroup;
        this.scene.add(propsGroup);
    }

    onQualityChange(preset, settings, oldPreset) {
        console.log(`[Quality] Changed from ${oldPreset} to ${preset}`);
        this.currentQualityPreset = preset;
        
        // Update renderer pixel ratio
        if (this.renderer) {
            this.renderer.setPixelRatio(settings.pixelRatio);
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        }
        
        // Update post-processing settings
        if (this.eccPostProcessing && settings.postProcessing.eccEnabled) {
            this.eccPostProcessing.updateSettings(settings.postProcessing);
        }
        if (this.postProcessing) {
            this.postProcessing.updateSettings({
                bloomStrength: settings.postProcessing.bloom.strength,
                bloomRadius: settings.postProcessing.bloom.radius,
                bloomThreshold: settings.postProcessing.bloom.threshold
            });
        }
        
        // Update particle system max particles
        if (this.particles) {
            this.particles.setMaxParticles(settings.particles.maxParticles);
            this.particles.lodDistances = settings.carDetail.lodDistances;
        }
        
        // Update physics sub-steps
        if (this.physics && this.physics.vehicle) {
            this.physics.vehicle.maxSubSteps = settings.physics.subSteps;
        }
        
        // Update environment map resolution
        if (this.environment) {
            this.environment.setResolution(settings.reflections.envMapResolution);
            this.environment.setUpdateRate(settings.reflections.updateRate);
        }
        
        // Enable/disable optional effects
        const pp = settings.postProcessing;
        
        // Lens flare
        if (pp.lensFlare.enabled && !this.lensFlare) {
            this.lensFlare = new LensFlareManager(this.renderer, this.scene, this.camera, this.sunLight);
        } else if (!pp.lensFlare.enabled && this.lensFlare) {
            this.lensFlare.dispose();
            this.lensFlare = null;
        }
        
        // Volumetric light
        if (pp.volumetricLight.enabled && !this.volumetricLight) {
            this.volumetricLight = new VolumetricLightManager(this.renderer, this.scene, this.camera, this.sunLight, {
                samples: pp.volumetricLight.samples
            });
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
                thickness: pp.ssr.thickness
            });
        } else if (!pp.ssr.enabled && this.ssr) {
            this.ssr.dispose();
            this.ssr = null;
        }
        
        // Recreate shadows if shadow map size changed
        this.recreateShadows(settings.shadowMapSize);
    }

    recreateShadows(shadowMapSize) {
        if (!this.sunLight) return;
        
        // Update sun shadow
        this.sunLight.shadow.mapSize.width = shadowMapSize.sun;
        this.sunLight.shadow.mapSize.height = shadowMapSize.sun;
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null; // Will be recreated on next render
        
        // Update track light shadows
        this.trackLights.forEach(({ light }) => {
            light.shadow.mapSize.width = shadowMapSize.track;
            light.shadow.mapSize.height = shadowMapSize.track;
            light.shadow.map.dispose();
            light.shadow.map = null;
        });
    }

    updateSkybox(delta) {
        if (!this.skySphere) return;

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
        this.environmentProps.traverse((child) => {
            if (child.isPointLight) {
                child.intensity = isNight ? 1.0 : 0.05;
            }
        });
    }

    updateCarLights(vehicle) {
        if (!vehicle || !this.headlights || !this.taillights) return;
        
        const chassis = vehicle.chassisBody;
        if (!chassis) return;
        
        const quat = new THREE.Quaternion().copy(chassis.quaternion);
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);

        const timeOfDay = this.weather.getTimeOfDay();
        const isNight = timeOfDay === 'night' || timeOfDay === 'sunset';

        // Headlights
        const headlightsOn = isNight || vehicle.throttle > 0.3;
        this.headlights.forEach((hl, i) => {
            hl.visible = headlightsOn;
            if (headlightsOn) {
                const hlPos = new THREE.Vector3(i === 0 ? -0.8 : 0.8, 0.5, 2.2);
                hlPos.applyQuaternion(quat);
                hl.position.copy(chassis.position).add(hlPos);
                const dir = forward.clone().multiplyScalar(-1);
                hl.lookAt(chassis.position.clone().add(dir.multiplyScalar(20)));
            }
        });

        // Taillights (brake lights when braking)
        const braking = vehicle.brake > 0.2;
        this.taillights.forEach((tl, i) => {
            tl.visible = true;
            tl.material.opacity = braking ? 1.0 : 0.4;
            tl.material.color.setHex(braking ? 0xff3333 : 0x440000);
            if (braking) {
                tl.material.emissive.setHex(0xff0000);
                tl.material.emissiveIntensity = 2.0;
            } else {
                tl.material.emissive.setHex(0x220000);
                tl.material.emissiveIntensity = 0.5;
            }

            const tlPos = new THREE.Vector3(i === 0 ? -0.8 : 0.8, 0.5, -2.2);
            tlPos.applyQuaternion(quat);
            tl.position.copy(chassis.position).add(tlPos);
        });
    }

    animate() {
        if (!this.running) return;

        requestAnimationFrame(() => this.animate());

        const delta = Math.min(this.clock.getDelta(), 1 / 30);

        // Update quality manager for auto-scaling
        if (this.qualityManager) {
            this.qualityManager.update(delta);
        }

        if (this.sessionActive) {
            this.update(delta);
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
        
        // Update track evolution (rubber buildup, marbles, groove)
        if (this.trackEvolution) {
            const vehicle = this.physics.getVehicle();
            this.trackEvolution.update(delta, vehicle ? [vehicle] : []);
        }
        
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
                this.tireDeformationManager.setLightDirection(this.sunLight.direction);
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

        this.render();
    }

    update(delta) {
        this.physics.update(delta);

        const vehicle = this.physics.getVehicle();
        if (!vehicle || !vehicle.position || !vehicle.velocity) return;
        
        // Update drift analytics
            this.updateDriftAnalytics(vehicle, delta);

            // Audio - Granular engine synthesis
            this.audio.setVehicle(this.physics.getVehicle());
            this.audio.update(delta);
            
            // Advanced Telemetry HUD
            if (this.advancedTelemetry) {
                this.advancedTelemetry.update(vehicle, delta);
                this.advancedTelemetry.recordFrameTime(delta * 1000);
            }

            // Particles - tire smoke when drifting (enhanced contact patch method)
            if (vehicle.isDrifting && vehicle.getSpeedKmh() > 30) {
                const rearWheels = ['rl', 'rr'];
                rearWheels.forEach(key => {
                    const wheel = vehicle.wheels[key];
                    if (wheel && wheel.contact) {
                        if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) return;
                        
                        const wheelPos = vehicle.wheelPositions[key].clone()
                            .applyQuaternion(vehicle.quaternion)
                            .add(vehicle.position);
                        
                        const wheelVel = vehicle.velocity.clone().add(
                            new THREE.Vector3().crossVectors(
                                vehicle.angularVelocity,
                                vehicle.wheelPositions[key].clone().applyQuaternion(vehicle.quaternion)
                            )
                        );
                        
                        const localVel = wheelVel.clone().applyQuaternion(vehicle.quaternion.clone().invert());
                        
                        const intensity = Math.max(Math.abs(wheel.slipAngle), Math.abs(wheel.slipRatio)) * 1.5;
                        const temps = vehicle.getTireTemperatures?.() || { rl: 80, rr: 80 };
                        const tireTemp = key === 'rl' ? temps.rl : temps.rr;
                        
                        const compoundData = this.physics.getTireCompoundData?.();
                        const compoundId = compoundData ? compoundData.id : 'medium';
                        
                        // Use GPU instanced smoke system for high quality, fallback to CPU particles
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
                        } else {
                            // Use enhanced contact patch tire smoke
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
                        
                        // Heat haze from tires
                        this.particles.spawnHeatHaze(wheelPos, tireTemp);
                    }
                });
            }
            
            // Donut/burnout detection - spinning rear wheels while stationary or low speed
        let avgRearSpin = 0;
        rearWheels.forEach(key => {
            const wheel = vehicle.wheels[key];
            if (wheel) avgRearSpin += Math.abs(wheel.spin);
        });
        avgRearSpin /= 2;
        
        const speedKmh = vehicle.getSpeedKmh();
        const isDonut = speedKmh < 15 && avgRearSpin > 50 && vehicle.throttle > 0.5;
        if (isDonut) {
            if (!vehicle.position) return;
            const rearPos = vehicle.position.clone();
            const compoundData = this.physics.getTireCompoundData?.();
            const compoundId = compoundData ? compoundData.id : 'medium';
            this.particles.spawnDonutSmoke(rearPos, vehicle.throttle, compoundId);
        }

        // Surface dust on loose surfaces (gravel, dirt, sand, grass)
        rearWheels.forEach(key => {
            const wheel = vehicle.wheels[key];
            if (wheel && wheel.contact) {
                if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) return;
                
                const wheelPos = vehicle.wheelPositions[key].clone()
                    .applyQuaternion(vehicle.quaternion)
                    .add(vehicle.position);
                
                const surfaceProps = this.physics.getSurfaceProperties(wheelPos.x, wheelPos.z);
                const dustMult = surfaceProps.dustMultiplier || 0;
                
                // Spawn dust if surface produces dust and wheel is slipping
                if (dustMult > 0.5 && (Math.abs(wheel.slipAngle) > 0.1 || Math.abs(wheel.slipRatio) > 0.15)) {
                    const intensity = Math.max(Math.abs(wheel.slipAngle), Math.abs(wheel.slipRatio));
                    const dustVel = new THREE.Vector3(
                        -vehicle.velocity.x * 0.2 + (Math.random() - 0.5) * 2,
                        0.5 + Math.random() * 1.5,
                        -vehicle.velocity.z * 0.2 + (Math.random() - 0.5) * 2
                    );
                    this.particles.spawnSurfaceDust(wheelPos, dustVel, surfaceProps, intensity);
                }
            }
        });

            // Exhaust particles
            if (vehicle.throttle > 0.5) {
                const exhaustPos = new THREE.Vector3(
                    vehicle.position.x + (Math.random() - 0.5) * 0.4,
                    0.25,
                    vehicle.position.z - 2.2
                );
                const exhaustVel = new THREE.Vector3(
                    (Math.random() - 0.5) * 0.5,
                    1.0,
                    -vehicle.velocity.z * 0.5 + 2
                );
                this.particles.spawnExhaust(exhaustPos, exhaustVel, vehicle.throttle);
            }

            // Speed line particles at high speed
            if (vehicle.getSpeedKmh() > 120) {
                this.particles.spawnSpeedLines(vehicle.position, vehicle.velocity, vehicle.getSpeedKmh());
            }

            // Update camera
            this.updateCamera(delta);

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
                steering: vehicle.steeringAngle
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
                this.driftAnalytics.lastDriftStart = Date.now();
            }
            this.driftAnalytics.driftDuration = Date.now() - this.driftAnalytics.lastDriftStart;
        } else {
            this.driftAnalytics.lastDriftStart = 0;
        }
    }

    updateCollisionDamage(delta) {
        const vehicle = this.physics.getVehicle();
        if (!vehicle || !this.damageSystem) return;
        if (!vehicle.position || !vehicle.velocity) return;

        const speed = vehicle.getSpeedKmh();
        const pos = vehicle.position;

        // Cone collisions
        this.physics.coneBodies.forEach((cone, i) => {
            const dist = pos.distanceTo(cone.position);
            if (dist < 2.0 && speed > 10) {
                const impactNormal = new THREE.Vector3()
                    .subVectors(pos, cone.position)
                    .normalize();
                this.damageSystem.applyCollisionDamage(speed, cone.position, impactNormal, null);
                cone.position.set(9999, 9999, 9999); // Remove hit cone
                this.particles.spawnSparks(cone.position, new THREE.Vector3(0, 1, 0), 3);
            }
        });

        // Barrier/wall collisions
        const trackRadius = 680;
        const distFromCenter = Math.sqrt(pos.x * pos.x + pos.z * pos.z);
        if (distFromCenter > trackRadius - 10 && speed > 15) {
            const impactNormal = new THREE.Vector3(pos.x, 0, pos.z).normalize();
            const impactPoint = pos.clone().add(impactNormal.multiplyScalar(10));
            this.damageSystem.applyCollisionDamage(speed, impactPoint, impactNormal, null);
            // Bounce off barrier
            const reflect = vehicle.velocity.clone().reflect(impactNormal);
            vehicle.velocity.copy(reflect.multiplyScalar(0.4));
        }
    }

    updateCamera(delta) {
        const vehicle = this.physics.getVehicle();
        if (!vehicle) return;

        const chassis = vehicle.chassisBody;
        if (!chassis) return;
        
        const pos = new THREE.Vector3().copy(chassis.position);
        const quat = new THREE.Quaternion().copy(chassis.quaternion);

        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);

        // Drift counter-steer: camera leans into the drift for better visual feedback
        const driftAngle = vehicle.driftAngle || 0;
        const driftLean = Math.abs(driftAngle) > 0.15 ? Math.sign(driftAngle) * Math.min(Math.abs(driftAngle) * 1.5, 1.0) : 0;

        let targetPos, targetLook;

        // Camera mode presets
        const cameraPresets = {
            0: { name: 'Chase', offset: new THREE.Vector3(0, 4, -10), lookAhead: 18, driftOffset: 6, height: 4 },
            1: { name: 'Hood', offset: new THREE.Vector3(0, 1.2, 1.5), lookAhead: 30, driftOffset: 0, height: 1.2 },
            2: { name: 'Cockpit', offset: new THREE.Vector3(0.5, 1.5, 0.8), lookAhead: 30, driftOffset: 0, height: 1.5 },
            3: { name: 'Top-Down', offset: new THREE.Vector3(0, 55, 0), lookAhead: 0, driftOffset: 0, height: 55 },
            4: { name: 'Cinematic Low', offset: new THREE.Vector3(0, 0.8, -6), lookAhead: 20, driftOffset: 4, height: 0.8 },
            5: { name: 'Cinematic Wide', offset: new THREE.Vector3(0, 6, -18), lookAhead: 35, driftOffset: 8, height: 6 },
            6: { name: 'Bumper', offset: new THREE.Vector3(0, 0.6, -2.5), lookAhead: 25, driftOffset: 2, height: 0.6 },
            7: { name: 'Helicopter', offset: new THREE.Vector3(0, 30, -20), lookAhead: 40, driftOffset: 5, height: 30 }
        };

        const preset = cameraPresets[this.cameraMode] || cameraPresets[0];

        // Calculate base camera position
        let camOffset = pos.clone()
            .add(forward.multiplyScalar(preset.offset.z))
            .add(up.multiplyScalar(preset.offset.y))
            .add(right.multiplyScalar(preset.offset.x));

        // Drift camera behavior - lean into drift for immersion
        if (Math.abs(driftLean) > 0.05 && preset.driftOffset > 0) {
            const driftIntensity = Math.min(Math.abs(driftLean), 1.0);
            // Move camera to outside of drift
            camOffset.addScaledVector(right, -driftLean * preset.driftOffset * driftIntensity);
            // Look into the drift
            targetLook = pos.clone()
                .add(forward.multiplyScalar(preset.lookAhead))
                .addScaledVector(right, driftLean * preset.driftOffset * 1.2 * driftIntensity)
                .add(up.multiplyScalar(preset.height * 0.3));
        } else {
            targetLook = pos.clone()
                .add(forward.multiplyScalar(preset.lookAhead))
                .add(up.multiplyScalar(preset.height * 0.3));
        }
        targetPos = camOffset;

        // Adaptive lerp factor - faster when drifting for responsiveness
        const speed = vehicle.getSpeedKmh();
        const baseLerp = 0.06 + Math.abs(vehicle.driftAngle) * 0.03;
        const speedLerp = Math.min(speed / 500, 0.15);
        const lerpFactor = Math.min(baseLerp + speedLerp, 0.3);

        // Smooth position interpolation
        this.camera.position.lerp(targetPos, lerpFactor);
        this.camera.lookAt(targetLook);

        // Camera shake based on drift intensity, speed, and surface
        this.updateCameraShake(delta, vehicle);

        // FOV shift based on speed (sense of speed)
        const targetFov = this.calculateTargetFOV(vehicle, preset);
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, delta * 3);
        this.camera.updateProjectionMatrix();

        // Update camera effects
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
        if (!vehicle.wheels) return 0;
        let maxRoughness = 0;
        Object.values(vehicle.wheels).forEach(wheel => {
            if (wheel.contact && wheel.surfaceRoughness !== undefined) {
                maxRoughness = Math.max(maxRoughness, wheel.surfaceRoughness);
            }
        });
        return maxRoughness;
    }

    calculateTargetFOV(vehicle, preset) {
        const speed = vehicle.getSpeedKmh();
        const driftAngle = Math.abs(vehicle.driftAngle || 0);
        
        let baseFov = 65;
        
        // Speed-based FOV
        baseFov += Math.min(speed / 180, 20);
        
        // Drift-based FOV (wider when drifting for better peripheral vision)
        if (driftAngle > 0.3) {
            baseFov += Math.min(driftAngle * 10, 15);
        }
        
        // Preset-specific adjustments
        if (preset.name === 'Cockpit') baseFov -= 5;
        if (preset.name === 'Bumper') baseFov += 10;
        if (preset.name === 'Helicopter') baseFov -= 10;
        
        return THREE.MathUtils.clamp(baseFov, 45, 110);
    }

    updateCameraEffects(delta, vehicle) {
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
        if (mode === this.cameraMode) return;
        
        this.cameraTransition = {
            from: this.cameraMode,
            to: mode,
            startTime: performance.now(),
            duration: duration * 1000,
            fromPos: this.camera.position.clone(),
            fromTarget: new THREE.Vector3().copy(this.camera.getWorldDirection(new THREE.Vector3())).add(this.camera.position),
            fromFov: this.camera.fov
        };
        this.cameraMode = mode;
    }

    // Replay camera system
    getReplayCameraState() {
        const vehicle = this.physics.getVehicle();
        if (!vehicle) return null;

        const chassis = vehicle.chassisBody;
        if (!chassis) return null;
        
        const pos = new THREE.Vector3().copy(chassis.position);
        const quat = new THREE.Quaternion().copy(chassis.quaternion);

        return {
            position: this.camera.position.clone(),
            target: new THREE.Vector3().copy(this.camera.getWorldDirection(new THREE.Vector3())).add(this.camera.position),
            fov: this.camera.fov,
            vehiclePosition: pos.clone(),
            vehicleRotation: quat.clone(),
            vehicleSpeed: vehicle.getSpeedKmh(),
            vehicleDriftAngle: vehicle.driftAngle,
            timestamp: performance.now()
        };
    }

    applyReplayCameraState(state) {
        if (!state) return;
        this.camera.position.copy(state.position);
        this.camera.lookAt(state.target);
        this.camera.fov = state.fov;
        this.camera.updateProjectionMatrix();
    }

    registerImpact(force) {
        this.lastImpactTime = performance.now();
        this.lastImpactForce = force;
    }

    updateCameraTransition(delta) {
        if (!this.cameraTransition) return;

        const elapsed = performance.now() - this.cameraTransition.startTime;
        const progress = Math.min(elapsed / this.cameraTransition.duration, 1.0);

        // Smooth easing
        const eased = this.easeInOutCubic(progress);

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
        if (!vehicle) return;

        const speed = vehicle.getSpeedKmh();
        const rpm = vehicle.getRPM();
        const gear = vehicle.getGear();
        const driftAngle = Math.abs(vehicle.getDriftAngle());

        const speedEl = document.getElementById('speed-value');
        const rpmEl = document.getElementById('rpm-value');
        const gearEl = document.getElementById('gear-value');
        const driftEl = document.getElementById('drift-angle');
        const scoreEl = document.getElementById('score-value');

        if (speedEl) speedEl.innerHTML = Math.round(speed) + '<span class="hud-unit">km/h</span>';
        if (rpmEl) rpmEl.innerHTML = (rpm / 1000).toFixed(1) + '<span class="hud-unit">k</span>';
        if (gearEl) gearEl.textContent = gear === 0 ? 'N' : gear === -1 ? 'R' : gear;
        if (driftEl) {
            driftEl.textContent = Math.round(driftAngle) + '°';
            // Color-code drift angle by grade
            let driftColor = '#ff6b35';
            if (driftAngle > 45) driftColor = '#ff00ff';
            else if (driftAngle > 35) driftColor = '#ff4400';
            else if (driftAngle > 25) driftColor = '#ffaa00';
            else if (driftAngle > 15) driftColor = '#ffff00';
            else if (driftAngle > 8) driftColor = '#00ff88';
            else driftColor = '#888';
            driftEl.style.color = driftColor;
        }
        if (scoreEl) scoreEl.textContent = this.score;

        // Lap timer
        const lapEl = document.getElementById('lap-time');
        if (lapEl) lapEl.textContent = (this.lapTime / 1000).toFixed(2) + 's';

        // Cone counter
        const coneEl = document.getElementById('cone-count');
        if (coneEl) coneEl.textContent = this.conesHit;

        // Combo multiplier
        const comboEl = document.getElementById('combo-value');
        if (comboEl) comboEl.textContent = this.comboMultiplier.toFixed(1) + 'x';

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
            if (driftAngle > 45) grade = 'S';
            else if (driftAngle > 35) grade = 'A';
            else if (driftAngle > 25) grade = 'B';
            else if (driftAngle > 15) grade = 'C';
            else if (driftAngle > 8) grade = 'D';
            this.ui.updateDriftGrade(grade, driftAngle);
        }

        // Update shift lights
        if (this.ui && this.ui.updateShiftLights) {
            const rpmPct = rpm / vehicle.redline;
            this.ui.updateShiftLights(rpmPct);
        }
    }

    render() {
        if (this.eccEnabled && this.eccPostProcessing) {
            // ECC pipeline handles SSR internally if enabled
            this.eccPostProcessing.render(this.clock.getDelta());
        } else if (this.postProcessing) {
            // Render SSR if enabled
            if (this.ssr && this.weather.isWet()) {
                // Render G-Buffer for SSR
                this._renderGBuffer();
                // Run SSR
                this._renderSSR();
            }
            this.postProcessing.render(this.clock.getDelta());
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
            stencilBuffer: false
        };
        
        this.gBufferTargets = {
            color: new THREE.WebGLRenderTarget(width, height, params),
            depth: new THREE.WebGLRenderTarget(width, height, { ...params, format: THREE.DepthFormat }),
            normal: new THREE.WebGLRenderTarget(width, height, params),
            metalness: new THREE.WebGLRenderTarget(width, height, { ...params, format: THREE.RedFormat }),
            roughness: new THREE.WebGLRenderTarget(width, height, { ...params, format: THREE.RedFormat })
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
                cameraPosition: { value: new THREE.Vector3() }
            }
        });
    }
    
    _renderSSR() {
        if (!this.ssr) return;
        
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
            roughness: null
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
        const trailGeo = new THREE.BufferGeometry();
        const maxPoints = 400;
        const positions = new Float32Array(maxPoints * 3);
        const colors = new Float32Array(maxPoints * 3);
        trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        trailGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const trailMat = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending
        });

        this.driftTrail = new THREE.Line(trailGeo, trailMat);
        this.driftTrail.frustumCulled = false;
        this.scene.add(this.driftTrail);

        this._trailPositions = positions;
        this._trailColors = colors;
        this._trailMaxPoints = maxPoints;
        this._trailPointCount = 0;
        this._trailLastPoint = null;
    }

    updateDriftTrail(vehicle, delta) {
        if (!this.driftTrail) return;
        if (!vehicle || !vehicle.position) return;

        const isDrifting = vehicle.isDrifting && vehicle.getSpeedKmh() > 30;
        const pos = vehicle.position;

        if (isDrifting) {
            if (!this._trailLastPoint || pos.distanceTo(this._trailLastPoint) > 0.4) {
                this._driftTrailPoints.push({ x: pos.x, y: pos.y + 0.15, z: pos.z });
                this._trailLastPoint = pos.clone();
            }
        } else {
            if (this._driftTrailPoints.length > 0) {
                this._driftTrailPoints.shift();
            }
        }

        const maxLen = 200;
        while (this._driftTrailPoints.length > maxLen) {
            this._driftTrailPoints.shift();
        }

        const count = this._driftTrailPoints.length;
        this._trailPointCount = count;
        if (count > 1) {
            for (let i = 0; i < count; i++) {
                const p = this._driftTrailPoints[i];
                const i3 = i * 3;
                this._trailPositions[i3] = p.x;
                this._trailPositions[i3 + 1] = p.y;
                this._trailPositions[i3 + 2] = p.z;

                const t = i / (count - 1);
                const intensity = isDrifting ? 1 : t * 0.3;
                this._trailColors[i3] = 0 * intensity;
                this._trailColors[i3 + 1] = 1 * intensity;
                this._trailColors[i3 + 2] = 1 * intensity;
            }
            this.driftTrail.geometry.attributes.position.needsUpdate = true;
            this.driftTrail.geometry.attributes.color.needsUpdate = true;
            this.driftTrail.visible = true;
        } else {
            this.driftTrail.visible = false;
        }
    }

    updateRubberMarks() {
        if (!this.tireMarksRenderer) return;

        const marks = this.physics.getRubberMarks();
        
        marks.forEach(mark => {
            // Calculate angle from mark data or use vehicle drift angle
            const angle = mark.angle || 0;
            this.tireMarksRenderer.addMark(
                mark.x, mark.z, angle,
                mark.intensity, mark.color, 0.3, mark.temp
            );
        });
        
        this.tireMarksRenderer.update();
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
            lastDriftStart: 0
        };

        if (this.audio) this.audio.init();
        if (this.telemetry) this.telemetry.start();
    }

    endSession() {
        this.sessionActive = false;
        if (this.telemetry) this.telemetry.stop();

        if (this.career) {
            const driftDistance = this.physics.getVehicle()?.getSpeedKmh() * 0.1 || 0;
            this.career.recordSession(
                this.score,
                driftDistance,
                this.conesHit,
                this.lapTime,
                Date.now() - this.lastDriftTime,
                this.driftAnalytics
            );
        }
    }

    addDriftPoints(angle, speed) {
        const basePoints = Math.floor(angle * speed * 0.1);
        this.driftScore += basePoints * this.comboMultiplier;
        this.score = this.driftScore;
        this.lastDriftTime = Date.now();

        if (this.career) {
            const expGain = Math.floor(basePoints / 10);
            const moneyGain = Math.floor(basePoints / 20);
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
        if (this.eccPostProcessing) this.eccPostProcessing.dispose();
        if (this.postProcessing) this.postProcessing.dispose();
        if (this.particles) this.particles.dispose();
        if (this.weather) this.weather.dispose();
        if (this.audio) this.audio.dispose();
        if (this.renderer) this.renderer.dispose();
        if (this.lensFlare) this.lensFlare.dispose();
        if (this.volumetricLight) this.volumetricLight.dispose();
        if (this.rainOnLens) this.rainOnLens.dispose();
        if (this.autoExposure) this.autoExposure.dispose();
        if (this.ssr) this.ssr.dispose();
        if (this.snow) this.snow.dispose();
        if (this.trackside) this.trackside.dispose();
        if (this.puddles) this.puddles.dispose();
        if (this.clouds) this.clouds.dispose();
    }
}
