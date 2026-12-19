// Game Modes System - Touge, Drift Battle, Gymkhana, and more
import * as THREE from 'three';
import { AIManager } from '../ai/AIManager.js';

/**
 * Car meshes are THREE.Group instances, so they have no top-level material.
 * Recolour cloned body panels by walking the hierarchy instead.
 */
function tintCarMesh(mesh, colorHex) {
    if (!mesh || colorHex === undefined) {
        return;
    }
    mesh.traverse(child => {
        if (!child.isMesh || !child.material) {
            return;
        }
        if (!child.userData || !child.userData.paint) {
            return;
        }
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        const tinted = mats.map(m => {
            const copy = m.clone();
            if (copy.color) {
                copy.color.setHex(colorHex);
            }
            return copy;
        });
        child.material = Array.isArray(child.material) ? tinted : tinted[0];
    });
    // Cloned groups lose their live wheel references (userData is
    // JSON-serialised), so re-link them for wheel animation.
    mesh.userData = mesh.userData || {};
    mesh.userData.wheels = ['wheel_0', 'wheel_1', 'wheel_2', 'wheel_3']
        .map(name => mesh.getObjectByName(name))
        .filter(Boolean);
}

export const GAME_MODES = {
    FREE_ROAM: 'freeRoam',
    TIME_TRIAL: 'timeTrial',
    DRIFT_BATTLE: 'driftBattle',
    TOUGE: 'touge',
    GYMKHANA: 'gymkhana',
    DRIFT_TRAIN: 'driftTrain',
    GHOST_TANDEM: 'ghostTandem',
    ENDURANCE: 'endurance',
    CHECKPOINT_RUSH: 'checkpointRush',
};

export class GameModeManager {
    constructor(game) {
        this.game = game;
        this.currentMode = GAME_MODES.FREE_ROAM;
        this.modeConfig = null;
        this.modeState = {};
        this.activeModeInstance = null;

        this.modes = {
            [GAME_MODES.FREE_ROAM]: new FreeRoamMode(this),
            [GAME_MODES.TIME_TRIAL]: new TimeTrialMode(this),
            [GAME_MODES.DRIFT_BATTLE]: new DriftBattleMode(this),
            [GAME_MODES.TOUGE]: new TougeMode(this),
            [GAME_MODES.GYMKHANA]: new GymkhanaMode(this),
            [GAME_MODES.DRIFT_TRAIN]: new DriftTrainMode(this),
            [GAME_MODES.GHOST_TANDEM]: new GhostTandemMode(this),
            [GAME_MODES.ENDURANCE]: new EnduranceMode(this),
            [GAME_MODES.CHECKPOINT_RUSH]: new CheckpointRushMode(this),
        };
    }

    setMode(modeId) {
        if (!this.modes[modeId]) {
            console.warn(`Unknown game mode: ${modeId}`);
            return false;
        }

        // Cleanup current mode
        if (this.activeModeInstance) {
            this.activeModeInstance.onExit();
        }

        this.currentMode = modeId;
        this.activeModeInstance = this.modes[modeId];
        this.modeConfig = this.activeModeInstance.getConfig();
        this.modeState = this.activeModeInstance.getInitialState();

        // Initialize new mode
        this.activeModeInstance.onEnter(this.modeState);

        // Update UI
        this.updateModeUI();

        this.game.ui.showDriftMessage(`Mode: ${this.modeConfig.name}`, 0, 'info');
        return true;
    }

    getCurrentMode() {
        return this.currentMode;
    }

    getModeConfig() {
        return this.modeConfig;
    }

    getState() {
        return this.modeState;
    }

    update(delta) {
        if (this.activeModeInstance) {
            this.activeModeInstance.update(delta, this.modeState);
        }
    }

    onEvent(event, data) {
        if (this.activeModeInstance) {
            this.activeModeInstance.onEvent(event, data, this.modeState);
        }
    }

    updateModeUI() {
        const modeDisplay = document.getElementById('mode-display');
        if (modeDisplay && this.modeConfig) {
            modeDisplay.textContent = this.modeConfig.name;
            modeDisplay.style.color = this.modeConfig.color || '#ff6b35';
        }
    }

    // Helper to get mode instance
    getMode(modeId) {
        return this.modes[modeId];
    }

    getAllModes() {
        return Object.entries(this.modes).map(([id, mode]) => ({
            id,
            ...mode.getConfig(),
        }));
    }
}

// Base Mode Class
class BaseGameMode {
    constructor(manager) {
        this.manager = manager;
        this.game = manager.game;
    }

    getConfig() {
        return {
            id: 'base',
            name: 'Base Mode',
            description: 'Base game mode',
            color: '#ffffff',
            icon: '🏁',
            maxPlayers: 1,
            supportsAI: false,
            tracks: 'all',
            cars: 'all',
        };
    }

    getInitialState() {
        return {
            startTime: Date.now(),
            score: 0,
            completed: false,
            paused: false,
        };
    }

    onEnter(_state) {}

    onExit() {}

    update(_delta, _state) {}

    onEvent(_event, _data, _state) {}
}

// Free Roam Mode
class FreeRoamMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.FREE_ROAM,
            name: 'Free Roam',
            description: 'Explore the track without objectives',
            color: '#88ccff',
            icon: '🗺️',
            maxPlayers: 8,
            supportsAI: true,
            tracks: 'all',
            cars: 'all',
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            driftScore: 0,
            maxDriftAngle: 0,
            topSpeed: 0,
            conesHit: 0,
        };
    }

    update(delta, state) {
        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        const speed = vehicle.getSpeedKmh();
        const driftAngle = Math.abs(vehicle.getDriftAngle());

        if (speed > state.topSpeed) {
            state.topSpeed = speed;
        }
        if (driftAngle > state.maxDriftAngle) {
            state.maxDriftAngle = driftAngle;
        }

        if (vehicle.isDrifting && speed > 30) {
            state.driftScore += driftAngle * speed * 0.01 * delta;
        }
    }

    onEvent(event, data, state) {
        if (event === 'coneHit') {
            state.conesHit++;
            state.score += 100 * (1 + state.conesHit * 0.1);
        }
    }
}

