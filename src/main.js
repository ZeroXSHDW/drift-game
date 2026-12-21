import * as THREE from 'three';
import { Game } from './core/Game.js';
import { InputManager } from './input/InputManager.js';
import { CarManager } from './cars/CarManager.js';
import { TrackManager } from './tracks/TrackManager.js';
import { UIManager } from './ui/UIManager.js';
import { TelemetrySystem } from './telemetry/TelemetrySystem.js';
import { CareerMode } from './career/CareerMode.js';
import { AIManager } from './ai/AIManager.js';
import { CarSetupManager } from './cars/CarSetupManager.js';
import { ReplaySystem } from './racing/ReplaySystem.js';
import { LeaderboardSystem } from './racing/LeaderboardSystem.js';
import { DynamicWeatherSystem } from './core/DynamicWeather.js';
import { SetupPanel } from './ui/SetupPanel.js';
import { GarageCustomization, GaragePanel } from './ui/GarageCustomization.js';
import { GameModeManager, GAME_MODES } from './racing/GameModes.js';
import { CarWearSystem } from './cars/CarWearSystem.js';
import { RepairShopPanel } from './ui/RepairShopPanel.js';
import { ForceFeedbackSystem } from './input/ForceFeedbackSystem.js';
import { DriftZones } from './racing/DriftZones.js';
import {
    TireDeformationVisualizer,
    createTireDeformationVisualizer,
} from './visuals/TireDeformationVisualizer.js';
import { SmokeSystemV2, createSmokeSystemForVehicle } from './visuals/SmokeSystemV2.js';
import { BrakeRotorGlow, createBrakeRotorGlowSystem } from './visuals/BrakeRotorGlow.js';
import {
    SuspensionVisualizer,
    createSuspensionVisualizer,
} from './visuals/SuspensionVisualizer.js';
import { WetWeatherPhysics } from './physics/WetWeatherPhysics.js';
import { EnhancedTandemAI, createTandemBattle } from './ai/EnhancedTandemAI.js';
import { AdvancedDifferential, createDifferential } from './physics/AdvancedDifferential.js';
import { ClutchSystem, createClutchSystem } from './physics/ClutchSystem.js';
import { Aerodynamics, createAerodynamics } from './physics/Aerodynamics.js';
import { EngineTransmission, createEngineTransmission } from './physics/EngineTransmission.js';
import {
    SuspensionKinematics,
    createSuspensionKinematics,
} from './physics/SuspensionKinematics.js';
import { TrackSurfaceDetail, enhanceTrackGeometry } from './tracks/TrackSurfaceDetail.js';
import { VehicleDynamicsIntegrator } from './physics/VehicleDynamicsIntegrator.js';
import { TPMSystem } from './systems/TPMSystem.js';
import { SharingSystem } from './systems/SharingSystem.js';
import { PerformanceBenchmark } from './systems/PerformanceBenchmark.js';
import { EnhancedForceFeedback } from './input/EnhancedForceFeedback.js';
import { AdvancedAudio } from './core/AdvancedAudio.js';
import { ControlsReference, initControlsReference } from './ui/ControlsReference.js';
import { DriverAidsPanel } from './ui/DriverAidsPanel.js';
import { SystemsDashboard } from './ui/SystemsDashboard.js';
import { ReplayImportPanel } from './ui/ReplayImportPanel.js';
import { LiveryEditor } from './ui/LiveryEditor.js';
import { LiveryEditorPanel } from './ui/LiveryEditorPanel.js';
import { ReplayEditor } from './racing/ReplayEditor.js';
import { ReplayEditorPanel } from './ui/ReplayEditorPanel.js';
import { GhostLeaderboards } from './racing/GhostLeaderboards.js';
import { GhostLeaderboardPanel } from './ui/GhostLeaderboardPanel.js';
import { DrivingCoach } from './ai/DrivingCoach.js';
import { DrivingCoachHUD } from './ui/DrivingCoachHUD.js';
import { DriftHUD } from './ui/DriftHUD.js';
import { carDetailBuilder } from './cars/DetailBuilder.js';
import './style.css';

// Heavy optional systems (AdvancedTelemetrySystem, DynamicTrackEvolution,
// LiveryEditor, TrackEditor, VRSystem) are lazy-loaded on
// demand via dynamic import() to keep the initial bundle small.
// EnhancedAIManager is now the default AI system for superior driving behavior.

class DriftGame {
    constructor() {
        this.game = new Game();
        this.input = new InputManager();
        this.cars = new CarManager();
        this.tracks = new TrackManager();
        this.ui = new UIManager(this);
        this.telemetry = new TelemetrySystem({ maxFrames: 7200 });
        this.career = new CareerMode();
        this.ai = null;
        this.enhancedAI = null;

        // New systems
        this.setupManager = new CarSetupManager();
        this.replaySystem = new ReplaySystem({ maxFrames: 36000 });
        this.leaderboards = new LeaderboardSystem();
        this.dynamicWeather = null;
        this.setupPanel = null;

        // Garage customization
        this.garage = null;
        this.garagePanel = null;

        // Game modes
        this.gameModes = null;

        // Car damage system
        this.game.damageSystem = null;

        // Car wear system
        this.wearSystem = null;
        this.repairShop = null;

        // Force feedback
        this.forceFeedback = null;

        // Advanced tire & visual systems
        this.tireVisualizer = null;
        this.smokeSystem = null;
        this.updateSmoke = null;
        this.brakeGlowSystem = null;
        this.suspensionVisualizer = null;
        this.wetWeatherPhysics = null;
        this.enhancedTandemAI = null;

        // Advanced powertrain systems
        this.differential = null;
        this.clutchSystem = null;
        this.aerodynamics = null;
        this.engineTransmission = null;
        this.suspensionKinematics = null;
        this.trackSurfaceDetail = null;

        // Enhanced feedback systems
        this.enhancedForceFeedback = null;
        this.advancedAudio = null;
        this.controlsReference = null;
        this.driverAidsPanel = null;
        this.tpmSystem = null;
        this.sharingSystem = null;
        this.performanceBenchmark = null;
        this.systemsDashboard = null;
        this.replayImportPanel = null;
        this.liveryEditor = null;
        this.liveryEditorPanel = null;
        this.replayEditor = null;
        this.replayEditorPanel = null;
        this.ghostLeaderboards = null;
        this.ghostLeaderboardPanel = null;
        this.drivingCoach = null;
        this.drivingCoachHUD = null;
        this.driftHUD = null;

        // Unified vehicle dynamics integrator
        this.vehicleIntegrator = null;

        // Lazy-loaded heavy systems (loaded on demand)
        this.advancedTelemetry = null;
        this.trackEvolution = null;
        this.enhancedAI = null;
        this.trackEditor = null;
        this.vrSystem = null;

        this.lastTime = 0;
        this.driftComboTimer = 0;
        this.driftComboMultiplier = 1;
        this._hudEls = null;
        this._driftZoneEls = null;
        this._handbrakeEl = null;

        // Timeout/interval handles for cleanup
        this._tipInterval = null;
        this._handbrakeTimeout = null;
        this._surfaceIndicatorTimeout = null;
        this._driftPopupTimeout = null;
        this.surfaceFlashTimeout = null;

        // Race state
        this.isPaused = false;
        this.countdownActive = false;
        this.countdownValue = 3;
        this.countdownTime = 0;

        // Race progression
        this.raceLaps = 3;
        this.raceLapsCompleted = 0;
        this.raceComplete = false;

        // Tutorial hints
        this.hintsShown = new Set();
        this.hintTimer = 0;
        this.currentHint = null;

        // Race position tracking
        this.racePositions = []; // {id, name, progress, lap, position}
        this.totalRacers = 1;

        // Score popup system (floating point text near car during drift)
        this.scorePopups = []; // {text, x, y, z, life, color, size}

        // Off-track detection state (auto-reset when off racing line too long)
        // Timer and thresholds are configurable for tuning per track or preference
        this._offTrackTimer = 0;
        this.offTrackResetAfterS = 1.5; // Seconds off-ribbon before auto-reset (primary ribbon check)
        this.offTrackGripFallbackS = 2.0; // Seconds of low grip before auto-reset (fallback check)
        this.offTrackGripThreshold = 0.45; // Grip below which surface is considered "off-track"
        this._wasOffTrackLastFrame = false; // Detect off→on transitions for clean timer resets

        // Throttle/brake smoothing for keyboard (analog feel)
        this.throttleInput = 0;
        this.brakeInput = 0;
        this.throttleAccel = 8;
        this.throttleDecay = 6;
        this.brakeAccel = 8;
        this.brakeDecay = 6;

        // Expose for track lap detection
        window.driftGame = this;

        this.init();
    }

    /**
     * Cleanup all timers, intervals, and event listeners on page unload
     * to prevent memory leaks and phantom timers.
     */
    _cleanup() {
        // Clear all tracked intervals and timeouts
        if (this._tipInterval) {
            clearInterval(this._tipInterval);
            this._tipInterval = null;
        }
        if (this._handbrakeTimeout) {
            clearTimeout(this._handbrakeTimeout);
            this._handbrakeTimeout = null;
        }
        if (this._surfaceIndicatorTimeout) {
            clearTimeout(this._surfaceIndicatorTimeout);
            this._surfaceIndicatorTimeout = null;
        }
        if (this._driftPopupTimeout) {
            clearTimeout(this._driftPopupTimeout);
            this._driftPopupTimeout = null;
        }
        if (this.surfaceFlashTimeout) {
            clearTimeout(this.surfaceFlashTimeout);
            this.surfaceFlashTimeout = null;
        }
    }

    async init() {
        // Parse URL parameters and store for application after initialization
        const urlParams = new URLSearchParams(window.location.search);
        const urlTrackParam = urlParams.get('track');
        const urlCarParam = urlParams.get('car');

        this.updateLoading(10, 'Initializing renderer...');

        let coreOk = false;
        try {
            await this.game.init();
            this.game.career = this.career;
            // Game modes are constructed with this DriftGame instance but they
            // read world state via .physics/.scene/.driftGame, which live on the
            // inner Game. Expose them here so every mode works.
            this.physics = this.game.physics;
            this.scene = this.game.scene;
            this.driftGame = this;
            this.updateLoading(25, 'Loading cars...');

            await this.cars.init(this.game.scene, this.game.physics, { useGLTF: false });
            this.updateLoading(45, 'Loading tracks...');

            await this.tracks.init(this.game.scene, this.game.physics);

            // Apply URL parameters AFTER initialization (so they don't get overridden by defaults)
            if (urlTrackParam) {
                console.warn(`URL track parameter: ${urlTrackParam}`);
                this.tracks.selectTrack(urlTrackParam);
            }

            if (urlCarParam) {
                console.warn(`URL car parameter: ${urlCarParam}`);
                this.cars.selectCar(urlCarParam);
            }
            this.updateLoading(65, 'Initializing physics & weather...');

            coreOk = true;
        } catch (e) {
            console.error('Core init failed:', e);
            this.updateLoading(65, 'Core init failed, running in menu-only mode.');
        }

        // Initialize optional subsystems defensively so one failure never blocks
        // game startup (menu, start button, and game loop must always work).
        if (coreOk) {
            try {
                // Initialize track surface manager for current track
                const currentTrack = this.tracks.getCurrentTrack();
                if (currentTrack) {
                    this.game.physics.trackSurfaceManager.init(currentTrack.id);
                }

                // Connect environment map to cars for PBR reflections
                this.cars.setEnvironmentMap(this.game.environment.getTexture());

                // Initialize advanced tire deformation visualizer
                const vehicle = this.game.physics.getVehicle();
                if (vehicle && vehicle.tireModels) {
                    const carMesh = this.cars.getCarMesh();
                    if (carMesh) {
                        this.tireVisualizer = createTireDeformationVisualizer(
                            carMesh,
                            vehicle.tireModels
                        );
                    }
                }

                // Initialize volumetric smoke system
                if (vehicle) {
                    const { smokeSystem, update: updateSmoke } = createSmokeSystemForVehicle(
                        vehicle,
                        this.game.scene
                    );
                    this.smokeSystem = smokeSystem;
                    this.updateSmoke = updateSmoke;
                }

                // Initialize brake rotor glow system
                const carMesh = this.cars.getCarMesh();
                if (carMesh && vehicle) {
                    this.brakeGlowSystem = createBrakeRotorGlowSystem(carMesh, {
                        maxTemp: 1200,
                        enableBloom: true,
                        particleSparks: true,
                    });
                }

                // Initialize suspension visualizer
                if (carMesh && vehicle) {
                    this.suspensionVisualizer = createSuspensionVisualizer(carMesh, vehicle, {
                        showSprings: true,
                        showDampers: true,
                        showTravelIndicators: true,
                        showBumpStops: true,
                    });
                }

                // Initialize wet weather physics
                const track = this.tracks.getCurrentTrack();
                if (track && track.bounds) {
                    this.wetWeatherPhysics = new WetWeatherPhysics({
                        maxWaterDepth: 0.008,
                        sprayEnabled: true,
                        sprayIntensityMult: 1.0,
                    });
                    this.wetWeatherPhysics.initializeTrack(track.bounds);

                    // Add spray particle system to scene
                    const sprayMesh = this.wetWeatherPhysics.getSprayMesh();
                    if (sprayMesh) {
                        this.game.scene.add(sprayMesh);
                    }

                    // Make accessible globally for UI
                    this.game.wetWeatherPhysics = this.wetWeatherPhysics;
                    window.wetWeatherPhysics = this.wetWeatherPhysics;
                }

                // Initialize advanced powertrain systems
                const currentCar = this.cars.getCurrentCar();
                if (currentCar && vehicle) {
                    this.initializePowertrainSystems(currentCar, vehicle);
                }

                // Apply car detail builder to current car mesh
                if (this.cars.getCarMesh()) {
                    this.applyCarDetails();
                }

                // Set weather references in game
                this.game.weather.setSunLight(this.game.sunLight);
                this.game.weather.setAmbientLight(this.game.ambientLight);

                // Initialize dynamic weather system
                this.dynamicWeather = new DynamicWeatherSystem(this.game.weather, {
                    enabled: true,
                });
                this.game.dynamicWeather = this.dynamicWeather;

                // Initialize audio on first interaction
                this.game.audio.init();

                // Set initial car sound profile
                if (currentCar && currentCar.engineSound && this.game.audio.setCarSoundProfile) {
                    this.game.audio.setCarSoundProfile(currentCar.engineSound);
                }

                // Initialize setup manager for current car
                if (currentCar) {
                    this.setupManager.init(currentCar.id, currentCar.specs);
                    // Load saved setup if exists
                    const savedSetup = localStorage.getItem(`driftGame_setup_${currentCar.id}`);
                    if (savedSetup) {
                        this.setupManager.importSetup(currentCar.id, savedSetup);
                    }
                    // Apply setup to vehicle
                    this.setupManager.applyToVehicle(this.game.physics.vehicle);
                }

                // Initialize setup panel
                this.setupPanel = new SetupPanel(this, this.setupManager);
                this.setupPanel.init();

                // Initialize garage customization
                this.garage = new GarageCustomization(this.cars, this.game.scene);
                this.garagePanel = new GaragePanel(this, this.garage);
                this.garagePanel.init();

                // Game modes
                this.gameModes = new GameModeManager(this);
                this.gameModes.setMode(GAME_MODES.FREE_ROAM);

                // Initialize car damage system (from Game class)
                if (this.game.damageSystem) {
                    this.game.damageSystem.carManager = this.cars;
                    const carMesh = this.cars.getCarMesh();
                    if (carMesh) {
                        this.game.damageSystem.init();
                    }
                }

                // Initialize car wear system
                this.wearSystem = new CarWearSystem(this.cars, {
                    wearEnabled: true,
                    tireWearRate: 1.0,
                    brakeWearRate: 1.0,
                    engineWearRate: 1.0,
                    suspensionWearRate: 1.0,
                    drivetrainWearRate: 1.0,
                });
                if (currentCar) {
                    this.wearSystem.init(currentCar.id, currentCar.specs);
                }

                // Initialize repair shop panel
                this.repairShop = new RepairShopPanel(
                    this,
                    this.wearSystem,
                    this.game.damageSystem
                );
                this.repairShop.init();

                // Initialize replay system
                this.replaySystem.loadFromLocalStorage('last');

                // Initialize force feedback system
                this.forceFeedback = new ForceFeedbackSystem({
                    enabled: true,
                    autoDetect: true,
                    alignGain: 1.0,
                    slipGain: 0.8,
                    curbGain: 1.2,
                    collisionGain: 1.5,
                    engineGain: 0.3,
                    roadGain: 0.4,
                });
                await this.forceFeedback.init(this.game.physics.vehicle, this.game.physics);

                // Initialize Drift Zones for competitive scoring (D1-style)
                this.driftZones = new DriftZones(this.game.scene, this.tracks.currentTrackId);
                this.driftZones.game = this; // Reference for audio/UI callbacks

                // Initialize Enhanced Tandem AI for tandem battles
                if (!this.enhancedTandemAI) {
                    this.enhancedTandemAI = new EnhancedTandemAI({
                        targetGap: 2.5,
                        minGap: 1.0,
                        maxGap: 8.0,
                        angleMatchSpeed: 2.5,
                        angleTolerance: 0.12,
                        transitionReactionTime: 0.12,
                        skillLevels: {
                            novice: {
                                reactionTime: 0.35,
                                precision: 0.6,
                                aggression: 0.3,
                                consistency: 0.5,
                            },
                            amateur: {
                                reactionTime: 0.25,
                                precision: 0.75,
                                aggression: 0.5,
                                consistency: 0.7,
                            },
                            pro: {
                                reactionTime: 0.15,
                                precision: 0.9,
                                aggression: 0.7,
                                consistency: 0.9,
                            },
                            champion: {
                                reactionTime: 0.08,
                                precision: 0.98,
                                aggression: 0.85,
                                consistency: 0.98,
                            },
                        },
                    });
                }

                // Heavy optional editors & debuggers (LiveryEditor, TrackEditor, VRSystem, EnhancedAI,
                // DynamicTrackEvolution) are lazy-loaded on demand via their keyboard/menu toggles
                // rather than allocating 2048x2048 canvases and extra AI meshes on cold startup!
                this.advancedTelemetry = null;
                this.trackEvolution = null;
                this.liveryEditor = null;
                this.enhancedAI = null;
                this.trackEditor = null;
                this.vrSystem = null;
            } catch (e) {
                console.error('Optional subsystems init failed:', e);
                // Continue with core functionality even if optional systems fail
            }
        }

        this.updateLoading(85, 'Setting up UI...');

        await this.ui.init();

        // Initialize Drift HUD
        this.driftHUD = new DriftHUD({
            enabled: true,
            position: 'bottom-center',
            scale: 1.0,
            showAngleArc: true,
            showStyleMeter: true,
            showInitiationMethod: true,
            showCounterSteer: true,
            showTireTelemetry: true,
            showGearIndicator: true,
            showSpeedometer: true,
            showDriftScore: true,
            showPhaseLabel: true,
        });
        this.driftHUD.init();

        this.updateLoading(100, 'Ready!');

        this.setupEventListeners();

        // Game loop will be started by startGame() when user clicks "Start Race"
        // The startGame() method (lines 1554+) handles this defensively

        // Auto-start game with default car/track after a brief delay
        // This gives the browser time to render the initial scene
        // Game will auto-load and auto-play even if no car/track is selected
        setTimeout(() => {
            // First, ensure the menu is hidden
            this.ui.hideMenu();
            // Then hide the loading screen
            this.hideLoadingScreen();
            // Start the game if not already running
            if (!this.game.running) {
                this.startGame();
            }
        }, 300);
    }
    updateLoading(percent, text) {
        const progress = document.getElementById('loading-progress');
        const loadingText = document.getElementById('loading-text');
        if (progress) {
            progress.style.width = percent + '%';
        }
        if (loadingText) {
            loadingText.textContent = text;
        }

        // Rotate loading tips
        if (!this._loadingTips) {
            this._loadingTips = [
                'Tip: Use handbrake (Space) to initiate drifts, then counter-steer to hold the angle',
                'Tip: Shift (Boost) gives you extra power for high-speed entries',
                'Tip: Adjust tire pressure in the Setup panel (Ctrl+S) for different tracks',
                'Tip: Brake balance (Ctrl+S) affects stability under braking',
                'Tip: Camera modes (C) - Chase, Hood, Cockpit, Top-Down, Cinematic',
                'Tip: Reset to track (R) if you get stuck or spin out',
                'Tip: Tire temperature affects grip - keep them in the optimal range (80-110°C)',
                'Tip: Brake temperature affects stopping power - avoid overheating',
                'Tip: Track surface evolves - rubber builds up on the racing line',
                'Tip: Weather affects grip - wet conditions reduce traction significantly',
                'Tip: Use the mini-map (bottom right) to anticipate corners',
                'Tip: Shift lights indicate optimal gear change points',
                'Tip: Differential settings (Ctrl+S) affect power delivery in corners',
                'Tip: Aerodynamics (Ctrl+S) affect high-speed stability',
                'Tip: Press M for game modes: Free Roam, Time Trial, Drift Battle, Gymkhana',
            ];
            this._tipIndex = 0;
            this._tipInterval = null;
        }

        const tipEl = document.getElementById('loading-tip');
        if (tipEl && this._loadingTips) {
            tipEl.textContent = this._loadingTips[this._tipIndex];
            tipEl.classList.add('visible');

            // Rotate tip every 3 seconds
            if (this._tipInterval) {
                clearInterval(this._tipInterval);
            }
            this._tipInterval = setInterval(() => {
                this._tipIndex = (this._tipIndex + 1) % this._loadingTips.length;
                if (tipEl) {
                    tipEl.classList.remove('visible');
                    setTimeout(() => {
                        tipEl.textContent = this._loadingTips[this._tipIndex];
                        tipEl.classList.add('visible');
                    }, 300);
                }
            }, 3000);
        }
    }

    hideLoadingScreen() {
        const loading = document.getElementById('loading-screen');
        if (loading) {
            loading.classList.add('hidden');
        }
        // Clear loading tip interval
        if (this._tipInterval) {
            clearInterval(this._tipInterval);
            this._tipInterval = null;
        }
    }

    setupEventListeners() {
        const btnStart = document.getElementById('btn-start');
        const btnCars = document.getElementById('btn-cars');
        const btnTracks = document.getElementById('btn-tracks');
        const btnSettings = document.getElementById('btn-settings');
        if (btnStart) {
            btnStart.addEventListener('click', () => {
                if (this.game.running) {
                    this.ui.hideMenu();
                    this.game.sessionActive = true;
                    this.isPaused = false;
                } else {
                    this.startGame();
                }
            });
        }
        if (btnCars) {
            btnCars.addEventListener('click', () => this.ui.showCarSelection());
        }
        if (btnTracks) {
            btnTracks.addEventListener('click', () => this.ui.showTrackSelection());
        }
        if (btnSettings) {
            btnSettings.addEventListener('click', () => this.ui.showSettings());
        }

        // Top-Left Motorsport Quick Toolbar Buttons
        document
            .getElementById('btn-open-garage')
            ?.addEventListener('click', () => this.toggleShowroom());
        document
            .getElementById('btn-toggle-tandem')
            ?.addEventListener('click', () => this.toggleTandemLead());
        document
            .getElementById('btn-toggle-neon')
            ?.addEventListener('click', () => this.cycleNeonUnderglow());
        document
            .getElementById('btn-cycle-mode')
            ?.addEventListener('click', () => this.showModeMenu());
        document
            .getElementById('btn-open-setup')
            ?.addEventListener('click', () => this.toggleSetupPanel());
        document
            .getElementById('btn-cycle-weather')
            ?.addEventListener('click', () => this.cycleAtmospherePreset());
        document.getElementById('btn-cycle-cam')?.addEventListener('click', () => {
            this.game.nextCameraMode();
            const camNames = [
                'Drift Chase',
                'Action Low',
                'Wide Chase',
                'Drift Cam', // NEW - optimized for drift
                'Hood Cam',
                'Cockpit', // NEW - renamed from Bumper Cam
                'Tandem Battle', // NEW - tracks both cars
                'Replay Cinematic', // NEW - cinematic angles
                'Drone/Helicopter',
            ];
            this.ui.showDriftMessage(
                `CAMERA: ${camNames[this.game.cameraMode % camNames.length]}`,
                0,
                'info'
            );
        });
        document.getElementById('btn-toggle-telem')?.addEventListener('click', () => {
            this.game.advancedTelemetry?.toggle();
        });
        document.getElementById('btn-toggle-help')?.addEventListener('click', () => {
            document.getElementById('controls-drawer')?.classList.toggle('collapsed');
        });
        document.getElementById('btn-close-help')?.addEventListener('click', () => {
            document.getElementById('controls-drawer')?.classList.add('collapsed');
        });

        // Auto-collapse controls cheat-sheet after 14s so the left viewport stays ultra-clean
        setTimeout(() => {
            document.getElementById('controls-drawer')?.classList.add('collapsed');
        }, 14000);

        window.addEventListener('keydown', e => this.handleUnifiedKeyDown(e));
        window.addEventListener('keyup', e => this.input.onKeyUp(e));
        // Mobile: build the on-screen steer joystick + pedal buttons (no-op on
        // non-touch desktop user agents). Must run before the first frame so
        // getSteerAxis()/getThrottle() already see touch-driven state.
        this.input.setupTouchControls();
        window.addEventListener('resize', () => this.game.onResize());
        window.addEventListener('gamepadconnected', e => {
            console.warn('Gamepad connected:', e.gamepad.id);
        });

        window.addEventListener('gamepaddisconnected', _e => {
            console.warn('Gamepad disconnected');
        });

        // Cleanup on page unload - prevents memory leaks from intervals/timeouts
        window.addEventListener('beforeunload', () => this._cleanup());
    }

    toggleShowroom() {
        if (this.ui.menuVisible) {
            this.ui.hideMenu();
            if (!this.countdownActive) {
                this.game.sessionActive = true;
            }
        } else {
            this.hidePauseMenu();
            this.ui.showMenu();
        }
    }

    cycleAtmospherePreset(forcedIndex = null) {
        const presets = [
            { label: 'Dry Day', tod: 'day', rain: 0 },
            { label: 'Sunset', tod: 'sunset', rain: 0 },
            { label: 'Night', tod: 'night', rain: 0.1 },
            { label: 'Wet Rain', tod: 'night', rain: 0.75 },
        ];
        this._atmoIdx =
            forcedIndex !== null ? forcedIndex : ((this._atmoIdx || 0) + 1) % presets.length;
        const p = presets[this._atmoIdx];
        if (this.game.weather) {
            this.game.weather.setTimeOfDay?.(p.tod);
            this.game.weather.setRain?.(p.rain);
        }
        // Auto-light JDM neon underglow at night for midnight street-drift atmosphere
        if (p.tod === 'night' && this.cars && !this.cars.underglowEnabled) {
            this.cars.toggleUnderglow(true);
            document.getElementById('btn-toggle-neon')?.classList.add('active-pill');
        }
        const wBadge = document.getElementById('weather-value');
        if (wBadge) {
            wBadge.textContent = p.label;
        }
        this.ui.showDriftMessage(`SKY: ${p.label.toUpperCase()}`, 0, 'info');
    }

    handleUnifiedKeyDown(e) {
        // Handle game-specific keys first (before routing to InputManager)

        // Weather control keys 1-4 (skipped while photo mode is active,
        // since photo filters 1-6 use the same number keys)
        if (!this.game.photo.isActive() && this.game.weather) {
            if (e.key === '1') {
                e.preventDefault();
                this.cycleAtmospherePreset(0);
            }
            if (e.key === '2') {
                e.preventDefault();
                this.cycleAtmospherePreset(1);
            }
            if (e.key === '3') {
                e.preventDefault();
                this.cycleAtmospherePreset(2);
            }
            if (e.key === '4') {
                e.preventDefault();
                this.cycleAtmospherePreset(3);
            }
        }

        // Toggle Advanced Telemetry Graphs with F2 (in-session only, so the F1-F6
        // quick game-mode keys still work in the menu/paused state)
        if (e.key === 'F2' && this.game.sessionActive) {
            e.preventDefault();
            this.game.advancedTelemetry?.toggle();
            return;
        }

        // Toggle Controls Guide with H
        if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            document.getElementById('controls-drawer')?.classList.toggle('collapsed');
            return;
        }

        // Toggle Driver Aids Panel with F3 (in-session only)
        if (e.key === 'F3' && !e.ctrlKey && !e.metaKey && !e.altKey && this.game.sessionActive) {
            e.preventDefault();
            if (this.driverAidsPanel) {
                this.driverAidsPanel.toggle();
            }
            return;
        }

        // Run Performance Benchmark with F4 (in-session only)
        if (e.key === 'F4' && !e.ctrlKey && !e.metaKey && !e.altKey && this.game.sessionActive) {
            e.preventDefault();
            this.runPerformanceBenchmark();
            return;
        }

        // Export Replay Share Code with F5 (in-session only)
        if (e.key === 'F5' && !e.ctrlKey && !e.metaKey && !e.altKey && this.game.sessionActive) {
            e.preventDefault();
            this.exportReplayShareCode();
            return;
        }

        // Export Setup Share Code with F6 (in-session only)
        if (e.key === 'F6' && !e.ctrlKey && !e.metaKey && !e.altKey && this.game.sessionActive) {
            e.preventDefault();
            this.exportSetupShareCode();
            return;
        }

        // Export Telemetry CSV with F7 (in-session only)
        if (e.key === 'F7' && !e.ctrlKey && !e.metaKey && !e.altKey && this.game.sessionActive) {
            e.preventDefault();
            this.exportTelemetryCSV();
            return;
        }

        // Toggle Systems Dashboard with F8 (in-session only)
        if (e.key === 'F8' && !e.ctrlKey && !e.metaKey && !e.altKey && this.game.sessionActive) {
            e.preventDefault();
            if (this.systemsDashboard) {
                this.systemsDashboard.toggle();
            }
            return;
        }

        // Toggle Replay Import Panel with F9 (in-session only)
        if (e.key === 'F9' && !e.ctrlKey && !e.metaKey && !e.altKey && this.game.sessionActive) {
            e.preventDefault();
            if (this.replayImportPanel) {
                this.replayImportPanel.toggle();
            }
            return;
        }

        // Toggle Livery Editor with F10 — prefer the functional panel, fall back to core editor
        if (e.key === 'F10' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            if (this.liveryEditorPanel) {
                this.liveryEditorPanel.toggle();
            } else if (this.liveryEditor) {
                this.ui.showDriftMessage('Livery Editor toggled', 2000, 'info');
            }
            return;
        }

        // Toggle Replay Editor with F11 — prefer the functional panel, fall back to core editor
        if (e.key === 'F11' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            if (this.replayEditorPanel) {
                this.replayEditorPanel.toggle();
            }
            return;
        }

        // Toggle Driving Coach with F12
        if (e.key === 'F12' && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            if (this.drivingCoach) {
                if (this.drivingCoach.isActive) {
                    this.drivingCoach.stop();
                    if (this.drivingCoachHUD) {
                        this.drivingCoachHUD.hide();
                    }
                    this.ui.showDriftMessage('Driving Coach stopped', 2000, 'info');
                } else {
                    const track = this.tracks.getCurrentTrack();
                    if (track) {
                        const sectors = track.sectors || [];
                        if (this.ghostLeaderboards) {
                            this.ghostLeaderboards
                                .getGhostForRace(track.id, { rank: 1 })
                                .then(wrGhost => {
                                    this.drivingCoach.start(track.id, sectors, wrGhost);
                                    if (this.drivingCoachHUD) {
                                        this.drivingCoachHUD.show();
                                    }
                                    this.ui.showDriftMessage(
                                        'Driving Coach started - Real-time feedback active',
                                        3000,
                                        'success'
                                    );
                                })
                                .catch(() => {
                                    this.drivingCoach.start(track.id, sectors, null);
                                    if (this.drivingCoachHUD) {
                                        this.drivingCoachHUD.show();
                                    }
                                    this.ui.showDriftMessage(
                                        'Driving Coach started (no reference ghost)',
                                        3000,
                                        'success'
                                    );
                                });
                        } else {
                            this.drivingCoach.start(track.id, sectors, null);
                            if (this.drivingCoachHUD) {
                                this.drivingCoachHUD.show();
                            }
                            this.ui.showDriftMessage('Driving Coach started', 3000, 'success');
                        }
                    } else {
                        this.ui.showDriftMessage('No track loaded', 2000, 'warning');
                    }
                }
            }
            return;
        }

        // Toggle Ghost Leaderboard Panel with L

