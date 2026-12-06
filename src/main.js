// Main entry point for Drift Game
import { Game } from './core/Game.js';
import { ECCPostProcessingManager } from './core/ECCPostProcessingManager.js';
import { InputManager } from './input/InputManager.js';
import { CarManager } from './cars/CarManager.js';
import { TrackManager } from './tracks/TrackManager.js';
import { UIManager } from './ui/UIManager.js';
import { ParticleSystem } from './core/ParticleSystem.js';
import { WeatherSystem } from './core/WeatherSystem.js';
import { AudioEngine } from './core/AudioEngine.js';
import { TelemetrySystem } from './telemetry/TelemetrySystem.js';
import { CareerMode } from './career/CareerMode.js';
import { AIManager } from './ai/AIManager.js';
import { CarSetupManager } from './cars/CarSetupManager.js';
import { ReplaySystem } from './racing/ReplaySystem.js';
import { LeaderboardSystem } from './racing/LeaderboardSystem.js';
import { DynamicWeatherSystem } from './core/DynamicWeather.js';
import { SetupPanel } from './ui/SetupPanel.js';
import { GarageCustomization, GaragePanel } from './ui/GarageCustomization.js';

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
        
        // New systems
        this.setupManager = new CarSetupManager();
        this.replaySystem = new ReplaySystem({ maxFrames: 36000 });
        this.leaderboards = new LeaderboardSystem();
        this.dynamicWeather = null;
        this.setupPanel = null;
        
        // Garage customization
        this.garage = null;
        this.garagePanel = null;

        this.lastTime = 0;
        this.driftComboTimer = 0;
        this.driftComboMultiplier = 1;

        this.init();
    }

    async init() {
        this.updateLoading(10, 'Initializing renderer...');

        await this.game.init();
        this.game.career = this.career;
        this.updateLoading(30, 'Loading cars...');

        await this.cars.init(this.game.scene, this.game.physics, { useGLTF: true });
        this.updateLoading(50, 'Loading tracks...');

        await this.tracks.init(this.game.scene, this.game.physics);
        this.updateLoading(70, 'Initializing weather & audio...');

        // Initialize track surface manager for current track
        const currentTrack = this.tracks.getCurrentTrack();
        if (currentTrack) {
            this.game.physics.trackSurfaceManager.init(currentTrack.id);
        }

        // Connect environment map to cars for PBR reflections
        this.cars.setEnvironmentMap(this.game.environment.getTexture());

        // Set weather references in game
        this.game.weather.setSunLight(this.game.sunLight);
        this.game.weather.setAmbientLight(this.game.ambientLight);

        // Initialize dynamic weather system
        this.dynamicWeather = new DynamicWeatherSystem(this.game.weather, { enabled: true });

        // Initialize audio on first interaction
        this.game.audio.init();

        // Initialize setup manager for current car
        const currentCar = this.cars.getCurrentCar();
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

        // Initialize replay system
        this.replaySystem.loadFromLocalStorage('last');

        this.updateLoading(85, 'Setting up UI...');

        await this.ui.init();
        this.updateLoading(100, 'Ready!');

        this.setupEventListeners();

        this.game.start();
        this.lastTime = performance.now();
        this.gameLoop();

        setTimeout(() => {
            document.getElementById('loading-screen').classList.add('hidden');
        }, 500);
    }

    updateLoading(percent, text) {
        const progress = document.getElementById('loading-progress');
        const loadingText = document.getElementById('loading-text');
        if (progress) progress.style.width = percent + '%';
        if (loadingText) loadingText.textContent = text;
    }

    setupEventListeners() {
        document.getElementById('btn-start').addEventListener('click', () => this.startGame());
        document.getElementById('btn-cars').addEventListener('click', () => this.ui.showCarSelection());
        document.getElementById('btn-tracks').addEventListener('click', () => this.ui.showTrackSelection());
        document.getElementById('btn-settings').addEventListener('click', () => this.ui.showSettings());

        window.addEventListener('keydown', (e) => this.input.onKeyDown(e));
        window.addEventListener('keyup', (e) => this.input.onKeyUp(e));

        window.addEventListener('resize', () => this.game.onResize());

        window.addEventListener('gamepadconnected', (e) => {
            console.log('Gamepad connected:', e.gamepad.id);
        });

        window.addEventListener('gamepaddisconnected', (e) => {
            console.log('Gamepad disconnected');
        });

        // Weather control keys
        window.addEventListener('keydown', (e) => {
            if (e.key === '1') this.game.weather.setRain(0);
            if (e.key === '2') this.game.weather.setRain(0.3);
            if (e.key === '3') this.game.weather.setRain(0.7);
            if (e.key === '4') this.game.weather.setRain(1.0);

            // Setup panel - S key (when not in session or with modifier)
            if (e.key === 's' || e.key === 'S') {
                if (!this.game.sessionActive || e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    this.toggleSetupPanel();
                }
            }

            // Replay - V key
            if (e.key === 'v' || e.key === 'V') {
                if (!this.game.sessionActive) {
                    this.toggleReplay();
                }
            }

            // Leaderboards - L key
            if (e.key === 'l' || e.key === 'L') {
                if (!this.game.sessionActive) {
                    this.showLeaderboards();
                }
            }

            // Dynamic weather toggle - W key
            if (e.key === 'w' || e.key === 'W') {
                if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    this.toggleDynamicWeather();
                }
            }

            // Garage customization - G key (when not in session)
            if (e.key === 'g' || e.key === 'G') {
                if (!this.game.sessionActive && (e.ctrlKey || e.metaKey)) {
                    e.preventDefault();
                    this.toggleGarage();
                }
            }

            // Photo mode
            if (e.key === 'p' || e.key === 'P') {
                this.game.photo.toggle();
            }

            // Ghost racing
            if (e.key === 'g' || e.key === 'G') {
                this.toggleGhost();
            }

            // Screenshot in photo mode
            if ((e.key === 'Enter' || e.key === ' ') && this.game.photo.isActive()) {
                this.game.photo.capture();
            }

            // Photo mode filters
            if (this.game.photo.isActive()) {
                if (e.key === '1') this.game.photo.setFilter('none');
                if (e.key === '2') this.game.photo.setFilter('warm');
                if (e.key === '3') this.game.photo.setFilter('cool');
                if (e.key === '4') this.game.photo.setFilter('cinematic');
                if (e.key === '5') this.game.photo.setFilter('noir');
                if (e.key === '6') this.game.photo.setFilter('vintage');
            }
        });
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

    toggleReplay() {
        if (this.replaySystem.isPlaying) {
            this.replaySystem.stopPlayback(this.game.ghosts);
            this.ui.showDriftMessage('Replay Stopped', 0, 'info');
        } else if (this.replaySystem.frames.length > 0) {
            const carMeshes = [this.cars.getCarMesh()].filter(Boolean);
            if (this.replaySystem.startPlayback(this.game.ghosts, carMeshes)) {
                this.ui.showDriftMessage('Replay Started', 0, 'info');
            }
        } else {
            this.ui.showDriftMessage('No Replay Data', 0, 'warning');
        }
    }

    showLeaderboards() {
        const track = this.tracks.getCurrentTrack();
        const car = this.cars.getCurrentCar();
        if (!track || !car) return;

        const leaderboards = this.leaderboards.getTrackLeaderboards(track.id);
        
        let content = '<div style="max-height: 400px; overflow-y: auto;">';
        for (const [category, entries] of Object.entries(leaderboards)) {
            if (entries.length === 0) continue;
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
            
            panel.addEventListener('click', (e) => {
                if (e.target === panel) panel.style.display = 'none';
            });
        }
        
        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: #ff6b35;">Leaderboards - ${track.name}</h2>
                <button style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            ${content}
        `;
        
        panel.querySelector('button').addEventListener('click', () => panel.style.display = 'none');
        panel.style.display = 'block';
    }

    toggleDynamicWeather() {
        if (this.dynamicWeather) {
            this.dynamicWeather.setEnabled(!this.dynamicWeather.enabled);
            this.ui.showDriftMessage(
                this.dynamicWeather.enabled ? 'Dynamic Weather Enabled' : 'Dynamic Weather Disabled',
                0, 'info'
            );
        }
    }

    gameLoop() {
        if (!this.game.running) return;

        const now = performance.now();
        const delta = Math.min((now - this.lastTime) / 1000, 1 / 30);
        this.lastTime = now;

        this.input.update();

        if (this.game.sessionActive) {
            this.update(delta);

            // Update AI opponents
            if (this.ai) {
                const playerVehicle = this.game.physics.getVehicle();
                this.ai.update(delta, playerVehicle);
            }
        }

        this.game.render();

        // Update telemetry HUD and mini-map
        this.ui.updateTelemetryHUD();
        const track = this.tracks.getCurrentTrack();
        this.ui.updateMiniMap(this.game.physics.getVehicle(), track);

        requestAnimationFrame(() => this.gameLoop());
    }

    update(delta) {
        this.game.physics.update(delta);

        const vehicle = this.game.physics.getVehicle();
        if (vehicle) {
            this.cars.updateCarMeshTransform(vehicle.position, vehicle.quaternion);

            this.tracks.update(delta, vehicle);

            this.game.updateCamera(delta);

            this.updateHUD();

            this.updateDriftCombo(delta, vehicle);

            // Record replay frame
            if (this.replaySystem && this.replaySystem.recording) {
                const carMesh = this.cars.getCarMesh();
                this.replaySystem.recordFrame(vehicle, carMesh);
            }

            // Update dynamic weather
            if (this.dynamicWeather) {
                this.dynamicWeather.update(delta);
            }

            if (this.input.getReset()) {
                this.resetCar();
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
        if (!vehicle) return;

        const speed = vehicle.getSpeedKmh();
        const rpm = vehicle.getRPM();
        const gear = vehicle.getGear();
        const driftAngle = Math.abs(vehicle.getDriftAngle());

        document.getElementById('speed-value').innerHTML = Math.round(speed) + '<span class="hud-unit">km/h</span>';
        document.getElementById('rpm-value').innerHTML = (rpm / 1000).toFixed(1) + '<span class="hud-unit">k</span>';
        document.getElementById('gear-value').textContent = gear === 0 ? 'N' : gear === -1 ? 'R' : gear;
        document.getElementById('drift-angle').textContent = Math.round(driftAngle) + '°';
        document.getElementById('score-value').textContent = this.game.score;

        this.ui.updateComboDisplay(this.game.comboMultiplier);
    }

    updateDriftCombo(delta, vehicle) {
        if (!vehicle) return;

        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const speed = vehicle.getSpeedKmh();

        if (driftAngle > 15 && speed > 30) {
            this.driftComboTimer = 2.0;
            const points = Math.floor(driftAngle * speed * 0.05 * this.game.comboMultiplier);
            this.game.addDriftPoints(driftAngle, speed);
        } else {
            this.driftComboTimer -= delta;
            if (this.driftComboTimer <= 0) {
                this.game.comboMultiplier = 1;
                this.driftComboTimer = 0;
            }
        }
    }

    startGame() {
        this.ui.hideMenu();
        this.game.startSession();

        const track = this.tracks.getCurrentTrack();
        if (track && this.game.physics.vehicle) {
            this.game.physics.vehicle.position.copy(track.startPosition);
            this.game.physics.vehicle.quaternion.setFromEuler(track.startRotation);
            this.game.physics.vehicle.velocity.set(0, 0, 0);
            this.game.physics.vehicle.angularVelocity.set(0, 0, 0);
        }

        // Start replay recording
        if (this.replaySystem) {
            this.replaySystem.startRecording();
            this.replaySystem.saveToLocalStorage('last');
        }

        // Spawn AI opponents
        const car = this.cars.getCurrentCar();
        if (car) {
            this.ai = new AIManager(track, { opponentCount: 6 });
            const opponentMeshes = [];
            for (let i = 0; i < 6; i++) {
                const mesh = this.cars.carMeshes[this.cars.currentCarId]?.clone();
                if (mesh) {
                    mesh.visible = true;
                    mesh.material = mesh.material.clone();
                    opponentMeshes.push(mesh);
                    this.game.scene.add(mesh);
                }
            }
            this.ai.setMeshes(opponentMeshes);
        }
    }

    resetCar() {
        this.cars.resetCurrentCar();
        this.tracks.reset();
        this.game.comboMultiplier = 1;
        this.driftComboTimer = 0;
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
            }
        }
    }

    changeTrack(trackId) {
        this.tracks.selectTrack(trackId);
        this.ui.updateTrackSelector();
        this.resetCar();
        
        // Reinitialize track surface manager for new track
        const track = this.tracks.getCurrentTrack();
        if (track && this.game.physics.trackSurfaceManager) {
            this.game.physics.trackSurfaceManager.init(track.id);
        }
    }

    onConeHit(cone) {
        this.game.onConeHit(cone);
        this.game.comboMultiplier = Math.min(this.game.comboMultiplier + 0.5, 10);
        this.driftComboTimer = 2.0;

        const points = Math.floor((cone.driftAngle || 30) * 60 * 0.1 * this.game.comboMultiplier);
        this.ui.showDriftMessage(`${cone.type.toUpperCase()} HIT!`, points, cone.type);

        this.input.vibrate(100, 0.5, 0.3);
    }
    onLapComplete(lapTime) {
        this.game.currentLap++;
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
                date: Date.now()
            });

            // Drift score leaderboard (if score is high enough)
            if (this.game.score > 0) {
                this.leaderboards.addEntry('driftScore', {
                    trackId: track.id,
                    carId: car.id,
                    driverName: this.career?.driverName || 'Player',
                    score: this.game.score,
                    date: Date.now()
                });
            }
        }

        if (this.game.currentLap >= this.game.maxLaps) {
            this.finishRace();
        }
    }

    finishRace() {
        this.game.sessionActive = false;
        this.ui.showDriftMessage('RACE COMPLETE!', this.game.score, 'finish');

        // Stop replay recording
        if (this.replaySystem && this.replaySystem.recording) {
            this.replaySystem.stopRecording();
            this.replaySystem.saveToLocalStorage('last');
        }

        setTimeout(() => {
            this.ui.showPauseMenu();
        }, 2000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.driftGame = new DriftGame();
});

export { DriftGame };
