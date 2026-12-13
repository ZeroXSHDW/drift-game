// Replay System - Records and plays back full drift sessions
export class ReplaySystem {
    constructor(options = {}) {
        this.maxFrames = options.maxFrames || 36000; // 10 minutes at 60fps
        this.frames = [];
        this.isRecording = false;
        this.isPlaying = false;
        this.playbackIndex = 0;
        this.playbackSpeed = 1.0;
        this.sessionData = null;

        // Ghost cars for playback
        this.ghostMeshes = [];
        this.ghostData = [];

        // Compression
        this.compressionInterval = options.compressionInterval || 1; // Record every N frames
        this.frameCounter = 0;
    }

    startRecording(sessionInfo = {}) {
        this.frames = [];
        this.isRecording = true;
        this.frameCounter = 0;
        this.sessionData = {
            timestamp: Date.now(),
            trackId: sessionInfo.trackId || 'unknown',
            carId: sessionInfo.carId || 'unknown',
            carSetup: sessionInfo.carSetup || null,
            weather: sessionInfo.weather || { rain: 0, timeOfDay: 'day' },
            duration: 0,
            score: 0,
            driftScore: 0,
            conesHit: 0,
            lapTimes: [],
            bestLap: Infinity,
        };
    }

    stopRecording() {
        this.isRecording = false;
        if (this.sessionData) {
            this.sessionData.duration = this.frames.length / 60; // Approximate seconds
        }
        return this.getReplayData();
    }

    recordFrame(vehicle, input, delta, gameState = {}) {
        if (!this.isRecording) {
            return;
        }

        this.frameCounter++;
        if (this.frameCounter % this.compressionInterval !== 0) {
            return;
        }

        const chassis = vehicle.chassisBody;

        const frame = {
            t: this.frames.length / 60, // Time in seconds
            pos: [chassis.position.x, chassis.position.y, chassis.position.z],
            rot: [
                chassis.quaternion.x,
                chassis.quaternion.y,
                chassis.quaternion.z,
                chassis.quaternion.w,
            ],
            vel: [chassis.velocity.x, chassis.velocity.y, chassis.velocity.z],
            angVel: [
                chassis.angularVelocity.x,
                chassis.angularVelocity.y,
                chassis.angularVelocity.z,
            ],
            rpm: vehicle.engineRPM,
            gear: vehicle.gear,
            speed: vehicle.getSpeedKmh(),
            driftAngle: vehicle.getDriftAngle(),
            throttle: input.throttle,
            brake: input.brake,
            handbrake: input.handbrake,
            steering: input.steering,
            boostPressure: vehicle.boostPressure || 0,
            tireTemps: vehicle.getTireTemperatures
                ? vehicle.getTireTemperatures()
                : { fl: 80, fr: 80, rl: 80, rr: 80 },
            tireWear: vehicle.getTireWear ? vehicle.getTireWear() : { fl: 0, fr: 0, rl: 0, rr: 0 },
            tireCompound: vehicle.currentTireCompound || 'medium',
            // Game state
            score: gameState.score || 0,
            driftScore: gameState.driftScore || 0,
            comboMultiplier: gameState.comboMultiplier || 1,
            conesHit: gameState.conesHit || 0,
            currentLap: gameState.currentLap || 0,
            lapTime: gameState.lapTime || 0,
        };

        this.frames.push(frame);

        // Update session data
        if (this.sessionData) {
            this.sessionData.score = frame.score;
            this.sessionData.driftScore = frame.driftScore;
            this.sessionData.conesHit = frame.conesHit;
        }

        // Trim old frames if over limit
        if (this.frames.length > this.maxFrames) {
            this.frames.shift();
        }
    }

    startPlayback(ghostManager, carMeshes) {
        if (this.frames.length === 0) {
            return false;
        }

        this.isPlaying = true;
        this.playbackIndex = 0;

        // Create ghost meshes
        this.ghostMeshes = carMeshes.map(mesh => {
            const ghost = mesh.clone(true);
            ghost.traverse(child => {
                if (child.isMesh) {
                    child.material = child.material.clone();
                    child.material.transparent = true;
                    child.material.opacity = 0.4;
                    child.material.color.setHex(0x00ccff);
                    child.material.emissive = new THREE.Color(0x0044ff);
                    child.material.emissiveIntensity = 0.3;
                }
            });
            ghost.visible = true;
            ghost.name = 'replay_ghost';
            return ghost;
        });

        // Add to scene via ghost manager
        if (ghostManager && ghostManager.scene) {
            this.ghostMeshes.forEach(g => ghostManager.scene.add(g));
        }

        return true;
    }

