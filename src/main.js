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

        // Connect environment map to cars for PBR reflections
        this.cars.setEnvironmentMap(this.game.environment.getTexture());

        // Set weather references in game
        this.game.weather.setSunLight(this.game.sunLight);
        this.game.weather.setAmbientLight(this.game.ambientLight);

        // Initialize audio on first interaction
        this.game.audio.init();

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

    toggleGhost() {
        const ghosts = this.game.ghosts.getActiveGhosts();
        if (ghosts.length > 0) {
            this.game.ghosts.stopAll();
        } else {
            this.game.ghosts.startAll();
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
        }
    }

    changeTrack(trackId) {
        this.tracks.selectTrack(trackId);
        this.ui.updateTrackSelector();
        this.resetCar();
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

        if (this.game.currentLap >= this.game.maxLaps) {
            this.finishRace();
        }
    }

    finishRace() {
        this.game.sessionActive = false;
        this.ui.showDriftMessage('RACE COMPLETE!', this.game.score, 'finish');

        setTimeout(() => {
            this.ui.showPauseMenu();
        }, 2000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.driftGame = new DriftGame();
});

export { DriftGame };