// Time Trial Mode
class TimeTrialMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.TIME_TRIAL,
            name: 'Time Trial',
            description: 'Set the fastest lap time',
            color: '#ffcc00',
            icon: '⏱️',
            maxPlayers: 1,
            supportsAI: false,
            tracks: 'all',
            cars: 'all',
            laps: 3,
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            laps: [],
            currentLap: 0,
            bestLap: null,
            lapStartTime: Date.now(),
            sectorTimes: [[], [], []],
            currentSector: 0,
            ghostData: null,
            showGhost: false,
        };
    }

    onEnter(state) {
        const track = this.game.tracks.getCurrentTrack();
        if (track) {
            state.totalLaps = this.getConfig().laps;
            // Load best ghost if exists
            const leaderboards = this.game.driftGame?.leaderboards;
            if (leaderboards) {
                const lb = leaderboards.getTrackLeaderboards(track.id);
                if (lb.timeTrial && lb.timeTrial.length > 0) {
                    state.bestLap = lb.timeTrial[0].score;
                }
            }
        }
    }

    update(delta, state) {
        if (state.completed) {
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        // Check checkpoints/sectors
        this.checkSectors(vehicle, state);
    }

    checkSectors(vehicle, state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track || !track.checkpoints) {
            return;
        }
        if (!vehicle || !vehicle.position) {
            return;
        }

        const pos = vehicle.position;
        const currentCP = track.checkpoints[state.currentSector];

        if (currentCP) {
            const dist = Math.sqrt((pos.x - currentCP.x) ** 2 + (pos.z - currentCP.z) ** 2);

            if (dist < currentCP.radius || 10) {
                const now = Date.now();
                const sectorTime = now - state.lapStartTime;
                state.sectorTimes[state.currentSector].push(sectorTime);

                state.currentSector++;
                state.lapStartTime = now;

                if (state.currentSector >= track.checkpoints.length) {
                    this.completeLap(state);
                }
            }
        }
    }

    completeLap(state) {
        const now = Date.now();
        const lapTime = now - state.lapStartTime;

        state.laps.push(lapTime);
        state.currentLap++;
        state.currentSector = 0;
        state.lapStartTime = now;

        if (!state.bestLap || lapTime < state.bestLap) {
            state.bestLap = lapTime;
            this.game.ui.showDriftMessage('NEW BEST LAP!', lapTime, 'best');
        }

        this.game.ui.showLapTime(lapTime, lapTime === state.bestLap);

        if (state.currentLap >= state.totalLaps) {
            this.finishTimeTrial(state);
        }
    }

    finishTimeTrial(state) {
        state.completed = true;
        const bestLap = state.bestLap;

        // Save to leaderboards
        const track = this.game.tracks.getCurrentTrack();
        const car = this.game.cars.getCurrentCar();
        if (track && car && this.game.driftGame?.leaderboards) {
            this.game.driftGame.leaderboards.addEntry('timeTrial', {
                trackId: track.id,
                carId: car.id,
                driverName: this.game.career?.driverName || 'Player',
                score: bestLap,
                date: Date.now(),
            });
        }

        this.game.ui.showDriftMessage('TIME TRIAL COMPLETE!', bestLap, 'finish');
        this.game.ui.showDriftMessage(`Best: ${this.formatTime(bestLap)}`, 0, 'info');
    }

    formatTime(ms) {
        const mins = Math.floor(ms / 60000);
        const secs = ((ms % 60000) / 1000).toFixed(3);
        return `${mins}:${secs.padStart(6, '0')}`;
    }
}