        // Toggle Ghost Leaderboards with L
        if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            if (this.ghostLeaderboards) {
                const track = this.tracks.getCurrentTrack();
                if (track) {
                    const lb = this.ghostLeaderboards.getLeaderboard(track.id, {
                        type: 'global',
                        limit: 10,
                    });
                    if (lb && lb.entries.length > 0) {
                        let msg = `Top 10 for ${track.name}:\n`;
                        lb.entries.forEach((entry, i) => {
                            const time = (entry.time / 1000).toFixed(3);
                            msg += `${i + 1}. ${entry.driverName} - ${time}s (${entry.carId})\n`;
                        });
                        this.ui.showDriftMessage(msg, 8000, 'info');
                    } else {
                        this.ui.showDriftMessage(
                            'No leaderboard data for this track',
                            3000,
                            'info'
                        );
                    }
                }
            }
            return;
        }

        // Toggle JDM Tandem Lead Rival Car with T
        if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            this.toggleTandemLead();
            return;
        }

        // Cycle JDM Neon Underglow with U
        if ((e.key === 'u' || e.key === 'U') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            this.cycleNeonUnderglow();
            return;
        }

        // Initialize Advanced Audio on first key press (requires user gesture)
        if (this.advancedAudio && !this.advancedAudio.initialized) {
            this.advancedAudio.initialize().catch(err => console.warn('Audio init failed:', err));
        }

        // Manual Paddle Gear Shift: Q = Downshift (rev-match blip), E = Upshift
        if (
            (e.key === 'q' || e.key === 'Q') &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey &&
            !this.ui?.menuVisible
        ) {
            e.preventDefault();
            this.shiftManualGear(-1);
            return;
        }
        if (
            (e.key === 'e' || e.key === 'E') &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey &&
            !this.ui?.menuVisible
        ) {
            e.preventDefault();
            this.shiftManualGear(1);
            return;
        }

        // Setup panel - S key (when not in session or with modifier)
        if (e.key === 's' || e.key === 'S') {
            if (!this.game.sessionActive || e.ctrlKey || e.metaKey) {
                e.preventDefault();
                this.toggleSetupPanel();
            }
        }

        // Replay - V key (no modifier: Ctrl+V is the VR toggle)
        if ((e.key === 'v' || e.key === 'V') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            if (!this.game.sessionActive && this.replaySystem) {
                this.replaySystem.toggle();
            }
        }

        // Toggle Cinematic Camera during replay - C key (when replay is playing)
        if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            if (this.replaySystem && this.replaySystem.isPlaying) {
                const cinematicCam = this.replaySystem.getCinematicCamera?.();
                if (cinematicCam) {
                    cinematicCam.enabled = !cinematicCam.enabled;
                    this.ui.showDriftMessage(
                        cinematicCam.enabled ? 'Cinematic Camera ON' : 'Cinematic Camera OFF',
                        0,
                        'info'
                    );
                }
            }
        }

        // Leaderboards - L key (no modifier: Ctrl+L is the livery editor)
        if ((e.key === 'l' || e.key === 'L') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            if (!this.game.sessionActive) {
                this.showLeaderboards();
            }
        }

        // Dynamic weather toggle - Ctrl+W
        if ((e.key === 'w' || e.key === 'W') && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            this.toggleDynamicWeather();
        }

        // Wet Weather Physics toggle - Shift+W
        if ((e.key === 'w' || e.key === 'W') && e.shiftKey && !e.ctrlKey && !e.metaKey) {
            e.preventDefault();
            this.toggleWetWeather();
        }

        // Garage customization - G key with modifier (when not in session)
        if (e.key === 'g' || e.key === 'G') {
            if (!this.game.sessionActive && (e.ctrlKey || e.metaKey) && this.garagePanel) {
                e.preventDefault();
                this.toggleGarage();
            }
        }

        // Game Mode Selection - M key works anytime
        if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            if (this.gameModes) {
                e.preventDefault();
                this.showModeMenu();
            }
        }

        // Quick mode keys (when not in session)
        if (!this.game.sessionActive && this.gameModes) {
            if (e.key === 'F1') {
                e.preventDefault();
                this.gameModes.setMode(GAME_MODES.FREE_ROAM);
            }
            if (e.key === 'F2') {
                e.preventDefault();
                this.gameModes.setMode(GAME_MODES.TIME_TRIAL);
            }
            if (e.key === 'F3') {
                e.preventDefault();
                this.gameModes.setMode(GAME_MODES.DRIFT_BATTLE);
            }
            if (e.key === 'F4') {
                e.preventDefault();
                this.gameModes.setMode(GAME_MODES.TOUGE);
            }
            if (e.key === 'F5') {
                e.preventDefault();
                this.gameModes.setMode(GAME_MODES.GYMKHANA);
            }
            if (e.key === 'F6') {
                e.preventDefault();
                this.gameModes.setMode(GAME_MODES.CHECKPOINT_RUSH);
            }
        }

        // Drift setup preset toggle (Shift+D so plain D stays dedicated to steering right)
        if ((e.key === 'd' || e.key === 'D') && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            this.cycleDriftPreset();
            return;
        }

        // Track cycling (T key - cycles through available tracks in current mode)
        if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            this.cycleTrack();
        }

        // Photo mode (no modifier: Ctrl+P is the browser print dialog)
        if ((e.key === 'p' || e.key === 'P') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            this.game.photo.toggle();
        }

        // Showroom Garage (G key opens live 3D car & track selector; Shift+G toggles ghost)
        if ((e.key === 'g' || e.key === 'G') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            if (e.shiftKey) {
                this.toggleGhost();
            } else {
                this.toggleShowroom();
            }
            return;
        }

        // Screenshot in photo mode
        if ((e.key === 'Enter' || e.key === ' ') && this.game.photo.isActive()) {
            this.game.photo.capture();
        }

        // Photo mode filters
        if (this.game.photo.isActive()) {
            if (e.key === '1') {
                e.preventDefault();
                this.game.photo.setFilter('none');
            }
            if (e.key === '2') {
                e.preventDefault();
                this.game.photo.setFilter('warm');
            }
            if (e.key === '3') {
                e.preventDefault();
                this.game.photo.setFilter('cool');
            }
            if (e.key === '4') {
                e.preventDefault();
                this.game.photo.setFilter('cinematic');
            }
            if (e.key === '5') {
                e.preventDefault();
                this.game.photo.setFilter('noir');
            }
            if (e.key === '6') {
                e.preventDefault();
                this.game.photo.setFilter('vintage');
            }
        }

        // Repair shop - R key with Ctrl
        if ((e.key === 'r' || e.key === 'R') && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            this.toggleRepairShop();
        }

        // VR toggle - V key with Ctrl
        if ((e.key === 'v' || e.key === 'V') && (e.ctrlKey || e.metaKey) && this.vrSystem) {
            e.preventDefault();
            this.toggleVR();
        }

        // Track editor - T key with Ctrl
        if ((e.key === 't' || e.key === 'T') && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            this.toggleTrackEditor();
        }

        // Livery editor - L key with Ctrl
        if ((e.key === 'l' || e.key === 'L') && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            this.toggleLiveryEditor();
        }

        // Telemetry panel - F7
        if (e.key === 'F7') {
            e.preventDefault();
            this.toggleTelemetryPanel();
        }

        // Force feedback settings - F8
        if (e.key === 'F8') {
            e.preventDefault();
            this.toggleForceFeedbackPanel();
        }

        // Advanced AI debug - F9
        if (e.key === 'F9') {
            e.preventDefault();
            this.toggleAIDebug();
        }

        // Track evolution debug - F10
        if (e.key === 'F10') {
            e.preventDefault();
            this.toggleTrackEvolutionDebug();
        }

        // Escape key - close showroom if open, dismiss countdown, or toggle pause menu
        if (e.key === 'Escape') {
            e.preventDefault();
            if (this.ui.menuVisible) {
                this.ui.hideMenu();
                this.game.sessionActive = true;
                return;
            }
            if (this.countdownActive) {
                this.countdownActive = false;
                const panel = document.getElementById('countdown-panel');
                if (panel) {
                    panel.style.display = 'none';
                }
                this.game.sessionActive = true;
            } else {
                this.togglePause();
            }
            return; // Don't pass to InputManager for Escape key
        }

        // Route remaining keys to InputManager for driving controls
        this.input.onKeyDown(e);
    }

    applyCarDetails() {
        const carMesh = this.cars.getCarMesh();
        if (!carMesh) {
            return;
        }

        const currentCar = this.cars.getCurrentCar();
        if (!currentCar) {
            return;
        }

        // Get wheel positions from the vehicle
        const vehicle = this.game.physics.getVehicle();
        if (!vehicle || !vehicle.wheelPositions) {
            return;
        }

        const wheelPositions = [
            vehicle.wheelPositions.fl,
            vehicle.wheelPositions.fr,
            vehicle.wheelPositions.rl,
            vehicle.wheelPositions.rr,
        ];

        const dimensions = {
            width: 1.8,
            length: 4.5,
            height: 1.3,
        };

        try {
            carDetailBuilder.buildAllDetails(
                carMesh,
                currentCar.id,
                currentCar.bodyType || 'coupe',
                dimensions,
                wheelPositions
            );
        } catch (e) {
            console.warn('Car detail builder error:', e);
        }
    }

    initializePowertrainSystems(car, vehicle) {
        // Get car-specific presets
        const presets = {
            supra_mk4: {
                engine: '2jz_gte',
                diff: 'drift_15way',
                clutch: 'ceramic_paddle',
                aero: 'drift',
                transmission: '2jz_gte',
                suspension: 'fr_drift',
                surface: 'asphalt_worn',
            },
            rx7_fd: {
                engine: '13b_rew',
                diff: 'drift_15way',
                clutch: 'ceramic_paddle',
                aero: 'drift',
                transmission: '13b_rew',
                suspension: 'fr_drift',
                surface: 'asphalt_worn',
            },
            silvia_s15: {
                engine: 'sr20det',
                diff: 'drift_15way',
                clutch: 'ceramic_paddle',
                aero: 'drift',
                transmission: 'sr20det',
                suspension: 'fr_drift',
                surface: 'asphalt_worn',
            },
            gr86: {
                engine: 'fa20',
                diff: 'torsen_gr86',
                clutch: 'performance_organic',
                aero: 'trackday',
                transmission: 'fa20',
                suspension: 'fr_drift',
                surface: 'asphalt_new',
            },
            m3_e92: {
                engine: 's54',
                diff: 'clutch_15way',
                clutch: 'performance_organic',
                aero: 'trackday',
                transmission: 's54',
                suspension: 'fr_track',
                surface: 'asphalt_new',
            },
            skyline_r34: {
                engine: 'rb26dett',
                diff: 'electronic_modern',
                clutch: 'twin_plate',
                aero: 'timeattack',
                transmission: 'rb26dett',
                suspension: 'awd_rally',
                surface: 'asphalt_polished',
            },
            charger: {
                engine: 'ls3',
                diff: 'drift_2way',
                clutch: 'twin_plate',
                aero: 'drift_missile',
                transmission: 'ls3',
                suspension: 'classic_fr',
                surface: 'asphalt_worn',
            },
            mx5_na: {
                engine: 'fa20',
                diff: 'torsen_gr86',
                clutch: 'street_organic',
                aero: 'street',
                transmission: 'fa20',
                suspension: 'classic_fr',
                surface: 'asphalt_worn',
            },
            gt_r35: {
                engine: 'rb26dett',
                diff: 'electronic_modern',
                clutch: 'carbon_carbon',
                aero: 'timeattack',
                transmission: 'rb26dett',
                suspension: 'awd_rally',
                surface: 'asphalt_polished',
            },
            ae86: {
                engine: '4g63',
                diff: 'welded',
                clutch: 'ceramic_paddle',
                aero: 'drift_missile',
                transmission: '4g63',
                suspension: 'classic_fr',
                surface: 'asphalt_worn',
            },
        };

        const preset = presets[car.id] || presets.gr86;

        // Initialize Differential
        this.differential = createDifferential(preset.diff, {
            finalDrive: car.specs?.finalDrive || 3.7,
        });

        // Initialize Clutch System
        this.clutchSystem = createClutchSystem(preset.clutch, {
            maxTorqueCapacity: car.specs?.maxTorque || 600,
        });

        // Initialize Aerodynamics
        this.aerodynamics = createAerodynamics(preset.aero, {
            frontalArea: car.specs?.frontalArea || 2.2,
            dragCoefficient: car.specs?.dragCoefficient || 0.32,
        });

        // Initialize Engine & Transmission
        this.engineTransmission = createEngineTransmission(preset.transmission, {
            gearRatios: car.specs?.gearRatios || [3.5, 2.2, 1.5, 1.1, 0.85, 0.7],
            finalDrive: car.specs?.finalDrive || 3.7,
            maxRPM: car.specs?.redline || 7500,
            redlineRPM: car.specs?.redline || 7200,
        });

        // Initialize Suspension Kinematics
        this.suspensionKinematics = createSuspensionKinematics(preset.suspension, {
            trackWidth: car.specs?.trackWidth || 1.55,
            wheelbase: car.specs?.wheelbase || 2.65,
        });

        // Initialize Track Surface Detail
        const track = this.tracks.getCurrentTrack();
        if (track && track.geometry) {
            this.trackSurfaceDetail = enhanceTrackGeometry(track.geometry, track.bounds);
            this.trackSurfaceDetail.surfaceDetail.options.surfaces[preset.surface] =
                this.trackSurfaceDetail.surfaceDetail.options.surfaces[preset.surface];
        }

        // Store references on vehicle for physics access
        vehicle.differential = this.differential;
        vehicle.clutchSystem = this.clutchSystem;
        vehicle.aerodynamics = this.aerodynamics;
        vehicle.engineTransmission = this.engineTransmission;
        vehicle.suspensionKinematics = this.suspensionKinematics;
        vehicle.trackSurfaceDetail = this.trackSurfaceDetail;

        // Initialize Enhanced Force Feedback
        if (!this.enhancedForceFeedback) {
            this.enhancedForceFeedback = new EnhancedForceFeedback({
                maxTorque: 8.0,
                aligningMomentGain: 1.0,
                pneumaticTrailGain: 1.2,
                driftAngleGain: 1.3,
                transitionPulseGain: 2.0,
                counterSteerAssist: 0.2,
            });
        }

        // Initialize Advanced Audio (will be started on first user interaction)
        if (!this.advancedAudio) {
            this.advancedAudio = new AdvancedAudio({
                engineType: preset.engine.split('_')[0], // 'turbo', 'na', 'rotary'
                masterVolume: 0.8,
                engineVolume: 1.0,
                tireVolume: 1.0,
                transmissionVolume: 0.7,
            });
        }

        // Initialize Vehicle Dynamics Integrator
        if (!this.vehicleIntegrator) {
            this.vehicleIntegrator = new VehicleDynamicsIntegrator({
                subSteps: 4,
                enableDifferential: true,
                enableClutch: true,
                enableEngine: true,
                enableAerodynamics: true,
                enableSuspensionKinematics: true,
                enableTrackSurface: true,
                enableWetWeather: true,
            });

            // Connect all subsystems
            this.vehicleIntegrator.setSubsystems({
                tireModels: vehicle.tireModels,
                differential: this.differential,
                clutchSystem: this.clutchSystem,
                engineTransmission: this.engineTransmission,
                aerodynamics: this.aerodynamics,
                suspensionKinematics: this.suspensionKinematics,
                trackSurfaceDetail: this.trackSurfaceDetail,
                wetWeatherPhysics: this.wetWeatherPhysics,
            });
        }

        // Initialize Controls Reference
        if (!this.controlsReference) {
            this.controlsReference = initControlsReference();
        }

        // Initialize TPMS
        if (!this.tpmSystem) {
            this.tpmSystem = new TPMSystem({
                pressureLow: 1.8,
                pressureHigh: 2.6,
                tempLow: 60,
                tempOptimalMin: 80,
                tempOptimalMax: 95,
                tempHigh: 110,
                onAlert: alert => {
                    this.ui.showDriftMessage(`TPMS: ${alert.message}`, 3000, alert.severity);
                },
            });

            // Initialize with current tire state
            const tireData = {};
            for (const key of ['fl', 'fr', 'rl', 'rr']) {
                const tire = vehicle.tireModels?.[key];
                if (tire) {
                    tireData[key] = {
                        pressure: tire.pressure || 2.2,
                        temp: tire.temperature || 80,
                    };
                }
            }
            this.tpmSystem.initialize(tireData, 'medium');
        }

        // Initialize Driver Aids Panel
        if (!this.driverAidsPanel) {
            this.driverAidsPanel = new DriverAidsPanel();
            this.driverAidsPanel.create();

            // Load saved aids config
            const savedAids = localStorage.getItem('driftGame_driverAids');
            if (savedAids) {
                try {
                    const aids = JSON.parse(savedAids);
                    this.driverAidsPanel.aids = { ...this.driverAidsPanel.aids, ...aids };
                    this.driverAidsPanel.applyToGame();
                } catch (e) {
                    console.warn('Failed to load driver aids config:', e);
                }
            }
        }

        // Make driver aids globally accessible for applying to physics
        window.applyDriverAids = aids => this.applyDriverAids(aids);

        // Initialize Sharing System
        if (!this.sharingSystem) {
            this.sharingSystem = new SharingSystem({
                replayVersion: 2,
                setupVersion: 1,
                telemetryVersion: 1,
                shareCodePrefix: 'DRFT',
            });

            // Check for shared replay in URL
            const shareCode = SharingSystem.handleShareURL();
            if (shareCode) {
                const imported = this.sharingSystem.importReplay(shareCode);
                if (imported.valid) {
                    this.ui.showDriftMessage(
                        'Shared replay loaded! Press V to watch.',
                        5000,
                        'success'
                    );
                    this.replaySystem.frames = imported.frames;
                    this.replaySystem.sessionData = imported.metadata;
                }
            }
        }

        // Initialize Performance Benchmark
        if (!this.performanceBenchmark) {
            this.performanceBenchmark = new PerformanceBenchmark({
                targetFPS: 60,
                testFrames: 300,
                regressionThreshold: 0.15,
            });
        }

        // Initialize Systems Dashboard
        if (!this.systemsDashboard) {
            this.systemsDashboard = new SystemsDashboard({
                updateInterval: 100,
                maxHistoryPoints: 120,
            });
            this.systemsDashboard.create();

            // Connect to game systems
            this.systemsDashboard.onSystemToggle = (id, state) => {
                this.handleSystemToggle(id, state);
            };

            // Link to game for status updates
            this.game.systemsDashboard = this.systemsDashboard;
        }

        // Initialize Replay Import Panel
        if (!this.replayImportPanel) {
            this.replayImportPanel = new ReplayImportPanel({
                sharingSystem: this.sharingSystem,
                replaySystem: this.replaySystem,
                setupManager: this.setupManager,
                telemetry: this.telemetry,
                ui: this.ui,
            });
            this.replayImportPanel.create();
        }

        // Initialize Livery Editor
        if (!this.liveryEditor) {
            this.liveryEditor = new LiveryEditor({
                canvasWidth: 2048,
                canvasHeight: 2048,
                maxLayers: 50,
                maxDecals: 100,
            });
            this.liveryEditor.initialize(this.cars.getCarMesh());

            // Load saved livery
            const savedLivery = localStorage.getItem(`driftGame_livery_${car.id}`);
            if (savedLivery) {
                try {
                    this.liveryEditor.importLivery(savedLivery);
                } catch (e) {
                    console.warn('Failed to load livery:', e);
                }
            }
        }

        // Initialize Replay Editor
        if (!this.replayEditor) {
            this.replayEditor = new ReplayEditor({
                maxKeyframes: 1000,
                exportQuality: 'high',
                exportFormat: 'webm',
            });

            // Connect to replay system
            if (this.replaySystem && this.replaySystem.frames.length > 0) {
                this.replayEditor.loadReplay(this.replaySystem.getReplayData());
            }
        }

        // Initialize Ghost Leaderboards
        if (!this.ghostLeaderboards) {
            this.ghostLeaderboards = new GhostLeaderboards({
                maxGhostsPerTrack: 100,
                maxGhostsPerCar: 50,
                offlineMode: false,
                enableVerification: true,
            });

            // Initialize for current track
            const track = this.tracks.getCurrentTrack();
            if (track) {
                this.ghostLeaderboards.initializeTrack(track.id, { name: track.name });
            }
        }

        // Initialize Driving Coach
        if (!this.drivingCoach) {
            this.drivingCoach = new DrivingCoach({
                analysisInterval: 100,
                minDriftAngle: 0.15,
                minSpeed: 20,
                feedbackCooldown: 3000,
                maxConcurrentFeedbacks: 3,
            });
        }

        // Initialize Livery Editor Panel
        if (!this.liveryEditorPanel) {
            this.liveryEditorPanel = new LiveryEditorPanel({
                liveryEditor: this.liveryEditor,
                ui: this.ui,
            });
            this.liveryEditorPanel.create();
        }

        // Initialize Replay Editor Panel
        if (!this.replayEditorPanel) {
            this.replayEditorPanel = new ReplayEditorPanel({
                replayEditor: this.replayEditor,
                replaySystem: this.replaySystem,
                game: this.game,
                ui: this.ui,
            });
            this.replayEditorPanel.create();
        }

        // Initialize Ghost Leaderboard Panel
        if (!this.ghostLeaderboardPanel) {
            this.ghostLeaderboardPanel = new GhostLeaderboardPanel({
                ghostLeaderboards: this.ghostLeaderboards,
                game: this.game,
                ui: this.ui,
            });
            this.ghostLeaderboardPanel.create();
        }

        // Initialize Driving Coach HUD
        if (!this.drivingCoachHUD) {
            this.drivingCoachHUD = new DrivingCoachHUD({
                drivingCoach: this.drivingCoach,
                ui: this.ui,
                game: this.game,
            });
            this.drivingCoachHUD.create();
        }

        console.log(
            `Powertrain initialized for ${car.id}: ${preset.engine} engine, ${preset.diff} diff, ${preset.clutch} clutch, ${preset.aero} aero, ${preset.suspension} suspension`
        );
    }

    toggleSetupPanel() {
        if (this.setupPanel) {
            if (this.setupPanel.isVisible) {
                this.setupPanel.hide();
            } else {
                const carId = this.cars.getCurrentCarId();
                this.setupPanel.show(carId);
            }
        }
    }

    toggleGarage() {
        if (this.garagePanel) {
            if (this.garagePanel.isVisible) {
                this.garagePanel.hide();
            } else {
                const carId = this.cars.getCurrentCarId();
                this.garagePanel.show(carId);
            }
        }
    }

    toggleDriverAidsPanel() {
        if (this.driverAidsPanel) {
            this.driverAidsPanel.toggle();
        }
    }

    toggleLiveryEditorPanel() {
        if (this.liveryEditorPanel) {
            this.liveryEditorPanel.toggle();
        }
    }

    toggleReplayEditorPanel() {
        if (this.replayEditorPanel) {
            this.replayEditorPanel.toggle();
        }
    }

    toggleGhostLeaderboardPanel() {
        if (this.ghostLeaderboardPanel) {
            this.ghostLeaderboardPanel.toggle();
        }
    }

    toggleDrivingCoachHUD() {
        if (this.drivingCoachHUD) {
            this.drivingCoachHUD.toggle();
        }
    }

    async runPerformanceBenchmark() {
        if (!this.performanceBenchmark) {
            this.ui.showDriftMessage('Benchmark system not initialized', 2000, 'warning');
            return;
        }

        this.ui.showDriftMessage('Running performance benchmark... (30 sec)', 5000, 'info');

        try {
            const results = await this.performanceBenchmark.runFullBenchmark(this.game);

            const summary = results.summary;
            const recs = results.recommendations;

            let message = `Benchmark Complete!\n`;
            message += `Recommended: ${summary.recommendedPreset || 'N/A'}\n`;
            message += `Best: ${summary.bestPreset} | Worst: ${summary.worstPreset}\n`;
            if (summary.regressionDetected) {
                message += `⚠️ REGRESSION: ${summary.regressionDetails.regression.toFixed(1)}% slower\n`;
            }
            message += `\nTop recommendations:\n`;
            recs.slice(0, 3).forEach(r => (message += `• ${r.message}\n`));

            this.ui.showDriftMessage(
                message,
                10000,
                summary.regressionDetected ? 'warning' : 'success'
            );
        } catch (e) {
            console.error('Benchmark failed:', e);
            this.ui.showDriftMessage('Benchmark failed: ' + e.message, 5000, 'error');
        }
    }

    exportReplayShareCode() {
        if (!this.sharingSystem) {
            this.ui.showDriftMessage('Sharing system not initialized', 2000, 'warning');
            return;
        }

        if (!this.replaySystem || this.replaySystem.frames.length === 0) {
            this.ui.showDriftMessage(
                'No replay data to share. Complete a session first.',
                3000,
                'warning'
            );
            return;
        }

        const track = this.tracks.getCurrentTrack();
        const car = this.cars.getCurrentCar();

        const metadata = {
            trackId: track?.id || 'unknown',
            carId: car?.id || 'unknown',
            driverName: 'Player',
            score: this.game.totalScore || 0,
            driftScore: this.game.driftScore || 0,
            lapTime: this.game.lapTime || 0,
        };

        try {
            const result = this.sharingSystem.exportReplay(
                this.replaySystem.getReplayData(),
                metadata
            );

            // Copy to clipboard
            navigator.clipboard
                .writeText(result.code)
                .then(() => {
                    this.ui.showDriftMessage(
                        `Replay share code copied!\n${result.code}\n\nPaste to share or use URL: ${result.url}`,
                        8000,
                        'success'
                    );
                })
                .catch(() => {
                    this.ui.showDriftMessage(
                        `Replay share code:\n${result.code}\n\nPress Ctrl+C to copy`,
                        8000,
                        'success'
                    );
                });
        } catch (e) {
            console.error('Export replay failed:', e);
            this.ui.showDriftMessage('Failed to export replay: ' + e.message, 5000, 'error');
        }
    }

    exportSetupShareCode() {
        if (!this.sharingSystem) {
            this.ui.showDriftMessage('Sharing system not initialized', 2000, 'warning');
            return;
        }

        if (!this.setupManager) {
            this.ui.showDriftMessage('Setup manager not available', 3000, 'warning');
            return;
        }

        const car = this.cars.getCurrentCar();
        const track = this.tracks.getCurrentTrack();

        try {
            const setupData = this.setupManager.exportSetup(car.id);

            const metadata = {
                carId: car?.id || 'unknown',
                trackId: track?.id || 'any',
                driverName: 'Player',
                notes: `Setup for ${car?.name || car?.id}`,
            };

            const result = this.sharingSystem.exportSetup(setupData, metadata);

            navigator.clipboard
                .writeText(result.code)
                .then(() => {
                    this.ui.showDriftMessage(
                        `Setup share code copied!\n${result.code}\n\nPaste to share or use URL: ${result.url}`,
                        8000,
                        'success'
                    );
                })
                .catch(() => {
                    this.ui.showDriftMessage(
                        `Setup share code:\n${result.code}\n\nPress Ctrl+C to copy`,
                        8000,
                        'success'
                    );
                });
        } catch (e) {
            console.error('Export setup failed:', e);
            this.ui.showDriftMessage('Failed to export setup: ' + e.message, 5000, 'error');
        }
    }

    exportTelemetryCSV() {
        if (!this.sharingSystem) {
            this.ui.showDriftMessage('Sharing system not initialized', 2000, 'warning');
            return;
        }

        if (!this.telemetry || !this.telemetry.buffers) {
            this.ui.showDriftMessage('No telemetry data to export', 3000, 'warning');
            return;
        }

        try {
            const telemetryData = {
                metadata: {
                    trackId: this.tracks.getCurrentTrack()?.id || 'unknown',
                    carId: this.cars.getCurrentCar()?.id || 'unknown',
                    timestamp: Date.now(),
                },
                frames: this.telemetry.getAllFrames ? this.telemetry.getAllFrames() : [],
            };

            const result = this.sharingSystem.exportTelemetry(telemetryData, 'csv');

            // Download CSV
            const blob = new Blob([result], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `telemetry_${Date.now()}.csv`;
            a.click();
            URL.revokeObjectURL(url);

            this.ui.showDriftMessage('Telemetry CSV exported and downloaded!', 3000, 'success');
        } catch (e) {
            console.error('Export telemetry failed:', e);
            this.ui.showDriftMessage('Failed to export telemetry: ' + e.message, 5000, 'error');
        }
    }

    applyDriverAids(aids) {
        if (!aids) {
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        // Driving assists
        if (aids.abs !== undefined) {
            vehicle.absEnabled = aids.abs;
        }
        if (aids.tractionControl !== undefined) {
            vehicle.tcEnabled = aids.tractionControl;
        }
        if (aids.stabilityControl !== undefined) {
            vehicle.espEnabled = aids.stabilityControl;
        }
        if (aids.launchControl !== undefined) {
            vehicle.launchControlEnabled = aids.launchControl;
        }
        if (aids.autoBlip !== undefined) {
            vehicle.autoBlipEnabled = aids.autoBlip;
        }
        if (aids.autoClutch !== undefined) {
            vehicle.autoClutchEnabled = aids.autoClutch;
        }

        // Drift assists
        if (aids.counterSteerAssist !== undefined) {
            vehicle.counterSteerAssist = aids.counterSteerAssist;
            if (this.enhancedForceFeedback) {
                this.enhancedForceFeedback.options.counterSteerAssist =
                    aids.counterSteerStrength || 0.68;
            }
        }
        if (aids.counterSteerStrength !== undefined && this.enhancedForceFeedback) {
            this.enhancedForceFeedback.options.counterSteerAssist = aids.counterSteerStrength;
        }

        // Visual assists
        if (aids.tireTempIndicators !== undefined) {
            vehicle.showTireTemps = aids.tireTempIndicators;
        }
        if (aids.brakeTempIndicators !== undefined) {
            vehicle.showBrakeTemps = aids.brakeTempIndicators;
        }
        if (aids.gripLevelIndicators !== undefined) {
            vehicle.showGripLevels = aids.gripLevelIndicators;
        }
        if (aids.optimalShiftLights !== undefined) {
            vehicle.showShiftLights = aids.optimalShiftLights;
        }
        if (aids.driftScoreDisplay !== undefined) {
            vehicle.showDriftScore = aids.driftScoreDisplay;
        }

        // Physics realism
        if (aids.tireWear !== undefined) {
            if (vehicle.tireModels) {
                for (const tire of Object.values(vehicle.tireModels)) {
                    tire.wearEnabled = aids.tireWear;
                }
            }
        }
        if (aids.tireDamage !== undefined) {
            if (vehicle.tireModels) {
                for (const tire of Object.values(vehicle.tireModels)) {
                    tire.damageEnabled = aids.tireDamage;
                }
            }
        }
        if (aids.engineDamage !== undefined) {
            vehicle.engineDamageEnabled = aids.engineDamage;
        }
        if (aids.brakeFade !== undefined) {
            vehicle.brakeFadeEnabled = aids.brakeFade;
        }
        if (aids.aeroDamage !== undefined) {
            vehicle.aeroDamageEnabled = aids.aeroDamage;
        }

        // AI settings
        if (this.enhancedAI) {
            if (aids.aiSkill) {
                const skillMap = { novice: 0, amateur: 1, pro: 2, champion: 3 };
                this.enhancedAI.setSkillLevel(skillMap[aids.aiSkill] || 2);
            }
            if (aids.aiAggression !== undefined) {
                this.enhancedAI.setAggression(aids.aiAggression);
            }
            if (aids.aiMistakeRate !== undefined) {
                this.enhancedAI.setMistakeRate(aids.aiMistakeRate);
            }
        }

        // Ghost settings
        if (aids.ghostCollision !== undefined) {
            vehicle.ghostCollision = aids.ghostCollision;
        }
        if (aids.ghostOpacity !== undefined) {
            vehicle.ghostOpacity = aids.ghostOpacity;
        }

        console.log('Driver aids applied:', aids);
    }

    handleSystemToggle(id, state) {
        switch (id) {
            case 'physics':
                this.game.physicsEnabled = state;
                break;
            case 'audio':
                if (state) {
                    this.advancedAudio?.resume();
                } else {
                    this.advancedAudio?.suspend();
                }
                break;
            case 'graphics':
                this.game.renderer?.setAnimationLoop(state ? this.gameLoop.bind(this) : null);
                break;
            case 'ai':
                this.game.aiEnabled = state;
                break;
            case 'ffb':
                this.forceFeedback?.setEnabled(state);
                break;
            case 'debug':
                if (this.systemsDashboard) {
                    this.systemsDashboard.physicsDebugEnabled = state;
                }
                break;
        }
        this.ui?.showDriftMessage(`${id} ${state ? 'enabled' : 'disabled'}`, 2000, 'info');
    }

    showModeMenu() {
        if (!this.gameModes) {
            return;
        }

        const modes = this.gameModes.getAllModes();
        const currentMode = this.gameModes.getCurrentMode();

        let content = '<div style="max-height: 500px; overflow-y: auto;">';
        content += `
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 16px; margin-top: 16px;">
        `;

        modes.forEach(mode => {
            const isCurrent = mode.id === currentMode;
            content += `
                <button class="mode-select-btn ${isCurrent ? 'active' : ''}" 
                        data-mode="${mode.id}"
                        style="
                            padding: 20px;
                            background: ${isCurrent ? 'rgba(255,107,53,0.2)' : 'rgba(255,255,255,0.05)'};
                            border: 2px solid ${isCurrent ? '#ff6b35' : 'rgba(255,255,255,0.1)'};
                            border-radius: 12px;
                            color: ${isCurrent ? '#ff6b35' : '#ccc'};
                            cursor: pointer;
                            text-align: left;
                            transition: all 0.2s;
                        ">
                    <div style="font-size: 2rem; margin-bottom: 8px;">${mode.icon}</div>
                    <div style="font-size: 1.1rem; font-weight: 600; margin-bottom: 4px;">${mode.name}</div>
                    <div style="font-size: 0.8rem; color: #888; margin-bottom: 8px;">${mode.description}</div>
                    <div style="font-size: 0.7rem; color: #666;">
                        ${mode.maxPlayers > 1 ? '👥 ' + mode.maxPlayers + 'P ' : ''}
                        ${mode.supportsAI ? '🤖 AI ' : ''}
                    </div>
                </button>
            `;
        });

        content += '</div></div>';

        let panel = document.getElementById('mode-menu-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'mode-menu-panel';
            panel.style.cssText = `
                position: fixed;
                top: 50%; left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(10,10,15,0.98);
                border: 1px solid rgba(255,107,53,0.5);
                border-radius: 16px;
                padding: 32px;
                min-width: 600px;
                max-width: 90vw;
                max-height: 80vh;
                z-index: 3000;
                display: none;
            `;
            document.body.appendChild(panel);

            panel.addEventListener('click', e => {
                if (e.target === panel) {
                    panel.style.display = 'none';
                }
            });
        }

        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                <h2 style="color: #ff6b35; margin: 0;">Select Game Mode</h2>
                <button style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            <p style="color: #888; margin-bottom: 16px;">Current: <span style="color: #ff6b35;">${this.gameModes.getModeConfig()?.name || 'Free Roam'}</span></p>
            ${content}
        `;

        panel
            .querySelector('button')
            .addEventListener('click', () => (panel.style.display = 'none'));

        // Add click handlers for mode buttons
        panel.querySelectorAll('.mode-select-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const modeId = btn.dataset.mode;
                this.gameModes.setMode(modeId);
                panel.style.display = 'none';
            });

            btn.addEventListener('mouseenter', () => {
                if (!btn.classList.contains('active')) {
                    btn.style.background = 'rgba(255,107,53,0.1)';
                    btn.style.borderColor = 'rgba(255,107,53,0.5)';
                }
            });

            btn.addEventListener('mouseleave', () => {
                if (!btn.classList.contains('active')) {
                    btn.style.background = 'rgba(255,255,255,0.05)';
                    btn.style.borderColor = 'rgba(255,255,255,0.1)';
                }
            });
        });

        panel.style.display = 'block';
    }

    toggleReplay() {
        if (this.replaySystem.isPlaying) {
            this.replaySystem.stopPlayback(this.game.ghosts);
            this.ui.showDriftMessage('Replay Stopped', 0, 'info');
        } else if (this.replaySystem.frames.length > 0) {
            const carMeshes = [this.cars.getCarMesh()].filter(Boolean);
            if (this.replaySystem.startPlayback(this.game.ghosts, carMeshes)) {
                // Enable cinematic camera for replay
                this.replaySystem.enableCinematicCamera(this.game.scene, this.game.camera);
                this.ui.showDriftMessage('Replay Started - Cinematic Camera Active', 0, 'info');
            }
        } else {
            this.ui.showDriftMessage('No Replay Data', 0, 'warning');
        }
    }

    showLeaderboards() {
        const track = this.tracks.getCurrentTrack();
        const car = this.cars.getCurrentCar();
        if (!track || !car) {
            return;
        }

        const leaderboards = this.leaderboards.getTrackLeaderboards(track.id);

        let content = '<div style="max-height: 400px; overflow-y: auto;">';
        for (const [category, entries] of Object.entries(leaderboards)) {
            if (entries.length === 0) {
                continue;
            }
            content += `
                <h4 style="color: #ff6b35; margin: 16px 0 8px;">${this.leaderboards.getCategoryName(category)}</h4>
                <table style="width: 100%; border-collapse: collapse; font-size: 0.85rem;">
                    <thead>
                        <tr style="border-bottom: 1px solid rgba(255,107,53,0.3);">
                            <th style="text-align: left; padding: 8px; color: #888;">Pos</th>
                            <th style="text-align: left; padding: 8px; color: #888;">Driver</th>
                            <th style="text-align: left; padding: 8px; color: #888;">Car</th>
                            <th style="text-align: right; padding: 8px; color: #888;">Score</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            entries.slice(0, 10).forEach((entry, i) => {
                content += `
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.05);">
                        <td style="padding: 8px; color: ${i === 0 ? '#ffcc00' : i === 1 ? '#aaa' : i === 2 ? '#cc8800' : '#ccc'};">${i + 1}</td>
                        <td style="padding: 8px;">${entry.driverName}</td>
                        <td style="padding: 8px; color: #888;">${entry.carId}</td>
                        <td style="padding: 8px; text-align: right; color: #ff6b35;">${this.leaderboards.formatScore(category, entry.score)}</td>
                    </tr>
                `;
            });
            content += '</tbody></table>';
        }
        content += '</div>';

        let panel = document.getElementById('leaderboard-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'leaderboard-panel';
            panel.style.cssText = `
                position: fixed;
                top: 50%; left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(10,10,15,0.98);
                border: 1px solid rgba(255,107,53,0.5);
                border-radius: 16px;
                padding: 32px;
                min-width: 500px;
                max-width: 90vw;
                max-height: 80vh;
                z-index: 3000;
                display: none;
            `;
            document.body.appendChild(panel);

            panel.addEventListener('click', e => {
                if (e.target === panel) {
                    panel.style.display = 'none';
                }
            });
        }

        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: #ff6b35;">Leaderboards - ${track.name}</h2>
                <button style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            ${content}
        `;

        panel
            .querySelector('button')
            .addEventListener('click', () => (panel.style.display = 'none'));
        panel.style.display = 'block';
    }

    toggleDynamicWeather() {
        if (this.dynamicWeather) {
            this.dynamicWeather.setEnabled(!this.dynamicWeather.enabled);
            this.ui.showDriftMessage(
                this.dynamicWeather.enabled
                    ? 'Dynamic Weather Enabled'
                    : 'Dynamic Weather Disabled',
                0,
                'info'
            );
        }
    }

    toggleWetWeather() {
        if (this.wetWeatherPhysics) {
            this.wetWeatherPhysics.options.sprayEnabled =
                !this.wetWeatherPhysics.options.sprayEnabled;
            this.ui.showDriftMessage(
                this.wetWeatherPhysics.options.sprayEnabled
                    ? 'Wet Weather Physics Enabled (Spray ON)'
                    : 'Wet Weather Physics Disabled (Spray OFF)',
                0,
                'info'
            );
        } else {
            this.ui.showDriftMessage('Wet Weather Physics not initialized', 0, 'warning');
        }
    }

    toggleVR() {
        if (!this.vrSystem) {
            this.loadVRSystem();
        } else {
            this.vrSystem.toggleVR();
            const status = this.vrSystem.getStatus();
            this.ui.showDriftMessage(
                status.presenting ? 'VR Session Started' : 'VR Session Ended',
                0,
                status.presenting ? 'success' : 'info'
            );
        }
    }

    async loadVRSystem() {
        this.ui.showDriftMessage('Loading VR System...', 0, 'info');
        try {
            const { VRSystem } = await import('./core/VRSystem.js');
            this.vrSystem = new VRSystem(this.game, {
                enabled: true,
                autoEnter: false,
                framebufferScale: 1.0,
                foveation: 0.5,
                snapTurnEnabled: true,
                snapTurnAngle: 45,
            });
            await this.vrSystem.init();
            this.vrSystem.toggleVR();
            this.ui.showDriftMessage('VR System Loaded', 0, 'success');
        } catch (e) {
            console.error('Failed to load VR system:', e);
            this.ui.showDriftMessage('Failed to load VR system', 0, 'error');
        }
    }

    toggleTrackEditor() {
        if (!this.trackEditor) {
            this.loadTrackEditor();
        } else if (this.trackEditor.isEditing) {
            this.trackEditor.dispose();
            this.trackEditor.isEditing = false;
            this.ui.showDriftMessage('Track Editor Closed', 0, 'info');
        } else {
            this.trackEditor.init();
            this.ui.showDriftMessage('Track Editor Opened - Click to add points', 0, 'success');
        }
    }

    async loadTrackEditor() {
        this.ui.showDriftMessage('Loading Track Editor...', 0, 'info');
        try {
            const { TrackEditor } = await import('./tracks/TrackEditor.js');
            this.trackEditor = new TrackEditor(this.game.scene, {
                gridSize: 1000,
                gridDivisions: 100,
                snapToGrid: true,
            });
            this.trackEditor.init();
            this.ui.showDriftMessage('Track Editor Loaded', 0, 'success');
        } catch (e) {
            console.error('Failed to load track editor:', e);
            this.ui.showDriftMessage('Failed to load track editor', 0, 'error');
        }
    }

    toggleLiveryEditor() {
        if (!this.liveryEditor) {
            this.loadLiveryEditor();
        } else {
            this.ui.showDriftMessage(
                'Livery Editor - Use Garage (Ctrl+G) for paint, Livery for decals/vinyls',
                0,
                'info'
            );
        }
    }

    async loadLiveryEditor() {
        this.ui.showDriftMessage('Loading Livery Editor...', 0, 'info');
        try {
            const { LiveryEditor } = await import('./ui/LiveryEditor.js');
            this.liveryEditor = new LiveryEditor(this.cars, this.game.scene, {
                canvasSize: 2048,
                maxLayers: 50,
                maxDecals: 100,
            });
            this.liveryEditor.init(this.cars.getCurrentCar().id);
            this.ui.showDriftMessage('Livery Editor Loaded', 0, 'success');
        } catch (e) {
            console.error('Failed to load livery editor:', e);
            this.ui.showDriftMessage('Failed to load livery editor', 0, 'error');
        }
    }

    toggleTelemetryPanel() {
        if (!this.advancedTelemetry) {
            this.loadAdvancedTelemetry();
        } else if (this.advancedTelemetry) {
            const data = this.advancedTelemetry.getRealtimeData();
            if (data) {
                this.ui.showDriftMessage(
                    `Telemetry: ${data.speed.toFixed(0)}km/h | RPM: ${data.rpm} | Gear: ${data.gear} | Drift: ${data.driftAngle.toFixed(1)}°`,
                    0,
                    'info'
                );
            }
        }
    }

    async loadAdvancedTelemetry() {
        this.ui.showDriftMessage('Loading Advanced Telemetry...', 0, 'info');
        try {
            const { AdvancedTelemetrySystem } =
                await import('./telemetry/AdvancedTelemetrySystem.js');
            this.advancedTelemetry = new AdvancedTelemetrySystem({
                sampleRate: 60,
                maxSamples: 36000,
                autoStart: true,
            });
            this.advancedTelemetry.init(this.game.physics.vehicle, this.game.physics, this.tracks);
            this.ui.showDriftMessage('Advanced Telemetry Loaded', 0, 'success');
        } catch (e) {
            console.error('Failed to load advanced telemetry:', e);
            this.ui.showDriftMessage('Failed to load advanced telemetry', 0, 'error');
        }
    }

    toggleForceFeedbackPanel() {
        if (this.forceFeedback) {
            const status = this.forceFeedback.getStatus();
            this.ui.showDriftMessage(
                `Force Feedback: ${status.connected ? 'Connected' : 'Disconnected'} | Torque: ${status.output.torque.toFixed(2)}Nm | Vibration: ${(status.output.vibration * 100).toFixed(0)}%`,
                0,
                status.connected ? 'success' : 'warning'
            );
        }
    }

    toggleAIDebug() {
        if (!this.enhancedAI) {
            this.loadEnhancedAI();
        } else if (this.enhancedAI) {
            const leaderboard = this.enhancedAI.getLeaderboard();
            const lines = leaderboard
                .slice(0, 5)
                .map(
                    (entry, i) =>
                        `${i + 1}. ${entry.name}: Lap ${entry.lap} Gap: ${entry.gap.toFixed(1)}s`
                )
                .join(' | ');
            this.ui.showDriftMessage(`AI: ${lines}`, 0, 'info');
        }
    }

    async loadEnhancedAI() {
        this.ui.showDriftMessage('Loading Enhanced AI...', 0, 'info');
        try {
            const { EnhancedAIManager } = await import('./ai/EnhancedAIManager.js');
            this.enhancedAI = new EnhancedAIManager(this.tracks.getCurrentTrack(), {
                opponentCount: 8,
                difficulty: 'adaptive',
            });
            this.enhancedAI.spawnOpponents(this.cars.getCurrentCar().specs, 'race');
            this.ui.showDriftMessage('Enhanced AI Loaded', 0, 'success');
        } catch (e) {
            console.error('Failed to load enhanced AI:', e);
            this.ui.showDriftMessage('Failed to load enhanced AI', 0, 'error');
        }
    }

    toggleTrackEvolutionDebug() {
        if (!this.trackEvolution) {
            this.loadTrackEvolution();
        } else if (this.trackEvolution) {
            const vehicle = this.game.physics.getVehicle();
            if (vehicle && vehicle.position) {
                const props = this.trackEvolution.getSurfaceProperties(
                    vehicle.position.x,
                    vehicle.position.z
                );
                this.ui.showDriftMessage(
                    `Track: Grip ${(props.grip * 100).toFixed(0)}% | Rubber ${(props.rubber * 100).toFixed(0)}% | Marbles ${(props.marbles * 100).toFixed(0)}% | Temp ${props.temperature.toFixed(1)}°C`,
                    0,
                    'info'
                );
            }
        }
    }

    async loadTrackEvolution() {
        this.ui.showDriftMessage('Loading Track Evolution...', 0, 'info');
        try {
            const { DynamicTrackEvolution } = await import('./tracks/DynamicTrackEvolution.js');
            this.DynamicTrackEvolution = DynamicTrackEvolution;
            this.trackEvolution = new DynamicTrackEvolution({
                enabled: true,
                gridResolution: 5.0,
                rubberDepositionRate: 0.001,
                rubberMaxBuildup: 0.4,
                marbleFormationRate: 0.0005,
                visualUpdateRate: 1.0,
            });
            this.trackEvolution.init(this.tracks, this.game.physics, this.game.scene);
            this.ui.showDriftMessage('Track Evolution Loaded', 0, 'success');
        } catch (e) {
            console.error('Failed to load track evolution:', e);
            this.ui.showDriftMessage('Failed to load track evolution', 0, 'error');
        }
    }

    toggleRepairShop() {
        if (this.repairShop) {
            this.repairShop.toggle(this.cars.getCurrentCarId());
        }
    }

    /**
     * Lightweight self-test: an independent rAF frame counter that reports
     * live FPS, gameLoop call count, and per-frame renderer draw calls.
     * Writes to document.title and a fixed #dg-selftest DOM element.
     * (Browser-automation-independent observability: title + DOM.)
     */
    setupLoopSelfTest() {
        const g = this;
        const st = {
            frames: 0,
            t0: performance.now(),
            fps: 0,
            lastDraws: -1,
            lastTris: -1,
            lastTex: -1,
            lastGeom: -1,
            lastGap: -1,
            lastCost: -1,
            gapMax: 0,
        };
        const showDebugBanner = new URLSearchParams(window.location.search).get('debug') === '1';
        let el = document.getElementById('dg-selftest');
        if (!el && showDebugBanner) {
            el = document.createElement('div');
            el.id = 'dg-selftest';
            el.style.cssText =
                'position:fixed;bottom:8px;left:8px;z-index:99998;background:rgba(0,0,0,0.75);color:#0f0;font:11px/1.4 monospace;padding:4px 8px;border-radius:4px;pointer-events:none;max-width:60%;white-space:pre;overflow:hidden;';
            document.body.appendChild(el);
        }
        const tick = () => {
            st.frames++;
            const now = performance.now();
            // Measure the gap between the ticker's OWN consecutive rAF callbacks.
            // If rAF is firing at 60Hz this is ~16ms; if Safari is throttling
            // the tab it jumps to hundreds of ms. This is the single most
            // diagnostic signal: it tells us whether the starvation is at the
            // rAF scheduling level (browser) or inside the frame body (JS).
            if (st.lastTick !== null) {
                const gap = now - st.lastTick;
                st.lastGap = gap;
                if (gap > st.gapMax) {
                    st.gapMax = gap;
                }
            }
            st.lastTick = now;
            if (now - st.t0 >= 2000) {
                st.fps = Math.round((st.frames * 1000) / (now - st.t0));
                st.frames = 0;
                st.t0 = now;
                const loopCalls = g.__loopCalls || 0;
                const gRunning = g.game && g.game.running;
                const gSmoke = g.game && g.game.gpuSmoke;
                const errs = window.__dgErrs || [];
                // draws/tris/tex/geom are captured inside gameLoop() post-render (accurate)
                const cost = st.lastCost; // main-path frame body cost (ms), measured in gameLoop
                // Per-phase averages (ms per frame) over the last 2s window,
                // ranked descending. phaseAcc/phaseN are written by gameLoop().
                let phaseStr = '';
                if (st.phaseAcc && st.phaseN > 0) {
                    const top = [...st.phaseAcc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
                    phaseStr =
                        ' | PH ' +
                        top.map(([k, v]) => `${k} ${(v / st.phaseN).toFixed(1)}`).join(' ');
                    st.phaseAcc = new Map();
                    st.phaseN = 0;
                }
                const summary = `FPS ${st.fps} | loop ${loopCalls} | run ${gRunning} | smk ${gSmoke ? 'ok' : 'MISSING'} | d/f ${st.lastDraws} | t/f ${st.lastTris} | tex ${st.lastTex} | geom ${st.lastGeom} | err ${errs.length} | gap ${st.lastGap !== null ? Math.round(st.lastGap) + 'ms' : '?'} | cost ${cost !== null ? cost.toFixed(1) + 'ms' : '?'}${phaseStr}`;
                if (showDebugBanner) {
                    document.title = `[${summary}] Drift Game`;
                    if (el) {
                        el.textContent =
                            summary +
                            (errs.length ? ` :: ${errs.slice(-2).join(' | ').slice(0, 300)}` : '');
                    }
                }
                const fpsBadge = document.getElementById('fps-value');
                if (fpsBadge && st.fps > 0) {
                    fpsBadge.textContent = String(st.fps);
                }
                st.gapMax = 0;
            }
            requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        window.__dgSelfTest = st;
    }

    gameLoop() {
        this.__loopCalls = (this.__loopCalls || 0) + 1;
        if (!this.game.running) {
            return;
        }

        const now = performance.now();
        const delta = Math.min((now - this.lastTime) / 1000, 0.25);
        this.lastTime = now;

        this.input.update(delta);

        // Reset renderer.info at frame start (autoReset is disabled in
        // createRenderer()) so stats accumulate across ALL ECC composer
        // passes this frame, not just the last one. Covers both paths
        // below (countdown + main).
        if (this.game.renderer) {
            this.game.renderer.info.reset();
        }

        // Update countdown (keep car mesh, chase camera, and minimap live from Frame 1!)
        if (this.countdownActive) {
            try {
                this.updateCountdown(delta);
                const vCount = this.game.physics?.getVehicle();
                if (vCount && vCount.position && vCount.quaternion) {
                    this.cars.updateCarMeshTransform(vCount.position, vCount.quaternion);
                }
                this.game.updateCamera(delta);
                this.game.updateWorld(delta);
                this.game.render();
                this.captureRenderStats();
                if (vCount) {
                    this.ui.updateTelemetryHUD(vCount);
                    this.ui.updateMiniMap(vCount, this.tracks.getCurrentTrack());
                }
                this.updateDamageHUD();
            } catch (e) {
                const errs = window.__dgErrs || (window.__dgErrs = []);
                errs.push(
                    String((e && e.message) || e) +
                        ' @ ' +
                        (e && e.stack ? String(e.stack).split('\n')[1] : '<no stack>')
                );
                if (errs.length > 10) {
                    errs.splice(0, errs.length - 10);
                }
            }
            requestAnimationFrame(() => this.gameLoop());
            return;
        }

        // Per-phase cost accounting (only when the self-test ticker is live).
        // Accumulates ms per named phase across frames; the ticker reports
        // per-frame averages every 2s so we can see which subsystem owns the
        // ~250ms frame cost behind the 2 FPS reading.
        const st = window.__dgSelfTest;
        const acc = st ? (st.phaseAcc = st.phaseAcc || new Map()) : null;
        let pt = now;
        const mark = name => {
            if (!acc) {
                return;
            }
            const t = performance.now();
            acc.set(name, (acc.get(name) || 0) + (t - pt));
            pt = t;
        };

        try {
            if (!this.isPaused && this.game.sessionActive) {
                this.update(delta);
                mark('update');

                // Update game modes
                if (this.gameModes) {
                    this.gameModes.update(delta);
                    mark('gameModes');
                }

                // Update car damage system
                if (this.game.damageSystem) {
                    this.game.damageSystem.update(delta);
                    mark('damage');
                }

                // Update force feedback
                if (this.forceFeedback) {
                    this.forceFeedback.update(delta);
                    mark('forceFB');
                }

                // Update powertrain systems
                this.updatePowertrainSystems(delta, now);
                mark('powertrain');

                // Update Vehicle Dynamics Integrator (unified physics)
                if (this.vehicleIntegrator) {
                    const vehicle = this.game.physics.getVehicle();
                    if (vehicle) {
                        const inputs = {
                            throttle: vehicle.throttle || 0,
                            brake: vehicle.brake || 0,
                            clutch: vehicle.clutch || 0,
                            handbrake: vehicle.handbrake || false,
                            steeringAngle: vehicle.steeringAngle || 0,
                            shiftUp: vehicle.shiftUp || false,
                            shiftDown: vehicle.shiftDown || false,
                        };

                        const integratorState = this.vehicleIntegrator.integrate(delta, inputs);

                        // Sync critical state back to vehicle
                        vehicle.engineRPM = integratorState.engineRPM;
                        vehicle.gear = integratorState.gear;
                        vehicle.boost = integratorState.boost;
                        vehicle.engineTorque = integratorState.engineTorque;
                        vehicle.engineLoad = integratorState.engineLoad;
                        vehicle.driftAngle = integratorState.driftAngle;
                        vehicle.lateralAccel = integratorState.lateralAccel;
                        vehicle.longitudinalAccel = integratorState.longitudinalAccel;
                        vehicle.yawRate = integratorState.yawRate;
                        vehicle.chassisRoll = integratorState.chassisRoll;
                        vehicle.chassisPitch = integratorState.chassisPitch;
                        vehicle.clutchSlip = integratorState.clutchSlip;
                        vehicle.clutchTorque = integratorState.clutchTorque;
                        vehicle.clutchEngagement = integratorState.clutchEngagement;
                        vehicle.diffLockRatio = integratorState.diffLockRatio;
                        vehicle.diffBiasRatio = integratorState.diffBiasRatio;
                        vehicle.frontCamber = integratorState.frontCamber;
                        vehicle.rearCamber = integratorState.rearCamber;
                        vehicle.surfaceGrip = integratorState.surfaceGrip;
                        vehicle.wetGripMult = integratorState.wetGripMult;
                        vehicle.isDrifting = integratorState.isDrifting;
                        vehicle.transitioning = integratorState.transitioning;
                        vehicle.transitionDirection = integratorState.transitionDirection;
                    }
                    mark('vehicleIntegrator');
                }

                // Update Driving Coach
                if (this.drivingCoach && this.drivingCoach.isActive) {
                    const vehicle = this.game.physics.getVehicle();
                    if (vehicle) {
                        const track = this.tracks.getCurrentTrack();
                        this.drivingCoach.update(
                            delta,
                            {
                                speed: vehicle.velocity?.length() || 0,
                                driftAngle: vehicle.getDriftAngle?.() || 0,
                                steeringAngle: vehicle.steeringAngle || 0,
                                throttle: vehicle.throttle || 0,
                                brake: vehicle.brake || 0,
                                handbrake: vehicle.handbrake || false,
                                clutch: vehicle.clutch || 0,
                                position: vehicle.position,
                                rotation: vehicle.quaternion,
                                lateralAccel: vehicle.lateralAccel || 0,
                                yawRate: vehicle.yawRate || 0,
                                rpm: vehicle.engineRPM || 0,
                                gear: vehicle.gear || 1,
                            },
                            track
                        );
                    }
                    mark('drivingCoach');
                }

                // Update Ghost Leaderboards (check for new ghosts)
                if (this.ghostLeaderboards) {
                    // Leaderboards handle their own updates
                }
                mark('ghostLeaderboards');

                // Update Livery Editor (apply any pending changes)
                if (this.liveryEditor) {
                    this.liveryEditor.applyLivery();
                }
                mark('liveryEditor');

                // Update Replay Editor
                if (this.replayEditor) {
                    this.replayEditor.update(delta);
                }
                mark('replayEditor');

                // Update tire deformation visualizer
                if (this.tireVisualizer) {
                    this.tireVisualizer.update(delta, now);
                    mark('tireVis');
                }

                // Update volumetric smoke system
                if (this.updateSmoke) {
                    this.updateSmoke(delta, now);
                    mark('smoke');
                }

                // Update brake rotor glow system
                if (this.brakeGlowSystem) {
                    const vehicle = this.game.physics.getVehicle();
                    this.brakeGlowSystem.update(delta, vehicle?.getSpeedKmh?.() || 0, vehicle, now);
                    mark('brakeGlow');
                }

                // Update suspension visualizer
                if (this.suspensionVisualizer) {
                    const vehicle = this.game.physics.getVehicle();
                    this.suspensionVisualizer.update(delta, vehicle, now);
                    mark('suspVis');
                }

                // Update wet weather physics
                if (this.wetWeatherPhysics) {
                    const vehicle = this.game.physics.getVehicle();
                    const vehicles = vehicle ? [vehicle] : [];
                    const track = this.tracks.getCurrentTrack();
                    const weather = this.dynamicWeather?.getCurrentWeather?.() || {};
                    this.wetWeatherPhysics.update(delta, vehicles, track, weather);

                    // Update spray particles
                    this.wetWeatherPhysics.updateSprayParticles(delta);

                    // Apply wet grip multiplier to tire models
                    if (vehicle && vehicle.tireModels) {
                        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
                        wheelKeys.forEach((key, i) => {
                            const tireModel = vehicle.tireModels[key];
                            if (tireModel && typeof tireModel.setWetGripMult === 'function') {
                                const wetMult = this.wetWeatherPhysics.getWetGripMultiplier(
                                    vehicle,
                                    key
                                );
                                tireModel.setWetGripMult(wetMult);
                            }
                        });
                    }

                    mark('wetPhysics');
                }

                // Update enhanced tandem AI
                if (this.enhancedTandemAI) {
                    const allVehicles = [this.game.physics.getVehicle()].filter(Boolean);
                    if (this.enhancedAI) {
                        allVehicles.push(...this.enhancedAI.getOpponents().map(o => o));
                    }
                    this.enhancedTandemAI.update(delta, allVehicles);
                    mark('tandemAI');
                }

                // Update car wear system
                if (this.wearSystem) {
                    this.wearSystem.update(
                        delta,
                        this.game.physics.getVehicle(),
                        this.game.physics
                    );
                    mark('wear');
                }

                // Update dynamic track evolution
                if (this.trackEvolution) {
                    const vehicles = [this.game.physics.getVehicle()];
                    if (this.enhancedAI) {
                        vehicles.push(...this.enhancedAI.getOpponents().map(o => o));
                    }
                    this.trackEvolution.update(delta, vehicles);
                    mark('trackEvo');
                }

                // Update advanced telemetry
                if (this.advancedTelemetry) {
                    this.advancedTelemetry.update(delta);
                    mark('telemetry');
                }

                // Update enhanced AI
                if (this.enhancedAI) {
                    const playerVehicle = this.game.physics.getVehicle();
                    const gameMode = this.gameModes?.currentMode || 'race';
                    this.enhancedAI.update(delta, playerVehicle, gameMode);
                    mark('enhAI');
                }

                // Update VR system
                if (this.vrSystem) {
                    this.vrSystem.update(delta);
                    mark('vr');
                }

                // Update AI opponents (legacy)
                if (this.ai) {
                    const playerVehicle = this.game.physics.getVehicle();
                    this.ai.update(delta, playerVehicle);
                    mark('ai');
                }

                // Update replay system playback
                if (this.replaySystem && this.replaySystem.isPlaying) {
                    const playerVehicle = this.game.physics.getVehicle();
                    const ghostVehicle = this.replaySystem.ghostMeshes?.[0] || null;

                    // Update replay playback
                    const playbackActive = this.replaySystem.updatePlayback(
                        delta,
                        this.game.ghosts
                    );
                    if (!playbackActive) {
                        // Playback finished
                        this.replaySystem.stopPlayback(this.game.ghosts);
                        this.ui.showDriftMessage('Replay Finished', 0, 'info');
                    }
                    mark('replay');

                    // Update cinematic camera if enabled
                    const cinematicCam = this.replaySystem.getCinematicCamera?.();
                    if (cinematicCam && cinematicCam.enabled) {
                        this.replaySystem.updateCinematicCamera?.(
                            delta,
                            playerVehicle,
                            ghostVehicle
                        );
                        mark('cinematicCam');
                    }
                }

                // Update tutorial hints
                this.updateHints(delta);
                mark('hints');
            }

            // Update world systems (weather, lights, effects, etc.) - single loop now
            this.game.updateWorld(delta);
            mark('world');

            this.game.render();
            mark('render');

            // Capture accurate per-frame renderer stats (post-render, pre-auto-reset)
            this.captureRenderStats();

            // Update telemetry HUD and mini-map (only during actual gameplay with vehicle)
            if (this.game.physics?.getVehicle()) {
                this.ui.updateTelemetryHUD(this.game.physics.getVehicle());
                mark('hud');
            }
            const track = this.tracks.getCurrentTrack();
            this.ui.updateMiniMap(this.game.physics.getVehicle(), track);
            mark('minimap');

            // Update damage HUD
            this.updateDamageHUD();

            // Update tire temperature HUD
            const vehicle = this.game.physics?.getVehicle();
            if (vehicle) {
                this.updateTireTempHUD(vehicle);
            }

            // Update Drift HUD with comprehensive drift state
            if (this.driftHUD && vehicle) {
                // Gather tire data for telemetry
                const tireData = {};
                const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
                wheelKeys.forEach(key => {
                    const tire = vehicle.tireModels?.[key];
                    if (tire) {
                        tireData[key] = {
                            temp: tire.getTemperature?.() || tire.state?.surfaceTemp || 80,
                            wear:
                                tire.getWear?.() || tire.state?.treadDepth
                                    ? 1 - tire.state.treadDepth / tire.config.initialTreadDepth
                                    : 0,
                            pressure: tire.getPressure?.() || tire.state?.currentPressure || 2.0,
                            grip: tire.getGripMult?.() || tire.state?.gripMult || 1.0,
                            slipAngle: tire.getSlipAngle?.() || tire.state?.slipAngle || 0,
                            slipRatio: tire.getSlipRatio?.() || tire.state?.slipRatio || 0,
                        };
                    }
                });

                // Get drift initiation method from vehicle
                let driftInitiationMethod = 'handbrake';
                if (vehicle._driftInitiationMethod) {
                    driftInitiationMethod = vehicle._driftInitiationMethod;
                } else if (vehicle.driftPhase === 'initiation') {
                    // Try to detect from recent inputs
                    if (vehicle.handbrake) {
                        driftInitiationMethod = 'handbrake';
                    } else if (vehicle._kickTimer > 0) {
                        driftInitiationMethod = 'clutch_kick';
                    } else if (vehicle.throttle > 0.8 && Math.abs(vehicle.targetSteering) > 0.1) {
                        driftInitiationMethod = 'power_over';
                    } else if (
                        vehicle._prevSteering &&
                        Math.sign(vehicle.targetSteering) !== Math.sign(vehicle._prevSteering)
                    ) {
                        driftInitiationMethod = 'scandinavian_flick';
                    } else if (vehicle.brake > 0.3) {
                        driftInitiationMethod = 'braking_entry';
                    }
                }

                this.driftHUD.update(delta, {
                    driftAngle: vehicle.driftAngle || 0,
                    driftPhase: vehicle.driftPhase || 'idle',
                    driftInitiationMethod: driftInitiationMethod,
                    styleScore: vehicle.styleScore || 0,
                    counterSteerAngle: vehicle.counterSteerAngle || 0,
                    isCounterSteering: vehicle.isCounterSteering || false,
                    isDrifting: vehicle.isDrifting || false,
                    speedKmh: vehicle.getSpeedKmh?.() || 0,
                    gear: vehicle.gear || 1,
                    rpm: vehicle.engineRPM || 0,
                    maxRpm: vehicle.maxRPM || 8000,
                    driftScore: vehicle.driftScore || 0,
                    comboMultiplier: vehicle.driftComboMultiplier || 1,
                    steeringAngle: vehicle.steeringAngle || 0,
                    tireData: tireData,
                });

                // Render the drift HUD
                this.driftHUD.render();
            }

            mark('dmgHUD');

            if (acc) {
                const total = performance.now() - now;
                acc.set('total', (acc.get('total') || 0) + total);
                st.phaseN = (st.phaseN || 0) + 1;
                st.lastCost = total; // main-path frame body cost (ms) for the ticker
            }
        } catch (e) {
            // Record frame errors (capped at 10) so the rAF chain survives
            // and the self-test ticker surfaces them via the title channel.
            const errs = window.__dgErrs || (window.__dgErrs = []);
            errs.push(
                String((e && e.message) || e) +
                    ' @ ' +
                    (e && e.stack
                        ? String(e.stack).split('\n').slice(1, 2).join(' ')
                        : '<no stack>')
            );
            if (errs.length > 10) {
                errs.splice(0, errs.length - 10);
            }
        }

        requestAnimationFrame(() => this.gameLoop());
    }

    /**
     * Copies post-render renderer.info stats into the self-test ticker.
     * Called after game.render() on both the countdown and main paths.
     */
    captureRenderStats() {
        if (!window.__dgSelfTest) {
            return;
        }
        const ri = this.game.renderer && this.game.renderer.info;
        if (!ri) {
            return;
        }
        window.__dgSelfTest.lastDraws = ri.render.calls;
        window.__dgSelfTest.lastTris = ri.render.triangles;
        window.__dgSelfTest.lastTex = ri.memory ? ri.memory.textures : -1;
        window.__dgSelfTest.lastGeom = ri.memory ? ri.memory.geometries : -1;
    }

    update(delta) {
        this.game.physics.update(delta);

        // Sync external powertrain systems to physics
        const vehicle = this.game.physics.getVehicle();
        if (vehicle && this.game.physics.updateExternalPowertrain) {
            this.game.physics.updateExternalPowertrain(vehicle);
        }

        // Update Systems Dashboard with current state
        if (this.systemsDashboard && vehicle) {
            this.systemsDashboard.setSystemStatus('physics', {
                running: true,
                lastUpdate: performance.now(),
            });
            this.systemsDashboard.setSystemStatus('graphics', {
                running: true,
                drawCalls: this.game.renderer?.info?.render?.calls || 0,
                triangles: this.game.renderer?.info?.render?.triangles || 0,
            });
            this.systemsDashboard.setSystemStatus('audio', {
                running: this.advancedAudio?.initialized || false,
                voices: this.advancedAudio?.audioContext?.currentTime ? 1 : 0,
                contextState: this.advancedAudio?.audioContext?.state || 'suspended',
            });
            this.systemsDashboard.setSystemStatus('input', {
                running: true,
                ffbConnected: this.forceFeedback?.isConnected || false,
            });
            this.systemsDashboard.setSystemStatus('storage', {
                used: performance.memory?.usedJSHeapSize || 0,
                quota: performance.memory?.jsHeapSizeLimit || 0,
            });

            // Update physics debug data
            this.systemsDashboard.setPhysicsDebug({
                vehicle: {
                    speedKmh: vehicle.getSpeedKmh?.(),
                    driftAngleDeg: vehicle.getDriftAngle?.()
                        ? THREE.MathUtils.radToDeg(Math.abs(vehicle.getDriftAngle()))
                        : 0,
                    rpm: vehicle.engineRPM,
                    gear: vehicle.gear,
                    boost: vehicle.boost,
                    lateralAccel: vehicle.lateralAccel,
                    yawRate: vehicle.yawRate,
                },
                tires: vehicle.tireModels
                    ? Object.fromEntries(
                          Object.entries(vehicle.tireModels).map(([k, t]) => [
                              k,
                              {
                                  slipAngleDeg: t.slipAngle
                                      ? THREE.MathUtils.radToDeg(t.slipAngle)
                                      : 0,
                                  slipRatio: t.slipRatio,
                                  temp: t.temperature,
                                  pressure: t.pressure,
                                  gripMult: t.gripMult,
                              },
                          ])
                      )
                    : {},
                suspension: vehicle.suspensionKinematics
                    ? {
                          fl: {
                              travel: vehicle.wheels?.fl?.suspensionLength,
                              camberDeg: vehicle.frontCamber
                                  ? THREE.MathUtils.radToDeg(vehicle.frontCamber)
                                  : 0,
                              toeDeg: vehicle.frontToe
                                  ? THREE.MathUtils.radToDeg(vehicle.frontToe)
                                  : 0,
                          },
                          fr: {
                              travel: vehicle.wheels?.fr?.suspensionLength,
                              camberDeg: vehicle.frontCamber
                                  ? THREE.MathUtils.radToDeg(vehicle.frontCamber)
                                  : 0,
                              toeDeg: vehicle.frontToe
                                  ? THREE.MathUtils.radToDeg(vehicle.frontToe)
                                  : 0,
                          },
                          rl: {
                              travel: vehicle.wheels?.rl?.suspensionLength,
                              camberDeg: vehicle.rearCamber
                                  ? THREE.MathUtils.radToDeg(vehicle.rearCamber)
                                  : 0,
                              toeDeg: vehicle.rearToe
                                  ? THREE.MathUtils.radToDeg(vehicle.rearToe)
                                  : 0,
                          },
                          rr: {
                              travel: vehicle.wheels?.rr?.suspensionLength,
                              camberDeg: vehicle.rearCamber
                                  ? THREE.MathUtils.radToDeg(vehicle.rearCamber)
                                  : 0,
                              toeDeg: vehicle.rearToe
                                  ? THREE.MathUtils.radToDeg(vehicle.rearToe)
                                  : 0,
                          },
                      }
                    : {},
                aero: vehicle.aerodynamics
                    ? {
                          dragForce: vehicle.dragForce,
                          downforceFront: vehicle.downforceFront,
                          downforceRear: vehicle.downforceRear,
                          balance: vehicle.aeroBalance,
                          efficiency: vehicle.aeroEfficiency,
                      }
                    : null,
                diff: vehicle.differential
                    ? {
                          lockRatio: vehicle.diffLockRatio,
                          biasRatio: vehicle.diffBiasRatio,
                          lockTorque: vehicle.diffLockTorque,
                      }
                    : null,
                clutch: vehicle.clutchSystem
                    ? {
                          engagement: vehicle.clutchEngagement,
                          slip: vehicle.clutchSlip,
                          temp: vehicle.clutchTemp,
                          wear: vehicle.clutchWear,
                      }
                    : null,
                engine: vehicle.engineTransmission
                    ? {
                          torque: vehicle.engineTorque,
                          power: (vehicle.engineTorque * vehicle.engineRPM * Math.PI) / 30000,
                          load: vehicle.engineLoad,
                          temp: vehicle.engineTemp,
                      }
                    : null,
            });
        }

        // Update Replay Import Panel (check for new shared content)
        if (this.replayImportPanel) {
            // Panel handles its own updates
        }

        // Update drift zones
        if (this.driftZones) {
            this.driftZones.update(delta);
        }

        // vehicle already declared above
        if (vehicle) {
            if (!vehicle.position || !vehicle.quaternion) {
                return;
            }

            // Track lap time during session
            if (this.game.sessionActive && !this.isPaused && !this.countdownActive) {
                this.game.lapTime += delta * 1000;
            }

            this.cars.updateCarMeshTransform(vehicle.position, vehicle.quaternion);

            // Clutch kick feedback (visual + audio + haptic)
            if (vehicle._clutchKickTriggered && !this._clutchKickFeedbackDone) {
                this._clutchKickFeedbackDone = true;
                this.triggerClutchKickFeedback(vehicle);
            } else if (!vehicle._clutchKickTriggered) {
                this._clutchKickFeedbackDone = false;
            }

            // Handbrake drift initiation feedback
            if (vehicle._driftInitiated && !this._driftInitFeedbackDone) {
                this._driftInitFeedbackDone = true;
                this.triggerDriftInitiationFeedback(vehicle, 'handbrake');
            } else if (!vehicle._driftInitiated) {
                this._driftInitFeedbackDone = false;
            }

            // Power-over drift initiation feedback
            if (vehicle._powerOverInitiated && !this._powerOverFeedbackDone) {
                this._powerOverFeedbackDone = true;
                this.triggerDriftInitiationFeedback(vehicle, 'powerover');
            } else if (!vehicle._powerOverInitiated) {
                this._powerOverFeedbackDone = false;
            }

            // Exhaust pop on lift-off at high RPM (anti-lag / backfire)
            if (
                vehicle.throttle <= 0.05 &&
                vehicle.engineRPM > 4500 &&
                vehicle.prevThrottle > 0.5
            ) {
                this.triggerExhaustPop(vehicle);
            }
            vehicle.prevThrottle = vehicle.throttle;

            // Turbo flutter when lifting off with boost
            if (
                vehicle.throttle <= 0.1 &&
                vehicle.boostPressure > 0.3 &&
                vehicle.prevBoostPressure <= vehicle.boostPressure
            ) {
                this.triggerTurboFlutter(vehicle);
            }
            vehicle.prevBoostPressure = vehicle.boostPressure;

            // Drift School objective checking
            if (this._driftSchoolLessonState) {
                this.checkDriftSchoolObjectives(delta);
            }

            // Auto-start drift school lesson if queued - use atomic flag check to prevent race conditions
            if (
                this._driftSchoolAutoStart &&
                !this._driftSchoolLessonState &&
                !this._startingLesson
            ) {
                this._driftSchoolAutoStart = false;
                this._startingLesson = true;
                const lessons = this._getDriftSchoolLessons();
                if (this._driftSchoolProgress < lessons.length) {
                    this.startDriftSchoolLesson(lessons[this._driftSchoolProgress].id);
                }
                this._startingLesson = false;
            }

            this.tracks.update(delta, vehicle);

            // Update track surface evolution visualization
            if (this.tracks.updateSurfaceVisualizationFromPhysics) {
                this.tracks.updateSurfaceVisualizationFromPhysics(delta);
            }

            // Check drift zones for scoring
            if (this.driftZones && this.gameModes?.getCurrentMode?.() !== 'free_roam') {
                this.driftZones.checkZones(vehicle);
            }

            this.updateTandemLead(delta, vehicle);

            this.game.updateCamera(delta);

            this.updateHUD();

            // Off-track detection: auto-reset if off the racing line too long
            // Uses track ribbon detection (primary) + surface grip fallback (secondary)
            const onTrack = this.tracks.isOnTrack(vehicle.position.x, vehicle.position.z);
            const surfaceProps = this.game.physics.getSurfaceProperties?.(
                vehicle.position.x,
                vehicle.position.z
            );

            // Track whether we just transitioned from off-track to on-track
            const justCameOnTrack = !onTrack.onTrack && this._wasOffTrackLastFrame;
            this._wasOffTrackLastFrame = !onTrack.onTrack;

            // Primary: check if car is off the racing line ribbon
            if (!onTrack.onTrack) {
                // Car is off the ribbon — surface feedback will now show low-grip surfaces
                // (grass/gravel/sand/ice) thanks to the ribbon-aware surface system
                if (!this._offTrackTimer) {
                    this._offTrackTimer = 0;
                    this.showHint('Off-track! Get back on the racing line.', 1);
                }
                this._offTrackTimer += delta;
                if (this._offTrackTimer > this.offTrackResetAfterS) {
                    this.resetCarToTrack();
                    this._offTrackTimer = 0;
                    this.showHint('Off-track! Reset to racing line.', 3);
                }
            }
            // Fallback: surface grip check (e.g. very edge of track, or no ribbon data)
            // Only trigger if grip is low AND timer isn't already running from off-ribbon detection
            // Also don't trigger if we just came off-track to on-track (transition handled above)
            else if (
                surfaceProps &&
                surfaceProps.grip < this.offTrackGripThreshold &&
                !this._offTrackTimer &&
                !justCameOnTrack
            ) {
                this._offTrackTimer += delta;
                if (this._offTrackTimer > this.offTrackGripFallbackS) {
                    this.resetCarToTrack();
                    this._offTrackTimer = 0;
                    this.showHint('Off-track! Reset to racing line.', 3);
                }
            } else {
                this._offTrackTimer = 0;
            }

            // Surface type feedback (haptic + audio + visual)
            this.updateSurfaceFeedback(vehicle, surfaceProps, delta);

            // Comprehensive drift feedback system
            this.updateDriftFeedback(vehicle, delta);

            // Check for drift transitions (left <-> right)
            const currentDriftAngle = vehicle.getDriftAngle?.() || 0;
            if (
                this._lastDriftAngle !== undefined &&
                Math.sign(currentDriftAngle) !== Math.sign(this._lastDriftAngle) &&
                Math.abs(currentDriftAngle) > 0.15
            ) {
                this.triggerDriftTransitionFeedback(
                    vehicle,
                    this._lastDriftAngle,
                    currentDriftAngle
                );
            }
            this._lastDriftAngle = currentDriftAngle;

            // Race position tracking - calculate progress along track cones
            const track = this.tracks.getCurrentTrack();
            const cones = track?.cones || [];
            if (cones.length > 0) {
                // Player progress based on nearest cone
                const playerProgress = this.calculateTrackProgress(vehicle.position, cones);
                if (this.racePositions[0]) {
                    this.racePositions[0].progress = playerProgress;
                    this.racePositions[0].lap = this.game.currentLap + 1;
                }

                // AI opponent progress
                if (this.ai?.opponents) {
                    this.ai.opponents.forEach((opp, i) => {
                        const idx = i + 1;
                        if (this.racePositions[idx] && opp.position) {
                            const aiProgress = this.calculateTrackProgress(opp.position, cones);
                            this.racePositions[idx].progress = aiProgress;
                            this.racePositions[idx].lap = this.game.currentLap + 1;
                        }
                    });
                }

                // Sort by progress (lap * totalCones + coneIndex) to get positions
                const totalCones = cones.length;
                const sorted = [...this.racePositions].sort((a, b) => {
                    const aKey = (a.lap || 1) * totalCones + a.progress;
                    const bKey = (b.lap || 1) * totalCones + b.progress;
                    return bKey - aKey;
                });
                sorted.forEach((entry, rank) => {
                    entry.position = rank + 1;
                });

                // Update HUD
                const positionPanel = document.getElementById('position-panel');
                const positionValue = document.getElementById('position-value');
                if (
                    positionPanel &&
                    positionValue &&
                    this.game.sessionActive &&
                    !this.countdownActive
                ) {
                    positionPanel.style.display = 'block';
                    const playerEntry = this.racePositions[0];
                    if (playerEntry) {
                        positionValue.textContent = this.ordinal(playerEntry.position);
                    }
                }
            }

            this.updateDriftCombo(delta, vehicle);

            // Visual combo burst at key milestones
            if (vehicle.driftComboMultiplier >= 2.0 && !vehicle._comboBurstShown) {
                vehicle._comboBurstShown = true;
                this.ui.showDriftMessage(
                    `COMBO x${vehicle.driftComboMultiplier.toFixed(1)}!`,
                    3000,
                    'success'
                );
            }
            if (vehicle.driftComboMultiplier < 1.5) {
                vehicle._comboBurstShown = false;
            }

            // Drift zone bar - shows ideal drift angle range (20-50 degrees for max points)
            let dz = this._driftZoneEls;
            if (!dz) {
                dz = this._driftZoneEls = {
                    bar: document.getElementById('drift-zone-bar'),
                    fill: document.getElementById('drift-zone-fill'),
                    marker: document.getElementById('drift-zone-marker'),
                };
            }
            if (dz.bar && dz.fill && dz.marker) {
                const driftAngle = Math.abs(vehicle.getDriftAngle());
                const speed = vehicle.getSpeedKmh();
                const inDrift = driftAngle > 15 && speed > 30;
                dz.bar.style.display = inDrift ? 'block' : 'none';
                if (inDrift) {
                    // Zone is 20-50 degrees, map to bar width
                    const zoneStart = 20;
                    const zoneEnd = 50;
                    const fillPct = Math.min(100, (driftAngle / zoneEnd) * 100);
                    dz.fill.style.width = fillPct + '%';
                    // Color: green when in optimal zone
                    if (driftAngle >= zoneStart && driftAngle <= zoneEnd) {
                        dz.fill.style.background = '#44ff44';
                    } else if (driftAngle > zoneEnd) {
                        dz.fill.style.background = '#ff4400';
                    } else {
                        dz.fill.style.background = '#ffff00';
                    }
                    // Marker at center of optimal zone (35 deg)
                    const markerPct = (35 / zoneEnd) * 100;
                    dz.marker.style.left = markerPct + '%';
                }
            }

            // Handbrake flash
            let hb = this._handbrakeEl;
            if (!hb) {
                hb = this._handbrakeEl = document.getElementById('handbrake-flash');
            }
            if (hb && vehicle.handbrake) {
                hb.style.display = 'block';
                hb.style.opacity = '1';
                // Clear any pending timeout to prevent stale hide actions
                clearTimeout(this._handbrakeTimeout);
                this._handbrakeTimeout = setTimeout(() => {
                    hb.style.opacity = '0';
                    setTimeout(() => {
                        hb.style.display = 'none';
                    }, 300);
                }, 150);
            } else {
                // Handbrake released: cancel any pending hide timeout
                // so the flash stays visible while handbrake is active
                clearTimeout(this._handbrakeTimeout);
                this._handbrakeTimeout = null;
                // Immediately show the flash while handbrake is active
                if (hb) {
                    hb.style.opacity = '1';
                    hb.style.display = 'block';
                }
            }

            // Apply damage performance impact (use multipliers instead of mutating base specs)
            if (this.game.damageSystem && this.game.damageSystem.options.performanceImpact) {
                const impact = this.game.damageSystem.getPerformanceImpact();
                // Apply power/torque reduction via multipliers (SET each frame, not multiply)
                vehicle.powerMultiplier = impact.power;
                vehicle.torqueMultiplier = impact.power;
                // Apply handling reduction (increase understeer/oversteer tendency)
                if (impact.handling < 1.0) {
                    vehicle.handlingMultiplier = impact.handling;
                }
                // Apply aero reduction
                if (impact.aero < 1.0) {
                    vehicle.aeroMultiplier = impact.aero;
                }
            } else {
                // Reset damage multipliers when no damage system or impact
                vehicle.powerMultiplier = 1.0;
                vehicle.torqueMultiplier = 1.0;
            }

            // Apply wear performance impact (use multipliers)
            if (this.wearSystem) {
                const wearImpact = this.wearSystem.getPerformanceImpact();
                // Combine wear multipliers with existing (from damage) - SET, not multiply
                // Take the minimum (most severe) of damage and wear impacts
                vehicle.powerMultiplier = Math.min(vehicle.powerMultiplier, wearImpact.power);
                vehicle.torqueMultiplier = Math.min(vehicle.torqueMultiplier, wearImpact.torque);
                // Tire grip multipliers applied per-wheel
                this.wearSystem.applyToVehicle(vehicle);
                // Brake force multiplier
                vehicle.brakeMultiplier = Math.min(
                    vehicle.brakeMultiplier || 1.0,
                    wearImpact.braking
                );
            } else {
                vehicle.brakeMultiplier = 1.0;
            }

            // Record replay frame
            if (this.replaySystem && this.replaySystem.recording) {
                const carMesh = this.cars.getCarMesh();
                this.replaySystem.recordFrame(vehicle, carMesh);
            }

            // Update dynamic weather
            if (this.dynamicWeather) {
                this.dynamicWeather.update(delta);

                // Sync wet weather physics with dynamic weather
                if (this.wetWeatherPhysics) {
                    const weather = this.dynamicWeather.getCurrentWeather?.() || {};
                    this.wetWeatherPhysics.setAmbientTemp?.(weather.temperature || 20);
                }
            }

            if (this.input.getReset()) {
                this.resetCarToTrack();
            }

            if (this.input.getCameraToggle()) {
                this.game.nextCameraMode();
            }

            if (this.input.getMenuToggle()) {
                this.ui.toggleMenu();
                this.game.sessionActive = !this.game.sessionActive;
            }
        }
    }

    updateHUD() {
        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        const speed = vehicle.getSpeedKmh();
        const rpm = vehicle.getRPM();
        const gear = vehicle.getGear();
        const driftAngle = Math.abs(vehicle.getDriftAngle());

        let els = this._hudEls;
        if (!els) {
            els = this._hudEls = {
                speed: document.getElementById('speed-value'),
                rpm: document.getElementById('rpm-value'),
                gear: document.getElementById('gear-value'),
                drift: document.getElementById('drift-angle'),
                score: document.getElementById('score-value'),
                lap: document.getElementById('lap-value'),
            };
        }

        if (els.speed) {
            els.speed.innerHTML = Math.round(speed) + '<span class="hud-unit">km/h</span>';
        }
        if (els.rpm) {
            els.rpm.innerHTML = (rpm / 1000).toFixed(1) + '<span class="hud-unit">k</span>';
        }
        if (els.gear) {
            els.gear.textContent = gear === 0 ? 'N' : gear === -1 ? 'R' : gear;
        }
        if (els.drift) {
            els.drift.textContent = Math.round(driftAngle) + '°';

            // Color-coded drift angle zones
            // Green: Optimal drift zone (25-50°)
            // Yellow: Building angle (15-25°) or excessive (50-65°)
            // Red: Too shallow (<15°) or overdriven (>65°)
            if (driftAngle >= 25 && driftAngle <= 50) {
                els.drift.style.color = '#44ff44'; // Optimal - green
                els.drift.style.textShadow = '0 0 10px #44ff44';
            } else if (
                (driftAngle >= 15 && driftAngle < 25) ||
                (driftAngle > 50 && driftAngle <= 65)
            ) {
                els.drift.style.color = '#ffaa00'; // Caution - yellow
                els.drift.style.textShadow = '0 0 10px #ffaa00';
            } else if (driftAngle > 65) {
                els.drift.style.color = '#ff4400'; // Overdriven - red
                els.drift.style.textShadow = '0 0 10px #ff4400';
            } else {
                els.drift.style.color = '#888888'; // Not drifting - gray
                els.drift.style.textShadow = 'none';
            }
        }

        // Update drift zone bar (visual indicator of optimal drift range)
        this.updateDriftZoneBar(driftAngle, speed);
        if (els.score) {
            els.score.textContent = Math.floor(this.game.score || 0).toLocaleString();
        }

        // Lap counter
        if (els.lap) {
            els.lap.textContent =
                this.raceLapsCompleted > 0 ? Math.min(this.raceLapsCompleted, this.raceLaps) : 1;
        }

        this.ui.updateComboDisplay(this.game.comboMultiplier);

        // Visual combo burst particles
        if (this.game.particles && this.game.comboMultiplier >= 1.5) {
            this.game.particles.spawnComboBurst(vehicle.position, this.game.comboMultiplier);
        }

        // Tire temperature & wear display
        this.updateTireHUD(vehicle);
    }

    // Update tire temperature display with smooth transitions
    // Update tire HUD with improved color coding for wear
    updateTireHUD(vehicle) {
        if (!vehicle.getTireTemperatures || !vehicle.getTireWear) {
            return;
        }

        const temps = vehicle.getTireTemperatures();
        const wear = vehicle.getTireWear();

        if (!temps || !wear) {
            return;
        }

        // Update tire temp indicators if they exist
        ['fl', 'fr', 'rl', 'rr'].forEach(corner => {
            const tempEl = document.getElementById(`tire-temp-${corner}`);
            const wearEl = document.getElementById(`tire-wear-${corner}`);
            const temp = temps[corner];
            const w = wear[corner];

            if (tempEl) {
                const optimalMin = 85,
                    optimalMax = 115;
                tempEl.textContent = Math.round(temp) + '°C';

                // Smooth color transition based on temperature
                if (temp >= optimalMin && temp <= optimalMax) {
                    tempEl.style.color = '#44ff44'; // Optimal
                    tempEl.style.textShadow = '0 0 8px #44ff44';
                } else if (temp < optimalMin) {
                    tempEl.style.color = '#4488ff'; // Cold
                    tempEl.style.textShadow = '0 0 8px #4488ff';
                } else {
                    tempEl.style.color = '#ff4400'; // Hot
                    tempEl.style.textShadow = '0 0 8px #ff4400';
                }
            }
            if (wearEl) {
                const pct = Math.round(w * 100);
                wearEl.textContent = pct + '%';

                // Smooth gradient color based on wear - more granular
                if (pct < 20) {
                    wearEl.style.color = '#44ff44';
                } // Excellent
                else if (pct < 40) {
                    wearEl.style.color = '#55ff55';
                } // Good
                else if (pct < 60) {
                    wearEl.style.color = '#88ff88';
                } // Fair
                else if (pct < 80) {
                    wearEl.style.color = '#ffaa00';
                } // Poor
                else if (pct < 95) {
                    wearEl.style.color = '#ff6600';
                } // Critical
                else {
                    wearEl.style.color = '#ff0000';
                } // Destroyed
            }
        });
    }

    // Surface type feedback system - audio and visual cues for different surfaces
    handleSurfaceFeedback(vehicle, prevSurface, currentSurface) {
        if (!this.game.audio || !this.game.particles) {
            return;
        }

        if (prevSurface !== currentSurface) {
            // Surface change - play appropriate sound and show feedback
            const surfaceSounds = {
                asphalt: { sound: 'asphalt', intensity: 0.3 },
                concrete: { sound: 'concrete', intensity: 0.4 },
                grass: { sound: 'grass', intensity: 0.5 },
                gravel: { sound: 'gravel', intensity: 0.6 },
                dirt: { sound: 'dirt', intensity: 0.5 },
                snow: { sound: 'snow', intensity: 0.4 },
                water: { sound: 'water', intensity: 0.3 },
            };

            const sound = surfaceSounds[currentSurface];
            if (sound) {
                // Subtle audio cue for surface change
                if (this.game.audio.setSurfaceType) {
                    this.game.audio.setSurfaceType(currentSurface, vehicle.isDrifting);
                }

                // Visual feedback - brief flash
                if (this.surfaceFlashTimeout) {
                    clearTimeout(this.surfaceFlashTimeout);
                }
                const flash = document.getElementById('surface-flash');
                if (flash) {
                    flash.style.background =
                        currentSurface === 'grass' ||
                        currentSurface === 'dirt' ||
                        currentSurface === 'gravel'
                            ? '#88aa44'
                            : '#555555';
                    flash.style.opacity = '0.6';
                    setTimeout(() => {
                        const flashEl = document.getElementById('surface-flash');
                        if (flashEl) {
                            flashEl.style.opacity = '0';
                        }
                    }, 800);
                }
            }
        }
    }

    // ==========================================
    // DRIFT SCHOOL SYSTEM - Structured Lessons
    // ==========================================
    _getDriftSchoolLessons() {
        return [
            {
                id: 'lesson_1',
                name: 'Lesson 1: Handbrake Initiation',
                description: 'Learn to initiate drifts using the handbrake (Space)',
                detailedDesc:
                    'Pull the handbrake while turning to break rear traction. Release quickly to catch the slide.',
                objectives: [
                    {
                        type: 'initiate_drift',
                        method: 'handbrake',
                        targetAngle: 30,
                        minSpeed: 40,
                        count: 3,
                    },
                ],
                track: 'ebisu_drift_land',
                reward: { money: 1000, exp: 500 },
                tips: [
                    'Enter corner at 50-60 km/h',
                    'Turn in, then pull handbrake sharply',
                    'Release handbrake as rear steps out',
                    'Counter-steer to maintain angle',
                ],
            },
            {
                id: 'lesson_2',
                name: 'Lesson 2: Power-Over Drift',
                description: 'Initiate and hold drifts using throttle control',
                detailedDesc:
                    'Use engine torque to break rear traction. Requires sufficient power and throttle control.',
                objectives: [
                    {
                        type: 'initiate_drift',
                        method: 'powerover',
                        targetAngle: 35,
                        minSpeed: 50,
                        count: 3,
                    },
                    { type: 'hold_drift', targetAngle: 35, duration: 3, count: 2 },
                ],
                track: 'ebisu_drift_land',
                reward: { money: 1500, exp: 750 },
                tips: [
                    'Enter at 60-70 km/h in 2nd/3rd gear',
                    'Turn in, then floor throttle to break rear loose',
                    'Modulate throttle to control angle',
                    'Less counter-steer needed than handbrake',
                ],
            },
            {
                id: 'lesson_3',
                name: 'Lesson 3: Clutch Kick',
                description: 'Master the clutch kick technique for high-speed entries',
                detailedDesc:
                    'Momentarily disengage clutch, rev engine, then release to shock rear tires into sliding.',
                objectives: [{ type: 'clutch_kick', minSpeed: 60, targetAngle: 40, count: 3 }],
                track: 'ebisu_minami',
                reward: { money: 2000, exp: 1000 },
                tips: [
                    'Enter at 70-80 km/h',
                    'Tap clutch while turning (Shift key)',
                    'Rev to 5000+ RPM during clutch dip',
                    'Release clutch sharply to initiate',
                ],
            },
            {
                id: 'lesson_4',
                name: 'Lesson 4: Transitions (S-Curves)',
                description: 'Link left and right drifts smoothly through transitions',
                detailedDesc:
                    'Change drift direction mid-corner. Requires precise weight transfer and counter-steer timing.',
                objectives: [{ type: 'transition', angleChange: 40, minSpeed: 50, count: 3 }],
                track: 'meihan',
                reward: { money: 2500, exp: 1500 },
                tips: [
                    'Approach S-curve at 60-70 km/h',
                    'Initiate first drift (left or right)',
                    'Quickly flick steering opposite direction',
                    'Use weight transfer to rotate rear',
                    'Catch new angle with counter-steer',
                ],
            },
            {
                id: 'lesson_5',
                name: 'Lesson 5: Clipping Points',
                description: 'Hit apex clipping zones for maximum score',
                detailedDesc:
                    'Drive as close as possible to designated clipping zones on the inside and outside of corners.',
                objectives: [{ type: 'clipping_zone', minAngle: 30, count: 5 }],
                track: 'ebisu_minami',
                reward: { money: 3000, exp: 2000 },
                tips: [
                    'Watch for orange clipping zone markers',
                    'Aim front bumper at inner clip point',
                    'Rear bumper should kiss outer clip',
                    'Maintain 30°+ angle through zone',
                    'Smooth line = higher score',
                ],
            },
            {
                id: 'lesson_6',
                name: 'Lesson 6: Sustained High-Angle Drift',
                description: 'Hold extreme angles at high speed',
                detailedDesc:
                    'Maintain 50°+ drift angle at 70+ km/h. Requires precise throttle and counter-steer balance.',
                objectives: [
                    { type: 'hold_drift', targetAngle: 50, duration: 5, minSpeed: 70, count: 2 },
                ],
                track: 'ebisu_higashi',
                reward: { money: 5000, exp: 3000 },
                tips: [
                    'Use high-grip tires (Drift compound)',
                    'Enter fast sweeper at 80+ km/h',
                    'Initiate with power-over or flick',
                    'Hold throttle steady at 80-90%',
                    'Micro-adjust counter-steer for stability',
                ],
            },
            {
                id: 'lesson_7',
                name: 'Lesson 7: Tandem Basics',
                description: 'Follow an AI lead car maintaining proximity',
                detailedDesc:
                    'Stay within 4m of lead car at 25°+ angle for 10 seconds. Match their line and transitions.',
                objectives: [
                    { type: 'tandem_proximity', maxGap: 4, minAngle: 25, duration: 10, count: 1 },
                ],
                track: 'tsukuba',
                reward: { money: 7500, exp: 5000 },
                tips: [
                    'Enable Tandem AI (T key)',
                    'Stay 2-3m behind lead car',
                    'Match their initiation points',
                    'Anticipate transitions early',
                    "Don't crash into them!",
                ],
            },
            {
                id: 'lesson_8',
                name: 'Lesson 8: Master Drifter',
                description: 'Complete a full lap with continuous drifting',
                detailedDesc:
                    'Suzuka full circuit. Average 30°+ angle at 50+ km/h for entire lap. Unlocks Toyota AE86.',
                objectives: [{ type: 'lap_drift', minAvgAngle: 30, minSpeed: 50, count: 1 }],
                track: 'suzuka',
                reward: { money: 15000, exp: 10000, car: 'toyota_ae86' },
                tips: [
                    'This is the final exam!',
                    'Use a balanced car (GR86, S15, 370Z)',
                    'Consistency over maximum angle',
                    "Save tires - don't overheat them",
                    'Clean transitions between corners',
                ],
            },
            // ADVANCED LESSONS (unlocked after Master Drifter)
            {
                id: 'lesson_9',
                name: 'Lesson 9: Scandinavian Flick',
                description: 'Master the pendulum turn for high-speed entries',
                detailedDesc:
                    'Flick opposite direction before corner to load outside tires, then flick into corner.',
                objectives: [
                    {
                        type: 'initiate_drift',
                        method: 'scandinavian_flick',
                        targetAngle: 45,
                        minSpeed: 80,
                        count: 3,
                    },
                ],
                track: 'ebisu_higashi',
                reward: { money: 20000, exp: 15000 },
                tips: [
                    'Approach at 90+ km/h',
                    'Brief steer AWAY from corner (flick)',
                    'Immediately steer INTO corner',
                    'Weight transfer rotates rear',
                    'Requires precise timing',
                ],
            },
            {
                id: 'lesson_10',
                name: 'Lesson 10: Braking Drift Entry',
                description: 'Trail brake into corners to initiate drifts',
                detailedDesc:
                    'Brake hard while turning in, then release brakes to let rear rotate. Classic racing technique.',
                objectives: [
                    {
                        type: 'initiate_drift',
                        method: 'braking',
                        targetAngle: 40,
                        minSpeed: 60,
                        count: 3,
                    },
                    { type: 'hold_drift', targetAngle: 35, duration: 4, minSpeed: 55, count: 2 },
                ],
                track: 'nikko',
                reward: { money: 25000, exp: 20000 },
                tips: [
                    'Enter at 80+ km/h',
                    'Hard brake while turning in',
                    'Trail off brakes to transfer weight rear',
                    'Catch rotation with throttle',
                    'Less counter-steer needed',
                ],
            },
            {
                id: 'lesson_11',
                name: 'Lesson 11: Reverse Entry',
                description: 'Initiate drift backwards for maximum angle',
                detailedDesc:
                    'Approach corner sideways, transition to forward drift. High risk, high reward.',
                objectives: [{ type: 'reverse_entry', minSpeed: 70, targetAngle: 60, count: 2 }],
                track: 'meihan',
                reward: { money: 30000, exp: 25000 },
                tips: [
                    'Approach corner sideways at 80+ km/h',
                    'Counter-steer to straighten',
                    'Flick into corner as you pass apex',
                    'Extreme angle but hard to control',
                    'Use for show runs, not competition',
                ],
            },
            {
                id: 'lesson_12',
                name: 'Lesson 12: Tandem Pro',
                description: 'Door-to-door tandem with Champion AI',
                detailedDesc:
                    'Follow Champion AI within 2m at 35°+ angle through transitions. Match every move.',
                objectives: [
                    { type: 'tandem_proximity', maxGap: 2, minAngle: 35, duration: 20, count: 1 },
                ],
                track: 'fuji',
                reward: { money: 50000, exp: 50000, car: 'nissan_silvia' },
                tips: [
                    'Champion AI makes fewer mistakes',
                    'Stay closer = higher score',
                    'Anticipate their transitions',
                    "Don't lift unless they do",
                    'Door-to-door = maximum style',
                ],
            },
        ];
    }

    startDriftSchoolLesson(lessonId) {
        const lessons = this._getDriftSchoolLessons();
        const lesson = lessons.find(l => l.id === lessonId);
        if (!lesson) {
            return false;
        }

        // Switch to the lesson track
        this.tracks.selectTrack(lesson.track);

        // Initialize lesson state
        this._driftSchoolLessonState = {
            lessonId: lesson.id,
            lessonName: lesson.name,
            objectives: lesson.objectives.map(obj => ({ ...obj, completed: false, progress: 0 })),
            startTime: Date.now(),
            currentObjectiveIndex: 0,
        };

        // Update UI
        this.ui.showDriftMessage(`🏫 ${lesson.name}`, 5000, 'info');
        this.ui.showDriftMessage(lesson.description, 4000, 'info');

        // Show first objective
        this._showCurrentDriftSchoolObjective();

        return true;
    }

    _showCurrentDriftSchoolObjective() {
        const state = this._driftSchoolLessonState;
        if (!state) {
            return;
        }

        const obj = state.objectives[state.currentObjectiveIndex];
        if (!obj) {
            return;
        }

        const objDescriptions = {
            initiate_drift: `Initiate ${obj.method === 'handbrake' ? 'handbrake' : 'power-over'} drift: ${obj.targetAngle}° at ${obj.minSpeed}+ km/h (${obj.count}x)`,
            hold_drift: `Hold ${obj.targetAngle}° drift for ${obj.duration}s at ${obj.minSpeed}+ km/h (${obj.count}x)`,
            clutch_kick: `Clutch kick entry at ${obj.minSpeed}+ km/h reaching ${obj.targetAngle}° (${obj.count}x)`,
            transition: `Transition ${obj.angleChange}° at ${obj.minSpeed}+ km/h (${obj.count}x)`,
            clipping_zone: `Hit clipping zones at ${obj.minAngle}+° (${obj.count}x)`,
            tandem_proximity: `Tandem within ${obj.maxGap}m at ${obj.minAngle}+° for ${obj.duration}s`,
            lap_drift: `Complete lap with ${obj.minAvgAngle}° avg angle at ${obj.minSpeed}+ km/h`,
        };

        this.ui.showDriftMessage(
            `🎯 ${objDescriptions[obj.type] || 'Complete objective'}`,
            5000,
            'info'
        );
    }

    checkDriftSchoolObjectives(delta) {
        const state = this._driftSchoolLessonState;
        if (!state) {
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        const obj = state.objectives[state.currentObjectiveIndex];
        if (!obj || obj.completed) {
            return;
        }

        const driftAngle = Math.abs(vehicle.getDriftAngle?.() || 0);
        const driftAngleDeg = THREE.MathUtils.radToDeg(driftAngle);
        const speedKmh = vehicle.getSpeedKmh?.() || 0;
        const isDrifting = vehicle.isDrifting && driftAngleDeg > 15 && speedKmh > 20;

        let completed = false;
        let progress = 0;

        switch (obj.type) {
            case 'initiate_drift':
                if (
                    (obj.method === 'handbrake' && vehicle._driftInitiated) ||
                    (obj.method === 'powerover' && vehicle._powerOverInitiated)
                ) {
                    if (driftAngleDeg >= obj.targetAngle && speedKmh >= obj.minSpeed) {
                        obj.progress = Math.min(obj.count, (obj.progress || 0) + 1);
                        if (obj.progress >= obj.count) {
                            completed = true;
                        }
                    }
                }
                break;

            case 'hold_drift':
                if (isDrifting && driftAngleDeg >= obj.targetAngle && speedKmh >= obj.minSpeed) {
                    obj.holdTime = (obj.holdTime || 0) + delta;
                    progress = Math.min(1, obj.holdTime / obj.duration);
                    if (obj.holdTime >= obj.duration) {
                        obj.progress = Math.min(obj.count, (obj.progress || 0) + 1);
                        obj.holdTime = 0;
                        if (obj.progress >= obj.count) {
                            completed = true;
                        }
                    }
                } else {
                    obj.holdTime = 0;
                }
                break;

            case 'clutch_kick':
                if (
                    vehicle._clutchKickTriggered &&
                    driftAngleDeg >= obj.targetAngle &&
                    speedKmh >= obj.minSpeed
                ) {
                    obj.progress = Math.min(obj.count, (obj.progress || 0) + 1);
                    if (obj.progress >= obj.count) {
                        completed = true;
                    }
                }
                break;

            case 'transition':
                if (
                    this._lastDriftAngle !== undefined &&
                    Math.sign(vehicle.getDriftAngle?.() || 0) !== Math.sign(this._lastDriftAngle) &&
                    Math.abs(vehicle.getDriftAngle?.() || 0) > 0.15
                ) {
                    const angleChange = THREE.MathUtils.radToDeg(
                        Math.abs((vehicle.getDriftAngle?.() || 0) - this._lastDriftAngle)
                    );
                    if (angleChange >= obj.angleChange && speedKmh >= obj.minSpeed) {
                        obj.progress = Math.min(obj.count, (obj.progress || 0) + 1);
                        if (obj.progress >= obj.count) {
                            completed = true;
                        }
                    }
                }
                break;

            case 'clipping_zone':
                if (this.driftZones) {
                    const zoneResult = this.driftZones.checkZones(vehicle);
                    if (
                        zoneResult.zone &&
                        zoneResult.zone.clippingType === 'inside' &&
                        driftAngleDeg >= obj.minAngle
                    ) {
                        obj.progress = Math.min(obj.count, (obj.progress || 0) + 1);
                        if (obj.progress >= obj.count) {
                            completed = true;
                        }
                    }
                }
                break;

            case 'tandem_proximity':
                if (this.tandemLead?.enabled && this.tandemLead.position) {
                    const dist = vehicle.position.distanceTo(this.tandemLead.position);
                    if (dist <= obj.maxGap && driftAngleDeg >= obj.minAngle) {
                        obj.proximityTime = (obj.proximityTime || 0) + delta;
                        progress = Math.min(1, obj.proximityTime / obj.duration);
                        if (obj.proximityTime >= obj.duration) {
                            obj.progress = Math.min(obj.count, (obj.progress || 0) + 1);
                            obj.proximityTime = 0;
                            if (obj.progress >= obj.count) {
                                completed = true;
                            }
                        }
                    } else {
                        obj.proximityTime = 0;
                    }
                }
                break;

            case 'lap_drift':
                if (isDrifting) {
                    obj.driftTime = (obj.driftTime || 0) + delta;
                    obj.totalDriftAngle = (obj.totalDriftAngle || 0) + driftAngleDeg * delta;
                    obj.driftDistance = (obj.driftDistance || 0) + (speedKmh * delta) / 3.6;

                    // Check if completed a lap
                    const track = this.tracks.getCurrentTrack();
                    if (track && track.racingLine) {
                        const progress = this.calculateTrackProgress(
                            vehicle.position,
                            track.cones || []
                        );
                        if (
                            progress > 0.95 &&
                            obj.lapStartProgress !== undefined &&
                            progress < obj.lapStartProgress
                        ) {
                            // Completed a lap
                            const avgAngle = obj.totalDriftAngle / obj.driftTime;
                            const avgSpeed = (obj.driftDistance / obj.driftTime) * 3.6;
                            if (avgAngle >= obj.minAvgAngle && avgSpeed >= obj.minSpeed) {
                                completed = true;
                            }
                            obj.lapStartProgress = progress;
                            obj.driftTime = 0;
                            obj.totalDriftAngle = 0;
                            obj.driftDistance = 0;
                        }
                    }
                }
                break;
        }

        // Update progress display
        if (progress > 0) {
            this._updateDriftSchoolProgress(obj, progress);
        }

        if (completed) {
            obj.completed = true;
            this._completeDriftSchoolObjective(state, obj);
        }
    }

    _updateDriftSchoolProgress(obj, progress) {
        const pct = Math.round(progress * 100);
        this.ui.showDriftMessage(`📚 Progress: ${pct}%`, 1000, 'info');
    }

    _completeDriftSchoolObjective(state, obj) {
        this.ui.showDriftMessage(`✅ Objective Complete!`, 3000, 'success');

        // Move to next objective or complete lesson
        state.currentObjectiveIndex++;
        if (state.currentObjectiveIndex < state.objectives.length) {
            this._showCurrentDriftSchoolObjective();
        } else {
            this._completeDriftSchoolLesson(state);
        }
    }

    _completeDriftSchoolLesson(state) {
        const lessons = this._getDriftSchoolLessons();
        const lesson = lessons.find(l => l.id === state.lessonId);

        this.ui.showDriftMessage(`🏆 LESSON COMPLETE: ${lesson.name}!`, 5000, 'success');

        // Award rewards
        if (lesson.reward) {
            if (lesson.reward.money) {
                this.career.addMoney(lesson.reward.money);
            }
            if (lesson.reward.exp) {
                this.career.addExperience(lesson.reward.exp);
            }
            if (lesson.reward.car) {
                this.career.unlockCar(lesson.reward.car);
                this.ui.showDriftMessage(
                    `🚗 Unlocked: ${this.cars.cars[lesson.reward.car]?.name || lesson.reward.car}!`,
                    5000,
                    'success'
                );
            }
        }

        // Update progress
        this._driftSchoolProgress = lessons.findIndex(l => l.id === state.lessonId) + 1;

        // Auto-start next lesson
        this._driftSchoolAutoStart = true;
        this._driftSchoolLessonState = null;

        // Save progress
        localStorage.setItem('driftGame_driftSchoolProgress', this._driftSchoolProgress.toString());
    }

    updateDamageHUD() {
        const damageEl = document.getElementById('damage-value');
        if (!damageEl || !this.game.damageSystem) {
            return;
        }

        const report = this.game.damageSystem.getDamageReport();
        const damagePercent = Math.round(report.totalDamage * 100);

        damageEl.textContent = damagePercent + '%';

        // Color based on damage level
        if (damagePercent < 30) {
            damageEl.style.color = '#44ff44'; // Green
        } else if (damagePercent < 60) {
            damageEl.style.color = '#ffaa00'; // Orange
        } else if (damagePercent < 90) {
            damageEl.style.color = '#ff4400'; // Red
        } else {
            damageEl.style.color = '#ff0000'; // Bright red
            // Flash when critically damaged
            damageEl.style.animation = 'pulse 0.5s infinite';
        }

        // Update wear HUD
        const wearEl = document.getElementById('wear-value');
        if (wearEl && this.wearSystem) {
            const wearReport = this.wearSystem.getWearReport();
            const avgWear = Math.round(
                ((wearReport.tires.average +
                    wearReport.brakes.average +
                    wearReport.engine.wear +
                    wearReport.suspension.average +
                    wearReport.drivetrain.average) /
                    5) *
                    100
            );

            wearEl.textContent = avgWear + '%';

            if (avgWear < 30) {
                wearEl.style.color = '#44ff44';
            } else if (avgWear < 60) {
                wearEl.style.color = '#ffaa00';
            } else if (avgWear < 90) {
                wearEl.style.color = '#ff4400';
            } else {
                wearEl.style.color = '#ff0000';
                wearEl.style.animation = 'pulse 0.5s infinite';
            }
        }

        // Update VR status
        const vrEl = document.getElementById('vr-status');
        if (vrEl && this.vrSystem) {
            const status = this.vrSystem.getStatus();
            vrEl.textContent = status.presenting ? 'Active' : 'Inactive';
            vrEl.style.color = status.presenting ? '#44ff44' : '#888';
        }

        // Update track grip
        const gripEl = document.getElementById('track-grip');
        if (gripEl && this.trackEvolution && this.game.physics) {
            const vehicle = this.game.physics.getVehicle();
            if (vehicle && vehicle.position) {
                const props = this.trackEvolution.getSurfaceProperties(
                    vehicle.position.x,
                    vehicle.position.z
                );
                const gripPercent = Math.round(props.grip * 100);
                gripEl.textContent = gripPercent + '%';
                if (gripPercent > 80) {
                    gripEl.style.color = '#44ff44';
                } else if (gripPercent > 50) {
                    gripEl.style.color = '#ffaa00';
                } else {
                    gripEl.style.color = '#ff4400';
                }
            }
        }
    }

    // ==========================================
    // TIRE TEMPERATURE VISUALIZATION HUD
    // ==========================================
    updateTireTempHUD(vehicle) {
        if (!vehicle || !vehicle.wheels) {
            return;
        }

        const wheels = ['fl', 'fr', 'rl', 'rr'];
        const wheelLabels = ['FL', 'FR', 'RL', 'RR'];

        // Create tire temp HUD if it doesn't exist
        let tempHUD = document.getElementById('tire-temp-hud');
        if (!tempHUD) {
            tempHUD = document.createElement('div');
            tempHUD.id = 'tire-temp-hud';
            tempHUD.style.cssText = `
                position: fixed;
                bottom: 280px;
                right: 30px;
                width: 200px;
                pointer-events: none;
                z-index: 1000;
                font-family: 'JetBrains Mono', monospace;
                background: rgba(10, 15, 25, 0.9);
                border: 1px solid rgba(255,255,255,0.1);
                border-radius: 8px;
                padding: 12px;
                backdrop-filter: blur(10px);
            `;

            let html = `
                <div style="font-size: 0.6rem; color: #888; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 8px; text-align: center;">TIRE TEMPERATURES</div>
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px;">`;

            wheels.forEach((wheel, i) => {
                const isFront = i < 2;
                const isLeft = i % 2 === 0;
                html += `
                    <div id="tire-${wheel}" style="
                        background: rgba(0,0,0,0.3);
                        border-radius: 6px;
                        padding: 8px;
                        text-align: center;
                        border: 1px solid rgba(255,255,255,0.05);
                    ">
                        <div style="font-size: 0.55rem; color: #aaa; text-transform: uppercase; margin-bottom: 2px;">${wheelLabels[i]}</div>
                        <div id="tire-temp-${wheel}" style="font-size: 1.1rem; font-weight: 700; color: #00e5ff;">--°C</div>
                        <div id="tire-wear-${wheel}" style="font-size: 0.5rem; color: #666; margin-top: 2px;">0% wear</div>
                        <div id="tire-pressure-${wheel}" style="font-size: 0.5rem; color: #666;">-- PSI</div>
                        <div id="tire-grip-${wheel}" style="font-size: 0.5rem; color: #44ff44; margin-top: 2px;">100% grip</div>
                    </div>
                `;
            });

            html += `</div>`;
            tempHUD.innerHTML = html;
            document.body.appendChild(tempHUD);
        }

        // Update tire data
        wheels.forEach((wheel, i) => {
            const tire = vehicle.wheels[wheel];
            if (!tire) {
                return;
            }

            const tempEl = document.getElementById(`tire-temp-${wheel}`);
            const wearEl = document.getElementById(`tire-wear-${wheel}`);
            const pressureEl = document.getElementById(`tire-pressure-${wheel}`);
            const gripEl = document.getElementById(`tire-grip-${wheel}`);
            const tireEl = document.getElementById(`tire-${wheel}`);

            if (tempEl) {
                const temp = tire.temperature || 80;
                const wear = tire.wear || 0;
                const pressure = tire.pressure || 32;
                const grip = tire.gripMult || 1.0;

                tempEl.textContent = Math.round(temp) + '°C';
                wearEl.textContent = Math.round(wear * 100) + '% wear';
                pressureEl.textContent = Math.round(pressure) + ' PSI';
                gripEl.textContent = Math.round(grip * 100) + '% grip';

                // Color code temperature
                if (temp < 70) {
                    tempEl.style.color = '#4488ff'; // Cold - blue
                    tempEl.style.textShadow = '0 0 8px #4488ff';
                } else if (temp <= 110) {
                    tempEl.style.color = '#44ff44'; // Optimal - green
                    tempEl.style.textShadow = '0 0 8px #44ff44';
                } else if (temp <= 130) {
                    tempEl.style.color = '#ffaa00'; // Hot - orange
                    tempEl.style.textShadow = '0 0 8px #ffaa00';
                } else {
                    tempEl.style.color = '#ff4400'; // Overheated - red
                    tempEl.style.textShadow = '0 0 8px #ff4400';
                }

                // Wear color
                if (wear > 0.7) {
                    wearEl.style.color = '#ff4400';
                } else if (wear > 0.4) {
                    wearEl.style.color = '#ffaa00';
                } else {
                    wearEl.style.color = '#44ff44';
                }

                // Grip color
                if (grip < 0.7) {
                    gripEl.style.color = '#ff4400';
                } else if (grip < 0.9) {
                    gripEl.style.color = '#ffaa00';
                } else {
                    gripEl.style.color = '#44ff44';
                }

                // Highlight if slipping
                if (tire.slipRatio && Math.abs(tire.slipRatio) > 0.15) {
                    tireEl.style.boxShadow = '0 0 10px #ffaa00';
                    tireEl.style.borderColor = '#ffaa00';
                } else if (tire.slipAngle && Math.abs(tire.slipAngle) > 0.2) {
                    tireEl.style.boxShadow = '0 0 10px #00e5ff';
                    tireEl.style.borderColor = '#00e5ff';
                } else {
                    tireEl.style.boxShadow = 'none';
                    tireEl.style.borderColor = 'rgba(255,255,255,0.05)';
                }
            }
        });
    }

    updateDriftCombo(delta, vehicle) {
        if (!vehicle) {
            return;
        }

        if (this.currentDriftRunScore === undefined) {
            this.currentDriftRunScore = 0;
        }
        if (this.bestDriftRunScore === undefined) {
            this.bestDriftRunScore = 0;
        }

        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const speed = vehicle.getSpeedKmh();

        if (driftAngle > 12 && speed > 20) {
            this.driftComboTimer = 2.2;
            this._activeSlideDuration = (this._activeSlideDuration || 0) + delta;

            // Enhanced combo ramping with speed/angle bonuses
            if (this._activeSlideDuration > 0.5) {
                let comboRate = 0.38;
                // Bonus combo rate for high angle
                if (driftAngle > 40) {
                    comboRate += 0.15;
                }
                if (driftAngle > 55) {
                    comboRate += 0.1;
                }
                // Bonus for high speed
                if (speed > 120) {
                    comboRate += 0.1;
                }
                this.game.comboMultiplier = Math.min(
                    10,
                    (this.game.comboMultiplier || 1) + delta * comboRate
                );
            }

            // Detect quick drift transition (Manji / S-bend snap from +angle to -angle!)
            const signed = vehicle.getDriftAngle();
            if (
                this._lastDriftSign &&
                Math.sign(signed) !== 0 &&
                Math.sign(signed) !== this._lastDriftSign &&
                driftAngle > 15
            ) {
                this.game.comboMultiplier = Math.min(10, (this.game.comboMultiplier || 1) + 0.5);
                const transBonus = Math.round(220 * this.game.comboMultiplier);
                this.game.score += transBonus;
                this.currentDriftRunScore += transBonus;
                this.ui.showDriftMessage('TRANSITION! MANJI', transBonus, 'transition');
            }
            if (driftAngle > 14) {
                this._lastDriftSign = Math.sign(signed);
            }

            // Tandem proximity bonus (drift battle mode)
            if (
                this.gameModes?.currentMode === 'driftBattle' ||
                this.gameModes?.currentMode === 'tandem'
            ) {
                this.checkTandemProximityBonus(vehicle, driftAngle, speed, delta);
            }

            // Update drift zones for D1-style competitive scoring
            if (this.driftZones) {
                const zoneResult = this.driftZones.checkZones(vehicle);
                if (zoneResult.zone && zoneResult.score > 0) {
                    // Add D1 zone score to game score
                    this.game.score += zoneResult.score * delta * 60; // Scale per frame
                    this.currentDriftRunScore += zoneResult.score * delta * 60;
                }
            }

            // Clipping zone / apex bonus
            this.checkClippingZoneBonus(vehicle, driftAngle, delta);

            // Wall tap bonus
            this.checkWallTapBonus(vehicle, driftAngle, delta);

            // Tandem AI update
            if (this.enhancedTandemAI && this.tandemLead?.enabled) {
                const allVehicles = [vehicle];
                if (this.tandemLead.position) {
                    // Create a mock vehicle for the lead car
                    allVehicles.push({
                        position: this.tandemLead.position,
                        velocity: this.tandemLead.velocity || new THREE.Vector3(),
                        quaternion: this.tandemLead.quaternion || new THREE.Quaternion(),
                        getDriftAngle: () => this.tandemLead.driftAngle || 0,
                        getSpeedKmh: () => this.tandemLead.speedKmh || 0,
                    });
                }
                this.enhancedTandemAI.update(delta, allVehicles);
            }

            const scoreBefore = this.game.score || 0;
            this.game.addDriftPoints(driftAngle, speed, delta);
            const frameEarned = Math.max(0, (this.game.score || 0) - scoreBefore);
            this.currentDriftRunScore += frameEarned;
            if (this.currentDriftRunScore > this.bestDriftRunScore) {
                this.bestDriftRunScore = this.currentDriftRunScore;
            }

            const points = Math.max(
                5,
                Math.floor(
                    Math.min(driftAngle, 85) *
                        Math.min(speed, 260) *
                        0.045 *
                        this.game.comboMultiplier
                )
            );
            this.showDriftPointsPopup(points, driftAngle);
        } else {
            this._activeSlideDuration = 0;
            this.driftComboTimer = Math.max(0, (this.driftComboTimer || 0) - delta);
            if (this.driftComboTimer <= 0) {
                if (this.currentDriftRunScore >= 250) {
                    const banked = Math.floor(this.currentDriftRunScore);
                    if (banked > this.bestDriftRunScore) {
                        this.bestDriftRunScore = banked;
                    }
                    this.ui.showDriftMessage('DRIFT RUN BANKED!', banked, 'best');
                }
                this.currentDriftRunScore = 0;
                this.game.comboMultiplier = 1;
                this._lastDriftSign = 0;
            }
        }
    }

    // Tandem proximity bonus (drift battle / tandem modes)
    checkTandemProximityBonus(vehicle, driftAngle, speed, delta) {
        if (!this.tandemLead?.enabled || !this.tandemLead.position) {
            return;
        }

        const dist = vehicle.position.distanceTo(this.tandemLead.position);
        if (dist < 12 && driftAngle > 20) {
            // Proximity bonus - closer = better (up to 2m)
            const proximityFactor = Math.max(0, 1 - dist / 12);
            const angleFactor = Math.min(1, driftAngle / 50);
            const speedFactor = Math.min(1, speed / 100);
            const bonus = Math.round(
                50 * proximityFactor * angleFactor * speedFactor * this.game.comboMultiplier
            );

            if (!this._tandemBonusTimer) {
                this._tandemBonusTimer = 0;
            }
            this._tandemBonusTimer += delta;
            if (this._tandemBonusTimer > 0.5) {
                // Award every 0.5s of close proximity
                this._tandemBonusTimer = 0;
                if (bonus > 5) {
                    this.game.score += bonus;
                    this.currentDriftRunScore += bonus;
                    this.ui.showDriftMessage(`TANDEM PROXIMITY +${bonus}`, bonus, 'proximity');
                }
            }
        }
    }

    // Clipping zone / apex bonus
    checkClippingZoneBonus(vehicle, driftAngle, delta) {
        const track = this.tracks.getCurrentTrack();
        if (!track || !track.clippingZones) {
            return;
        }

        track.clippingZones.forEach(zone => {
            if (zone.hit) {
                return;
            }
            const dist = vehicle.position.distanceTo(zone.position);
            const minAngle = zone.minAngle || 30;
            if (dist < zone.radius && driftAngle > minAngle) {
                zone.hit = true;
                zone.cooldownUntil = 5.0; // 5s cooldown before reset
                const bonus = Math.round(300 * this.game.comboMultiplier);
                this.game.score += bonus;
                this.currentDriftRunScore += bonus;
                this.ui.showDriftMessage(`CLIPPING ZONE! +${bonus}`, bonus, 'apex');

                // Visual feedback: flash the clipping zone
                if (zone.padMesh) {
                    zone.padMesh.material.opacity = 1.0;
                    zone.padMesh.material.emissiveIntensity = 3.0;
                    zone.padMesh.material.color.setHex(0x44ff44);
                }
                if (zone.pylonMesh) {
                    zone.pylonMesh.material.emissiveIntensity = 4.0;
                    zone.pylonMesh.material.color.setHex(0x44ff44);
                }
            }
        });

        // Cooldown management - reset zones after cooldown
        track.clippingZones.forEach(zone => {
            if (zone.cooldownUntil > 0) {
                zone.cooldownUntil -= delta;
                if (zone.cooldownUntil <= 0) {
                    zone.hit = false;
                    if (zone.padMesh) {
                        zone.padMesh.material.opacity = 0.46;
                        zone.padMesh.material.emissiveIntensity = 1.5;
                        zone.padMesh.material.color.setHex(zone.baseColor);
                    }
                    if (zone.pylonMesh) {
                        zone.pylonMesh.material.emissiveIntensity = 2.4;
                        zone.pylonMesh.material.color.setHex(zone.baseColor);
                    }
                }
            }
        });
    }

    // Wall tap bonus - relies on the existing updateCollisionDamage / onWallTap
    // pipeline in Game.js; kept here for combo bonus stacking when a wall tap
    // occurs at high drift angle (called from onWallTap below).
    checkWallTapBonus(vehicle, driftAngle, delta) {
        if (this._wallTapCooldown) {
            this._wallTapCooldown -= delta;
        }
    }

    // Drift zone bar - visual indicator of optimal drift angle range (25-50°)
    updateDriftZoneBar(driftAngle, speed) {
        const inDrift = driftAngle > 12 && speed > 25;
        let dz = this._driftZoneEls;
        if (!dz) {
            dz = this._driftZoneEls = {
                bar: document.getElementById('drift-zone-bar'),
                fill: document.getElementById('drift-zone-fill'),
                marker: document.getElementById('drift-zone-marker'),
                label: document.getElementById('drift-zone-label'),
            };
        }
        if (dz.bar) {
            dz.bar.style.display = inDrift ? 'block' : 'none';
        }
        if (inDrift && dz.fill && dz.marker) {
            const zoneStart = 25;
            const zoneEnd = 50;
            const zoneOptimalStart = 32;
            const zoneOptimalEnd = 42;

            // Fill shows current angle position in range
            const fillPct = Math.min(100, (driftAngle / zoneEnd) * 100);
            dz.fill.style.width = fillPct + '%';

            // Color coding
            if (driftAngle >= zoneOptimalStart && driftAngle <= zoneOptimalEnd) {
                dz.fill.style.background = 'linear-gradient(90deg, #44ff44, #88ff88)';
                dz.fill.style.boxShadow = '0 0 8px #44ff44';
            } else if (driftAngle >= zoneStart && driftAngle <= zoneEnd) {
                dz.fill.style.background = 'linear-gradient(90deg, #ffaa00, #ffcc44)';
                dz.fill.style.boxShadow = '0 0 8px #ffaa00';
            } else if (driftAngle > zoneEnd) {
                dz.fill.style.background = 'linear-gradient(90deg, #ff4400, #ff6644)';
                dz.fill.style.boxShadow = '0 0 8px #ff4400';
            } else {
                dz.fill.style.background = 'linear-gradient(90deg, #666, #888)';
                dz.fill.style.boxShadow = 'none';
            }

            // Optimal zone marker
            const markerStartPct = (zoneOptimalStart / zoneEnd) * 100;
            const markerEndPct = (zoneOptimalEnd / zoneEnd) * 100;
            dz.marker.style.left = markerStartPct + '%';
            dz.marker.style.width = markerEndPct - markerStartPct + '%';
            dz.marker.style.background = 'rgba(68, 255, 68, 0.5)';
            dz.marker.style.border = '1px solid #44ff44';

            // Label
            if (dz.label) {
                if (driftAngle >= zoneOptimalStart && driftAngle <= zoneOptimalEnd) {
                    dz.label.textContent = '✓ OPTIMAL ZONE';
                    dz.label.style.color = '#44ff44';
                } else if (driftAngle >= zoneStart && driftAngle <= zoneEnd) {
                    dz.label.textContent = 'DRIFT ZONE';
                    dz.label.style.color = '#ffaa00';
                } else if (driftAngle > zoneEnd) {
                    dz.label.textContent = 'OVERDRIVEN!';
                    dz.label.style.color = '#ff4400';
                } else {
                    dz.label.textContent = 'BUILD ANGLE';
                    dz.label.style.color = '#888';
                }
            }
        }
    }

    // Clutch kick feedback: visual flash, audio cue, haptic pulse
    triggerClutchKickFeedback(_vehicle) {
        // Visual: Screen flash + RPM flare indicator
        this.ui.showDriftMessage('CLUTCH KICK!', 0, 'transition');

        // Haptic: Strong pulse through force feedback
        if (this.forceFeedback) {
            this.forceFeedback.triggerEvent('clutchKick', {
                strength: 1.0,
                duration: 0.15,
            });
        }

        // Audio: Handled by AudioEngine via RPM flare
        // The engine RPM flare in updateDrivetrain creates the sound naturally
    }

    // Exhaust pop / backfire on lift-off
    triggerExhaustPop(vehicle) {
        if (!this.game.particles) {
            return;
        }

        // Position at exhaust (rear center, slightly down)
        const exhaustPos = vehicle.position.clone();
        const back = new THREE.Vector3(0, 0, -1).applyQuaternion(vehicle.quaternion);
        const up = new THREE.Vector3(0, 1, 0);
        exhaustPos.addScaledVector(back, 1.4);
        exhaustPos.addScaledVector(up, 0.3);

        // Velocity opposite to car direction
        const exhaustVel = vehicle.velocity.clone().negate().multiplyScalar(0.1);

        this.game.particles.spawnExhaustPop(exhaustPos, exhaustVel, 1.0);

        // Audio: Handled by AudioEngine - will play backfire sample
        if (this.game.audio && this.game.audio.triggerBackfire) {
            this.game.audio.triggerBackfire();
        }

        // Haptic: Sharp pulse
        if (this.forceFeedback) {
            this.forceFeedback.triggerEvent('backfire', {
                strength: 0.6,
                duration: 0.08,
            });
        }

        // Visual: Brief screen flash for dramatic effect
        this.flashScreen('#ff8800', 0.05);
    }

    // Turbo flutter (compressor surge) on lift-off with boost
    triggerTurboFlutter(vehicle) {
        if (!this.game.particles || !vehicle.hasTurbo) {
            return;
        }

        const turboPos = vehicle.position.clone();
        const back = new THREE.Vector3(0, 0, -1).applyQuaternion(vehicle.quaternion);
        const up = new THREE.Vector3(0, 1, 0);
        turboPos.addScaledVector(back, 1.2);
        turboPos.addScaledVector(up, 0.5);

        const turboVel = vehicle.velocity.clone().negate().multiplyScalar(0.05);

        this.game.particles.spawnTurboFlutter(turboPos, turboVel, vehicle.boostPressure);

        // Audio: Flutter whistle
        if (this.game.audio && this.game.audio.triggerTurboFlutter) {
            this.game.audio.triggerTurboFlutter();
        }
    }

    // Brief screen flash for dramatic moments
    flashScreen(color, duration) {
        let flash = document.getElementById('screen-flash');
        if (!flash) {
            flash = document.createElement('div');
            flash.id = 'screen-flash';
            flash.style.cssText = `
                position: fixed;
                top: 0; left: 0; width: 100%; height: 100%;
                pointer-events: none;
                z-index: 9999;
                opacity: 0;
                transition: opacity 0.05s ease-out;
            `;
            document.body.appendChild(flash);
        }
        flash.style.background = color;
        flash.style.opacity = '1';
        setTimeout(() => {
            flash.style.opacity = '0';
        }, duration * 1000);
    }

    // Spawn clutch kick particles when clutch is engaged violently
    spawnClutchKickParticles(vehicle) {
        if (!this.game.particles || !vehicle) {
            return;
        }

        const position = vehicle.position.clone();
        const velocity = vehicle.velocity.clone().multiplyScalar(-0.5);

        // Small burst of orange sparks
        this.game.particles.spawnExhaustPop(position, velocity, 0.8);

        // Visual flash
        this.flashScreen('#ff6600', 0.08);

        // Audio feedback
        if (this.game.audio) {
            this.game.audio.triggerShiftClunk?.(true);
        }
    }

    // Drift initiation feedback (handbrake or power-over)
    triggerDriftInitiationFeedback(vehicle, type) {
        const isHandbrake = type === 'handbrake';

        // Visual message
        if (isHandbrake) {
            this.ui.showDriftMessage('DRIFT INITIATED!', 0, 'transition');
        } else {
            this.ui.showDriftMessage('POWER-OVER DRIFT!', 0, 'transition');
        }

        // Haptic: Strong directional pulse
        if (this.forceFeedback) {
            this.forceFeedback.triggerEvent('driftInit', {
                strength: isHandbrake ? 1.0 : 0.7,
                duration: 0.15,
                direction: isHandbrake ? 'sharp' : 'sustained',
            });
        }

        // Audio: Tire squeal layer
        if (this.game.audio) {
            if (isHandbrake && this.game.audio.triggerDriftInitiation) {
                this.game.audio.triggerDriftInitiation('handbrake');
            } else if (this.game.audio.triggerDriftInitiation) {
                this.game.audio.triggerDriftInitiation('powerover');
            }
        }

        // Visual: Screen edge flash
        this.flashScreen(isHandbrake ? '#ff6600' : '#44ffff', 0.04);

        // Particles: Extra smoke burst at rear tires
        if (this.game.particles && vehicle.position && vehicle.quaternion) {
            const back = new THREE.Vector3(0, 0, -1).applyQuaternion(vehicle.quaternion);
            const up = new THREE.Vector3(0, 1, 0);
            const left = new THREE.Vector3(-1, 0, 0).applyQuaternion(vehicle.quaternion);
            const right = left.clone().negate();

            // Spawn burst at both rear tires
            [left, right].forEach(side => {
                const tirePos = vehicle.position
                    .clone()
                    .addScaledVector(back, 1.35)
                    .addScaledVector(side, 0.9)
                    .addScaledVector(up, 0.15);

                const burstVel = vehicle.velocity
                    .clone()
                    .multiplyScalar(0.1)
                    .addScaledVector(side, isHandbrake ? 3.0 : 1.5)
                    .addScaledVector(up, 2.0);

                this.game.particles.spawnTireSmoke(
                    tirePos,
                    burstVel,
                    isHandbrake ? 2.5 : 1.8,
                    100,
                    vehicle.getTireCompound?.() || 'drift'
                );
            });
        }
    }

    // Surface type feedback - different surfaces feel different
    updateSurfaceFeedback(vehicle, surfaceProps, delta) {
        if (!surfaceProps || !surfaceProps.surfaceType) {
            return;
        }

        const surfaceType = surfaceProps.surfaceType;
        const speed = vehicle.getSpeedKmh();
        const isDrifting = vehicle.isDrifting;
        const slipAngle = Math.abs(vehicle.getDriftAngle());

        // Track last surface for transition detection
        if (!this._lastSurfaceType) {
            this._lastSurfaceType = surfaceType;
        }
        if (this._lastSurfaceType !== surfaceType) {
            this._surfaceTransitionTimer = 0.5; // Show transition for 0.5s
            this._lastSurfaceType = surfaceType;
        }
        if (this._surfaceTransitionTimer > 0) {
            this._surfaceTransitionTimer -= delta;
        }

        // Haptic feedback based on surface
        if (this.forceFeedback && speed > 10) {
            let vibrationFreq = 0;
            let vibrationAmp = 0;
            let constantForce = 0;

            switch (surfaceType) {
                case 'asphalt':
                    // Smooth with subtle texture at high speed
                    vibrationFreq = 50;
                    vibrationAmp = 0.02 * Math.min(1, speed / 150);
                    break;
                case 'concrete':
                    // Joint thump every few meters
                    vibrationFreq = 30;
                    vibrationAmp = 0.05 * Math.min(1, speed / 100);
                    break;
                case 'wet_asphalt':
                    // Slippery, less vibration
                    vibrationFreq = 20;
                    vibrationAmp = 0.01 * Math.min(1, speed / 120);
                    break;
                case 'gravel':
                    // Rough, constant vibration
                    vibrationFreq = 80;
                    vibrationAmp = 0.15 * Math.min(1, speed / 80);
                    constantForce = 0.02; // Pulling sensation
                    break;
                case 'grass':
                    // Soft but uneven
                    vibrationFreq = 40;
                    vibrationAmp = 0.08 * Math.min(1, speed / 60);
                    constantForce = -0.01; // Drag
                    break;
                case 'dirt':
                    // Loose, sliding
                    vibrationFreq = 60;
                    vibrationAmp = 0.12 * Math.min(1, speed / 70);
                    constantForce = 0.01;
                    break;
                case 'kerb':
                    // Hard impacts
                    vibrationFreq = 120;
                    vibrationAmp = 0.25;
                    break;
                case 'ice':
                    // Almost no feedback
                    vibrationFreq = 10;
                    vibrationAmp = 0.005;
                    break;
            }

            // Amplify when drifting
            if (isDrifting && slipAngle > 15) {
                vibrationAmp *= 1.5;
                vibrationFreq *= 1.2;
            }

            if (vibrationAmp > 0) {
                this.forceFeedback.triggerEvent('surface', {
                    frequency: vibrationFreq,
                    amplitude: vibrationAmp,
                    constantForce: constantForce,
                    duration: delta,
                });
            }
        }

        // Audio: surface-specific tire noise
        if (this.game.audio && this.game.audio.setSurfaceType) {
            this.game.audio.setSurfaceType(surfaceType, isDrifting);
        }

        // Visual: surface indicator
        if (this._surfaceTransitionTimer > 0) {
            this.showSurfaceIndicator(surfaceType, surfaceProps.grip);
        }
    }

    showSurfaceIndicator(surfaceType, grip) {
        let indicator = document.getElementById('surface-indicator');
        if (!indicator) {
            indicator = document.createElement('div');
            indicator.id = 'surface-indicator';
            indicator.style.cssText = `
                position: fixed;
                bottom: 120px;
                left: 50%;
                transform: translateX(-50%) translateY(20px);
                background: rgba(10, 10, 15, 0.9);
                color: #fff;
                padding: 8px 16px;
                border-radius: 20px;
                font-size: 0.8rem;
                font-weight: 600;
                letter-spacing: 0.05em;
                z-index: 1000;
                opacity: 0;
                transition: opacity 0.2s, transform 0.2s;
                border: 1px solid rgba(255,107,53,0.3);
            `;
            document.body.appendChild(indicator);
        }

        const surfaceNames = {
            asphalt: 'ASPHALT',
            concrete: 'CONCRETE',
            wet_asphalt: 'WET ASPHALT',
            gravel: 'GRAVEL',
            grass: 'GRASS',
            dirt: 'DIRT',
            kerb: 'KERB',
            ice: 'ICE',
        };

        const gripPct = Math.round(grip * 100);
        indicator.textContent = `${surfaceNames[surfaceType] || surfaceType.toUpperCase()} • Grip: ${gripPct}%`;
        indicator.style.opacity = '1';
        indicator.style.transform = 'translateX(-50%) translateY(0)';

        // Color by grip
        if (grip > 0.8) {
            indicator.style.borderColor = '#44ff44';
        } else if (grip > 0.5) {
            indicator.style.borderColor = '#ffaa00';
        } else {
            indicator.style.borderColor = '#ff4400';
        }

        clearTimeout(this._surfaceIndicatorTimeout);
        this._surfaceIndicatorTimeout = setTimeout(() => {
            indicator.style.opacity = '0';
            indicator.style.transform = 'translateX(-50%) translateY(20px)';
        }, 1500);
    }

    // ==========================================
    // COMPREHENSIVE DRIFT FEEDBACK SYSTEM
    // ==========================================
    updateDriftFeedback(vehicle, delta) {
        if (!vehicle || !vehicle.isDrifting) {
            this._driftFeedbackState = 'idle';
            return;
        }

        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const speedKmh = vehicle.getSpeedKmh();
        const driftAngleDeg = THREE.MathUtils.radToDeg(driftAngle);
        const throttle = vehicle.throttle || 0;
        const brake = vehicle.brake || 0;
        const handbrake = vehicle.handbrake || false;
        const steeringAngle = vehicle.steeringAngle || 0;
        const yawRate = vehicle.yawRate || 0;
        const lateralAccel = vehicle.lateralAccel || 0;
        const rearSlipAngle = vehicle.rearSlipAngle || 0;
        const frontSlipAngle = vehicle.frontSlipAngle || 0;

        // Determine drift phase
        let phase = 'hold';
        if (this._prevDriftAngle !== undefined) {
            const angleDelta = driftAngle - this._prevDriftAngle;
            if (this._driftFeedbackState === 'idle' && driftAngleDeg > 15) {
                phase = 'initiation';
            } else if (Math.abs(angleDelta) > 0.05) {
                phase = angleDelta > 0 ? 'building' : 'reducing';
            } else if (driftAngleDeg > 50) {
                phase = 'overdriven';
            } else if (driftAngleDeg >= 25 && driftAngleDeg <= 50) {
                phase = 'optimal';
            }
        }

        // Store for next frame
        this._prevDriftAngle = driftAngle;

        // Update drift state for UI
        this._driftFeedbackState = phase;
        this._driftAngleDeg = driftAngleDeg;
        this._driftSpeedKmh = speedKmh;

        // Haptic feedback based on drift phase
        if (this.forceFeedback && this.forceFeedback.isConnected) {
            let hapticEvent = null;
            let hapticStrength = 0;

            switch (phase) {
                case 'initiation':
                    // Strong directional kick
                    hapticEvent = 'driftInitiation';
                    hapticStrength = handbrake ? 1.0 : 0.8;
                    break;
                case 'building':
                    // Building vibration as angle increases
                    hapticEvent = 'driftBuilding';
                    hapticStrength = THREE.MathUtils.clamp(driftAngleDeg / 50, 0.3, 0.7);
                    break;
                case 'optimal':
                    // Smooth, confident vibration
                    hapticEvent = 'driftOptimal';
                    hapticStrength = 0.4 + Math.sin(performance.now() * 0.008) * 0.1;
                    break;
                case 'overdriven':
                    // Warning vibration - harsh
                    hapticEvent = 'driftOverdriven';
                    hapticStrength = 0.8 + Math.sin(performance.now() * 0.02) * 0.2;
                    break;
                case 'reducing':
                    // Gentle fade
                    hapticEvent = 'driftReducing';
                    hapticStrength = 0.3;
                    break;
                case 'hold':
                default:
                    // Subtle maintenance vibration
                    hapticEvent = 'driftHold';
                    hapticStrength = 0.25 + Math.sin(performance.now() * 0.006) * 0.05;
            }

            if (hapticEvent && hapticStrength > 0) {
                this.forceFeedback.triggerEvent(hapticEvent, {
                    strength: hapticStrength,
                    duration: delta,
                    frequency: phase === 'optimal' ? 60 : phase === 'overdriven' ? 120 : 40,
                });
            }
        }

        // Audio feedback
        if (this.game.audio) {
            // Tire squeal intensity based on slip
            const avgSlipAngle = (Math.abs(frontSlipAngle) + Math.abs(rearSlipAngle)) / 2;
            const squealIntensity = THREE.MathUtils.clamp(avgSlipAngle / 0.5, 0, 1);
            if (this.game.audio.setTireSqueal) {
                this.game.audio.setTireSqueal(squealIntensity, driftAngleDeg);
            }

            // Engine note changes during drift - use new drift state API
            if (this.game.audio.setDriftState) {
                this.game.audio.setDriftState({
                    driftAngle: vehicle.getDriftAngle?.() || 0,
                    driftPhase: phase,
                    driftInitiationMethod: vehicle._driftInitiationMethod || 'handbrake',
                });
            }

            // Also update engine state for audio
            if (this.game.audio.setEngineState) {
                this.game.audio.setEngineState({
                    rpm: vehicle.engineRPM || 0,
                    throttle: vehicle.throttle || 0,
                    load: vehicle.engineLoad || 0,
                    gear: vehicle.gear || 1,
                    boost: vehicle.boostPressure || 0,
                    antiLagActive: vehicle.antiLagActive || false,
                    shifting: vehicle.shifting || false,
                    flatShifting: vehicle.flatShifting || false,
                });
            }

            // Update tire state for audio
            if (this.game.audio.setTireState) {
                this.game.audio.setTireState({
                    frontSlipAngle: vehicle.frontSlipAngle || 0,
                    rearSlipAngle: vehicle.rearSlipAngle || 0,
                    frontSlipRatio: vehicle.wheels?.fl?.slipRatio || 0,
                    rearSlipRatio: vehicle.wheels?.rl?.slipRatio || 0,
                    onCurb: vehicle.onCurb || false,
                    curbType: vehicle.curbType || null,
                    onRumbleStrip: vehicle.onRumbleStrip || false,
                });
            }

            // Update vehicle state for spatial audio
            if (this.game.audio.setVehicleState) {
                this.game.audio.setVehicleState({
                    speed: vehicle.velocity?.length() || 0,
                    position: vehicle.position,
                    quaternion: vehicle.quaternion,
                });
            }
        }

        // Visual feedback - screen edge glow
        this.updateDriftEdgeGlow(phase, driftAngleDeg);

        // Update drift HUD with detailed feedback
        this.updateDriftHUD(vehicle, phase, driftAngleDeg, speedKmh, yawRate);
    }

    updateDriftEdgeGlow(phase, driftAngleDeg) {
        let edgeGlow = document.getElementById('drift-edge-glow');
        if (!edgeGlow) {
            edgeGlow = document.createElement('div');
            edgeGlow.id = 'drift-edge-glow';
            edgeGlow.style.cssText = `
                position: fixed;
                top: 0; left: 0; width: 100%; height: 100%;
                pointer-events: none;
                z-index: 999;
                opacity: 0;
                transition: opacity 0.1s, box-shadow 0.1s;
                box-shadow: inset 0 0 0 0 transparent;
            `;
            document.body.appendChild(edgeGlow);
        }

        let glowColor = 'transparent';
        let glowIntensity = 0;

        switch (phase) {
            case 'initiation':
                glowColor = '#ff6600';
                glowIntensity = 0.15;
                break;
            case 'building':
                glowColor = '#ffaa00';
                glowIntensity = 0.1 + (driftAngleDeg / 50) * 0.1;
                break;
            case 'optimal':
                glowColor = '#44ff44';
                glowIntensity = 0.08 + Math.sin(performance.now() * 0.008) * 0.02;
                break;
            case 'overdriven':
                glowColor = '#ff4400';
                glowIntensity = 0.15 + Math.sin(performance.now() * 0.02) * 0.05;
                break;
            case 'reducing':
                glowColor = '#44ffff';
                glowIntensity = 0.05;
                break;
            case 'hold':
            default:
                glowColor = '#4488ff';
                glowIntensity = 0.03;
        }

        edgeGlow.style.boxShadow = `inset 0 0 ${100 * glowIntensity}px ${50 * glowIntensity}px ${glowColor}`;
    }

    updateDriftHUD(vehicle, phase, driftAngleDeg, speedKmh, yawRate) {
        // Enhanced drift HUD now handled by canvas-based DriftHUD class
        // This method kept for compatibility but no longer creates DOM elements
    }

    calculateDriftStyle(vehicle, phase, driftAngleDeg) {
        let score = 50; // Base score

        // Phase bonus
        const phaseScores = {
            initiation: 60,
            building: 70,
            optimal: 100,
            overdriven: 30,
            reducing: 50,
            hold: 80,
            idle: 0,
        };
        score = phaseScores[phase] || 50;

        // Smoothness - penalize rapid steering changes
        if (vehicle._prevSteering !== undefined) {
            const steerDelta = Math.abs((vehicle.targetSteering || 0) - vehicle._prevSteering);
            score -= steerDelta * 100;
        }

        // Angle consistency - bonus for holding steady angle
        if (phase === 'optimal' || phase === 'hold') {
            score += 10;
        }

        // Speed bonus - faster drifts = more style
        const speedKmh = vehicle.getSpeedKmh?.() || 0;
        score += THREE.MathUtils.clamp(speedKmh / 10, 0, 20);

        // Counter-steer control - bonus for precise counter-steer
        if (vehicle.isCounterSteering && phase === 'optimal') {
            score += 15;
        }

        return THREE.MathUtils.clamp(score, 0, 100);
    }

    // Drift transition feedback
    triggerDriftTransitionFeedback(vehicle, fromAngle, toAngle) {
        const angleChange = Math.abs(toAngle - fromAngle);
        if (angleChange < 0.15) {
            return;
        } // Ignore small changes

        const isTransition = Math.sign(toAngle) !== Math.sign(fromAngle);

        if (isTransition) {
            // Major transition - left to right or vice versa
            this.ui.showDriftMessage('TRANSITION!', 1500, 'transition');

            // Strong haptic pulse
            if (this.forceFeedback) {
                this.forceFeedback.triggerEvent('driftTransition', {
                    strength: 1.0,
                    duration: 0.2,
                    frequency: 80,
                });
            }

            // Screen flash
            this.flashScreen('#44ffff', 0.08);

            // Audio
            if (this.game.audio && this.game.audio.triggerTransition) {
                this.game.audio.triggerTransition();
            }

            // Particle burst
            if (this.game.particles && vehicle.position && vehicle.quaternion) {
                const back = new THREE.Vector3(0, 0, -1).applyQuaternion(vehicle.quaternion);
                const up = new THREE.Vector3(0, 1, 0);
                const pos = vehicle.position
                    .clone()
                    .addScaledVector(back, 1.3)
                    .addScaledVector(up, 0.2);
                const vel = vehicle.velocity.clone().multiplyScalar(0.1).addScaledVector(up, 3);

                this.game.particles.spawnTireSmoke(pos, vel, 3.0, 150, 'drift');
            }
        }
    }

    showDriftPointsPopup(points, driftAngle = 20) {
        if (!this._driftPopupTimer) {
            this._driftPopupTimer = 0;
        }
        this._driftPopupTimer += 1;
        if (this._driftPopupTimer % 8 !== 0) {
            return;
        }

        const popup = document.getElementById('drift-score-popup');
        const combo = this.game.comboMultiplier || 1;
        const callout =
            driftAngle > 45 ? 'EXTREME ANGLE' : driftAngle > 32 ? 'DEEP DRIFT' : 'DRIFTING';
        if (popup) {
            popup.textContent = `${callout} +${points} · x${combo.toFixed(1)}`;
            popup.style.display = 'block';
            popup.style.opacity = '1';
            popup.style.transform = 'translateX(-50%) translateY(0) scale(1)';

            clearTimeout(this._driftPopupTimeout);
            this._driftPopupTimeout = setTimeout(() => {
                popup.style.opacity = '0';
                popup.style.transform = 'translateX(-50%) translateY(-18px) scale(0.9)';
                setTimeout(() => {
                    popup.style.display = 'none';
                }, 240);
            }, 420);
        }
    }

    async startGame() {
        try {
            // Clear error log for new session
            if (window.__dgErrs) {
                window.__dgErrs.length = 0;
            }

            // Idempotency guard: prevent double-start from auto-start + manual button click
            if (this.game.running && this.ai) {
                console.warn('startGame: already running, skipping re-initialization');
                return;
            }

            this.ui.hideMenu();
            this.hideLoadingScreen();
            this.game.startSession();
            this.game.maxLaps = this.raceLaps;
            this.raceLapsCompleted = 0;
            this.raceComplete = false;

            const track = this.tracks.getCurrentTrack();
            if (track && this.game.physics.vehicle) {
                const vehicle = this.game.physics.vehicle;
                if (vehicle.position && vehicle.quaternion) {
                    vehicle.position.copy(track.startPosition);
                    vehicle.quaternion.setFromEuler(track.startRotation);
                    vehicle.velocity.set(0, 0, 0);
                    vehicle.angularVelocity.set(0, 0, 0);
                    this.cars.updateCarMeshTransform(vehicle.position, vehicle.quaternion);
                    this.game._camInitialized = false;
                    this.game.updateCamera(0.016);
                }
            }

            // Update active car/track pill on HUD
            const activeCar = this.cars.getCurrentCar();
            const topLbl = document.getElementById('active-car-track-label');
            if (topLbl && activeCar && track) {
                topLbl.textContent = `${activeCar.name} · ${track.name}`;
            }

            // Ensure game loop is running AFTER car & camera are positioned on the Start/Finish straight
            if (!this.game.running) {
                this.game.start();
                this.lastTime = performance.now();
                this.gameLoop();
            }

            // Start replay recording
            if (this.replaySystem) {
                this.replaySystem.startRecording();
                this.replaySystem.saveToLocalStorage('last');
            }

            // Clean up any previous AI opponent meshes before spawning new ones
            if (this.ai?.meshes) {
                this.ai.meshes.forEach(m => this.game.scene?.remove(m));
            }
            if (this.game.scene) {
                const staleAi = [];
                this.game.scene.traverse(obj => {
                    if (obj.userData?.isAI) {
                        staleAi.push(obj);
                    }
                });
                staleAi.forEach(m => this.game.scene.remove(m));
            }

            // Only spawn AI opponents on track in competitive AI modes (keep Free Roam & Time Trial Start/Finish clear!)
            const activeMode = this.gameModes?.getCurrentMode?.() || 'free_roam';
            const shouldSpawnAI = activeMode !== 'free_roam';
            const car = this.cars.getCurrentCar();
            if (car && shouldSpawnAI) {
                // Use EnhancedAIManager by default for superior driving behavior (racing line, drift, overtaking, formation)
                // Fall back to legacy AIManager if EnhancedAIManager fails to load
                try {
                    const { EnhancedAIManager } = await import('./ai/EnhancedAIManager.js');
                    this.enhancedAI = new EnhancedAIManager(track, {
                        opponentCount: 8,
                        difficulty: 'adaptive',
                    });
                    this.enhancedAI.spawnOpponents(car.specs, 'race');
                    this.ai = this.enhancedAI;
                    // Ensure racePositions has entries for all opponents
                    if (this.racePositions.length < this.totalRacers) {
                        this.racePositions = [];
                        this.racePositions.push({
                            id: 'player',
                            name: 'Player',
                            progress: 0,
                            lap: 1,
                            position: 1,
                        });
                    }
                    const opponentMeshes = [];
                    const baseMesh = this.cars.carMeshes[this.cars.currentCarId];
                    if (baseMesh) {
                        for (let i = 0; i < this.ai.opponents.length; i++) {
                            const mesh = baseMesh.clone();
                            mesh.visible = true;
                            mesh.userData = mesh.userData || {};
                            mesh.userData.wheels = ['wheel_0', 'wheel_1', 'wheel_2', 'wheel_3']
                                .map(name => mesh.getObjectByName(name))
                                .filter(Boolean);
                            mesh.userData.isAI = true;
                            opponentMeshes.push(mesh);
                            this.game.scene.add(mesh);
                        }
                    }
                    this.ai.setMeshes(opponentMeshes);
                } catch (e) {
                    console.error(
                        'Failed to load EnhancedAIManager, falling back to AIManager:',
                        e
                    );
                    this.ai = new AIManager(track, { opponentCount: 3 });
                    this.ai.spawnOpponents(car.specs);
                    // Ensure racePositions has entries for all opponents
                    if (this.racePositions.length < this.totalRacers) {
                        this.racePositions = [];
                        this.racePositions.push({
                            id: 'player',
                            name: 'Player',
                            progress: 0,
                            lap: 1,
                            position: 1,
                        });
                    }
                    const opponentMeshes = [];
                    const baseMesh = this.cars.carMeshes[this.cars.currentCarId];
                    if (baseMesh) {
                        for (let i = 0; i < this.ai.opponents.length; i++) {
                            const mesh = baseMesh.clone();
                            mesh.visible = true;
                            mesh.userData = mesh.userData || {};
                            mesh.userData.wheels = ['wheel_0', 'wheel_1', 'wheel_2', 'wheel_3']
                                .map(name => mesh.getObjectByName(name))
                                .filter(Boolean);
                            mesh.userData.isAI = true;
                            opponentMeshes.push(mesh);
                            this.game.scene.add(mesh);
                        }
                    }
                    this.ai.setMeshes(opponentMeshes);
                }
            } else {
                this.ai = null;
            }

            // Spawn or refresh live JDM Tandem Lead Rival Car ahead on the circuit spline
            if (this.tandemEnabled === undefined) {
                this.tandemEnabled = true;
            }
            this.initTandemLead();

            // Initialize race position tracking
            this.totalRacers = 1 + (this.ai?.opponents?.length || 0);
            this.racePositions = [];
            this.racePositions.push({
                id: 'player',
                name: 'Player',
                progress: 0,
                lap: 1,
                position: 1,
            });

            // Initialize Drift School if not yet completed
            this.initDriftSchool();
            if (this.ai?.opponents) {
                this.ai.opponents.forEach((opp, i) => {
                    this.racePositions.push({
                        id: `ai-${i}`,
                        name: opp.name || `AI ${i + 1}`,
                        progress: 0,
                        lap: 1,
                        position: i + 2,
                    });
                });
            }

            // Start wall-clock countdown (1.2s real time so even low-FPS software GL finishes promptly!)
            this.countdownActive = true;
            this.countdownValue = 3;
            this.countdownTime = 0;
            this._countdownWallStart = performance.now();
            this.showCountdown();

            // Show tutorial hints on first race
            if (!this.hintsShown.has('controls')) {
                this.showHint(
                    'WASD / Arrows to drive  ·  Space = handbrake  ·  Shift = boost  ·  C = camera  ·  R = reset to track',
                    6
                );
                this.hintsShown.add('controls');
            }
            if (!this.hintsShown.has('drift') && this.cars.getCurrentCar()?.drivetrain === 'RWD') {
                this.showHint(
                    'Drift tip: use handbrake (Space) to initiate, then counter-steer to hold the angle',
                    6
                );
                this.hintsShown.add('drift');
            }
        } catch (e) {
            console.error('startGame failed:', e);
            const panel = document.getElementById('js-error-panel');
            if (panel) {
                panel.style.display = 'block';
                const d = document.createElement('div');
                d.textContent = 'START ERROR: ' + String(e);
                d.style.color = '#ff4444';
                d.style.marginBottom = '6px';
                panel.appendChild(d);
            }
            // Fallback: still try to start the game
            this.countdownActive = true;
            this.countdownValue = 3;
            this.countdownTime = 0;
            this.showCountdown();
        }
    }

    showHint(text, duration = 5) {
        this.currentHint = { text, timer: duration };
        this.hintTimer = duration;

        let el = document.getElementById('hint-panel');
        if (!el) {
            el = document.createElement('div');
            el.id = 'hint-panel';
            el.style.cssText = `
                position: fixed;
                bottom: 24px;
                left: 50%;
                transform: translateX(-50%);
                background: rgba(9, 13, 22, 0.82);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                color: #f8fafc;
                padding: 9px 20px;
                border-radius: 999px;
                border: 1px solid rgba(255, 90, 31, 0.42);
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                font-size: 0.85rem;
                font-weight: 600;
                letter-spacing: 0.03em;
                z-index: 2200;
                pointer-events: none;
                display: none;
            `;
            document.body.appendChild(el);
        }
        el.textContent = text;
        el.style.display = 'block';
        el.style.opacity = '1';
    }

    updateHints(delta) {
        if (this.hintTimer > 0) {
            this.hintTimer -= delta;
            const el = document.getElementById('hint-panel');
            if (el) {
                el.style.opacity = Math.max(0, this.hintTimer / 3).toString();
                if (this.hintTimer <= 0) {
                    el.style.display = 'none';
                    this.currentHint = null;
                }
            }
        }
    }

    updatePowertrainSystems(delta, now) {
        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        const speedKmh = vehicle.getSpeedKmh?.() || 0;
        const speedMs = speedKmh / 3.6;

        // Prepare inputs for engine/transmission
        const inputs = {
            throttle: vehicle.throttle || 0,
            brake: vehicle.brake || 0,
            clutch: vehicle.clutch || 0,
            handbrake: vehicle.handbrake || false,
            shiftUp: vehicle.shiftUp || false,
            shiftDown: vehicle.shiftDown || false,
            vehicleSpeed: speedMs,
        };

        // Update Engine & Transmission
        if (this.engineTransmission) {
            const engineState = this.engineTransmission.update(delta, inputs);

            // Sync back to vehicle
            vehicle.engineRPM = engineState.rpm;
            vehicle.gear = engineState.gear;
            vehicle.boost = engineState.boost;
            vehicle.engineTorque = engineState.engineTorque;
            vehicle.engineLoad = engineState.engineLoad;
            vehicle.engineTemp = engineState.engineTemp;
            vehicle.oilTemp = engineState.oilTemp;
            vehicle.oilPressure = engineState.oilPressure;

            // Anti-lag state
            vehicle.antiLagActive = engineState.antiLagActive;

            // Launch control
            vehicle.launchActive = engineState.launchActive;
        }

        // Update Clutch System
        if (this.clutchSystem) {
            const clutchState = this.clutchSystem.update(
                delta,
                vehicle.engineRPM || 0,
                vehicle.transmissionInputSpeed || 0,
                vehicle.engineTorque || 0,
                inputs.throttle,
                inputs.gear || 1,
                inputs.isShifting || false
            );

            vehicle.clutchSlip = clutchState.slip;
            vehicle.clutchTorque = clutchState.clutchTorque;
            vehicle.clutchEngagement = clutchState.engagement;
            vehicle.clutchTemp = clutchState.temperature;
            vehicle.clutchWear = clutchState.wear;
            vehicle.clutchPedalForce = clutchState.pedalForce;
        }

        // Update Differential
        if (this.differential) {
            // Get wheel speeds from vehicle
            const wheelSpeeds = {
                fl: vehicle.wheels?.fl?.angularVelocity || 0,
                fr: vehicle.wheels?.fr?.angularVelocity || 0,
                rl: vehicle.wheels?.rl?.angularVelocity || 0,
                rr: vehicle.wheels?.rr?.angularVelocity || 0,
            };

            const avgRearSpeed = (wheelSpeeds.rl + wheelSpeeds.rr) * 0.5;
            const avgFrontSpeed = (wheelSpeeds.fl + wheelSpeeds.fr) * 0.5;

            // Drift mode detection
            const driftAngle = Math.abs(vehicle.getDriftAngle?.() || 0);
            const isDrifting = driftAngle > 0.2 && speedKmh > 20;
            this.differential.setDriftMode(isDrifting);

            const diffState = this.differential.update(
                delta,
                avgFrontSpeed,
                avgRearSpeed,
                vehicle.engineTorque || 0,
                inputs.throttle,
                inputs.brake,
                inputs.handbrake,
                vehicle.lateralAccel || 0,
                vehicle.yawRate || 0
            );

            vehicle.diffLockTorque = diffState.lockTorque;
            vehicle.diffLockRatio = diffState.lockRatio;
            vehicle.diffBiasRatio = diffState.biasRatio;
        }

        // Update Aerodynamics
        if (this.aerodynamics) {
            // Get ride heights from suspension
            const rideHeightFront = vehicle.wheels?.fl?.suspensionLength || 0.09;
            const rideHeightRear = vehicle.wheels?.rl?.suspensionLength || 0.11;

            this.aerodynamics.setRideHeights(rideHeightFront, rideHeightRear);

            const aeroState = this.aerodynamics.update(delta, {
                speed: speedMs,
                yawAngle: vehicle.getDriftAngle?.() || 0,
                rideHeightFront,
                rideHeightRear,
                steeringAngle: vehicle.steeringAngle || 0,
                throttle: inputs.throttle,
                brake: inputs.brake,
            });

            vehicle.dragForce = aeroState.drag;
            vehicle.downforceFront = aeroState.downforceFront;
            vehicle.downforceRear = aeroState.downforceRear;
            vehicle.totalDownforce = aeroState.totalDownforce;
            vehicle.aeroBalance = aeroState.balance;
            vehicle.aeroEfficiency = aeroState.efficiency;

            // Apply downforce to vehicle physics
            if (vehicle.chassisBody && typeof vehicle.chassisBody.applyForce === 'function') {
                const downforceVector = new THREE.Vector3(0, -aeroState.totalDownforce, 0);
                vehicle.chassisBody.applyForce(downforceVector);
            } else if (vehicle.forces) {
                // PhysicsWorld internal force integration
                vehicle.forces.y -= aeroState.totalDownforce;
            }
        }

        // Sync clutch position to vehicle for physics
        if (this.clutchSystem && vehicle.clutchSystem) {
            vehicle.clutchPosition = this.clutchSystem.targetPedalPosition || 0;
        }

        // Handle launch control activation (clutch + brake + full throttle at standstill)
        if (
            this.engineTransmission &&
            speedKmh < 5 &&
            inputs.throttle > 0.9 &&
            inputs.brake > 0.5 &&
            inputs.clutch < 0.1
        ) {
            if (!this.engineTransmission.launchActive) {
                this.engineTransmission.activateLaunchControl();
            }
        }

        // Handle anti-lag (lift-off at high RPM with throttle blip)
        if (this.engineTransmission && this.engineTransmission.options.antiLagEnabled) {
            if (inputs.throttle < 0.1 && vehicle.engineRPM > 4000 && vehicle.prevThrottle > 0.5) {
                this.engineTransmission.setAntiLag(true);
            } else if (inputs.throttle > 0.3) {
                this.engineTransmission.setAntiLag(false);
            }
        }

        // Update Suspension Kinematics
        if (this.suspensionKinematics) {
            const kinematicsState = this.suspensionKinematics.update(delta, {
                rideHeightFront: vehicle.wheels?.fl?.suspensionLength || 0.09,
                rideHeightRear: vehicle.wheels?.rl?.suspensionLength || 0.11,
                steeringAngle: vehicle.steeringAngle || 0,
                chassisRoll: vehicle.chassisRoll || 0,
                chassisPitch: vehicle.chassisPitch || 0,
                lateralAccel: vehicle.lateralAccel || 0,
                longitudinalAccel: vehicle.longitudinalAccel || 0,
            });

            vehicle.frontCamber = kinematicsState.front.camber;
            vehicle.frontToe = kinematicsState.front.toe;
            vehicle.frontCaster = kinematicsState.front.caster;
            vehicle.rearCamber = kinematicsState.rear.camber;
            vehicle.rearToe = kinematicsState.rear.toe;
            vehicle.frontRollCenter = kinematicsState.front.rollCenter;
            vehicle.rearRollCenter = kinematicsState.rear.rollCenter;
            vehicle.frontInstantCenter = kinematicsState.front.instantCenter;
            vehicle.rearInstantCenter = kinematicsState.rear.instantCenter;
            vehicle.frontForcePoint = kinematicsState.front.forcePoint;
            vehicle.rearForcePoint = kinematicsState.rear.forcePoint;

            // Apply camber to tire models for grip calculation
            if (vehicle.tireModels) {
                const camberDeg = THREE.MathUtils.radToDeg(Math.abs(kinematicsState.front.camber));
                const rearCamberDeg = THREE.MathUtils.radToDeg(
                    Math.abs(kinematicsState.rear.camber)
                );

                // Optimal camber for drift is ~3-5 degrees negative
                const optimalCamber = (4 * Math.PI) / 180; // 4 degrees
                const frontCamberFactor =
                    1 - Math.abs(Math.abs(kinematicsState.front.camber) - optimalCamber) * 0.3;
                const rearCamberFactor =
                    1 - Math.abs(Math.abs(kinematicsState.rear.camber) - optimalCamber) * 0.3;

                if (vehicle.tireModels.fl) {
                    vehicle.tireModels.fl.camberFactor = THREE.MathUtils.clamp(
                        frontCamberFactor,
                        0.7,
                        1.05
                    );
                }
                if (vehicle.tireModels.fr) {
                    vehicle.tireModels.fr.camberFactor = THREE.MathUtils.clamp(
                        frontCamberFactor,
                        0.7,
                        1.05
                    );
                }
                if (vehicle.tireModels.rl) {
                    vehicle.tireModels.rl.camberFactor = THREE.MathUtils.clamp(
                        rearCamberFactor,
                        0.7,
                        1.05
                    );
                }
                if (vehicle.tireModels.rr) {
                    vehicle.tireModels.rr.camberFactor = THREE.MathUtils.clamp(
                        rearCamberFactor,
                        0.7,
                        1.05
                    );
                }
            }
        }

        // Update Track Surface Detail
        if (this.trackSurfaceDetail && this.trackSurfaceDetail.surfaceDetail) {
            const trackTransform = this.tracks.getCurrentTrack()?.transform || new THREE.Matrix4();

            // Get surface properties at each wheel
            const wheelPositions = {
                fl: vehicle.wheels?.fl?.position || new THREE.Vector3(-0.8, 0, 1.2),
                fr: vehicle.wheels?.fr?.position || new THREE.Vector3(0.8, 0, 1.2),
                rl: vehicle.wheels?.rl?.position || new THREE.Vector3(-0.8, 0, -1.2),
                rr: vehicle.wheels?.rr?.position || new THREE.Vector3(0.8, 0, -1.2),
            };

            // Transform to world if needed
            const worldWheelPositions = {};
            for (const [key, pos] of Object.entries(wheelPositions)) {
                worldWheelPositions[key] = pos
                    .clone()
                    .applyMatrix4(vehicle.chassisBody?.matrixWorld || new THREE.Matrix4());
            }

            const surfaceData = {};
            for (const [key, pos] of Object.entries(worldWheelPositions)) {
                surfaceData[key] = this.trackSurfaceDetail.surfaceDetail.getSurfaceAt(
                    pos,
                    trackTransform
                );
            }

            vehicle.surfaceData = surfaceData;
            vehicle.onCurb =
                surfaceData.fl?.onCurb ||
                surfaceData.fr?.onCurb ||
                surfaceData.rl?.onCurb ||
                surfaceData.rr?.onCurb;
            vehicle.curbType = surfaceData.fl?.curbType || surfaceData.fr?.curbType;
            vehicle.onRumbleStrip =
                surfaceData.fl?.surfaceType === 'rumble_strip' ||
                surfaceData.fr?.surfaceType === 'rumble_strip';

            // Average grip from all wheels
            const avgGrip =
                (surfaceData.fl?.grip +
                    surfaceData.fr?.grip +
                    surfaceData.rl?.grip +
                    surfaceData.rr?.grip) /
                4;
            vehicle.surfaceGrip = avgGrip;
            vehicle.surfaceRoughness =
                (surfaceData.fl?.roughness +
                    surfaceData.fr?.roughness +
                    surfaceData.rl?.roughness +
                    surfaceData.rr?.roughness) /
                4;

            // Add rubber deposit on driven wheels when drifting
            const driftAngle = Math.abs(vehicle.getDriftAngle?.() || 0);
            if (driftAngle > 0.2 && speedKmh > 30) {
                for (const key of ['rl', 'rr']) {
                    if (worldWheelPositions[key]) {
                        this.trackSurfaceDetail.surfaceDetail.addRubberDeposit(
                            worldWheelPositions[key],
                            0.01 * delta,
                            trackTransform
                        );
                    }
                }
            }

            // Add marbles off racing line
            if (driftAngle > 0.3 && speedKmh > 50) {
                for (const key of ['fl', 'fr']) {
                    if (worldWheelPositions[key]) {
                        this.trackSurfaceDetail.surfaceDetail.addMarbleDeposit(
                            worldWheelPositions[key],
                            0.005 * delta,
                            trackTransform
                        );
                    }
                }
            }

            this.trackSurfaceDetail.surfaceDetail.update(delta);
        }

        // Update Enhanced Force Feedback
        if (this.enhancedForceFeedback) {
            const ffbState = this.enhancedForceFeedback.update(delta, {
                steeringAngle: vehicle.steeringAngle || 0,
                steeringVelocity: vehicle.steeringVelocity || 0,
                steeringAcceleration: vehicle.steeringAcceleration || 0,
                aligningMoment: vehicle.aligningMoment || 0,
                pneumaticTrail: vehicle.pneumaticTrail || 0.02,
                verticalLoad: vehicle.verticalLoad || [3000, 3000, 3000, 3000],
                frontSlipAngle: vehicle.frontSlipAngle || 0,
                rearSlipAngle: vehicle.rearSlipAngle || 0,
                frontSlipRatio: vehicle.frontSlipRatio || 0,
                rearSlipRatio: vehicle.rearSlipRatio || 0,
                surfaceRoughness: vehicle.surfaceRoughness || 0.002,
                onCurb: vehicle.onCurb || false,
                curbType: vehicle.curbType || null,
                onRumbleStrip: vehicle.onRumbleStrip || false,
                speed: speedKmh,
                curbContact: vehicle.curbContact || { fl: false, fr: false, rl: false, rr: false },
                curbDepth: vehicle.curbDepth || { fl: 0, fr: 0, rl: 0, rr: 0 },
                flatSpotActive: vehicle.flatSpotActive || false,
                flatSpotFrequency: vehicle.flatSpotFrequency || 0,
                flatSpotAmplitude: vehicle.flatSpotAmplitude || 0,
                engineRPM: vehicle.engineRPM || 0,
                isDrifting: vehicle.isDrifting || false,
                driftAngle: vehicle.driftAngle || 0,
                transitioning: vehicle.transitioning || false,
                transitionDirection: vehicle.transitionDirection || 0,
            });

            vehicle.ffbTorque = ffbState.torque;
            vehicle.ffbComponents = ffbState.components;
        }

        // Update Advanced Audio
        if (this.advancedAudio && this.advancedAudio.initialized) {
            this.advancedAudio.setEngineState({
                rpm: vehicle.engineRPM || 0,
                throttle: inputs.throttle,
                load: vehicle.engineLoad || 0,
                gear: vehicle.gear || 1,
                boost: vehicle.boost || 0,
                antiLagActive: vehicle.antiLagActive || false,
                shifting: vehicle.shifting || false,
                flatShifting: vehicle.flatShifting || false,
            });

            this.advancedAudio.setTireState({
                frontSlipAngle: vehicle.frontSlipAngle || 0,
                rearSlipAngle: vehicle.rearSlipAngle || 0,
                frontSlipRatio: vehicle.frontSlipRatio || 0,
                rearSlipRatio: vehicle.rearSlipRatio || 0,
                onCurb: vehicle.onCurb || false,
                curbType: vehicle.curbType || null,
                onRumbleStrip: vehicle.onRumbleStrip || false,
            });

            this.advancedAudio.setVehicleState({
                speed: speedKmh,
                position: vehicle.position,
                quaternion: vehicle.quaternion,
            });
        }

        // Update TPMS
        if (this.tpmSystem) {
            const tireData = {};
            for (const key of ['fl', 'fr', 'rl', 'rr']) {
                const tire = vehicle.tireModels?.[key];
                if (tire) {
                    tireData[key] = {
                        pressure: tire.pressure || 2.2,
                        temp: tire.temperature || 80,
                    };
                }
            }
            this.tpmSystem.update(delta, tireData);

            // Update UI with TPMS status
            if (this.ui && this.ui.updateTPMS) {
                this.ui.updateTPMS(this.tpmSystem.getStatus());
            }
        }

        vehicle.prevThrottle = inputs.throttle;
    }

    // ============================================================================
    // DRIFT SCHOOL - Step-by-step tutorial system for learning to drift
    // ============================================================================
    initDriftSchool() {
        // Check if already completed
        const completed = localStorage.getItem('driftGame_driftSchoolCompleted');
        if (completed === 'true') {
            return;
        }

        // Check if in progress
        this._driftSchoolProgress = parseInt(
            localStorage.getItem('driftGame_driftSchoolProgress') || '0',
            10
        );
        this._driftSchoolActive =
            this._driftSchoolProgress > 0 &&
            this._driftSchoolProgress < this._getDriftSchoolLessons().length;

        if (this._driftSchoolActive && !this.game.sessionActive) {
            // Auto-start first incomplete lesson when entering game
            this._driftSchoolAutoStart = true;
        }

        // Add drift school button to UI
        this.createDriftSchoolUI();
    }

    _getDriftSchoolLessons() {
        return [
            {
                id: 'handbrake_initiation',
                name: 'Lesson 1: Handbrake Initiation',
                description: 'Learn to initiate a drift using the handbrake (Space)',
                track: 'drift_course_4', // Airport - wide open space
                objectives: [
                    { type: 'speed', target: 50, desc: 'Accelerate to 50 km/h' },
                    { type: 'handbrake', target: 1, desc: 'Pull handbrake (Space) while turning' },
                    { type: 'driftAngle', target: 25, desc: 'Achieve 25° drift angle' },
                    { type: 'holdDrift', target: 2, desc: 'Hold drift for 2 seconds' },
                ],
                hints: [
                    'Approach the corner at ~50-60 km/h',
                    'Turn into the corner, then tap Space (handbrake)',
                    'Counter-steer immediately to catch the slide',
                    'Modulate throttle to maintain the angle',
                ],
                reward: { xp: 100, unlock: 'streetDrift' },
            },
            {
                id: 'power_over',
                name: 'Lesson 2: Power Over Drift',
                description: 'Initiate drift using throttle and steering (no handbrake)',
                track: 'drift_course_4',
                objectives: [
                    { type: 'speed', target: 60, desc: 'Accelerate to 60 km/h' },
                    {
                        type: 'driftAngle',
                        target: 30,
                        desc: 'Achieve 30° drift angle without handbrake',
                    },
                    { type: 'holdDrift', target: 3, desc: 'Hold drift for 3 seconds' },
                ],
                hints: [
                    'Enter corner faster (~60-70 km/h)',
                    'Turn sharply and apply FULL throttle',
                    'The rear will break loose - counter-steer!',
                    'Feather throttle to maintain angle',
                ],
                reward: { xp: 150, unlock: 'trackDrift' },
            },
            {
                id: 'transition',
                name: 'Lesson 3: Transitions (Manji)',
                description: 'Switch drift direction mid-slide (S-bend)',
                track: 'figure8',
                objectives: [
                    { type: 'driftAngle', target: 30, desc: 'Drift at 30°+' },
                    { type: 'transition', target: 2, desc: 'Complete 2 direction changes' },
                    { type: 'holdDrift', target: 5, desc: 'Maintain drift through both loops' },
                ],
                hints: [
                    'The figure-8 track is perfect for this',
                    'Drift one loop, then quickly counter-steer opposite',
                    'The transition gives bonus combo points!',
                    'Practice smooth left-right-left transitions',
                ],
                reward: { xp: 200, unlock: 'tandemChase' },
            },
            {
                id: 'clipping_zones',
                name: 'Lesson 4: Clipping Zones & Apexes',
                description: 'Hit the apex markers for maximum points',
                track: 'drift_course_1',
                objectives: [
                    { type: 'clippingZone', target: 3, desc: 'Hit 3 clipping zones' },
                    { type: 'driftAngle', target: 35, desc: 'Maintain 35°+ at apex' },
                    { type: 'speed', target: 70, desc: 'Entry speed 70+ km/h' },
                ],
                hints: [
                    'Clipping zones glow orange - aim for the inner edge',
                    'Higher angle at apex = more points',
                    "Don't sacrifice speed for angle - balance both",
                    'The glowing pylons mark the ideal line',
                ],
                reward: { xp: 250, unlock: 'competition' },
            },
            {
                id: 'tandem_follow',
                name: 'Lesson 5: Tandem Chase',
                description: 'Follow the lead car maintaining close proximity',
                track: 'drift_course_2',
                mode: 'tandem',
                objectives: [
                    { type: 'proximity', target: 5, desc: 'Stay within 5m of lead car' },
                    {
                        type: 'proximityTime',
                        target: 10,
                        desc: 'Maintain proximity for 10 seconds',
                    },
                    { type: 'angleMatch', target: 10, desc: 'Match drift angle within 10°' },
                ],
                hints: [
                    "Watch the lead car's line and mimic it",
                    "Stay close but don't hit them!",
                    'Match their angle and speed',
                    'Proximity bonus = massive combo multiplier',
                ],
                reward: { xp: 300, unlock: 'tandemLead' },
            },
            {
                id: 'advanced_combo',
                name: 'Lesson 6: Advanced Combo Building',
                description: 'Chain multiple techniques for massive scores',
                track: 'drift_course_3',
                objectives: [
                    { type: 'combo', target: 5, desc: 'Reach x5 combo multiplier' },
                    { type: 'driftAngle', target: 40, desc: 'Hit 40°+ angle' },
                    { type: 'transition', target: 3, desc: '3 transitions in one run' },
                    { type: 'score', target: 5000, desc: 'Score 5000+ points in one run' },
                ],
                hints: [
                    'Combine handbrake + power-over + transitions',
                    'Higher angle + higher speed = more combo per second',
                    'Transitions give instant combo boost',
                    'Wall taps and clipping zones add bonus points',
                ],
                reward: { xp: 500, unlock: 'all' },
            },
        ];
    }

    createDriftSchoolUI() {
        // Add drift school button to menu
        const menu = document.getElementById('menu-screen');
        if (!menu) {
            return;
        }

        let btn = document.getElementById('btn-drift-school');
        if (btn) {
            return;
        }

        btn = document.createElement('button');
        btn.id = 'btn-drift-school';
        btn.className = 'menu-btn';
        btn.style.cssText = `
            min-width: 200px;
            margin: 12px;
            background: linear-gradient(135deg, #ff6b35, #ff3500);
            border: 2px solid #ffaa00;
        `;
        btn.innerHTML = `
            <span style="font-size: 1.2rem;">🎓</span> Drift School
            <span id="drift-school-progress" style="font-size: 0.8rem; opacity: 0.8;"></span>
        `;
        btn.addEventListener('click', () => this.openDriftSchool());

        const menuButtons = menu.querySelector('.menu-buttons') || menu;
        if (menuButtons.appendChild) {
            menuButtons.appendChild(btn);
        }

        this.updateDriftSchoolButton();
    }

    updateDriftSchoolButton() {
        const btn = document.getElementById('btn-drift-school');
        const progressEl = document.getElementById('drift-school-progress');
        if (!btn || !progressEl) {
            return;
        }

        const lessons = this._getDriftSchoolLessons();
        const completed = this._driftSchoolProgress;
        progressEl.textContent = `${completed}/${lessons.length} Complete`;

        if (completed >= lessons.length) {
            btn.innerHTML = `<span style="font-size: 1.2rem;">✅</span> Drift School Complete`;
            btn.style.background = 'linear-gradient(135deg, #44ff44, #00cc00)';
            btn.style.borderColor = '#44ff44';
        }
    }

    openDriftSchool() {
        const lessons = this._getDriftSchoolLessons();
        const completed = this._driftSchoolProgress;

        let panel = document.getElementById('drift-school-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'drift-school-panel';
            panel.style.cssText = `
                position: fixed;
                top: 50%; left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(10,10,15,0.98);
                border: 2px solid #ff6b35;
                border-radius: 16px;
                padding: 32px;
                min-width: 600px;
                max-width: 90vw;
                max-height: 85vh;
                overflow-y: auto;
                z-index: 3000;
                display: none;
                font-family: 'Inter', sans-serif;
            `;
            document.body.appendChild(panel);

            panel.addEventListener('click', e => {
                if (e.target === panel) {
                    panel.style.display = 'none';
                }
            });
        }

        let html = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: #ff6b35; margin: 0;">🎓 Drift School</h2>
                <button style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            <div style="color: #888; margin-bottom: 24px; text-align: center;">
                Progress: <span style="color: #ff6b35; font-weight: bold;">${completed}/${lessons.length}</span> Lessons
                ${completed >= lessons.length ? ' <span style="color: #44ff44;">✓ GRADUATED!</span>' : ''}
            </div>
            <div style="display: grid; gap: 16px;">
        `;

        lessons.forEach((lesson, i) => {
            const isCompleted = i < completed;
            const isCurrent = i === completed && completed < lessons.length;
            const isLocked = i > completed;

            const tips = lesson.tips || [];
            const detailedDesc = lesson.detailedDesc || '';

            html += `
                <button class="lesson-btn ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''} ${isLocked ? 'locked' : ''}"
                        data-lesson="${lesson.id}"
                        style="
                            padding: 20px;
                            background: ${isCompleted ? 'rgba(68,255,68,0.15)' : isCurrent ? 'rgba(255,107,53,0.15)' : isLocked ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.05)'};
                            border: 2px solid ${isCompleted ? '#44ff44' : isCurrent ? '#ff6b35' : isLocked ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.1)'};
                            border-radius: 12px;
                            color: ${isCompleted ? '#44ff44' : isCurrent ? '#ff6b35' : isLocked ? '#555' : '#ccc'};
                            cursor: ${isLocked ? 'not-allowed' : 'pointer'};
                            text-align: left;
                            transition: all 0.2s;
                            ${isLocked ? 'opacity: 0.5;' : ''}
                        ">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                        <div style="font-size: 1.1rem; font-weight: 600;">${lesson.name}</div>
                        <div style="font-size: 0.75rem; color: ${isCompleted ? '#44ff44' : isCurrent ? '#ffaa00' : '#666'};">
                            ${isCompleted ? '✓ COMPLETE' : isCurrent ? '► START' : isLocked ? '🔒 LOCKED' : 'AVAILABLE'}
                        </div>
                    </div>
                    <div style="font-size: 0.85rem; color: #888; margin-bottom: 8px;">${lesson.description}</div>
                    ${detailedDesc ? `<div style="font-size: 0.75rem; color: #aaa; font-style: italic; margin-bottom: 10px;">${detailedDesc}</div>` : ''}
                    <div style="font-size: 0.75rem; color: #666; margin-bottom: 8px;">
                        ${lesson.objectives.map(o => `• ${o.desc}`).join(' | ')}
                    </div>
                    ${
                        tips.length > 0
                            ? `
                        <details style="margin-top: 10px;">
                            <summary style="font-size: 0.75rem; color: #ffaa00; cursor: pointer;">💡 Tips & Technique</summary>
                            <ul style="font-size: 0.7rem; color: #888; margin: 8px 0 0 16px; padding: 0;">
                                ${tips.map(tip => `<li>${tip}</li>`).join('')}
                            </ul>
                        </details>
                    `
                            : ''
                    }
                    <div style="font-size: 0.7rem; color: #ffaa00; margin-top: 8px;">
                        ${(() => {
                            const r = lesson.reward;
                            const parts = [];
                            if (r.money) {
                                parts.push(`$${r.money.toLocaleString()}`);
                            }
                            if (r.xp) {
                                parts.push(`${r.xp} XP`);
                            }
                            if (r.exp) {
                                parts.push(`${r.exp} XP`);
                            }
                            if (r.car) {
                                parts.push(`🚗 ${r.car}`);
                            }
                            if (r.unlock) {
                                parts.push(`Unlock: ${r.unlock}`);
                            }
                            return 'Reward: ' + parts.join(' + ');
                        })()}
                    </div>
                </button>
            `;
        });

        html += '</div>';

        panel.innerHTML = html;
        panel
            .querySelector('button')
            .addEventListener('click', () => (panel.style.display = 'none'));

        panel.querySelectorAll('.lesson-btn:not(.locked)').forEach(btn => {
            btn.addEventListener('click', () => {
                const lessonId = btn.dataset.lesson;
                this.startDriftSchoolLesson(lessonId);
                panel.style.display = 'none';
            });

            btn.addEventListener('mouseenter', () => {
                if (!btn.classList.contains('locked') && !btn.classList.contains('completed')) {
                    btn.style.background = 'rgba(255,107,53,0.1)';
                    btn.style.borderColor = 'rgba(255,107,53,0.5)';
                }
            });

            btn.addEventListener('mouseleave', () => {
                if (!btn.classList.contains('completed')) {
                    btn.style.background = 'rgba(255,255,255,0.05)';
                    btn.style.borderColor = 'rgba(255,255,255,0.1)';
                }
            });
        });

        panel.style.display = 'block';
    }

    startDriftSchoolLesson(lessonId) {
        const lessons = this._getDriftSchoolLessons();
        const lesson = lessons.find(l => l.id === lessonId);
        if (!lesson) {
            return;
        }

        const currentProgress = this._driftSchoolProgress;
        const lessonIndex = lessons.findIndex(l => l.id === lessonId);

        if (lessonIndex > currentProgress) {
            // Can't skip lessons
            this.ui.showDriftMessage('Complete previous lessons first!', 0, 'warning');
            return;
        }

        this._currentDriftSchoolLesson = lesson;
        this._driftSchoolLessonState = {
            lesson,
            objectives: lesson.objectives.map(o => ({ ...o, completed: false })),
            currentObjective: 0,
            startTime: Date.now(),
        };

        // Switch to lesson track
        if (lesson.track) {
            this.changeTrack(lesson.track);
        }

        // Set mode if specified
        if (lesson.mode && this.gameModes) {
            this.gameModes.setMode(lesson.mode);
        }

        // Apply drift preset if reward has one
        if (lesson.reward?.unlock) {
            // Will be unlocked on completion
        }

        // Show lesson intro
        this.showDriftSchoolLessonIntro(lesson);

        // Start session if not active
        if (!this.game.sessionActive) {
            this.startGame();
        }
    }

    showDriftSchoolLessonIntro(lesson) {
        const panel = document.createElement('div');
        panel.id = 'lesson-intro-panel';
        panel.style.cssText = `
            position: fixed;
            top: 50%; left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(10,10,15,0.95);
            border: 2px solid #ff6b35;
            border-radius: 16px;
            padding: 40px;
            min-width: 500px;
            max-width: 90vw;
            z-index: 3100;
            text-align: center;
            font-family: 'Inter', sans-serif;
        `;

        panel.innerHTML = `
            <h2 style="color: #ff6b35; margin: 0 0 16px; font-size: 1.8rem;">${lesson.name}</h2>
            <p style="color: #ccc; font-size: 1.1rem; margin-bottom: 24px;">${lesson.description}</p>
            <div style="background: rgba(255,255,255,0.03); border-radius: 8px; padding: 16px; margin-bottom: 24px; text-align: left;">
                <div style="color: #ffaa00; font-weight: 600; margin-bottom: 8px;">OBJECTIVES:</div>
                ${lesson.objectives.map((o, i) => `<div style="color: #ccc; margin: 4px 0;">${i + 1}. ${o.desc}</div>`).join('')}
            </div>
            <div style="background: rgba(255,170,0,0.1); border: 1px solid #ffaa00; border-radius: 8px; padding: 16px; margin-bottom: 24px; text-align: left;">
                <div style="color: #ffaa00; font-weight: 600; margin-bottom: 8px;">TIPS:</div>
                ${lesson.hints.map(h => `<div style="color: #aaa; margin: 4px 0; font-size: 0.9rem;">💡 ${h}</div>`).join('')}
            </div>
            <div style="color: #44ff44; font-weight: 600; margin-bottom: 24px;">
                Reward: ${lesson.reward.xp} XP + Unlocks "${lesson.reward.unlock}" preset
            </div>
            <button id="start-lesson-btn" class="menu-btn primary" style="min-width: 200px; padding: 14px 32px; font-size: 1.1rem;">START LESSON</button>
        `;

        document.body.appendChild(panel);
        document.getElementById('start-lesson-btn').addEventListener('click', () => {
            panel.remove();
            this.ui.showDriftMessage(`Lesson Started: ${lesson.name}`, 0, 'success');
            this.showFirstObjective();
        });
    }

    showFirstObjective() {
        const state = this._driftSchoolLessonState;
        if (!state) {
            return;
        }
        this.showObjective(0);
    }

    showObjective(index) {
        const state = this._driftSchoolLessonState;
        if (!state || index >= state.objectives.length) {
            return;
        }

        state.currentObjective = index;
        const obj = state.objectives[index];

        this.ui.showDriftMessage(`OBJECTIVE ${index + 1}: ${obj.desc}`, 0, 'info');

        // Show hint if available
        if (state.lesson.hints[index]) {
            setTimeout(() => {
                this.showHint(state.lesson.hints[index], 5);
            }, 1000);
        }
    }

    checkDriftSchoolObjectives(delta) {
        if (!this._driftSchoolLessonState) {
            return;
        }

        const state = this._driftSchoolLessonState;
        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        const obj = state.objectives[state.currentObjective];
        if (!obj || obj.completed) {
            return;
        }

        let completed = false;

        switch (obj.type) {
            case 'speed':
                if (vehicle.getSpeedKmh() >= obj.target) {
                    completed = true;
                }
                break;
            case 'handbrake':
                if (vehicle.handbrake) {
                    completed = true;
                }
                break;
            case 'driftAngle':
                if (Math.abs(vehicle.getDriftAngle()) >= obj.target) {
                    completed = true;
                }
                break;
            case 'holdDrift':
                if (!state._holdTimer) {
                    state._holdTimer = 0;
                }
                if (vehicle.isDrifting && vehicle.getSpeedKmh() > 20) {
                    state._holdTimer += delta;
                    if (state._holdTimer >= obj.target) {
                        completed = true;
                    }
                } else {
                    state._holdTimer = 0;
                }
                break;
            case 'transition':
                if (!state._transitionCount) {
                    state._transitionCount = 0;
                }
                const signed = vehicle.getDriftAngle();
                if (
                    state._lastDriftSignForLesson &&
                    Math.sign(signed) !== 0 &&
                    Math.sign(signed) !== state._lastDriftSignForLesson &&
                    Math.abs(signed) > 15
                ) {
                    state._transitionCount++;
                    state._lastDriftSignForLesson = Math.sign(signed);
                    if (state._transitionCount >= obj.target) {
                        completed = true;
                    }
                }
                if (Math.abs(signed) > 14) {
                    state._lastDriftSignForLesson = Math.sign(signed);
                }
                break;
            case 'clippingZone':
                // Check clipping zones
                const track = this.tracks.getCurrentTrack();
                if (track?.clippingZones) {
                    track.clippingZones.forEach(zone => {
                        if (
                            !zone._schoolHit &&
                            vehicle.position.distanceTo(zone.position) < zone.radius
                        ) {
                            zone._schoolHit = true;
                            if (!state._clippingCount) {
                                state._clippingCount = 0;
                            }
                            state._clippingCount++;
                            if (state._clippingCount >= obj.target) {
                                completed = true;
                            }
                        }
                    });
                }
                break;
            case 'proximity':
                if (this.tandemLead?.enabled && this.tandemLead.position) {
                    const dist = vehicle.position.distanceTo(this.tandemLead.position);
                    if (dist <= obj.target) {
                        if (!state._proximityTimer) {
                            state._proximityTimer = 0;
                        }
                        state._proximityTimer += delta;
                        if (state._proximityTimer >= 1.0) {
                            completed = true;
                        } // 1s within range
                    } else {
                        state._proximityTimer = 0;
                    }
                }
                break;
            case 'proximityTime':
                // Same as proximity but longer duration
                if (this.tandemLead?.enabled && this.tandemLead.position) {
                    const dist = vehicle.position.distanceTo(this.tandemLead.position);
                    if (dist <= 5) {
                        if (!state._proximityTimer) {
                            state._proximityTimer = 0;
                        }
                        state._proximityTimer += delta;
                        if (state._proximityTimer >= obj.target) {
                            completed = true;
                        }
                    } else {
                        state._proximityTimer = 0;
                    }
                }
                break;
            case 'angleMatch':
                if (this.tandemLead?.enabled) {
                    // tandemLead stores slip in radians (slipRad)
                    const leadAngleDeg = Math.abs(
                        THREE.MathUtils.radToDeg(this.tandemLead.slipRad || 0)
                    );
                    const diff = Math.abs(Math.abs(vehicle.getDriftAngle()) - leadAngleDeg);
                    if (diff <= obj.target) {
                        if (!state._angleMatchTimer) {
                            state._angleMatchTimer = 0;
                        }
                        state._angleMatchTimer += delta;
                        if (state._angleMatchTimer >= 2.0) {
                            completed = true;
                        } // 2s matching
                    } else {
                        state._angleMatchTimer = 0;
                    }
                }
                break;
            case 'combo':
                if (this.game.comboMultiplier >= obj.target) {
                    completed = true;
                }
                break;
            case 'score':
                if (this.currentDriftRunScore >= obj.target) {
                    completed = true;
                }
                break;
        }

        if (completed) {
            this.completeObjective(index);
        }
    }

    completeObjective(index) {
        const state = this._driftSchoolLessonState;
        if (!state) {
            return;
        }

        const obj = state.objectives[index];
        obj.completed = true;

        this.ui.showDriftMessage(`✓ OBJECTIVE COMPLETE: ${obj.desc}`, 500, 'best');

        // Check if all objectives done
        const allDone = state.objectives.every(o => o.completed);
        if (allDone) {
            this.completeDriftSchoolLesson();
        } else {
            // Show next objective after delay
            setTimeout(() => this.showObjective(index + 1), 1500);
        }
    }

    completeDriftSchoolLesson() {
        const state = this._driftSchoolLessonState;
        if (!state) {
            return;
        }

        const lesson = state.lesson;
        const lessons = this._getDriftSchoolLessons();
        const lessonIndex = lessons.findIndex(l => l.id === lesson.id);

        // Update progress
        if (lessonIndex >= this._driftSchoolProgress) {
            this._driftSchoolProgress = lessonIndex + 1;
            localStorage.setItem(
                'driftGame_driftSchoolProgress',
                this._driftSchoolProgress.toString()
            );

            // Unlock reward preset
            if (lesson.reward?.unlock) {
                // The preset system already has these - they just become "recommended"
            }
        }

        // Check if all lessons complete
        if (this._driftSchoolProgress >= lessons.length) {
            localStorage.setItem('driftGame_driftSchoolCompleted', 'true');
            this._driftSchoolActive = false;
            this.ui.showDriftMessage('🎓 DRIFT SCHOOL GRADUATED! All lessons complete!', 0, 'best');
            this.updateDriftSchoolButton();
        }

        // Show completion panel
        this.showLessonCompletePanel(lesson);

        // Clean up
        this._driftSchoolLessonState = null;
        this._currentDriftSchoolLesson = null;
    }

    showLessonCompletePanel(lesson) {
        const panel = document.createElement('div');
        panel.style.cssText = `
            position: fixed;
            top: 50%; left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(10,10,15,0.98);
            border: 2px solid #44ff44;
            border-radius: 16px;
            padding: 40px;
            min-width: 400px;
            max-width: 90vw;
            z-index: 3100;
            text-align: center;
            font-family: 'Inter', sans-serif;
        `;

        panel.innerHTML = `
            <div style="font-size: 3rem; margin-bottom: 16px;">🎓</div>
            <h2 style="color: #44ff44; margin: 0 0 8px;">LESSON COMPLETE!</h2>
            <div style="color: #ff6b35; font-size: 1.3rem; margin-bottom: 16px;">${lesson.name}</div>
            <div style="color: #ccc; margin-bottom: 24px;">${lesson.description}</div>
            <div style="background: rgba(68,255,68,0.1); border: 1px solid #44ff44; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
                <div style="color: #44ff44; font-weight: 600; margin-bottom: 8px;">REWARDS EARNED:</div>
                <div style="color: #fff;">${lesson.reward.xp} XP</div>
                <div style="color: #ffaa00;">Unlocked: ${lesson.reward.unlock} preset</div>
            </div>
            <button class="menu-btn primary" style="min-width: 200px; padding: 14px 32px;" onclick="this.parentElement.remove();">CONTINUE</button>
        `;

        document.body.appendChild(panel);
    }

    // Drift setup preset cycling (D key)
    cycleDriftPreset() {
        const presets = [
            { name: 'STREET DRIFT', desc: 'Balanced for street tires', setup: 'streetDrift' },
            { name: 'TRACK DRIFT', desc: 'Semi-slick optimized', setup: 'trackDrift' },
            { name: 'COMPETITION', desc: 'Max angle, min grip', setup: 'competition' },
            { name: 'TANDEM CHASE', desc: 'Stable for following', setup: 'tandemChase' },
            { name: 'TANDEM LEAD', desc: 'Fast, consistent pace', setup: 'tandemLead' },
            { name: 'GYMKHANA', desc: 'Quick transitions', setup: 'gymkhana' },
        ];

        this._driftPresetIndex = (this._driftPresetIndex || 0) + 1;
        if (this._driftPresetIndex >= presets.length) {
            this._driftPresetIndex = 0;
        }

        const preset = presets[this._driftPresetIndex];
        this.applyDriftPreset(preset.setup);

        this.ui.showDriftMessage(`PRESET: ${preset.name}`, 0, 'info');
        this.showHint(preset.desc, 3);
    }

    applyDriftPreset(presetName) {
        const vehicle = this.game.physics.getVehicle();
        const setupManager = this.setupManager;
        if (!vehicle || !setupManager) {
            return;
        }

        const presets = {
            streetDrift: {
                frontSpringRate: 35000,
                rearSpringRate: 40000,
                frontDamperRate: 3000,
                rearDamperRate: 3500,
                frontARBRate: 20000,
                rearARBRate: 15000,
                frontCamber: -2.5,
                rearCamber: -1.5,
                frontToe: 0.05,
                rearToe: 0.15,
                diffPreload: 40,
                diffRampAccel: 50,
                diffRampDecel: 40,
                brakeBias: 0.58,
                frontTirePressure: 2.3,
                rearTirePressure: 2.1,
                aeroBalance: 0.5,
                downforceCoefficient: 0.05,
            },
            trackDrift: {
                frontSpringRate: 42000,
                rearSpringRate: 48000,
                frontDamperRate: 3500,
                rearDamperRate: 4000,
                frontARBRate: 25000,
                rearARBRate: 20000,
                frontCamber: -3.5,
                rearCamber: -2.0,
                frontToe: 0.1,
                rearToe: 0.2,
                diffPreload: 60,
                diffRampAccel: 55,
                diffRampDecel: 45,
                brakeBias: 0.6,
                frontTirePressure: 2.2,
                rearTirePressure: 2.0,
                aeroBalance: 0.55,
                downforceCoefficient: 0.12,
            },
            competition: {
                frontSpringRate: 50000,
                rearSpringRate: 55000,
                frontDamperRate: 4000,
                rearDamperRate: 4500,
                frontARBRate: 30000,
                rearARBRate: 25000,
                frontCamber: -5.0,
                rearCamber: -3.0,
                frontToe: 0.15,
                rearToe: 0.25,
                diffPreload: 80,
                diffRampAccel: 60,
                diffRampDecel: 50,
                brakeBias: 0.55,
                frontTirePressure: 2.1,
                rearTirePressure: 1.9,
                aeroBalance: 0.6,
                downforceCoefficient: 0.15,
            },
            tandemChase: {
                frontSpringRate: 40000,
                rearSpringRate: 45000,
                frontDamperRate: 3200,
                rearDamperRate: 3800,
                frontARBRate: 22000,
                rearARBRate: 18000,
                frontCamber: -3.0,
                rearCamber: -1.8,
                frontToe: 0.08,
                rearToe: 0.18,
                diffPreload: 50,
                diffRampAccel: 50,
                diffRampDecel: 40,
                brakeBias: 0.58,
                frontTirePressure: 2.2,
                rearTirePressure: 2.0,
                aeroBalance: 0.5,
                downforceCoefficient: 0.1,
            },
            tandemLead: {
                frontSpringRate: 45000,
                rearSpringRate: 50000,
                frontDamperRate: 3800,
                rearDamperRate: 4200,
                frontARBRate: 28000,
                rearARBRate: 22000,
                frontCamber: -3.5,
                rearCamber: -2.2,
                frontToe: 0.1,
                rearToe: 0.2,
                diffPreload: 70,
                diffRampAccel: 55,
                diffRampDecel: 45,
                brakeBias: 0.6,
                frontTirePressure: 2.2,
                rearTirePressure: 2.0,
                aeroBalance: 0.5,
                downforceCoefficient: 0.1,
            },
            gymkhana: {
                frontSpringRate: 38000,
                rearSpringRate: 42000,
                frontDamperRate: 2800,
                rearDamperRate: 3200,
                frontARBRate: 18000,
                rearARBRate: 14000,
                frontCamber: -2.0,
                rearCamber: -1.2,
                frontToe: 0.0,
                rearToe: 0.1,
                diffPreload: 30,
                diffRampAccel: 45,
                diffRampDecel: 35,
                brakeBias: 0.55,
                frontTirePressure: 2.4,
                rearTirePressure: 2.2,
                aeroBalance: 0.45,
                downforceCoefficient: 0.05,
            },
        };

        const preset = presets[presetName];
        if (!preset) {
            return;
        }

        // Apply to setup manager (CarSetupManager stores active setup on currentSetup)
        const targetSetup = setupManager.currentSetup || setupManager.setup;
        if (!targetSetup) {
            return;
        }
        Object.entries(preset).forEach(([key, value]) => {
            if (targetSetup[key] !== undefined) {
                targetSetup[key] = value;
            }
        });

        // Apply to vehicle
        setupManager.applyToVehicle(vehicle);

        // Update tire compound for preset
        if (typeof vehicle.setTireCompound === 'function') {
            if (presetName === 'competition' || presetName === 'trackDrift') {
                vehicle.setTireCompound('drift');
            } else if (presetName === 'gymkhana') {
                vehicle.setTireCompound('semiSlick');
            } else {
                vehicle.setTireCompound('drift');
            }
        }
    }

    showCountdown() {
        let panel = document.getElementById('countdown-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'countdown-panel';
            panel.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                font-size: 8rem;
                font-weight: 900;
                color: #fff;
                text-shadow: 0 0 40px rgba(255,107,53,0.8), 0 0 80px rgba(255,107,53,0.4);
                z-index: 2100;
                pointer-events: none;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                text-align: center;
            `;
            document.body.appendChild(panel);
        }
        panel.textContent = this.countdownValue > 0 ? String(this.countdownValue) : 'GO!';
        panel.style.display = 'block';
        panel.style.opacity = '1';
        panel.style.transform = 'translate(-50%, -50%) scale(1)';
    }

    updateCountdown(_delta) {
        if (!this.countdownActive) {
            return;
        }
        const elapsedSec =
            (performance.now() - (this._countdownWallStart || performance.now())) / 1000;
        const remaining = 3 - Math.floor(elapsedSec / 0.38);
        if (remaining !== this.countdownValue) {
            this.countdownValue = remaining;
            if (this.countdownValue >= 0) {
                this.showCountdown();
            } else {
                this.countdownActive = false;
                const panel = document.getElementById('countdown-panel');
                if (panel) {
                    panel.style.display = 'none';
                }
                this.game.sessionActive = true;
            }
        }
    }

    togglePause() {
        if (!this.game.sessionActive || this.countdownActive) {
            return;
        }
        this.isPaused = !this.isPaused;
        if (this.isPaused) {
            this.showPauseMenu();
        } else {
            this.hidePauseMenu();
        }
    }

    showPauseMenu() {
        let panel = document.getElementById('pause-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'pause-panel';
            panel.style.cssText = `
                position: fixed;
                top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(0,0,0,0.6);
                display: flex; flex-direction: column;
                justify-content: center; align-items: center;
                z-index: 2000;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            `;
            document.body.appendChild(panel);
        }
        panel.innerHTML = `
            <div style="text-align: center;">
                <h1 style="color: #fff; font-size: 3rem; margin-bottom: 8px; text-shadow: 0 0 40px rgba(255,107,53,0.4);">PAUSED</h1>
                <button id="btn-resume" class="menu-btn primary" style="min-width: 200px; margin: 12px;">Resume</button>
                <button id="btn-reset" class="menu-btn" style="min-width: 200px; margin: 12px;">Reset Session</button>
                <button id="btn-menu" class="menu-btn" style="min-width: 200px; margin: 12px;">Return to Menu</button>
                <div style="color: #888; margin-top: 20px; font-size: 0.9rem;">
                    R - Quick Reset | ESC - Menu
                </div>
            </div>
        `;
        panel.style.display = 'flex';
        document.getElementById('btn-resume')?.addEventListener('click', () => this.togglePause());
        document.getElementById('btn-reset')?.addEventListener('click', () => {
            this.hidePauseMenu();
            this.resetSession();
        });
        document.getElementById('btn-menu')?.addEventListener('click', () => {
            this.hidePauseMenu();
            this.returnToMenu();
        });
    }

    // Quick session reset - clears score, resets car, but stays on same track
    resetSession() {
        // Reset score and combo
        this.game.score = 0;
        this.currentDriftRunScore = 0;
        this.game.comboMultiplier = 1;
        this.driftComboTimer = 0;
        this._wallTapCooldown = 0;
        this._tandemBonusTimer = 0;

        // Reset rubber marks
        if (this.physics) {
            this.physics.rubberMarks = [];
            this.physics.rubberBuildup = 0;
        }

        // Reset vehicle position and state
        const vehicle = this.game.physics.getVehicle();
        if (vehicle) {
            const track = this.tracks.getCurrentTrack();
            if (track) {
                // Teleport to start position
                if (track.startPosition) {
                    vehicle.position.copy(track.startPosition);
                    if (track.startRotation) {
                        vehicle.quaternion.copy(track.startRotation);
                    }
                }
                // Reset velocities
                vehicle.velocity.set(0, 0, 0);
                vehicle.angularVelocity.set(0, 0, 0);
            }
            // Reset car damage
            if (this.game.damageSystem) {
                this.game.damageSystem.resetDamage?.();
            }
            // Reset tire temps and wear
            if (vehicle.resetTires) {
                vehicle.resetTires();
            }
        }

        // Reset drift school if active
        if (this._driftSchoolLessonState) {
            this._driftSchoolLessonState = null;
        }

        this.ui.showDriftMessage('SESSION RESET', 0, 'info');
    }

    hidePauseMenu() {
        const panel = document.getElementById('pause-panel');
        if (panel) {
            panel.style.display = 'none';
        }
        this.isPaused = false;
    }

    returnToMenu() {
        this.countdownActive = false;
        this.countdownValue = 3;
        const countdownPanel = document.getElementById('countdown-panel');
        if (countdownPanel) {
            countdownPanel.style.display = 'none';
        }
        this.hidePauseMenu();
        this.ui.showMenu();
        this.game.sessionActive = false;
        this.ai = null;
        // Hide position panel
        const positionPanel = document.getElementById('position-panel');
        if (positionPanel) {
            positionPanel.style.display = 'none';
        }
        // Remove AI meshes
        if (this.game.scene) {
            const toRemove = [];
            this.game.scene.traverse(child => {
                if (child.userData && child.userData.isAI) {
                    toRemove.push(child);
                }
            });
            toRemove.forEach(child => this.game.scene.remove(child));
        }
        // Stop replay recording
        if (this.replaySystem) {
            this.replaySystem.stopRecording?.();
        }
    }

    showRaceComplete() {
        let panel = document.getElementById('race-complete-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'race-complete-panel';
            panel.style.cssText = `
                position: fixed;
                top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(0,0,0,0.7);
                display: flex; flex-direction: column;
                justify-content: center; align-items: center;
                z-index: 2100;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                text-align: center;
            `;
            document.body.appendChild(panel);
        }
        const score = this.game.score || 0;
        const driftAngle = this.game.driftAnalytics?.maxDriftAngle || 0;
        const maxSpeed = this.game.driftAnalytics?.maxSpeed || 0;
        const _totalDrift = this.game.driftAnalytics?.totalDriftDistance || 0;
        const lapTime = (this.game.lapTime / 1000).toFixed(2);
        panel.innerHTML = `
            <div style="text-align: center;">
                <h1 style="color: #ff6b35; font-size: 3.5rem; margin-bottom: 8px; text-shadow: 0 0 40px rgba(255,107,53,0.6);">RACE FINISHED</h1>
                <div style="color: #fff; font-size: 1.5rem; margin-bottom: 8px;">Final Score: ${score}</div>
                <div style="color: #888; font-size: 1.1rem; margin-bottom: 4px;">Laps: ${this.raceLapsCompleted}/${this.raceLaps}</div>
                <div style="color: #888; font-size: 1.1rem; margin-bottom: 4px;">Last Lap: ${lapTime}s</div>
                <div style="color: #888; font-size: 1.1rem; margin-bottom: 4px;">Max Drift Angle: ${Math.round(driftAngle)}°</div>
                <div style="color: #888; font-size: 1.1rem; margin-bottom: 4px;">Max Speed: ${Math.round(maxSpeed)} km/h</div>
                <div style="color: #888; font-size: 1.1rem; margin-bottom: 4px;">Cones Hit: ${this.game.conesHit || 0}</div>
                <div style="margin-bottom: 24px;">
                    <button id="btn-race-restart" class="menu-btn primary" style="min-width: 200px; margin: 12px;">Restart Race</button>
                    <button id="btn-race-menu" class="menu-btn" style="min-width: 200px; margin: 12px;">Return to Menu</button>
                </div>
            </div>
        `;
        panel.style.display = 'flex';
        document.getElementById('btn-race-restart')?.addEventListener('click', () => {
            panel.style.display = 'none';
            this.raceComplete = false;
            this.raceLapsCompleted = 0;
            this.startGame();
        });
        document.getElementById('btn-race-menu')?.addEventListener('click', () => {
            panel.style.display = 'none';
            this.returnToMenu();
        });
    }

    resetCar() {
        this.cars.resetCurrentCar();
        this.tracks.reset();
        this.game.comboMultiplier = 1;
        this.driftComboTimer = 0;
    }

    resetCarToTrack() {
        // Clear error log for fresh track session
        if (window.__dgErrs) {
            window.__dgErrs.length = 0;
        }

        // Reposition car to track start without resetting race progress
        const vehicle = this.game.physics.getVehicle();
        const track = this.tracks.getCurrentTrack();
        if (vehicle && track) {
            if (!vehicle.position || !vehicle.quaternion) {
                return;
            }

            // If we have sampled points (ribbon), reset to the nearest point on track
            // rather than always going to the start line. This is less punishing
            // and returns the car to the racing line near where it went off.
            if (track.sampledPoints && track.sampledPoints.length > 0) {
                const nearest = this.tracks.getNearestTrackSample(
                    vehicle.position.x,
                    vehicle.position.z,
                    vehicle._trackProgressCache?.index
                );
                if (nearest && nearest.sample) {
                    // Position car at the nearest sample point, slightly offset toward
                    // the track center (opposite the lateral direction) so the car
                    // starts on the asphalt rather than at the very edge.
                    const offsetFactor = 0.6; // 60% toward center from the edge
                    const centerOffset = nearest.sample.right
                        .clone()
                        .multiplyScalar(-nearest.lateralOffset * offsetFactor);
                    const pos = nearest.sample.pt.clone().add(centerOffset);

                    vehicle.position.copy(pos);
                    // Orient car forward along the track tangent at this point
                    const forward = nearest.sample.tan.clone();
                    forward.y = 0;
                    if (forward.lengthSq() > 0) {
                        forward.normalize();
                        // Build a quaternion looking along the track direction
                        // up is (0,1,0), forward is the track tangent
                        const up = new THREE.Vector3(0, 1, 0);
                        const quat = new THREE.Quaternion();
                        quat.setFromUnitVectors(
                            new THREE.Vector3(0, 0, 1),
                            forward.clone().cross(up)
                        );
                        // Fallback if cross product is degenerate
                        if (!quat || isNaN(quat.x)) {
                            quat.setFromEuler(track.startRotation);
                        }
                        vehicle.quaternion.copy(quat);
                    } else {
                        vehicle.quaternion.setFromEuler(track.startRotation);
                    }

                    vehicle.velocity.set(0, 0, 0);
                    vehicle.angularVelocity.set(0, 0, 0);
                    vehicle.engineRPM = vehicle.idleRPM;
                    vehicle.gear = 1;
                    vehicle.throttle = 0;
                    vehicle.brake = 0;
                    // Show hint that we reset to the racing line
                    this.showHint('Reset to racing line.', 2);
                    return;
                }
            }

            // Fallback: reset to start position (original behavior)
            if (typeof vehicle.reset === 'function') {
                vehicle.reset();
            }

            // Override reset defaults: ensure proper clutch state for starting
            // reset() sets clutchPedal=1.0 (engaged) and clutchLocked=true,
            // but with wheel.contact=false at reset time, we need to force contact
            // and ensure the clutch can engage properly with wheel power.
            vehicle.clutchPedal = 1.0; // 1.0 = fully engaged
            vehicle.clutchLocked = true;
            vehicle.clutchSlipping = false;
            vehicle.clutchTransmittedTorque = 0;

            // Force wheel contact - needed for drivetrain to engage on reset
            vehicle.wheels.fl.contact = true;
            vehicle.wheels.fr.contact = true;
            vehicle.wheels.rl.contact = true;
            vehicle.wheels.rr.contact = true;

            vehicle.position.copy(track.startPosition);
            vehicle.quaternion.setFromEuler(track.startRotation);
            vehicle.velocity.set(0, 0, 0);
            vehicle.angularVelocity.set(0, 0, 0);
            vehicle.engineRPM = vehicle.idleRPM;
            vehicle.gear = 1;
            vehicle.throttle = 0;
            vehicle.brake = 0;
        }
    }

    calculateTrackProgress(position, cones) {
        // Find nearest cone index along the track - optimized with cached start index
        // Use cached index as starting point since vehicle moves continuously
        const startIndex = this._trackProgressCache?.index || 0;
        let nearestIndex = startIndex;
        let nearestDist = Infinity;

        // Search locally around cached index first (±20 cones)
        const searchRadius = 20;
        const start = Math.max(0, startIndex - searchRadius);
        const end = Math.min(cones.length, startIndex + searchRadius + 1);

        for (let i = start; i < end; i++) {
            const dist = position.distanceTo(cones[i].position);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearestIndex = i;
            }
        }

        // If not found locally, fall back to full search (should be rare)
        if (nearestDist === Infinity) {
            cones.forEach((cone, i) => {
                const dist = position.distanceTo(cone.position);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearestIndex = i;
                }
            });
        }

        // Cache for next frame
        this._trackProgressCache = { index: nearestIndex, position: position.clone() };

        // Return normalized progress (0 to 1) based on cone index
        return nearestIndex / Math.max(cones.length - 1, 1);
    }

    ordinal(n) {
        const s = ['th', 'st', 'nd', 'rd'];
        const v = n % 100;
        return n + (s[(v - 20) % 10] || s[v] || s[0]);
    }

    changeCar(carId) {
        this.cars.selectCar(carId);
        this.ui.updateCarSelector();

        if (this.game.physics) {
            this.game.physics.createVehicle(this.cars.getCurrentCar().specs);

            // Apply saved setup to new vehicle
            const car = this.cars.getCurrentCar();
            if (car) {
                this.setupManager.init(car.id, car.specs);
                const savedSetup = localStorage.getItem(`driftGame_setup_${car.id}`);
                if (savedSetup) {
                    this.setupManager.importSetup(car.id, savedSetup);
                }
                this.setupManager.applyToVehicle(this.game.physics.vehicle);

                // Update garage customization for new car
                if (this.garage) {
                    this.garage.setCar(car.id);
                }

                // Re-initialize livery editor for new car
                if (this.liveryEditor) {
                    this.liveryEditor.init(car.id);
                }

                // Re-initialize force feedback for new car
                if (this.forceFeedback) {
                    this.forceFeedback.dispose();
                    this.forceFeedback = new ForceFeedbackSystem({
                        enabled: true,
                        autoDetect: true,
                    });
                    this.forceFeedback.init(this.game.physics.vehicle, this.game.physics);
                }

                // Re-initialize tire visualizer for new car
                if (this.tireVisualizer) {
                    this.tireVisualizer.dispose();
                }
                const vehicle = this.game.physics.getVehicle();
                if (vehicle && vehicle.tireModels) {
                    const carMesh = this.cars.getCarMesh();
                    if (carMesh) {
                        this.tireVisualizer = createTireDeformationVisualizer(
                            carMesh,
                            vehicle.tireModels
                        );
                    }
                }

                // Re-initialize smoke system for new car
                if (this.smokeSystem) {
                    this.smokeSystem.dispose();
                }
                if (vehicle) {
                    const { smokeSystem, update: updateSmoke } = createSmokeSystemForVehicle(
                        vehicle,
                        this.game.scene
                    );
                    this.smokeSystem = smokeSystem;
                    this.updateSmoke = updateSmoke;
                }

                // Apply car details to new car mesh
                this.applyCarDetails();
            }
        }

        // Re-initialize wear system for new car
        if (this.wearSystem) {
            const car = this.cars.getCurrentCar();
            if (car) {
                this.wearSystem.init(car.id, car.specs);
            }
        }

        // Re-initialize damage system for new car
        if (this.game.damageSystem) {
            this.game.damageSystem.carManager = this.cars;
            const carMesh = this.cars.getCarMesh();
            if (carMesh) {
                this.game.damageSystem.init();
            }
        }

        // Update audio engine with new car's sound profile
        if (this.game.audio && this.game.audio.setCarSoundProfile) {
            const car = this.cars.getCurrentCar();
            if (car && car.engineSound) {
                this.game.audio.setCarSoundProfile(car.engineSound);
            }
        }

        // Position new vehicle cleanly on the current track's Start/Finish gantry
        this.resetCarToTrack();
        const activeCar = this.cars.getCurrentCar();
        const activeTrack = this.tracks.getCurrentTrack();
        if (activeCar && this.game.physics?.vehicle) {
            this.cars.updateCarMeshTransform(
                this.game.physics.vehicle.position,
                this.game.physics.vehicle.quaternion
            );
        }
        const lbl = document.getElementById('active-car-track-label');
        if (lbl && activeCar && activeTrack) {
            lbl.textContent = `${activeCar.name} · ${activeTrack.name}`;
        }
        this.initTandemLead();
    }

    changeTrack(trackId) {
        this.tracks.selectTrack(trackId);
        this.tracks.reset();
        this.resetCarToTrack();
        this.initTandemLead();
        if (this.game.tireMarksRenderer) {
            this.game.tireMarksRenderer.clear();
        }
        const activeCar = this.cars.getCurrentCar();
        const activeTrack = this.tracks.getCurrentTrack();
        if (this.game.physics?.vehicle) {
            this.cars.updateCarMeshTransform(
                this.game.physics.vehicle.position,
                this.game.physics.vehicle.quaternion
            );
        }
        const lbl = document.getElementById('active-car-track-label');
        if (lbl && activeCar && activeTrack) {
            lbl.textContent = `${activeCar.name} · ${activeTrack.name}`;
        }

        // Reinitialize track surface manager for new track
        const track = this.tracks.getCurrentTrack();
        if (track && this.game.physics.trackSurfaceManager) {
            this.game.physics.trackSurfaceManager.init(track.id);
        }

        // Reinitialize drift zones for new track
        if (this.driftZones) {
            this.driftZones.destroy();
        }
        this.driftZones = new DriftZones(this.game.scene, track.id);
        this.driftZones.game = this;

        // Re-initialize track evolution for new track
        if (this.trackEvolution && this.DynamicTrackEvolution) {
            this.trackEvolution.dispose();
            this.trackEvolution = new this.DynamicTrackEvolution({
                enabled: true,
                gridResolution: 5.0,
            });
            this.trackEvolution.init(this.tracks, this.game.physics, this.game.scene);
        }

        // Re-initialize enhanced AI for new track
        if (this.enhancedAI) {
            this.enhancedAI.track = this.tracks.getCurrentTrack();
            this.enhancedAI.spawnOpponents(this.cars.getCurrentCar().specs, 'race');
        }

        // Re-initialize livery editor for new car (in case it was loaded)
        if (this.liveryEditor) {
            this.liveryEditor.init(this.cars.getCurrentCar().id);
        }
    }

    onClippingZoneHit({ bonus, driftAngle }) {
        this.game.comboMultiplier = Math.min((this.game.comboMultiplier || 1) + 0.35, 10);
        this.driftComboTimer = 2.4;
        const awarded = Math.round(bonus * this.game.comboMultiplier);
        this.game.score = (this.game.score || 0) + awarded;
        this.currentDriftRunScore = (this.currentDriftRunScore || 0) + awarded;
        if (this.currentDriftRunScore > (this.bestDriftRunScore || 0)) {
            this.bestDriftRunScore = this.currentDriftRunScore;
        }
        this.game.conesHit = (this.game.conesHit || 0) + 1;
        const coneEl = document.getElementById('cone-count');
        if (coneEl) {
            coneEl.textContent = String(this.game.conesHit);
        }
        this.ui.showDriftMessage(`CLIPPING ZONE (${Math.round(driftAngle)}°)!`, awarded, 'apex');
    }

    onWallTap({ position, driftAngle }) {
        this.game.comboMultiplier = Math.min((this.game.comboMultiplier || 1) + 0.4, 10);
        this.driftComboTimer = 2.3;
        const awarded = Math.round(550 * this.game.comboMultiplier);
        this.game.score = (this.game.score || 0) + awarded;
        this.currentDriftRunScore = (this.currentDriftRunScore || 0) + awarded;
        if (position && this.game.particles) {
            this.game.particles.spawnSparks(position, new THREE.Vector3(0, 3.4, 0), 2.2);
        }
        this.ui.showDriftMessage(`WALL TAP (${Math.round(driftAngle)}°)!`, awarded, 'transition');
    }

    cycleNeonUnderglow() {
        if (!this.cars?.toggleUnderglow) {
            return;
        }
        const res = this.cars.toggleUnderglow();
        const btn = document.getElementById('btn-toggle-neon');
        if (btn) {
            btn.classList.toggle('active-pill', res.enabled);
        }
        this.ui.showDriftMessage(
            res.enabled ? 'JDM NEON UNDERGLOW: ON' : 'JDM NEON UNDERGLOW: OFF',
            0,
            'info'
        );
    }

    shiftManualGear(dir) {
        const vehicle = this.game.physics?.getVehicle();
        if (!vehicle || !vehicle.gearRatios) {
            return;
        }
        const maxGear = vehicle.gearRatios.length;
        const nextGear = THREE.MathUtils.clamp((vehicle.gear || 1) + dir, 1, maxGear);
        if (nextGear !== vehicle.gear) {
            const prevGear = vehicle.gear;
            vehicle.gear = nextGear;
            vehicle.manualShiftHoldTimer = 4.5;

            // Rev-match on downshift
            if (dir < 0) {
                vehicle.engineRPM = Math.min(
                    vehicle.redline * 0.92,
                    (vehicle.engineRPM || 3000) * 1.32
                );
            }

            // Enhanced shift feedback
            this.triggerShiftFeedback(vehicle, prevGear, nextGear, dir);

            this.ui.showDriftMessage(`GEAR ${nextGear} (MANUAL)`, 0, 'info');
        }
    }

    // Gear shift feedback: visual, audio, haptic
    triggerShiftFeedback(vehicle, prevGear, nextGear, dir) {
        const isDownshift = dir < 0;

        // Visual: Shift light flash + gear indicator pulse
        this.flashShiftLights(isDownshift);

        // Haptic: Sharp pulse through force feedback
        if (this.forceFeedback) {
            this.forceFeedback.triggerEvent('gearShift', {
                strength: isDownshift ? 0.8 : 0.6,
                duration: 0.08,
                direction: isDownshift ? 'down' : 'up',
            });
        }

        // Audio: Transmission clunk + rev-match blip
        if (this.game.audio) {
            if (this.game.audio.triggerShiftClunk) {
                this.game.audio.triggerShiftClunk(isDownshift);
            }
            if (isDownshift && this.game.audio.triggerRevMatchBlip) {
                this.game.audio.triggerRevMatchBlip();
            }
        }

        // Brief RPM drop simulation for realism
        if (!isDownshift) {
            vehicle.engineRPM *= 0.85; // Momentary RPM drop on upshift
        }
    }

    // Shift light flash effect with RPM bar visualization
    flashShiftLights(isDownshift) {
        const shiftLight = document.getElementById('shift-light-indicator');
        if (shiftLight) {
            shiftLight.style.background = isDownshift ? '#ff4400' : '#44ff44';
            shiftLight.style.boxShadow = `0 0 20px ${isDownshift ? '#ff4400' : '#44ff44'}`;
            shiftLight.style.opacity = '1';

            // Animate RPM bar filling for upshifts
            if (!isDownshift && this.game?.physics?.getVehicle()) {
                const rpm = this.game.physics.getVehicle().engineRPM || 0;
                const maxRpm = this.game.physics.getVehicle().specs?.redline || 7000;
                const rpmPercent = Math.min(100, (rpm / maxRpm) * 100);

                // Update shift light color based on RPM
                if (rpmPercent > 90) {
                    shiftLight.style.background = '#ff0000'; // Red for high RPM
                    shiftLight.style.boxShadow = '0 0 30px #ff0000';
                } else if (rpmPercent > 75) {
                    shiftLight.style.background = '#ff6600'; // Orange
                } else if (rpmPercent > 60) {
                    shiftLight.style.background = '#44ff44'; // Green
                }
            }

            setTimeout(() => {
                shiftLight.style.opacity = '0.3';
                shiftLight.style.boxShadow = 'none';
            }, 120);
        }

        // Also animate the gear indicator
        const gearEl = document.getElementById('gear-value');
        if (gearEl) {
            gearEl.style.transform = 'scale(1.3)';
            gearEl.style.color = isDownshift ? '#ff4400' : '#44ff44';
            gearEl.style.textShadow = `0 0 15px ${isDownshift ? '#ff4400' : '#44ff44'}`;
            setTimeout(() => {
                gearEl.style.transform = 'scale(1)';
                gearEl.style.color = '';
                gearEl.style.textShadow = 'none';
            }, 150);
        }

        // Update shift light bar for RPM visualization
        this.updateShiftLightBar();
    }

    updateShiftLightBar() {
        const bar = document.getElementById('shift-light-bar');
        if (!bar || !this.game?.physics?.getVehicle()) {
            return;
        }

        const rpm = this.game.physics.getVehicle().engineRPM || 0;
        const maxRpm = this.game.physics.getVehicle().specs?.redline || 7000;
        const rpmPercent = Math.min(100, (rpm / maxRpm) * 100);

        bar.style.height = `${rpmPercent}%`;

        // Color the bar based on RPM
        if (rpmPercent > 85) {
            bar.style.background = 'linear-gradient(to top, #ff0000, #ff4400)';
        } else if (rpmPercent > 70) {
            bar.style.background = 'linear-gradient(to top, #ff6600, #ffaa00)';
        } else {
            bar.style.background = 'linear-gradient(to top, #00ff00, #44ff44)';
        }
    }

    // Track cycling (T key) - cycle through available tracks
    cycleTrack() {
        const trackIds = [
            'drift_course_1',
            'drift_course_2',
            'drift_course_3',
            'drift_course_4',
            'drift_course_5',
            'figure8',
            'desert_canyon',
            'forest_run',
            'coastal_cliffs',
            'nightclub',
            'snow_mountain',
            'canyon_drift',
            'old_school',
        ];

        const currentTrack = this.tracks.getCurrentTrack();
        const currentId = currentTrack?.id || 'drift_course_1';
        const currentIndex = trackIds.indexOf(currentId);
        const nextIndex = (currentIndex + 1) % trackIds.length;
        const nextTrackId = trackIds[nextIndex];

        this.changeTrack(nextTrackId);

        const _track = this.tracks.getCurrentTrack();
        const trackNames = {
            drift_course_1: 'Harbor',
            drift_course_2: 'Mountain',
            drift_course_3: 'Industrial',
            drift_course_4: 'Airport',
            drift_course_5: 'City',
            figure8: 'Figure-8',
            desert_canyon: 'Desert',
            forest_run: 'Forest',
            coastal_cliffs: 'Cliffs',
            nightclub: 'Nightclub',
            snow_mountain: 'Snowy Mtn',
            canyon_drift: 'Canyon',
            old_school: 'Old School',
        };

        const name = trackNames[nextTrackId] || nextTrackId;
        this.ui.showDriftMessage(`TRACK: ${name}`, 0, 'info');
    }

    toggleTandemLead(forceState = null) {
        this.tandemEnabled = forceState !== null ? Boolean(forceState) : !this.tandemEnabled;
        const btn = document.getElementById('btn-toggle-tandem');
        if (btn) {
            btn.classList.toggle('active-pill', this.tandemEnabled);
        }
        if (!this.tandemEnabled) {
            if (this.tandemLead?.mesh && this.game.scene) {
                this.game.scene.remove(this.tandemLead.mesh);
                this.tandemLead.mesh.visible = false;
            }
            if (this.tandemLead) {
                this.tandemLead.enabled = false;
            }
            const badge = document.getElementById('tandem-proximity-badge');
            if (badge) {
                badge.style.display = 'none';
            }
            this.ui.showDriftMessage('TANDEM LEAD RIVAL: OFF (SOLO)', 0, 'info');
        } else {
            this.initTandemLead();
            const rivalName = this.tandemLead?.carName || 'JDM Rival';
            this.ui.showDriftMessage(`TANDEM LEAD: ${rivalName.toUpperCase()}`, 0, 'apex');
        }
    }

    initTandemLead() {
        if (this.tandemLead?.mesh && this.game.scene) {
            this.game.scene.remove(this.tandemLead.mesh);
        }
        const btn = document.getElementById('btn-toggle-tandem');
        if (btn) {
            btn.classList.toggle('active-pill', Boolean(this.tandemEnabled));
        }
        if (!this.tandemEnabled || !this.game.scene || !this.cars) {
            return;
        }

        const track = this.tracks.getCurrentTrack();
        if (!track?.curve) {
            return;
        }

        const playerCarId = this.cars.getCurrentCarId();
        const rivalRoster = [
            'toyota_ae86',
            'nissan_silvia',
            'toyota_supra',
            'mazda_rx7',
            'nissan_180sx',
        ];
        const rivalId =
            rivalRoster.find(id => id !== playerCarId && this.cars.carMeshes[id]) || 'toyota_ae86';
        const template = this.cars.carMeshes[rivalId];
        const rivalCar = this.cars.getCar(rivalId);
        if (!template) {
            return;
        }

        const mesh = template.clone();
        mesh.visible = true;
        mesh.userData = { isTandemLead: true, carId: rivalId };
        mesh._wheels = ['wheel_0', 'wheel_1', 'wheel_2', 'wheel_3']
            .map(n => mesh.getObjectByName(n))
            .filter(Boolean);
        this.game.scene.add(mesh);

        const totalLen = Math.max(220, track.totalLength || 460);
        const startU = 22 / totalLen; // 22m ahead on the grid!
        const startPt = track.curve.getPointAt(startU % 1);
        const startTan = track.curve
            .getTangentAt(startU % 1)
            .setY(0)
            .normalize();
        const yaw = Math.atan2(startTan.x, startTan.z);
        mesh.position.set(startPt.x, 0.5, startPt.z);
        mesh.rotation.set(0, yaw, 0);

        this.tandemLead = {
            enabled: true,
            carId: rivalId,
            carName: rivalCar?.name || 'Toyota AE86',
            mesh,
            u: startU % 1,
            speedMs: 22,
            slipRad: 0,
            wheelRot: 0,
            trackYaw: yaw,
            position: mesh.position,
            calloutCooldown: 0,
        };
    }

    updateTandemLead(delta, playerVehicle) {
        const lead = this.tandemLead;
        const badge = document.getElementById('tandem-proximity-badge');
        if (!lead?.enabled || !lead.mesh || !this.tandemEnabled) {
            if (badge) {
                badge.style.display = 'none';
            }
            return;
        }
        const track = this.tracks.getCurrentTrack();
        if (!track?.curve) {
            return;
        }

        const dt = Math.min(delta, 0.05);
        const totalLen = Math.max(220, track.totalLength || 460);

        // Look ahead on spline to gauge corner curvature & drift direction
        const uPrev = (lead.u - 0.015 + 1) % 1;
        const uCurr = lead.u % 1;
        const uNext = (lead.u + 0.02) % 1;
        const tanPrev = track.curve.getTangentAt(uPrev).setY(0).normalize();
        const tanCurr = track.curve.getTangentAt(uCurr).setY(0).normalize();
        const tanNext = track.curve.getTangentAt(uNext).setY(0).normalize();

        // Signed curvature: >0 = turning right, <0 = turning left
        const curvature = tanPrev.x * tanNext.z - tanPrev.z * tanNext.x;
        const absCurv = Math.abs(curvature);

        // Gentle pace matching so rival stays excitingly catchable for door-to-door tandem runs
        let targetSpeedMs = absCurv > 0.16 ? 19.5 : 25.5;
        if (playerVehicle?.position) {
            const distToPlayer = lead.mesh.position.distanceTo(playerVehicle.position);
            const playerSpeedMs = (playerVehicle.getSpeedKmh?.() || 0) / 3.6;
            if (distToPlayer > 36 && playerSpeedMs > 4) {
                // Wait up slightly if player fell behind
                targetSpeedMs = Math.max(13.5, Math.min(targetSpeedMs, playerSpeedMs * 0.86));
            } else if (distToPlayer < 16) {
                targetSpeedMs = Math.max(targetSpeedMs, Math.min(31, playerSpeedMs * 1.02));
            }
        }
        lead.speedMs = THREE.MathUtils.lerp(lead.speedMs, targetSpeedMs, Math.min(1, dt * 3.5));
        lead.u = (lead.u + (lead.speedMs * dt) / totalLen) % 1;

        const pt = track.curve.getPointAt(lead.u);
        const right = new THREE.Vector3(-tanCurr.z, 0, tanCurr.x);
        // Swing slightly wide toward outer clipping line during high-angle slides
        const targetSlip =
            absCurv > 0.06
                ? THREE.MathUtils.clamp(Math.sign(curvature) * (0.28 + absCurv * 1.45), -0.74, 0.74)
                : 0;
        lead.slipRad = THREE.MathUtils.lerp(lead.slipRad, targetSlip, Math.min(1, dt * 5.2));

        const apexSwing = THREE.MathUtils.clamp(-lead.slipRad * 2.1, -2.4, 2.4);
        lead.mesh.position.set(pt.x + right.x * apexSwing, 0.5, pt.z + right.z * apexSwing);
        const trackYaw = Math.atan2(tanCurr.x, tanCurr.z);
        lead.trackYaw = trackYaw;
        // Nose points INTO the corner while chassis slides along tangent!
        lead.mesh.rotation.set(0, trackYaw - lead.slipRad, lead.slipRad * 0.07);

        // Spin & counter-steer rival's 4 wheels
        lead.wheelRot += (lead.speedMs / 0.35) * dt;
        if (lead.mesh._wheels) {
            lead.mesh._wheels.forEach((w, idx) => {
                if (idx < 2) {
                    w.rotation.y = lead.slipRad * 0.82;
                } // Counter-steer into the slide!
                const spinChild = w.children?.[1] || w;
                spinChild.rotation.x = lead.wheelRot;
            });
        }

        // Emit real billowing tire smoke from the Tandem Lead Car's rear tires when drifting!
        if (Math.abs(lead.slipRad) > 0.2 && !this.game.isSoftwareGL) {
            const rearOffset = new THREE.Vector3(0, -0.24, -1.32).applyEuler(lead.mesh.rotation);
            const smokePos = lead.mesh.position.clone().add(rearOffset);
            const smokeVel = tanCurr.clone().multiplyScalar(lead.speedMs * 0.25);
            if (this.game.gpuSmoke) {
                this.game.gpuSmoke.spawnContactPatchSmoke(
                    smokePos,
                    smokeVel,
                    lead.slipRad,
                    0.6,
                    1.15,
                    95,
                    'drift'
                );
            } else if (this.game.particles) {
                this.game.particles.spawnTireSmokeContactPatch(
                    smokePos,
                    smokeVel,
                    lead.slipRad,
                    0.6,
                    1.0,
                    95,
                    'drift'
                );
            }
        }

        // Door-to-Door Tandem Proximity Bonus when player chases in drift!
        if (playerVehicle?.position && badge) {
            const dist = lead.mesh.position.distanceTo(playerVehicle.position);
            const playerDriftDeg = Math.abs(playerVehicle.getDriftAngle?.() || 0);
            const playerSpeed = playerVehicle.getSpeedKmh?.() || 0;

            if (dist < 22 && !this.countdownActive) {
                badge.style.display = 'block';
                const doorToDoor = dist < 9.5 && playerDriftDeg > 13 && playerSpeed > 25;
                badge.classList.toggle('door-to-door', doorToDoor);
                badge.textContent = doorToDoor
                    ? `DOOR-TO-DOOR TANDEM · ${dist.toFixed(1)}m (2.0x)`
                    : `TANDEM CHASE · ${dist.toFixed(1)}m`;

                if (playerDriftDeg > 13 && playerSpeed > 25 && dist < 18) {
                    const proxMult = doorToDoor ? 2.2 : 1.35;
                    const tandemPts = Math.max(2, Math.round(playerDriftDeg * proxMult * dt * 16));
                    this.game.score = (this.game.score || 0) + tandemPts;
                    this.currentDriftRunScore = (this.currentDriftRunScore || 0) + tandemPts;
                    this.driftComboTimer = 2.3;

                    const now = performance.now();
                    if (doorToDoor && now > (lead.calloutCooldown || 0)) {
                        lead.calloutCooldown = now + 3200;
                        const doorBonus = Math.round(400 * (this.game.comboMultiplier || 1));
                        this.game.score += doorBonus;
                        this.currentDriftRunScore += doorBonus;
                        this.ui.showDriftMessage(
                            `DOOR-TO-DOOR (${dist.toFixed(1)}m)!`,
                            doorBonus,
                            'apex'
                        );
                    }
                }
            } else {
                badge.style.display = 'none';
            }
        }
    }

    onConeHit(cone) {
        this.game.onConeHit(cone);
        this.game.comboMultiplier = Math.min(this.game.comboMultiplier + 0.5, 10);
        this.driftComboTimer = 2.0;

        const points = Math.floor((cone.driftAngle || 30) * 60 * 0.1 * this.game.comboMultiplier);
        this.ui.showDriftMessage(`${cone.type.toUpperCase()} HIT!`, points, cone.type);

        this.input.vibrate(100, 0.5, 0.3);

        // Forward to game mode
        if (this.gameModes) {
            this.gameModes.onEvent('coneHit', { cone, points }, this.gameModes.getState());
        }
    }
    onLapComplete(lapTime) {
        if (!this.game.sessionActive || this.countdownActive || this.raceComplete) {
            return;
        }
        this.raceLapsCompleted++;
        this.game.currentLap++;
        this.game.lapTime = 0;
        const lapEl = document.getElementById('lap-value');
        if (lapEl) {
            lapEl.textContent = Math.min(this.raceLapsCompleted + 1, this.raceLaps);
        }
        const isBest = lapTime < (this.tracks.getCurrentTrack().bestTime || Infinity);

        this.ui.showLapTime(lapTime, isBest);

        if (isBest) {
            this.ui.showDriftMessage('NEW BEST LAP!', 1000, 'best');
        }

        // Add to leaderboards
        const track = this.tracks.getCurrentTrack();
        const car = this.cars.getCurrentCar();
        if (track && car) {
            // Time trial leaderboard
            this.leaderboards.addEntry('timeTrial', {
                trackId: track.id,
                carId: car.id,
                driverName: this.career?.driverName || 'Player',
                score: lapTime,
                date: Date.now(),
            });

            // Drift score leaderboard (if score is high enough)
            if (this.game.score > 0) {
                this.leaderboards.addEntry('driftScore', {
                    trackId: track.id,
                    carId: car.id,
                    driverName: this.career?.driverName || 'Player',
                    score: this.game.score,
                    date: Date.now(),
                });
            }
        }

        // Forward to game mode
        if (this.gameModes) {
            this.gameModes.onEvent(
                'lapComplete',
                { lapTime, track, car },
                this.gameModes.getState()
            );
        }

        if (this.game.currentLap >= this.game.maxLaps) {
            this.finishRace();
        }
    }

    finishRace() {
        this.raceComplete = true;
        this.game.sessionActive = false;
        this.ui.showDriftMessage('RACE COMPLETE!', this.game.score, 'finish');

        // Stop replay recording
        if (this.replaySystem && this.replaySystem.recording) {
            this.replaySystem.stopRecording();
            this.replaySystem.saveToLocalStorage('last');
        }

        this.showRaceComplete();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.driftGame = new DriftGame();
});

export { DriftGame };
