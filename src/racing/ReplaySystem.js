// Replay System - Records and plays back full drift sessions
import * as THREE from 'three';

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
            // Auto-save as best replay if this is a time trial or drift session with good score
            if (this.sessionData.trackId && this.sessionData.carId) {
                const saved = localStorage.getItem(
                    `driftGame_replay_${this.sessionData.trackId}_${this.sessionData.carId}`
                );
                let isBest = true;
                if (saved) {
                    try {
                        const oldData = JSON.parse(saved);
                        const oldScore = oldData.s?.driftScore || 0;
                        const newScore = this.sessionData.driftScore || 0;
                        isBest = newScore > oldScore;
                    } catch (e) {
                        isBest = true;
                    }
                }
                if (isBest) {
                    this.saveAsBestReplay(this.sessionData.trackId, this.sessionData.carId);
                }
            }
        }
        return this.getReplayData();
    }

    // Persist the most recent session data to localStorage.
    // 'last' -> most recent recorded session; 'best' -> best replay for the session's track/car
    saveToLocalStorage(name = 'last') {
        try {
            if (name === 'last') {
                if (this.sessionData) {
                    const payload = { ...this.sessionData, frameCount: this.frames.length };
                    localStorage.setItem('driftGame_replay_last', JSON.stringify(payload));
                }
                return this.sessionData;
            }
            if (name === 'best' && this.sessionData?.trackId && this.sessionData?.carId) {
                this.saveAsBestReplay(this.sessionData.trackId, this.sessionData.carId);
                return this.sessionData;
            }
            return null;
        } catch (e) {
            console.warn('[ReplaySystem] saveToLocalStorage failed:', e);
            return null;
        }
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
            throttle: vehicle.throttle,
            brake: vehicle.brake,
            handbrake: vehicle.handbrake,
            steering: vehicle.steeringAngle,
            boostPressure: vehicle.boostPressure,
            tireTemps: vehicle.wheels
                ? {
                      fl: vehicle.wheels.fl?.temperature,
                      fr: vehicle.wheels.fr?.temperature,
                      rl: vehicle.wheels.rl?.temperature,
                      rr: vehicle.wheels.rr?.temperature,
                  }
                : {},
            tireWear: vehicle.wheels
                ? {
                      fl: vehicle.wheels.fl?.wear,
                      fr: vehicle.wheels.fr?.wear,
                      rl: vehicle.wheels.rl?.wear,
                      rr: vehicle.wheels.rr?.wear,
                  }
                : {},
            tireCompound: vehicle.currentTireCompound,
            score: gameState.score,
            driftScore: gameState.driftScore,
            comboMultiplier: gameState.driftComboMultiplier,
            conesHit: gameState.conesHit,
            currentLap: gameState.currentLap,
            lapTime: gameState.lapTime,
        };

        this.frames.push(frame);

        // Trim if over max frames
        if (this.frames.length > this.maxFrames) {
            this.frames.shift();
        }
    }

    startPlayback(carMeshes, ghostManager, options = {}) {
        if (this.frames.length === 0) {
            return false;
        }

        this.isPlaying = true;
        this.playbackIndex = 0;
        this.ghostOptions = options;

        // Create ghost meshes with enhanced visuals
        this.ghostMeshes = carMeshes.map(mesh => {
            const ghost = mesh.clone(true);

            // Enhance ghost materials with drift-specific visuals
            ghost.traverse(child => {
                if (child.isMesh) {
                    child.material = child.material.clone();
                    child.material.transparent = true;
                    child.material.opacity = options.opacity || 0.35;
                    child.material.depthWrite = false;

                    // Color based on ghost type
                    if (options.type === 'player') {
                        child.material.color.setHex(0x00ccff);
                        child.material.emissive = new THREE.Color(0x0044ff);
                        child.material.emissiveIntensity = 0.4;
                    } else if (options.type === 'ai') {
                        child.material.color.setHex(0xff6600);
                        child.material.emissive = new THREE.Color(0x442200);
                        child.material.emissiveIntensity = 0.3;
                    } else {
                        child.material.color.setHex(0x88ff88);
                        child.material.emissive = new THREE.Color(0x004400);
                        child.material.emissiveIntensity = 0.3;
                    }

                    // Add subtle glow effect
                    child.material.emissiveMap = child.material.map;

                    // Disable shadows for ghost
                    child.castShadow = false;
                    child.receiveShadow = false;
                }
            });

            ghost.visible = true;
            ghost.name = `replay_ghost_${options.type || 'player'}`;

            // Add drift visualization components
            ghost.driftTrail = [];
            ghost.maxTrailLength = 20;
            ghost.smokeParticles = [];

            return ghost;
        });

        // Add to scene via ghost manager
        if (ghostManager && ghostManager.scene) {
            this.ghostMeshes.forEach(g => ghostManager.scene.add(g));
        }

        // Create ghost HUD if not exists
        this.createGhostHUD();

        return true;
    }

    createGhostHUD() {
        if (document.getElementById('ghost-hud')) {
            return;
        }

        const hud = document.createElement('div');
        hud.id = 'ghost-hud';
        hud.style.cssText = `
            position: fixed;
            top: 50%;
            right: 30px;
            transform: translateY(-50%);
            width: 220px;
            pointer-events: none;
            z-index: 1000;
            font-family: 'JetBrains Mono', monospace;
        `;

        hud.innerHTML = `
            <div style="
                background: rgba(10, 15, 25, 0.95);
                border: 1px solid rgba(0, 204, 255, 0.3);
                border-radius: 8px;
                padding: 12px;
                backdrop-filter: blur(10px);
            ">
                <div style="
                    font-size: 0.6rem; 
                    color: #00ccff; 
                    text-transform: uppercase; 
                    letter-spacing: 0.1em; 
                    margin-bottom: 10px; 
                    text-align: center;
                    border-bottom: 1px solid rgba(0, 204, 255, 0.2);
                    padding-bottom: 8px;
                ">GHOST REPLAY</div>
                
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px;">
                    <div id="ghost-speed" style="text-align: center;">
                        <div style="font-size: 1.5rem; font-weight: 700; color: #00ccff;">0</div>
                        <div style="font-size: 0.5rem; color: #888; text-transform: uppercase;">KM/H</div>
                    </div>
                    <div id="ghost-angle" style="text-align: center;">
                        <div style="font-size: 1.5rem; font-weight: 700; color: #ffaa00;">0</div>
                        <div style="font-size: 0.5rem; color: #888; text-transform: uppercase;">DEG</div>
                    </div>
                </div>
                
                <div id="ghost-gap" style="text-align: center; margin-bottom: 8px; padding: 8px; background: rgba(0,0,0,0.3); border-radius: 4px;">
                    <div style="font-size: 0.6rem; color: #888; text-transform: uppercase; margin-bottom: 4px;">GAP TO GHOST</div>
                    <div id="ghost-gap-value" style="font-size: 1.2rem; font-weight: 700; color: #44ff44;">--.-m</div>
                </div>
                
                <div id="ghost-drift-score" style="text-align: center;">
                    <div style="font-size: 0.6rem; color: #888; text-transform: uppercase; margin-bottom: 4px;">DRIFT SCORE</div>
                    <div id="ghost-score-value" style="font-size: 1.3rem; font-weight: 700; color: #fff;">0</div>
                </div>
                
                <div style="margin-top: 10px; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 0.55rem; color: #666;">
                    <div>SPACE - Pause/Resume</div>
                    <div>←/→ - Speed</div>
                    <div>C - Camera</div>
                    <div>ESC - Exit</div>
                </div>
            </div>
        `;

        document.body.appendChild(hud);
    }

    updatePlayback(delta, ghostManager, playerVehicle = null) {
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

            // Update ghost visual effects
            this.updateGhostVisuals(ghost, frame, nextFrame, t, delta);
        });

        // Update ghost HUD
        this.updateGhostHUD(frame, nextFrame, t, playerVehicle);

        return true;
    }

    updateGhostVisuals(ghost, frame, nextFrame, t, delta) {
        // Extract frame data
        const driftAngle = THREE.MathUtils.lerp(
            frame.driftAngle || 0,
            nextFrame.driftAngle || 0,
            t
        );
        const speedKmh = THREE.MathUtils.lerp(frame.speed || 0, nextFrame.speed || 0, t);
        const throttle = THREE.MathUtils.lerp(frame.throttle || 0, nextFrame.throttle || 0, t);
        const handbrake = THREE.MathUtils.lerp(frame.handbrake || 0, nextFrame.handbrake || 0, t);

        const isDrifting = Math.abs(driftAngle) > 0.2 && speedKmh > 20;
        const driftAngleDeg = Math.abs(driftAngle) * (180 / Math.PI);
        const driftIntensity = THREE.MathUtils.clamp(driftAngleDeg / 60, 0, 1);

        // Update ghost material with enhanced visual effects
        ghost.traverse(child => {
            if (child.isMesh && child.material) {
                // Ensure transparency
                if (!child.material.transparent) {
                    child.material.transparent = true;
                    child.material.depthWrite = false;
                }

                if (isDrifting) {
                    // Pulse opacity during drift - more intense for higher angles
                    const pulseSpeed = 0.01 + driftIntensity * 0.02;
                    const pulse =
                        0.35 + Math.sin(performance.now() * pulseSpeed) * 0.1 * driftIntensity;
                    child.material.opacity = THREE.MathUtils.clamp(pulse, 0.2, 0.5);

                    // Emissive pulse - color based on drift phase
                    const hue = driftAngleDeg > 50 ? 0.02 : driftAngleDeg > 35 ? 0.1 : 0.55; // Red/Orange/Blue
                    if (!child.material.emissive) {
                        child.material.emissive = new THREE.Color();
                    }
                    child.material.emissive.setHSL(hue, 1.0, 0.3 + driftIntensity * 0.3);
                    child.material.emissiveIntensity =
                        0.4 + Math.sin(performance.now() * 0.015) * 0.2 * driftIntensity;
                } else {
                    child.material.opacity = 0.35;
                    if (child.material.emissive) {
                        child.material.emissive.setHSL(0.55, 1.0, 0.3);
                        child.material.emissiveIntensity = 0.3;
                    }
                }

                // Add subtle glow to edges
                if (child.material.edgeGlow === undefined) {
                    child.material.edgeGlow = true;
                }
            }
        });

        // Add drift trail with enhanced data
        if (isDrifting && speedKmh > 30) {
            ghost.driftTrail.push({
                position: ghost.position.clone(),
                rotation: ghost.quaternion.clone(),
                driftAngle: driftAngle,
                driftAngleDeg: driftAngleDeg,
                speedKmh: speedKmh,
                time: performance.now(),
            });

            // Limit trail length based on drift intensity
            ghost.maxTrailLength = 30 + Math.round(driftIntensity * 20);
            if (ghost.driftTrail.length > ghost.maxTrailLength) {
                ghost.driftTrail.shift();
            }
        }

        // Spawn ghost tire smoke (delegated to smoke system if available)
        if (isDrifting && speedKmh > 35 && this.ghostManager && this.ghostManager.scene) {
            this.spawnGhostSmoke(ghost, frame, nextFrame, t, this.ghostManager.scene);
        }

        // Update ghost smoke particles
        this.updateGhostSmokeParticles(ghost, delta);

        // Clean up old trail points
        const now = performance.now();
        ghost.driftTrail = ghost.driftTrail.filter(p => now - p.time < 3000);
    }

    spawnGhostSmoke(ghost, frame, nextFrame, t, scene) {
        if (!scene || Math.random() > 0.4) {
            return;
        } // Rate limit

        // Get rear wheel positions
        const back = new THREE.Vector3(0, 0, -1).applyQuaternion(ghost.quaternion);
        const left = new THREE.Vector3(-1, 0, 0).applyQuaternion(ghost.quaternion);
        const right = left.clone().negate();
        const up = new THREE.Vector3(0, 1, 0);

        // Spawn from both rear tires for more volume
        const tirePositions = [
            ghost.position
                .clone()
                .addScaledVector(back, 1.3)
                .addScaledVector(left, 0.9)
                .addScaledVector(up, 0.15),
            ghost.position
                .clone()
                .addScaledVector(back, 1.3)
                .addScaledVector(right, 0.9)
                .addScaledVector(up, 0.15),
        ];

        // Drift angle affects smoke color
        const driftAngle = THREE.MathUtils.lerp(
            frame.driftAngle || 0,
            nextFrame.driftAngle || 0,
            t
        );
        const driftAngleDeg = Math.abs(driftAngle) * (180 / Math.PI);
        const driftIntensity = THREE.MathUtils.clamp(driftAngleDeg / 60, 0, 1);

        // Color shifts from blue (cold) to white/blue-white (hot drift)
        const hue = 0.55 + driftIntensity * 0.05; // Blue to slightly cyan
        const smokeColor = new THREE.Color().setHSL(hue, 1.0, 0.8);

        tirePositions.forEach((tirePos, tireIndex) => {
            const smokeGeo = new THREE.PlaneGeometry(1, 1);
            const smokeMat = new THREE.MeshBasicMaterial({
                color: smokeColor,
                transparent: true,
                opacity: 0.5,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            });

            const smoke = new THREE.Mesh(smokeGeo, smokeMat);
            smoke.position.copy(tirePos);

            // Add slight random offset
            smoke.position.add(
                new THREE.Vector3(
                    (Math.random() - 0.5) * 0.3,
                    Math.random() * 0.2,
                    (Math.random() - 0.5) * 0.3
                )
            );

            smoke.lookAt(scene.camera?.position || new THREE.Vector3());
            const startScale = 0.4 + Math.random() * 0.4 + driftIntensity * 0.3;
            smoke.scale.setScalar(startScale);

            // Add velocity for animation
            const velocity = ghost.velocity?.clone() || new THREE.Vector3();
            // Add lateral slip velocity
            const slipDir = driftAngle > 0 ? left : right;
            velocity.addScaledVector(slipDir, Math.abs(driftAngle) * 5);

            smoke.userData = {
                velocity: velocity,
                lifetime: 0,
                maxLife: 1.0 + Math.random() * 1.5 + driftIntensity * 1.0,
                startSize: startScale,
                startOpacity: 0.5,
            };

            // Store camera reference for billboarding
            if (scene.camera) {
                smoke.userData.camera = scene.camera;
            }

            scene.add(smoke);
            ghost.smokeParticles.push(smoke);
        });

        // Limit particles
        if (ghost.smokeParticles.length > 80) {
            const toRemove = ghost.smokeParticles.length - 80;
            for (let i = 0; i < toRemove; i++) {
                const old = ghost.smokeParticles.shift();
                if (old.parent) {
                    old.parent.remove(old);
                }
                old.geometry?.dispose();
                old.material?.dispose();
            }
        }
    }

    // Update ghost smoke particle animation
    updateGhostSmokeParticles(ghost, delta) {
        if (!ghost.smokeParticles || ghost.smokeParticles.length === 0) {
            return;
        }

        const now = performance.now();

        for (let i = ghost.smokeParticles.length - 1; i >= 0; i--) {
            const smoke = ghost.smokeParticles[i];
            const data = smoke.userData;

            if (!data) {
                continue;
            }

            data.lifetime += delta;

            if (data.lifetime >= data.maxLife) {
                // Remove expired particle
                if (smoke.parent) {
                    smoke.parent.remove(smoke);
                }
                smoke.geometry?.dispose();
                smoke.material?.dispose();
                ghost.smokeParticles.splice(i, 1);
                continue;
            }

            const lifeRatio = data.lifetime / data.maxLife;

            // Expand and rise
            smoke.scale.setScalar(data.startSize * (1 + lifeRatio * 3));

            // Move with wind + velocity
            smoke.position.addScaledVector(data.velocity, delta * 0.3);
            smoke.position.y += delta * 0.5 * (1 + lifeRatio); // Rising

            // Fade out
            if (smoke.material) {
                smoke.material.opacity = THREE.MathUtils.clamp(
                    data.startOpacity * (1 - lifeRatio * 1.2),
                    0,
                    data.startOpacity
                );
            }

            // Rotate to face camera
            if (smoke.parent && smoke.parent.userData && smoke.parent.userData.camera) {
                smoke.lookAt(smoke.parent.userData.camera.position);
            }
        }
    }

    updateGhostHUD(frame, nextFrame, t, playerVehicle) {
        const hud = document.getElementById('ghost-hud');
        if (!hud) {
            return;
        }

        const speedKmh = THREE.MathUtils.lerp(frame.speed || 0, nextFrame.speed || 0, t);
        const driftAngle = THREE.MathUtils.lerp(
            frame.driftAngle || 0,
            nextFrame.driftAngle || 0,
            t
        );
        const driftAngleDeg = Math.abs(driftAngle) * (180 / Math.PI);
        const score = Math.round(
            THREE.MathUtils.lerp(frame.driftScore || 0, nextFrame.driftScore || 0, t)
        );
        const combo = THREE.MathUtils.lerp(
            frame.comboMultiplier || 1,
            nextFrame.comboMultiplier || 1,
            t
        );

        // Update HUD elements
        const speedEl = document.getElementById('ghost-speed');
        const angleEl = document.getElementById('ghost-angle');
        const scoreEl = document.getElementById('ghost-score-value');
        const gapEl = document.getElementById('ghost-gap-value');

        if (speedEl) {
            speedEl.textContent = Math.round(speedKmh);
        }
        if (angleEl) {
            angleEl.textContent = Math.round(driftAngleDeg);
            angleEl.style.color =
                driftAngleDeg > 50
                    ? '#ff4400'
                    : driftAngleDeg > 35
                      ? '#ffaa00'
                      : driftAngleDeg > 20
                        ? '#44ff44'
                        : '#00ccff';
        }
        if (scoreEl) {
            scoreEl.textContent = score.toLocaleString();
        }

        // Calculate gap to player vehicle
        if (playerVehicle && playerVehicle.position) {
            const ghostPos = new THREE.Vector3()
                .fromArray(frame.pos)
                .lerp(new THREE.Vector3().fromArray(nextFrame.pos), t);
            const gap = ghostPos.distanceTo(playerVehicle.position);
            if (gapEl) {
                gapEl.textContent = gap.toFixed(1) + 'm';
                gapEl.style.color = gap < 3 ? '#ff4400' : gap < 6 ? '#ffaa00' : '#44ff44';
            }
        }

        // Update combo display
        const comboEl = document.getElementById('ghost-combo');
        if (!comboEl) {
            // Add combo display if not exists
            const gapDiv = document.getElementById('ghost-gap');
            if (gapDiv) {
                const comboDiv = document.createElement('div');
                comboDiv.id = 'ghost-combo';
                comboDiv.style.cssText =
                    'text-align: center; margin-top: 8px; padding: 8px; background: rgba(0,0,0,0.3); border-radius: 4px;';
                comboDiv.innerHTML = `
                    <div style="font-size: 0.6rem; color: #888; text-transform: uppercase; margin-bottom: 4px;">COMBO</div>
                    <div id="ghost-combo-value" style="font-size: 1.2rem; font-weight: 700; color: #ffaa00;">x1.0</div>
                `;
                gapDiv.parentNode.insertBefore(comboDiv, gapDiv.nextSibling);
            }
        }
        const comboValueEl = document.getElementById('ghost-combo-value');
        if (comboValueEl) {
            comboValueEl.textContent = 'x' + combo.toFixed(1);
        }
    }

    stopPlayback(ghostManager) {
        this.isPlaying = false;
        this.playbackIndex = 0;
        // Disable cinematic camera
        if (this.cinematicCamera) {
            this.cinematicCamera.enabled = false;
        }
    }

    // ==========================================
    // CINEMATIC REPLAY CAMERA SYSTEM
    // ==========================================

    enableCinematicCamera(scene, camera) {
        this.cinematicCamera = {
            enabled: true,
            camera: camera,
            scene: scene,
            currentMode: 'drift_chase',
            modeTimer: 0,
            modeDuration: 0,
            targetPosition: new THREE.Vector3(),
            targetLookAt: new THREE.Vector3(),
            currentPosition: new THREE.Vector3(),
            currentLookAt: new THREE.Vector3(),
            shakeIntensity: 0,
            shakeTimer: 0,
            lastDriftAngle: 0,
            modeHistory: [],
        };

        // Cinematic camera modes
        this.cinematicCamera.modes = [
            { name: 'drift_chase', weight: 40, minDuration: 3, maxDuration: 8 },
            { name: 'low_dramatic', weight: 25, minDuration: 2, maxDuration: 5 },
            { name: 'side_profile', weight: 15, minDuration: 2, maxDuration: 4 },
            { name: 'cockpit', weight: 10, minDuration: 2, maxDuration: 3 },
            { name: 'helicopter', weight: 5, minDuration: 3, maxDuration: 6 },
            { name: 'drift_inside', weight: 5, minDuration: 2, maxDuration: 4 },
        ];

        this._selectNextCinematicMode();
        return this.cinematicCamera;
    }

    _selectNextCinematicMode() {
        if (!this.cinematicCamera) {
            return;
        }

        // Weighted random selection, avoiding recent modes
        const modes = this.cinematicCamera.modes.filter(
            m => this.cinematicCamera.modeHistory.slice(-3).indexOf(m.name) === -1
        );

        if (modes.length === 0) {
            this.cinematicCamera.modeHistory = [];
            return this._selectNextCinematicMode();
        }

        const totalWeight = modes.reduce((sum, m) => sum + m.weight, 0);
        let random = Math.random() * totalWeight;

        for (const mode of modes) {
            random -= mode.weight;
            if (random <= 0) {
                this.cinematicCamera.currentMode = mode.name;
                this.cinematicCamera.modeDuration = THREE.MathUtils.randFloat(
                    mode.minDuration,
                    mode.maxDuration
                );
                this.cinematicCamera.modeTimer = 0;
                this.cinematicCamera.modeHistory.push(mode.name);
                if (this.cinematicCamera.modeHistory.length > 5) {
                    this.cinematicCamera.modeHistory.shift();
                }
                return;
            }
        }
    }

    updateCinematicCamera(delta, vehicle, ghostVehicle = null) {
        if (!this.cinematicCamera || !this.cinematicCamera.enabled) {
            return;
        }

        const cc = this.cinematicCamera;
        const targetVehicle = ghostVehicle || vehicle;
        if (!targetVehicle || !targetVehicle.position) {
            return;
        }

        cc.modeTimer += delta;

        // Switch modes periodically
        if (cc.modeTimer >= cc.modeDuration) {
            this._selectNextCinematicMode();
        }

        const driftAngle = Math.abs(targetVehicle.getDriftAngle?.() || 0);
        const speedKmh = targetVehicle.getSpeedKmh?.() || 0;
        const isDrifting = driftAngle > 0.2 && speedKmh > 20;

        // Add shake for dramatic moments
        if (isDrifting && Math.abs(driftAngle - cc.lastDriftAngle) > 0.3) {
            cc.shakeIntensity = Math.min(1.0, cc.shakeIntensity + 0.3);
            cc.shakeTimer = 0.3;
        }
        cc.lastDriftAngle = driftAngle;

        if (cc.shakeTimer > 0) {
            cc.shakeTimer -= delta;
            cc.shakeIntensity *= 0.9;
        }

        // Calculate target position based on mode
        this._updateCinematicMode(delta, targetVehicle, isDrifting, driftAngle, speedKmh);

        // Apply shake
        const shakeOffset = new THREE.Vector3(
            (Math.random() - 0.5) * cc.shakeIntensity * 0.15,
            (Math.random() - 0.5) * cc.shakeIntensity * 0.1,
            (Math.random() - 0.5) * cc.shakeIntensity * 0.15
        );

        // Smooth camera movement
        const lerpFactor = 1.0 - Math.exp(-delta * 3.0);
        cc.currentPosition.lerp(cc.targetPosition.add(shakeOffset), lerpFactor);
        cc.currentLookAt.lerp(cc.targetLookAt, lerpFactor);

        // Apply to camera
        if (cc.camera) {
            cc.camera.position.copy(cc.currentPosition);
            cc.camera.lookAt(cc.currentLookAt);
        }
    }

    _updateCinematicMode(delta, vehicle, isDrifting, driftAngle, speedKmh) {
        const cc = this.cinematicCamera;
        const pos = vehicle.position.clone();
        const vel = vehicle.velocity.clone();
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(vehicle.quaternion);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(vehicle.quaternion);
        const up = new THREE.Vector3(0, 1, 0);

        const speedFactor = THREE.MathUtils.clamp(speedKmh / 150, 0, 1);
        const driftFactor = THREE.MathUtils.clamp(driftAngle / 0.8, 0, 1);

        switch (cc.currentMode) {
            case 'drift_chase':
                // Behind and slightly above, looking at drift angle
                const chaseDist = THREE.MathUtils.lerp(8, 15, speedFactor);
                const chaseHeight = THREE.MathUtils.lerp(2, 4, speedFactor) + driftFactor * 1.5;
                const chaseSideOffset = -Math.sign(vehicle.driftAngle || 0) * driftFactor * 3;

                cc.targetPosition
                    .copy(pos)
                    .addScaledVector(forward, -chaseDist)
                    .addScaledVector(up, chaseHeight)
                    .addScaledVector(right, chaseSideOffset);

                // Look ahead of vehicle, biased toward drift direction
                const lookAheadDist = THREE.MathUtils.lerp(15, 30, speedFactor);
                const lookAhead = forward
                    .clone()
                    .multiplyScalar(lookAheadDist)
                    .add(
                        right
                            .clone()
                            .multiplyScalar(Math.sign(vehicle.driftAngle || 0) * driftFactor * 5)
                    );
                cc.targetLookAt.copy(pos).add(lookAhead).addScaledVector(up, 0.5);
                break;

            case 'low_dramatic':
                // Very low, wide angle - emphasizes speed and drift angle
                const lowDist = THREE.MathUtils.lerp(5, 10, speedFactor);
                const lowHeight = THREE.MathUtils.lerp(0.5, 1.5, speedFactor);
                const lowSideOffset = -Math.sign(vehicle.driftAngle || 0) * driftFactor * 5;

                cc.targetPosition
                    .copy(pos)
                    .addScaledVector(forward, -lowDist)
                    .addScaledVector(up, lowHeight)
                    .addScaledVector(right, lowSideOffset);

                cc.targetLookAt.copy(pos).addScaledVector(forward, 20).addScaledVector(up, 0.2);
                break;

            case 'side_profile':
                // Perpendicular to drift direction - shows full angle
                const sideDist = THREE.MathUtils.lerp(8, 12, speedFactor);
                const sideHeight = 2 + driftFactor * 2;
                const sideAngle =
                    Math.atan2(vel.x, vel.z) + (Math.PI / 2) * Math.sign(vehicle.driftAngle || 0);

                cc.targetPosition.set(
                    pos.x + Math.cos(sideAngle) * sideDist,
                    pos.y + sideHeight,
                    pos.z + Math.sin(sideAngle) * sideDist
                );
                cc.targetLookAt.copy(pos).addScaledVector(up, 0.5);
                break;

            case 'cockpit':
                // Inside car view
                const cockpitOffset = new THREE.Vector3(0, 1.1, 0.3).applyQuaternion(
                    vehicle.quaternion
                );
                cc.targetPosition.copy(pos).add(cockpitOffset);
                cc.targetLookAt
                    .copy(pos)
                    .add(forward.clone().multiplyScalar(30))
                    .addScaledVector(up, -0.2);
                break;

            case 'helicopter':
                // High overhead, slight angle
                const heliHeight = THREE.MathUtils.lerp(25, 40, speedFactor);
                const heliOffset = forward.clone().multiplyScalar(-10 * speedFactor);

                cc.targetPosition.copy(pos).add(heliOffset).addScaledVector(up, heliHeight);
                cc.targetLookAt.copy(pos).addScaledVector(up, 1);
                break;

            case 'drift_inside':
                // Inside the drift circle - looking outward
                const insideRadius = 5 + driftFactor * 3;
                const insideAngle =
                    Math.atan2(vel.x, vel.z) - (Math.PI / 2) * Math.sign(vehicle.driftAngle || 0);

                cc.targetPosition.set(
                    pos.x + Math.cos(insideAngle) * insideRadius,
                    pos.y + 2,
                    pos.z + Math.sin(insideAngle) * insideRadius
                );
                cc.targetLookAt.copy(pos);
                break;
        }

        // Initialize current position/lookAt on first frame
        if (cc.currentPosition.lengthSq() === 0) {
            cc.currentPosition.copy(cc.targetPosition);
            cc.currentLookAt.copy(cc.targetLookAt);
        }
    }

    getCinematicCamera() {
        return this.cinematicCamera;
    }

    stopPlayback(ghostManager) {
        this.isPlaying = false;
        this.playbackIndex = 0;
        // Disable cinematic camera
        if (this.cinematicCamera) {
            this.cinematicCamera.enabled = false;
        }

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

    // Get best replay for a track/car combination (highest drift score)
    getBestReplay(trackId, carId) {
        const saved = localStorage.getItem(`driftGame_replay_${trackId}_${carId}`);
        if (saved) {
            try {
                const data = JSON.parse(saved);
                if (data.v === 1 && data.f) {
                    // Convert compressed format back to full frames
                    const frames = data.f.map(f => ({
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
                    return {
                        frames,
                        sessionData: data.s,
                    };
                }
            } catch (e) {
                console.warn('Failed to load best replay:', e);
            }
        }
        return null;
    }

    // Save replay as best for track/car
    saveAsBestReplay(trackId, carId) {
        const data = this.exportReplay();
        localStorage.setItem(`driftGame_replay_${trackId}_${carId}`, data);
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
                this.sessionData = data.s || null;
                return true;
            }
        } catch (e) {
            console.warn('Failed to import replay:', e);
        }
        return false;
    }

    loadFromLocalStorage(key = 'last') {
        const saved = localStorage.getItem(`driftGame_replay_${key}`);
        if (saved) {
            return this.importReplay(saved);
        }
        return false;
    }
}