// Drift Battle Mode - Head-to-head drift competition
class DriftBattleMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.DRIFT_BATTLE,
            name: 'Drift Battle',
            description: 'Tandem drift battle against AI',
            color: '#ff4444',
            icon: '⚔️',
            maxPlayers: 2,
            supportsAI: true,
            tracks: ['drift_course_1', 'drift_course_2', 'drift_course_4'],
            cars: 'all',
            battleRounds: 3,
            leadChangesAllowed: true,
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            round: 1,
            maxRounds: 3,
            playerLead: true, // Player starts as lead
            playerScore: 0,
            opponentScore: 0,
            battlePhase: 'lead', // 'lead' or 'chase'
            proximity: 0,
            angleDiff: 0,
            syncScore: 0,
            clippingPoints: 0,
            opponent: null,
        };
    }

    onEnter(state) {
        // Spawn opponent
        const track = this.game.tracks.getCurrentTrack();
        const car = this.game.cars.getCurrentCar();
        if (track && car) {
            const aiManager = new AIManager(track, {
                opponentCount: 1,
                battleMode: true,
            });
            aiManager.spawnOpponents(car.specs);
            this.game.driftGame.ai = aiManager;

            const opponentMesh = this.game.cars.carMeshes[this.game.cars.currentCarId]?.clone();
            if (opponentMesh) {
                opponentMesh.visible = true;
                tintCarMesh(opponentMesh, 0x0088ff); // Blue opponent
                this.game.scene.add(opponentMesh);
                this.game.driftGame.ai.setMeshes([opponentMesh]);
                state.opponent = this.game.driftGame.ai.opponents[0];
            }
        }

        this.game.ui.showDriftMessage('DRIFT BATTLE - Round 1', 0, 'info');
        this.game.ui.showDriftMessage('LEAD RUN - Set the pace!', 3000, 'info');
    }

    update(delta, state) {
        if (state.completed) {
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        const opponent = state.opponent;
        if (!vehicle || !opponent) {
            return;
        }
        if (!vehicle.position || !opponent.position) {
            return;
        }

        // Calculate proximity and angle sync
        const dist = vehicle.position.distanceTo(opponent.position);
        state.proximity = dist;

        const playerAngle = vehicle.getDriftAngle();
        const opponentAngle = opponent.getDriftAngle?.() || 0;
        state.angleDiff = Math.abs(playerAngle - opponentAngle);

        // Proximity scoring (closer = better in chase)
        if (state.battlePhase === 'chase' && dist < 15) {
            state.syncScore += (1 - dist / 15) * delta * 100;
        }

        // Angle matching
        if (state.angleDiff < 10) {
            state.syncScore += (1 - state.angleDiff / 10) * delta * 50;
        }

        // Clipping points (hitting apexes)
        this.checkClippingPoints(vehicle, state);

        // Check round completion
        if (this.checkRoundComplete(vehicle, state)) {
            this.nextRound(state);
        }
    }

    checkClippingPoints(vehicle, state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track || !track.clippingPoints) {
            return;
        }
        if (!vehicle || !vehicle.position) {
            return;
        }

        track.clippingPoints.forEach(cp => {
            if (!cp.hit) {
                const dist = vehicle.position.distanceTo(cp.position);
                if (dist < cp.radius) {
                    cp.hit = true;
                    state.clippingPoints++;
                    state.score += 500;
                    this.game.ui.showDriftMessage('CLIPPING POINT!', 500, 'best');
                }
            }
        });
    }

    checkRoundComplete(vehicle, state) {
        // Round complete when player crosses finish line
        const track = this.game.tracks.getCurrentTrack();
        if (!track || !track.startPosition) {
            return false;
        }
        if (!vehicle || !vehicle.position) {
            return false;
        }

        const dist = vehicle.position.distanceTo(track.startPosition);
        return dist < 10 && state.round > 0;
    }

    nextRound(state) {
        state.round++;

        if (state.round > state.maxRounds) {
            this.finishBattle(state);
            return;
        }

        // Swap lead/chase
        state.playerLead = !state.playerLead;
        state.battlePhase = state.playerLead ? 'lead' : 'chase';
        state.syncScore = 0;
        state.clippingPoints = 0;

        // Reset clipping points
        const track = this.game.tracks.getCurrentTrack();
        if (track && track.clippingPoints) {
            track.clippingPoints.forEach(cp => (cp.hit = false));
        }

        const phaseText = state.playerLead ? 'LEAD RUN' : 'CHASE RUN';
        this.game.ui.showDriftMessage(`Round ${state.round} - ${phaseText}`, 0, 'info');
    }

    finishBattle(state) {
        state.completed = true;

        const playerTotal = state.playerScore;
        const opponentTotal = state.opponentScore;

        if (playerTotal > opponentTotal) {
            this.game.ui.showDriftMessage('VICTORY!', playerTotal, 'best');
        } else if (playerTotal < opponentTotal) {
            this.game.ui.showDriftMessage('DEFEAT', opponentTotal, 'warning');
        } else {
            this.game.ui.showDriftMessage('DRAW - SUDDEN DEATH', 0, 'info');
        }

        // Save battle result
        if (this.game.driftGame?.leaderboards) {
            const track = this.game.tracks.getCurrentTrack();
            const car = this.game.cars.getCurrentCar();
            if (track && car) {
                this.game.driftGame.leaderboards.addEntry('driftBattle', {
                    trackId: track.id,
                    carId: car.id,
                    driverName: this.game.career?.driverName || 'Player',
                    score: playerTotal,
                    date: Date.now(),
                });
            }
        }
    }

    onEvent(event, data, state) {
        if (event === 'collision' && data.with === 'opponent') {
            // Contact penalty
            state.score -= 200;
            this.game.ui.showDriftMessage('CONTACT! -200', 200, 'warning');
        }
    }
}