    updatePlayback(delta, ghostManager) {
        if (!this.isPlaying || this.frames.length === 0) {
            return false;
        }

        this.playbackIndex += delta * 60 * this.playbackSpeed; // 60 fps base

        if (this.playbackIndex >= this.frames.length - 1) {
            this.playbackIndex = this.frames.length - 1;
            this.stopPlayback(ghostManager);
            return false;
        }

        const frameIndex = Math.floor(this.playbackIndex);
        const nextIndex = Math.min(frameIndex + 1, this.frames.length - 1);
        const t = this.playbackIndex - frameIndex;

        const frame = this.frames[frameIndex];
        const nextFrame = this.frames[nextIndex];

        // Interpolate position and rotation
        this.ghostMeshes.forEach((ghost, i) => {
            // Position interpolation
            const pos = new THREE.Vector3()
                .fromArray(frame.pos)
                .lerp(new THREE.Vector3().fromArray(nextFrame.pos), t);

            // Rotation interpolation
            const rot = new THREE.Quaternion()
                .fromArray(frame.rot)
                .slerp(new THREE.Quaternion().fromArray(nextFrame.rot), t);

            ghost.position.copy(pos);
            ghost.quaternion.copy(rot);
        });

        return true;
    }

    stopPlayback(ghostManager) {
        this.isPlaying = false;
        this.playbackIndex = 0;

        // Remove ghost meshes
        if (ghostManager && ghostManager.scene) {
            this.ghostMeshes.forEach(g => {
                ghostManager.scene.remove(g);
                g.traverse(child => {
                    if (child.isMesh) {
                        child.geometry?.dispose();
                        child.material?.dispose();
                    }
                });
            });
        }
        this.ghostMeshes = [];
    }

    setPlaybackSpeed(speed) {
        this.playbackSpeed = THREE.MathUtils.clamp(speed, 0.1, 4.0);
    }

    getReplayData() {
        return {
            session: this.sessionData,
            frames: this.frames,
            frameCount: this.frames.length,
            duration: this.frames.length / 60,
        };
    }

    loadReplayData(data) {
        if (!data || !data.frames) {
            return false;
        }
        this.frames = data.frames;
        this.sessionData = data.session || null;
        return true;
    }

    exportReplay() {
        const data = this.getReplayData();
        // Compress for storage
        const compressed = {
            v: 1, // version
            s: data.session,
            f: data.frames.map(f => [
                f.t,
                f.pos,
                f.rot,
                f.vel,
                f.angVel,
                f.rpm,
                f.gear,
                f.speed,
                f.driftAngle,
                f.throttle,
                f.brake,
                f.handbrake,
                f.steering,
                f.boostPressure,
                f.tireTemps,
                f.tireWear,
                f.tireCompound,
                f.score,
                f.driftScore,
                f.comboMultiplier,
                f.conesHit,
                f.currentLap,
                f.lapTime,
            ]),
        };
        return JSON.stringify(compressed);
    }

    importReplay(jsonString) {
        try {
            const data = JSON.parse(jsonString);
            if (data.v === 1 && data.f) {
                this.frames = data.f.map(f => ({
                    t: f[0],
                    pos: f[1],
                    rot: f[2],
                    vel: f[3],
                    angVel: f[4],
                    rpm: f[5],
                    gear: f[6],
                    speed: f[7],
                    driftAngle: f[8],
                    throttle: f[9],
                    brake: f[10],
                    handbrake: f[11],
                    steering: f[12],
                    boostPressure: f[13],
                    tireTemps: f[14],
                    tireWear: f[15],
                    tireCompound: f[16],
                    score: f[17],
                    driftScore: f[18],
                    comboMultiplier: f[19],
                    conesHit: f[20],
                    currentLap: f[21],
                    lapTime: f[22],
                }));
                this.sessionData = data.s;
                return true;
            }
        } catch (e) {
            console.error('Failed to import replay:', e);
        }
        return false;
    }

    saveToLocalStorage(slot = 'last') {
        try {
            const data = this.exportReplay();
            localStorage.setItem(`driftGame_replay_${slot}`, data);
            return true;
        } catch (e) {
            console.error('Failed to save replay:', e);
            return false;
        }
    }

    loadFromLocalStorage(slot = 'last') {
        try {
            const data = localStorage.getItem(`driftGame_replay_${slot}`);
            if (data) {
                return this.importReplay(data);
            }
        } catch (e) {
            console.error('Failed to load replay:', e);
        }
        return false;
    }

    clearReplay(slot = 'last') {
        localStorage.removeItem(`driftGame_replay_${slot}`);
    }

    getAvailableReplays() {
        const replays = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith('driftGame_replay_')) {
                try {
                    const data = JSON.parse(localStorage.getItem(key));
                    if (data.s) {
                        replays.push({
                            slot: key.replace('driftGame_replay_', ''),
                            track: data.s.trackId,
                            car: data.s.carId,
                            date: data.s.timestamp,
                            duration: data.f?.length / 60 || 0,
                            score: data.s.score,
                        });
                    }
                } catch (e) {}
            }
        }
        return replays.sort((a, b) => b.date - a.date);
    }

    // Create ghost from replay for racing
    createGhostFromReplay(replayData) {
        return {
            frames: replayData.frames,
            carId: replayData.session?.carId,
            trackId: replayData.session?.trackId,
        };
    }
}

// Need THREE for MathUtils
import * as THREE from 'three';