// Touge Mode - Mountain pass time attack with traffic
class TougeMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.TOUGE,
            name: 'Touge',
            description: 'Mountain pass time attack with traffic',
            color: '#88ff88',
            icon: '🏔️',
            maxPlayers: 1,
            supportsAI: true,
            tracks: ['drift_course_2', 'drift_course_5', 'drift_course_9'],
            cars: 'all',
            trafficDensity: 0.3,
            sections: 5,
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            section: 0,
            totalSections: 5,
            sectionTimes: [],
            trafficCars: [],
            nearMisses: 0,
            cleanSections: 0,
            currentSectionStart: Date.now(),
            bestTotalTime: null,
        };
    }

    onEnter(state) {
        // Spawn traffic
        this.spawnTraffic(state);

        this.game.ui.showDriftMessage('TOUGE RUN - Section 1/5', 0, 'info');
        this.game.ui.showDriftMessage('Avoid traffic, hit the apexes!', 3000, 'info');
    }

    spawnTraffic(state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track) {
            return;
        }

        // Spawn slow-moving traffic cars
        for (let i = 0; i < 8; i++) {
            const mesh = this.game.cars.carMeshes[this.game.cars.currentCarId]?.clone();
            if (mesh) {
                mesh.visible = true;
                tintCarMesh(mesh, [0x888888, 0xaa4444, 0x4444aa, 0x44aa44][i % 4]);

                // Position along track
                const t = i / 8;
                const racingLine = track.racingLine || [];
                if (racingLine.length > 0) {
                    const idx = Math.floor(t * racingLine.length);
                    mesh.position.copy(racingLine[idx]);
                    mesh.position.y = 0.5;
                }

                this.game.scene.add(mesh);
                state.trafficCars.push({
                    mesh,
                    speed: 20 + Math.random() * 15, // 20-35 km/h
                    progress: t,
                    lane: Math.random() > 0.5 ? 1 : -1,
                });
            }
        }
    }

    update(delta, state) {
        if (state.completed) {
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        // Update traffic
        this.updateTraffic(delta, state, vehicle);

        // Check section completion
        this.checkSectionProgress(vehicle, state);
    }

    updateTraffic(delta, state, playerVehicle) {
        const track = this.game.tracks.getCurrentTrack();
        const racingLine = track?.racingLine || [];

        state.trafficCars.forEach(traffic => {
            // Move traffic along racing line
            traffic.progress += ((traffic.speed / 3.6) * delta) / (racingLine.length * 20);
            if (traffic.progress > 1) {
                traffic.progress = 0;
            }

            const idx = Math.floor(traffic.progress * racingLine.length) % racingLine.length;
            const nextIdx = (idx + 1) % racingLine.length;
            const t = (traffic.progress * racingLine.length) % 1;

            const pos = new THREE.Vector3().lerpVectors(racingLine[idx], racingLine[nextIdx], t);
            pos.y = 0.5;

            // Add lane offset
            if (racingLine[idx + 1]) {
                const dir = new THREE.Vector3()
                    .subVectors(racingLine[nextIdx], racingLine[idx])
                    .normalize();
                const perp = new THREE.Vector3(-dir.z, 0, dir.x);
                pos.addScaledVector(perp, traffic.lane * 2);
            }

            traffic.mesh.position.lerp(pos, 0.1);
            traffic.mesh.lookAt(racingLine[Math.min(nextIdx + 1, racingLine.length - 1)]);

            // Check near miss
            const dist = playerVehicle.position.distanceTo(traffic.mesh.position);
            if (dist < 3 && dist > 1.5) {
                state.nearMisses++;
                state.score += 100;
                this.game.ui.showDriftMessage('NEAR MISS! +100', 100, 'info');
            } else if (dist < 1.5) {
                // Collision
                this.game.ui.showDriftMessage('TRAFFIC COLLISION!', 0, 'warning');
                state.score -= 500;
            }
        });
    }

    checkSectionProgress(vehicle, state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track || !track.tougeSections) {
            return;
        }
        if (!vehicle || !vehicle.position) {
            return;
        }

        const section = track.tougeSections[state.section];
        if (!section) {
            return;
        }

        const dist = vehicle.position.distanceTo(section.end);
        if (dist < section.radius) {
            const sectionTime = Date.now() - state.currentSectionStart;
            state.sectionTimes.push(sectionTime);

            // Check if clean (no collisions, no off-track)
            if (sectionTime < section.targetTime) {
                state.cleanSections++;
                state.score += 1000;
                this.game.ui.showDriftMessage('CLEAN SECTION! +1000', 1000, 'best');
            }

            state.section++;
            state.currentSectionStart = Date.now();

            if (state.section >= state.totalSections) {
                this.finishTouge(state);
            } else {
                this.game.ui.showDriftMessage(
                    `Section ${state.section + 1}/${state.totalSections}`,
                    0,
                    'info'
                );
            }
        }
    }

    finishTouge(state) {
        state.completed = true;
        const totalTime = state.sectionTimes.reduce((a, b) => a + b, 0);

        if (!state.bestTotalTime || totalTime < state.bestTotalTime) {
            state.bestTotalTime = totalTime;
        }

        this.game.ui.showDriftMessage('TOUGE COMPLETE!', totalTime, 'finish');
        this.game.ui.showDriftMessage(
            `Time: ${this.formatTime(totalTime)} | Clean: ${state.cleanSections}/5 | Near Misses: ${state.nearMisses}`,
            0,
            'info'
        );

        // Save to leaderboards
        if (this.game.driftGame?.leaderboards) {
            const track = this.game.tracks.getCurrentTrack();
            const car = this.game.cars.getCurrentCar();
            if (track && car) {
                this.game.driftGame.leaderboards.addEntry('touge', {
                    trackId: track.id,
                    carId: car.id,
                    driverName: this.game.career?.driverName || 'Player',
                    score: totalTime,
                    date: Date.now(),
                });
            }
        }
    }

    formatTime(ms) {
        const mins = Math.floor(ms / 60000);
        const secs = ((ms % 60000) / 1000).toFixed(3);
        return `${mins}:${secs.padStart(6, '0')}`;
    }
}

// Gymkhana Mode - Precision driving course
class GymkhanaMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.GYMKHANA,
            name: 'Gymkhana',
            description: 'Precision driving with obstacles and tricks',
            color: '#ff88ff',
            icon: '🎪',
            maxPlayers: 1,
            supportsAI: false,
            tracks: ['drift_course_4', 'drift_course_10'],
            cars: 'all',
            timeLimit: 120, // seconds
            objectives: [
                { type: 'figure8', count: 3, points: 1000 },
                { type: 'donut', count: 5, points: 500 },
                { type: 'reverse180', count: 2, points: 1500 },
                { type: 'parallelPark', count: 1, points: 2000 },
                { type: 'driftGate', count: 10, points: 300 },
                { type: 'airTime', target: 2.0, points: 1000 },
            ],
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            timeRemaining: 120,
            objectives: {
                figure8: 0,
                donut: 0,
                reverse180: 0,
                parallelPark: 0,
                driftGate: 0,
                airTime: 0,
            },
            activeObjective: 'figure8',
            figure8State: { phase: 0, lastCrossing: 0, center: new THREE.Vector3() },
            donutState: { rotating: false, startAngle: 0, totalRotation: 0 },
            combo: 0,
            lastTrickTime: 0,
        };
    }

    onEnter(state) {
        const track = this.game.tracks.getCurrentTrack();
        if (track) {
            // Set up gymkhana course
            this.setupCourse(track, state);
        }

        this.game.ui.showDriftMessage('GYMKHANA START!', 0, 'info');
        this.game.ui.showDriftMessage('Objective: Figure 8 x3', 3000, 'info');
    }

    setupCourse(track, _state) {
        // Create gymkhana markers/objectives
        if (!track.gymkhanaSetup) {
            track.gymkhanaSetup = true;

            // Figure 8 zone
            track.figure8Zone = {
                center: new THREE.Vector3(0, 0, 0),
                radius: 15,
                leftLoop: new THREE.Vector3(-15, 0, 0),
                rightLoop: new THREE.Vector3(15, 0, 0),
            };

            // Drift gates
            track.driftGates = [];
            for (let i = 0; i < 10; i++) {
                const angle = (i / 10) * Math.PI * 2;
                track.driftGates.push({
                    position: new THREE.Vector3(Math.cos(angle) * 25, 0, Math.sin(angle) * 25),
                    direction: new THREE.Vector3(
                        Math.cos(angle + Math.PI / 2),
                        0,
                        Math.sin(angle + Math.PI / 2)
                    ),
                    width: 6,
                    passed: false,
                    minAngle: 30,
                });
            }

            // Jump ramp
            track.jumpRamp = {
                position: new THREE.Vector3(0, 0, -30),
                rotation: 0,
                length: 10,
                height: 3,
            };

            // Parallel park spot
            track.parkSpot = {
                position: new THREE.Vector3(20, 0, 20),
                rotation: Math.PI / 2,
                width: 3,
                length: 6,
            };
        }
    }

    update(delta, state) {
        if (state.completed) {
            return;
        }

        state.timeRemaining -= delta;
        if (state.timeRemaining <= 0) {
            this.finishGymkhana(state);
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        // Check objectives
        this.checkFigure8(vehicle, state);
        this.checkDonut(vehicle, state);
        this.checkReverse180(vehicle, state);
        this.checkParallelPark(vehicle, state);
        this.checkDriftGates(vehicle, state);
        this.checkAirTime(vehicle, state);

        // Update UI timer
        this.updateTimerUI(state);
    }

    checkFigure8(vehicle, state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track.figure8Zone) {
            return;
        }
        if (!vehicle || !vehicle.position) {
            return;
        }

        const zone = track.figure8Zone;
        const distToCenter = vehicle.position.distanceTo(zone.center);

        if (distToCenter < zone.radius * 1.5) {
            // Check which loop we're in
            const x = vehicle.position.x - zone.center.x;
            const _z = vehicle.position.z - zone.center.z;
            const currentLoop = x < 0 ? 'left' : 'right';

            if (state.figure8State.lastLoop !== currentLoop) {
                const now = Date.now();
                if (
                    state.figure8State.lastLoop !== undefined &&
                    now - state.figure8State.lastCrossing > 1000
                ) {
                    // Completed a figure 8
                    state.objectives.figure8++;
                    state.score += 1000;
                    state.combo++;
                    state.lastTrickTime = now;

                    this.game.ui.showDriftMessage(
                        `FIGURE 8 ${state.objectives.figure8}/3! +1000`,
                        1000,
                        'best'
                    );

                    if (state.objectives.figure8 >= 3) {
                        this.nextObjective(state);
                    }
                }
                state.figure8State.lastLoop = currentLoop;
                state.figure8State.lastCrossing = now;
            }
        }
    }

    checkDonut(vehicle, state) {
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const speed = vehicle.getSpeedKmh();

        if (driftAngle > 40 && speed > 10 && speed < 50) {
            if (!state.donutState.rotating) {
                state.donutState.rotating = true;
                state.donutState.startAngle = vehicle.rotation.y;
                state.donutState.totalRotation = 0;
            }

            const deltaAngle = vehicle.rotation.y - state.donutState.lastAngle || 0;
            state.donutState.totalRotation += Math.abs(deltaAngle);
            state.donutState.lastAngle = vehicle.rotation.y;

            if (state.donutState.totalRotation >= Math.PI * 2) {
                state.donutState.rotating = false;
                state.objectives.donut++;
                state.score += 500;
                state.combo++;

                this.game.ui.showDriftMessage(
                    `DONUT ${state.objectives.donut}/5! +500`,
                    500,
                    'best'
                );

                if (state.objectives.donut >= 5) {
                    this.nextObjective(state);
                }
            }
        } else {
            state.donutState.rotating = false;
        }
    }

    checkReverse180(vehicle, state) {
        // Check for reverse 180 (J-turn)
        const speed = vehicle.getSpeedKmh();
        const wasReversing = state.reverse180State?.wasReversing || false;
        const isReversing = vehicle.gear === -1;

        if (!state.reverse180State) {
            state.reverse180State = { wasReversing: false, startAngle: 0 };
        }

        if (isReversing && speed > 20 && !wasReversing) {
            state.reverse180State.wasReversing = true;
            state.reverse180State.startAngle = vehicle.rotation.y;
        } else if (!isReversing && wasReversing && speed > 10) {
            const angleDiff = Math.abs(vehicle.rotation.y - state.reverse180State.startAngle);
            if (angleDiff > Math.PI * 0.8 && angleDiff < Math.PI * 1.2) {
                state.objectives.reverse180++;
                state.score += 1500;
                state.combo++;

                this.game.ui.showDriftMessage(
                    `REVERSE 180 ${state.objectives.reverse180}/2! +1500`,
                    1500,
                    'best'
                );

                if (state.objectives.reverse180 >= 2) {
                    this.nextObjective(state);
                }
            }
            state.reverse180State.wasReversing = false;
        }
    }

    checkParallelPark(vehicle, state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track.parkSpot) {
            return;
        }
        if (!vehicle || !vehicle.position) {
            return;
        }

        const spot = track.parkSpot;
        const dist = vehicle.position.distanceTo(spot.position);
        const angleDiff = Math.abs(vehicle.rotation.y - spot.rotation);

        if (dist < 2 && angleDiff < 0.3 && vehicle.getSpeedKmh() < 5) {
            state.parkTimer = (state.parkTimer || 0) + 1 / 60;
            if (state.parkTimer >= 3) {
                // Hold for 3 seconds
                state.objectives.parallelPark = 1;
                state.score += 2000;
                state.combo++;

                this.game.ui.showDriftMessage('PARALLEL PARK! +2000', 2000, 'best');
                this.nextObjective(state);
            }
        } else {
            state.parkTimer = 0;
        }
    }

    checkDriftGates(vehicle, state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track.driftGates) {
            return;
        }
        if (!vehicle || !vehicle.position) {
            return;
        }

        track.driftGates.forEach(gate => {
            if (gate.passed) {
                return;
            }

            const toGate = new THREE.Vector3().subVectors(vehicle.position, gate.position);
            const dist = toGate.length();

            if (dist < gate.width / 2) {
                const driftAngle = Math.abs(vehicle.getDriftAngle());
                if (driftAngle >= gate.minAngle) {
                    gate.passed = true;
                    state.objectives.driftGate++;
                    state.score += 300 * state.combo;
                    state.combo++;

                    this.game.ui.showDriftMessage(
                        `DRIFT GATE ${state.objectives.driftGate}/10! +${300 * (state.combo - 1)}`,
                        300 * (state.combo - 1),
                        'best'
                    );

                    if (state.objectives.driftGate >= 10) {
                        this.nextObjective(state);
                    }
                }
            }
        });
    }

    checkAirTime(vehicle, state) {
        const wasAirborne = state.airTimeState?.airborne || false;
        const isAirborne =
            !vehicle.wheels.fl.contact &&
            !vehicle.wheels.fr.contact &&
            !vehicle.wheels.rl.contact &&
            !vehicle.wheels.rr.contact;

        if (!state.airTimeState) {
            state.airTimeState = { airborne: false, startTime: 0, maxAirTime: 0 };
        }

        if (isAirborne && !wasAirborne) {
            state.airTimeState.airborne = true;
            state.airTimeState.startTime = Date.now();
        } else if (!isAirborne && wasAirborne) {
            state.airTimeState.airborne = false;
            const airTime = (Date.now() - state.airTimeState.startTime) / 1000;
            state.airTimeState.maxAirTime = Math.max(state.airTimeState.maxAirTime, airTime);

            if (airTime >= 2.0) {
                state.objectives.airTime = 1;
                state.score += 1000;
                state.combo++;

                this.game.ui.showDriftMessage(
                    `BIG AIR ${airTime.toFixed(1)}s! +1000`,
                    1000,
                    'best'
                );
                this.nextObjective(state);
            }
        }
    }

    nextObjective(state) {
        const config = this.getConfig();
        const objectives = config.objectives;
        const completed = state.objectives;

        // Find next incomplete objective
        for (const obj of objectives) {
            if (completed[obj.type] < obj.count) {
                state.activeObjective = obj.type;
                this.game.ui.showDriftMessage(
                    `Next: ${obj.type.replace(/([A-Z])/g, ' $1')} x${obj.count - completed[obj.type]}`,
                    3000,
                    'info'
                );
                return;
            }
        }

        // All complete!
        this.finishGymkhana(state);
    }

    updateTimerUI(state) {
        // Update timer display
        const timerEl = document.getElementById('gymkhana-timer');
        if (timerEl) {
            timerEl.textContent = `${Math.ceil(state.timeRemaining)}s`;
        }
    }

    finishGymkhana(state) {
        state.completed = true;

        this.game.ui.showDriftMessage('GYMKHANA COMPLETE!', state.score, 'finish');
        this.game.ui.showDriftMessage(`Final Score: ${state.score}`, 0, 'info');

        // Save to leaderboards
        if (this.game.driftGame?.leaderboards) {
            const track = this.game.tracks.getCurrentTrack();
            const car = this.game.cars.getCurrentCar();
            if (track && car) {
                this.game.driftGame.leaderboards.addEntry('gymkhana', {
                    trackId: track.id,
                    carId: car.id,
                    driverName: this.game.career?.driverName || 'Player',
                    score: state.score,
                    date: Date.now(),
                });
            }
        }
    }
}

// Drift Train Mode - Follow the leader
class DriftTrainMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.DRIFT_TRAIN,
            name: 'Drift Train',
            description: 'Follow the lead car in a drift train',
            color: '#ffff44',
            icon: '🚂',
            maxPlayers: 4,
            supportsAI: true,
            tracks: ['drift_course_1', 'drift_course_4'],
            cars: 'all',
            trainLength: 4,
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            position: 1, // Position in train (1 = lead)
            trainSize: 4,
            syncScore: 0,
            gaps: [],
            leader: null,
        };
    }

    onEnter(state) {
        // Spawn train cars
        this.spawnTrain(state);

        this.game.ui.showDriftMessage('DRIFT TRAIN - Follow the leader!', 0, 'info');
    }

    spawnTrain(state) {
        const _track = this.game.tracks.getCurrentTrack();
        for (let i = 1; i < state.trainSize; i++) {
            const mesh = this.game.cars.carMeshes[this.game.cars.currentCarId]?.clone();
            if (mesh) {
                mesh.visible = true;
                const hue = (i / state.trainSize) * 360;
                tintCarMesh(mesh, new THREE.Color().setHSL(hue / 360, 0.8, 0.5).getHex());
                this.game.scene.add(mesh);

                state.gaps.push({ target: 5 + i * 2, current: 0 });
            }
        }
    }

    update(_delta, _state) {
        // Drift train logic - maintain gaps, sync angles
    }
}

// ==========================================
// GHOST TANDEM PRACTICE MODE
// Chase your own best run (ghost car from replay)
// ==========================================
class GhostTandemMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.GHOST_TANDEM,
            name: 'Ghost Tandem',
            description: 'Practice tandem by chasing your own best run (ghost car)',
            color: '#00ccff',
            icon: '👻',
            maxPlayers: 1,
            supportsAI: false,
            tracks: 'all',
            cars: 'all',
            requiresReplay: true,
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            ghostCar: null,
            ghostFrames: [],
            ghostIndex: 0,
            syncScore: 0,
            proximityScore: 0,
            angleScore: 0,
            lineScore: 0,
            totalScore: 0,
            ghostSpeed: 0,
            proximity: 0,
            angleDiff: 0,
            isActive: false,
            bestScore: 0,
            lapTimes: [],
            currentLapTime: 0,
            bestLapTime: null,
        };
    }

    onEnter(state) {
        // Load best replay for current track/car
        const trackId = this.game.tracks.currentTrackId;
        const carId = this.game.cars.getCurrentCarId();
        
        if (!this.game.replaySystem) {
            this.game.ui.showDriftMessage('No replay system available', 0, 'error');
            return;
        }

        const bestReplay = this.game.replaySystem.getBestReplay(trackId, carId);
        if (!bestReplay || !bestReplay.frames || bestReplay.frames.length === 0) {
            this.game.ui.showDriftMessage('No ghost available - set a time trial record first!', 0, 'warning');
            return;
        }

        state.ghostFrames = bestReplay.frames;
        state.bestLapTime = bestReplay.sessionData?.bestLap || null;

        // Create ghost car mesh
        const carMesh = this.game.cars.getCarMesh();
        if (carMesh) {
            const ghostMesh = carMesh.clone(true);
            ghostMesh.traverse(child => {
                if (child.isMesh) {
                    child.material = child.material.clone();
                    child.material.transparent = true;
                    child.material.opacity = 0.35;
                    child.material.color.setHex(0x00ffff);
                    child.material.emissive = new THREE.Color(0x0088ff);
                    child.material.emissiveIntensity = 0.4;
                }
            });
            ghostMesh.visible = true;
            ghostMesh.name = 'ghost_tandem_car';
            this.game.scene.add(ghostMesh);
            state.ghostCar = ghostMesh;
        }

        state.ghostIndex = 0;
        state.isActive = true;
        state.syncScore = 0;
        state.proximityScore = 0;
        state.angleScore = 0;
        state.lineScore = 0;
        state.totalScore = 0;
        state.currentLapTime = 0;

        this.game.ui.showDriftMessage('GHOST TANDEM - Chase your best run!', 0, 'info');
        this.game.ui.showDriftMessage('Stay close, match angle, hit the line', 3000, 'info');
    }

    onExit(state) {
        // Clean up ghost car
        if (state.ghostCar) {
            this.game.scene.remove(state.ghostCar);
            state.ghostCar.traverse(child => {
                if (child.isMesh) {
                    child.geometry?.dispose();
                    child.material?.dispose();
                }
            });
            state.ghostCar = null;
        }
        state.ghostFrames = [];
        state.isActive = false;
    }

    update(delta, state) {
        if (!state.isActive || !state.ghostCar || state.ghostFrames.length === 0) {
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        if (!vehicle || !vehicle.position) {
            return;
        }

        // Update ghost position from replay frames
        state.ghostIndex += delta * 60; // 60 fps base
        
        if (state.ghostIndex >= state.ghostFrames.length - 1) {
            // Loop the ghost
            state.ghostIndex = 0;
        }

        const frameIndex = Math.floor(state.ghostIndex);
        const nextIndex = Math.min(frameIndex + 1, state.ghostFrames.length - 1);
        const t = state.ghostIndex - frameIndex;

        const frame = state.ghostFrames[frameIndex];
        const nextFrame = state.ghostFrames[nextIndex];

        if (frame && nextFrame) {
            // Interpolate ghost position
            const pos = new THREE.Vector3()
                .fromArray(frame.pos)
                .lerp(new THREE.Vector3().fromArray(nextFrame.pos), t);
            
            const rot = new THREE.Quaternion()
                .fromArray(frame.rot)
                .slerp(new THREE.Quaternion().fromArray(nextFrame.rot), t);

            state.ghostCar.position.copy(pos);
            state.ghostCar.quaternion.copy(rot);
            state.ghostSpeed = frame.speed || 0;
        }

        // Calculate scores
        this.calculateTandemScores(vehicle, state);
    }

    calculateTandemScores(vehicle, state) {
        if (!state.ghostCar || !vehicle.position) return;

        const pos = vehicle.position;
        const ghostPos = state.ghostCar.position;
        
        // Proximity (closer = better, ideal 2-4m)
        const dist = pos.distanceTo(ghostPos);
        state.proximity = dist;
        
        let proximityScore = 0;
        if (dist <= 5) {
            proximityScore = Math.max(0, 100 - Math.abs(dist - 3) * 25); // Ideal ~3m
        }
        state.proximityScore = proximityScore;

        // Angle matching
        const playerAngle = Math.abs(vehicle.getDriftAngle?.() || 0);
        // Get ghost angle from frame (approximate from velocity)
        const ghostFrame = state.ghostFrames[Math.floor(state.ghostIndex)];
        const ghostAngle = ghostFrame?.driftAngle || 0;
        
        state.angleDiff = Math.abs(playerAngle - ghostAngle);
        const angleDiffDeg = THREE.MathUtils.radToDeg(state.angleDiff);
        const angleScore = Math.max(0, 100 - angleDiffDeg * 4); // ±25° = 0
        state.angleScore = angleScore;

        // Line score - distance from ghost racing line
        const lineDist = pos.distanceTo(ghostPos);
        const lineScore = Math.max(0, 100 - lineDist * 8);
        state.lineScore = lineScore;

        // Speed matching
        const playerSpeed = vehicle.getSpeedKmh?.() || 0;
        const speedDiff = Math.abs(playerSpeed - state.ghostSpeed);
        const speedScore = Math.max(0, 100 - speedDiff * 2);

        // Combined score
        state.totalScore = Math.round(
            proximityScore * 0.30 +
            angleScore * 0.30 +
            lineScore * 0.20 +
            speedScore * 0.20
        );

        // Update best score
        if (state.totalScore > state.bestScore) {
            state.bestScore = state.totalScore;
        }

        // Lap timing
        state.currentLapTime += 1/60; // Approximate
    }
}

// Endurance Mode - Long distance with tire/fuel management
class EnduranceMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.ENDURANCE,
            name: 'Endurance',
            description: 'Long distance with tire wear and fuel management',
            color: '#ff8800',
            icon: '🏎️',
            maxPlayers: 1,
            supportsAI: true,
            tracks: 'all',
            cars: 'all',
            duration: 30 * 60 * 1000, // 30 minutes
            pitStops: true,
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            timeRemaining: 30 * 60 * 1000,
            fuel: 100,
            tireWear: { fl: 0, fr: 0, rl: 0, rr: 0 },
            lapCount: 0,
            pitStops: 0,
            stintLaps: 0,
            bestLap: null,
            inPits: false,
        };
    }

    update(delta, state) {
        if (state.completed) {
            return;
        }

        state.timeRemaining -= delta;
        if (state.timeRemaining <= 0) {
            this.finishEndurance(state);
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }

        // Fuel consumption
        state.fuel -= vehicle.throttle * 0.001 * delta * 60;
        if (state.fuel < 0) {
            state.fuel = 0;
        }

        // Tire wear
        ['fl', 'fr', 'rl', 'rr'].forEach(wheel => {
            const w = vehicle.wheels[wheel];
            if (w) {
                state.tireWear[wheel] += Math.abs(w.slipRatio) * 0.0001 * delta * 60;
            }
        });

        // Check pit entry
        this.checkPitEntry(vehicle, state);
    }

    checkPitEntry(vehicle, state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track || !track.pitLane) {
            return;
        }
        if (!vehicle || !vehicle.position) {
            return;
        }

        const dist = vehicle.position.distanceTo(track.pitLane.entry);
        if (dist < 10 && vehicle.getSpeedKmh() < 60) {
            state.inPits = true;
            this.enterPits(state);
        }
    }

    enterPits(state) {
        // Refuel and change tires
        state.fuel = 100;
        state.tireWear = { fl: 0, fr: 0, rl: 0, rr: 0 };
        state.pitStops++;
        state.stintLaps = 0;
        state.inPits = false;

        this.game.ui.showDriftMessage(
            `PIT STOP ${state.pitStops} - Refueled & Fresh Tires!`,
            0,
            'info'
        );
    }

    finishEndurance(state) {
        state.completed = true;

        this.game.ui.showDriftMessage('ENDURANCE COMPLETE!', state.lapCount, 'finish');
        this.game.ui.showDriftMessage(
            `Laps: ${state.lapCount} | Pit Stops: ${state.pitStops}`,
            0,
            'info'
        );
    }
}

// Checkpoint Rush Mode
class CheckpointRushMode extends BaseGameMode {
    getConfig() {
        return {
            id: GAME_MODES.CHECKPOINT_RUSH,
            name: 'Checkpoint Rush',
            description: 'Hit checkpoints in sequence before time runs out',
            color: '#44ffff',
            icon: '🏁',
            maxPlayers: 1,
            supportsAI: false,
            tracks: 'all',
            cars: 'all',
            timePerCheckpoint: 15,
            totalCheckpoints: 20,
        };
    }

    getInitialState() {
        return {
            ...super.getInitialState(),
            checkpoints: [],
            currentCheckpoint: 0,
            timeRemaining: 30,
            totalCheckpoints: 20,
            streak: 0,
        };
    }

    onEnter(state) {
        this.generateCheckpoints(state);

        this.game.ui.showDriftMessage('CHECKPOINT RUSH - GO!', 0, 'info');
    }

    generateCheckpoints(state) {
        const track = this.game.tracks.getCurrentTrack();
        if (!track || !track.racingLine) {
            return;
        }

        const line = track.racingLine;
        const count = state.totalCheckpoints;

        for (let i = 0; i < count; i++) {
            const idx = Math.floor((i / count) * line.length);
            state.checkpoints.push({
                position: line[idx].clone(),
                radius: 8,
                collected: false,
                order: i,
            });
        }
    }

    update(delta, state) {
        if (state.completed) {
            return;
        }

        state.timeRemaining -= delta;
        if (state.timeRemaining <= 0) {
            this.finishRush(state);
            return;
        }

        const vehicle = this.game.physics.getVehicle();
        if (!vehicle) {
            return;
        }
        if (!vehicle.position) {
            return;
        }

        const cp = state.checkpoints[state.currentCheckpoint];
        if (!cp) {
            this.finishRush(state);
            return;
        }

        const dist = vehicle.position.distanceTo(cp.position);
        if (dist < cp.radius && !cp.collected) {
            cp.collected = true;
            state.currentCheckpoint++;
            state.streak++;

            const bonus = Math.min(state.streak * 100, 1000);
            state.score += 500 + bonus;
            state.timeRemaining += 3; // Bonus time

            this.game.ui.showDriftMessage(
                `CHECKPOINT ${state.currentCheckpoint}/${state.totalCheckpoints} +${500 + bonus}`,
                500 + bonus,
                'best'
            );

            if (state.currentCheckpoint >= state.totalCheckpoints) {
                this.finishRush(state);
            }
        }
    }

    finishRush(state) {
        state.completed = true;

        this.game.ui.showDriftMessage('RUSH COMPLETE!', state.score, 'finish');
        this.game.ui.showDriftMessage(
            `Checkpoints: ${state.currentCheckpoint}/${state.totalCheckpoints}`,
            0,
            'info'
        );
    }
}
