// AI Opponents - Racing line learning, overtaking, tire strategy
import * as THREE from 'three';
import { createAIRecovery } from './AIRecovery.js';

// Racing line generator - creates optimal racing line from track cones
function generateRacingLine(track, resolution = 200) {
    const cones = track.cones || [];
    if (cones.length < 4) {
        return [];
    }

    // Separate left and right cones
    const leftCones = cones.filter(c => c.type === 'left' || c.side === 'left');
    const rightCones = cones.filter(c => c.type === 'right' || c.side === 'right');

    if (leftCones.length < 2 || rightCones.length < 2) {
        // Fallback: simple center line
        const line = [];
        for (let i = 0; i < resolution; i++) {
            const t = i / (resolution - 1);
            const idx = Math.floor(t * (cones.length - 1));
            const nextIdx = Math.min(idx + 1, cones.length - 1);
            const cone1 = cones[idx];
            const cone2 = cones[nextIdx];
            if (cone1 && cone2) {
                const pos = cone1.position
                    .clone()
                    .lerp(cone2.position, t * (cones.length - 1) - idx);
                line.push(pos);
            }
        }
        return smoothPath(line, 3);
    }

    // Create center line from cone pairs
    const centerLine = [];
    const maxLen = Math.max(leftCones.length, rightCones.length);

    for (let i = 0; i < maxLen - 1; i++) {
        const l1 = leftCones[i % leftCones.length];
        const l2 = leftCones[(i + 1) % leftCones.length];
        const r1 = rightCones[i % rightCones.length];
        const r2 = rightCones[(i + 1) % rightCones.length];

        if (!l1 || !l2 || !r1 || !r2) {
            continue;
        }

        const segments = 5;
        for (let s = 0; s < segments; s++) {
            const t = s / segments;
            const left = l1.position.clone().lerp(l2.position, t);
            const right = r1.position.clone().lerp(r2.position, t);
            const center = left.clone().lerp(right, 0.5);
            centerLine.push(center);
        }
    }

    // Optimize racing line - widen in straights, clip apexes in corners
    return optimizeRacingLine(centerLine, leftCones, rightCones);
}

function smoothPath(path, iterations = 2) {
    if (path.length < 3) {
        return path;
    }

    for (let iter = 0; iter < iterations; iter++) {
        const smoothed = [path[0]];
        for (let i = 1; i < path.length - 1; i++) {
            const prev = path[i - 1];
            const curr = path[i];
            const next = path[i + 1];
            const smoothedPos = new THREE.Vector3()
                .addScaledVector(prev, 0.25)
                .addScaledVector(curr, 0.5)
                .addScaledVector(next, 0.25);
            smoothed.push(smoothedPos);
        }
        smoothed.push(path[path.length - 1]);
        path = smoothed;
    }
    return path;
}

function optimizeRacingLine(centerLine, _leftCones, _rightCones) {
    const optimized = [];
    const cornerThreshold = 0.3; // radians

    for (let i = 1; i < centerLine.length - 1; i++) {
        const prev = centerLine[i - 1];
        const curr = centerLine[i];
        const next = centerLine[i + 1];

        // Calculate corner angle
        const v1 = curr.clone().sub(prev).normalize();
        const v2 = next.clone().sub(curr).normalize();
        const angle = Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1));

        let position = curr.clone();

        if (angle > cornerThreshold) {
            // Corner - find apex
            const cornerDir = v1.clone().add(v2).normalize();
            const isLeft = v1.cross(v2).y > 0;

            // Move toward inside of corner
            const offset = isLeft ? -3 : 3;
            position.addScaledVector(new THREE.Vector3(-cornerDir.z, 0, cornerDir.x), offset);
        } else {
            // Straight - use full width
            position = curr.clone();
        }

        optimized.push(position);
    }

    return smoothPath(optimized, 2);
}

export class AIOpponent {
    constructor(id, carSpecs, track, options = {}) {
        this.id = id;
        this.name = options.name || `AI ${id}`;
        this.carSpecs = carSpecs;
        this.track = track;
        this.battleMode = options.battleMode === true; // Drift battle mode flag

        // Physics state
        this.position = new THREE.Vector3().copy(track.startPosition);
        this.velocity = new THREE.Vector3();
        this.angularVelocity = new THREE.Vector3();
        this.quaternion = new THREE.Quaternion().copy(track.startRotation);
        this.euler = new THREE.Euler();

        // AI state
        this.throttle = 0;
        this.brake = 0;
        this.handbrake = false;
        this.steering = 0;
        this.gear = 1;
        this.engineRPM = 800;

        // Racing line
        this.racingLine = options.racingLine || generateRacingLine(track);
        this.racingLineIndex = 0;
        this.targetPoint = null;
        this.lookaheadDistance = 15;
        this.lookaheadBase = 15;

        // Driver personality
        this.aggression = THREE.MathUtils.clamp(
            options.aggression || 0.5 + Math.random() * 0.5,
            0,
            1
        );
        this.skill = THREE.MathUtils.clamp(options.skill || 0.5 + Math.random() * 0.5, 0, 1);
        this.reactionTime = 0.05 + (1 - this.skill) * 0.25;
        this.mistakeProbability = (1 - this.skill) * 0.05;
        this.consistency = 0.7 + this.skill * 0.3;

        // Adaptive difficulty
        this.targetLapTime = options.targetLapTime || 0;
        this.performanceDelta = 0;
        this.adaptationRate = 0.01;

        // State
        this.isDrifting = false;
        this.driftAngle = 0;
        this.lap = 0;
        this.lapTime = 0;
        this.bestLapTime = Infinity;
        this.sectorTimes = [0, 0, 0];
        this.currentSector = 0;
        this.finished = false;
        this.positionRank = 0;
        this.totalDistance = 0;

        // Vehicle properties
        this.mass = carSpecs.mass || 1600;
        this.wheelbase = carSpecs.wheelbase || 2.8;
        this.trackWidth = carSpecs.trackWidth || 1.6;
        this.maxSteerAngle = Math.PI / 5;
        this.maxPower = carSpecs.power || 300;
        this.maxTorque = carSpecs.torque || 500;
        this.dragCoefficient = carSpecs.dragCoefficient || 0.32;
        this.frontalArea = carSpecs.frontalArea || 2.4;
        this.drivetrain = carSpecs.drivetrain || 'rwd';
        this.redline = carSpecs.redline || 7000;
        this.maxBoost = carSpecs.maxBoost || 0;
        this.hasTurbo = carSpecs.hasTurbo || false;

        // Tire model
        this.tireGrip = carSpecs.tireGrip || 1.0;
        this.tireTemp = { fl: 80, fr: 80, rl: 80, rr: 80 };
        this.tireWear = { fl: 0, fr: 0, rl: 0, rr: 0 };
        this.brakeTemp = { fl: 0, fr: 0, rl: 0, rr: 0 };

        // Visual mesh reference
        this.mesh = null;

        // Off-track / stuck recovery (delegated to shared AIRecovery module)
        this.recovery = createAIRecovery({
            maxOffTrackDistance: 40,
            stuckSpeedThreshold: 3,
            stuckDistanceThreshold: 8,
            farOffTrackGrace: 0.8,
            stuckGrace: 2.0,
            cooldown: 3,
        });
        this.overtakeApproachAge = 0; // seconds spent in 'approaching' state

        // Overtaking state
        this.overtakeTarget = null;
        this.overtakeState = 'none'; // none, approaching, committing, completing
        this.overtakeCooldown = 0;

        // Input smoothing
        this.targetSteering = 0;
        this.targetThrottle = 0;
        this.targetBrake = 0;

        // Sector tracking
        this.sectorPoints = this.generateSectorPoints();
        this.lastSectorTime = performance.now();
    }

    generateSectorPoints() {
        if (!this.track.cones || this.track.cones.length < 3) {
            return [];
        }
        const points = [];
        const coneCount = this.track.cones.length;
        for (let s = 1; s <= 3; s++) {
            const idx = Math.floor((coneCount / 3) * s) % coneCount;
            points.push(this.track.cones[idx].position.clone());
        }
        return points;
    }

    setMesh(mesh) {
        this.mesh = mesh;
        this.mesh.position.copy(this.position);
        this.mesh.quaternion.copy(this.quaternion);
    }

    update(delta, playerVehicle, allOpponents) {
        this.updateAI(delta, playerVehicle, allOpponents);
        this.updatePhysics(delta);
        this.updateTires(delta);
        this.updateMesh(delta);
        this.updateSectorTimes(delta);
        this.recoverIfLost(delta);
        this.adaptToPlayer(delta, playerVehicle);
    }

    adaptToPlayer(delta, playerVehicle) {
        if (!playerVehicle || this.targetLapTime <= 0) {
            return;
        }

        // Adjust skill based on player performance
        const playerSpeed = playerVehicle.getSpeedKmh?.() || 0;
        const mySpeed = this.getSpeedKmh();

        if (playerSpeed > mySpeed * 1.1) {
            // Player is faster - improve slightly
            this.performanceDelta = THREE.MathUtils.clamp(
                this.performanceDelta + delta * this.adaptationRate,
                -0.2,
                0.2
            );
        } else if (playerSpeed < mySpeed * 0.9) {
            // Player is slower - reduce performance
            this.performanceDelta = THREE.MathUtils.clamp(
                this.performanceDelta - delta * this.adaptationRate,
                -0.2,
                0.2
            );
        }

        // Apply adaptation
        const adaptedSkill = THREE.MathUtils.clamp(this.skill + this.performanceDelta, 0.2, 1.0);
        this.mistakeProbability = (1 - adaptedSkill) * 0.05;
    }

    updateAI(delta, playerVehicle, allOpponents) {
        // Get target from racing line
        const targetPos = this.getRacingLineTarget();

        // Check for nearby opponents and player (overtaking/defending)
        const avoidForce = new THREE.Vector3();
        const checkDist = 15;

        const checkVehicle = v => {
            if (!v || v === this) {
                return;
            }
            const dist = this.position.distanceTo(v.position);
            if (dist < checkDist) {
                const dir = this.position.clone().sub(v.position).normalize();
                const repulsion = 1 - dist / checkDist;
                avoidForce.addScaledVector(dir, repulsion * 2 * this.aggression);
            }
        };

        if (playerVehicle) {
            checkVehicle(playerVehicle);
        }
        allOpponents.forEach(checkVehicle);

        // Overtaking logic
        this.updateOvertaking(delta, playerVehicle, allOpponents, targetPos);

        // Steer toward target
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        const toTarget = targetPos.clone().sub(this.position);
        toTarget.y = 0;
        const distToTarget = toTarget.length();
        toTarget.normalize();

        const _dot = forward.dot(toTarget);
        const cross = forward.cross(toTarget).y;

        let steerInput = cross * 2.5; // More responsive steering
        steerInput = THREE.MathUtils.clamp(steerInput, -1, 1);

        // Apply avoidance
        steerInput += avoidForce.x * 0.7;
        steerInput = THREE.MathUtils.clamp(steerInput, -1, 1);

        // Add human-like imperfections
        if (Math.random() < this.mistakeProbability * delta * 60) {
            steerInput += (Math.random() - 0.5) * 0.3;
        }

        // Smooth inputs
        this.targetSteering = steerInput;
        this.steering = THREE.MathUtils.lerp(this.steering, this.targetSteering, delta * 8);

        // Speed control with racing line curvature awareness
        const speed = this.velocity.length() * 3.6;
        const curvature = this.calculateCurvature();
        const targetSpeed = this.calculateTargetSpeed(curvature, distToTarget);

        // Adjust for overtaking
        let speedMod = 1.0;
        if (this.overtakeState === 'committing') {
            speedMod = 1.15;
        } else if (this.overtakeState === 'approaching') {
            speedMod = 1.05;
        }

        const adaptedTargetSpeed = targetSpeed * speedMod * (1 + this.performanceDelta);

        if (speed < adaptedTargetSpeed - 3) {
            this.targetThrottle = Math.min(this.targetThrottle + delta * 1.5, 1);
            this.targetBrake = 0;
        } else if (speed > adaptedTargetSpeed + 3) {
            this.targetThrottle = Math.max(this.targetThrottle - delta * 1.5, 0);
            this.targetBrake = Math.min(this.targetBrake + delta * 2, 0.8);
        } else {
            this.targetThrottle = 0.35 + curvature * 0.3;
            this.targetBrake = 0;
        }

        // Smooth throttle/brake
        this.throttle = THREE.MathUtils.lerp(this.throttle, this.targetThrottle, delta * 6);
        this.brake = THREE.MathUtils.lerp(this.brake, this.targetBrake, delta * 8);

        // Traction control - reduce throttle if slipping
        const rearSlip = this.estimateRearSlip();
        if (rearSlip > 0.3 && this.throttle > 0.5) {
            this.throttle *= 0.9;
        }

        // Drift initiation for RWD cars in corners - enhanced for drift battles
        const wantsToDrift = this.shouldInitiateDrift(curvature, speed);

        // Check if we're in a drift battle mode and should drift more aggressively
        const inDriftBattle = this.battleMode === true;
        const driftAggression = inDriftBattle ? this.aggression * 1.5 : this.aggression;

        if (wantsToDrift) {
            this.handbrake = true;

            // AI drift control - counter-steer to maintain angle
            if (this.isDrifting && Math.abs(cross) > 0.2) {
                // Counter-steer to hold the drift
                const counterSteer = -cross * 1.2 * driftAggression;
                this.targetSteering = THREE.MathUtils.clamp(this.steering + counterSteer, -1, 1);
            }

            // Throttle modulation during drift - feather to maintain angle
            if (this.isDrifting && this.throttle > 0.3) {
                const targetSlip = 0.4 + driftAggression * 0.2;
                const currentSlip = this.estimateRearSlip();
                if (currentSlip > targetSlip) {
                    this.throttle *= 0.95; // Lift slightly
                } else if (currentSlip < targetSlip * 0.7) {
                    this.throttle = Math.min(this.throttle * 1.02, 0.9); // Add throttle
                }
            }
        } else {
            this.handbrake = false;
        }

        // Gear shifting with turbo management
        this.updateGearShifting();

        // Drift detection
        this.driftAngle = Math.abs(cross) * 30;
        this.isDrifting = Math.abs(cross) > 0.15 && speed > 25;

        // Overtake cooldown
        if (this.overtakeCooldown > 0) {
            this.overtakeCooldown -= delta;
        }
    }

    calculateCurvature() {
        if (this.racingLine.length < 3) {
            return 0;
        }
        const idx = this.racingLineIndex;
        const nextIdx = Math.min(idx + 10, this.racingLine.length - 1);
        const prevIdx = Math.max(idx - 5, 0);

        const v1 = this.racingLine[nextIdx].clone().sub(this.racingLine[idx]).normalize();
        const v2 = this.racingLine[idx].clone().sub(this.racingLine[prevIdx]).normalize();
        const angle = Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1));

        return Math.min(1, angle / 0.5);
    }

    calculateTargetSpeed(curvature, _distToTarget) {
        // Base speed from curvature
        let speed = THREE.MathUtils.lerp(180, 50, curvature);

        // Slow down for tight hairpins
        if (curvature > 0.7) {
            speed = 40;
        } else if (curvature > 0.5) {
            speed = 60;
        } else if (curvature > 0.3) {
            speed = 90;
        } else if (curvature > 0.15) {
            speed = 120;
        }

        // Adjust for skill
        speed *= 0.85 + this.skill * 0.3;

        // Adjust for tire temp (optimal ~90C)
        const avgTemp =
            (this.tireTemp.fl + this.tireTemp.fr + this.tireTemp.rl + this.tireTemp.rr) / 4;
        const tempFactor = 1 - (Math.abs(avgTemp - 90) / 100) * 0.2;
        speed *= THREE.MathUtils.clamp(tempFactor, 0.8, 1.1);

        // Adjust for tire wear
        const avgWear =
            (this.tireWear.fl + this.tireWear.fr + this.tireWear.rl + this.tireWear.rr) / 4;
        speed *= 1 - avgWear * 0.3;

        return speed;
    }

    shouldInitiateDrift(curvature, speed) {
        if (this.drivetrain !== 'rwd') {
            return false;
        }
        if (speed < 40) {
            return false;
        }
        if (curvature < 0.2) {
            return false;
        }
        if (this.handbrake) {
            return false;
        }

        // Higher skill = more controlled drifting, lower aggression = more natural drifts
        const driftThreshold = 0.1 + (1 - this.skill) * 0.12 + this.aggression * 0.15;

        // In drift battle mode, be more aggressive
        const battleModifier = this.battleMode ? 0.3 : 0;

        return Math.random() < driftThreshold + battleModifier;
    }

    updateOvertaking(delta, playerVehicle, allOpponents, targetPos) {
        if (this.overtakeCooldown > 0) {
            this.overtakeCooldown -= delta;
            return;
        }

        // Check for overtaking opportunities - more responsive for gameplay
        const mySpeed = this.getSpeedKmh();
        const checkDist = 20;

        const checkOvertake = v => {
            if (!v || v === this) {
                return;
            }
            const dist = this.position.distanceTo(v.position);
            if (dist < checkDist) {
                const theirSpeed = v.getSpeedKmh?.() || v.velocity.length() * 3.6;
                const toTarget = v.position.clone().sub(this.position).normalize();
                const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
                const dot = forward.dot(toTarget);

                // Overtake if they're slower and we can pass
                // In drift battle, overtake more aggressively
                const shouldOvertake = dot > 0.25 && theirSpeed < mySpeed * 0.9;
                const aggressionCheck = this.battleMode || this.aggression > 0.3;
                const randomCheck = Math.random() < (this.battleMode ? 0.05 : 0.02);

                if (shouldOvertake && aggressionCheck && randomCheck) {
                    this.overtakeTarget = v;
                    this.overtakeState = 'approaching';
                }
            }
        };

        if (playerVehicle) {
            checkOvertake(playerVehicle);
        }
        allOpponents.forEach(checkOvertake);

        // State machine for overtaking - improved timing
        if (this.overtakeTarget && this.overtakeState !== 'none') {
            const dist = this.position.distanceTo(this.overtakeTarget.position);
            const toTarget = this.overtakeTarget.position.clone().sub(this.position).normalize();
            const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
            const dot = forward.dot(toTarget);

            if (this.overtakeState === 'approaching' && dist < 12 && dot > 0.4) {
                this.overtakeState = 'committing';
            } else if (this.overtakeState === 'committing') {
                // Move to side - more natural overtaking line
                const side = dist < 8 ? 1 : this.aggression > 0.6 ? 1 : -1;
                const perp = new THREE.Vector3(-forward.z, 0, forward.x).multiplyScalar(side * 3.5);
                targetPos.add(perp);

                if (dist > 18 || dot < -0.2) {
                    this.overtakeState = 'completing';
                }
            } else if (this.overtakeState === 'completing') {
                this.overtakeState = 'none';
                this.overtakeTarget = null;
                this.overtakeCooldown = 3 + Math.random() * 3;
            }
        }
    }

    estimateRearSlip() {
        // Simplified rear slip estimation
        const speed = this.velocity.length();
        if (speed < 5) {
            return 0;
        }
        const latAccel = Math.abs(this.steering) * speed * 0.1;
        return Math.min(1, latAccel / (this.tireGrip * 20));
    }

    updateGearShifting() {
        // RPM calculation based on speed and gear - use car specs
        const speed = this.velocity.length() * 3.6;
        const gearRatios = this.carSpecs.gearRatios || [3.5, 2.2, 1.5, 1.1, 0.9, 0.75];
        const finalDrive = this.carSpecs.finalDrive || 3.5;
        const wheelRadius = 0.33; // Standard tire radius

        const gearRatio = gearRatios[Math.max(0, this.gear - 1)];
        this.engineRPM =
            (((speed / 3.6) * gearRatio * finalDrive) / (wheelRadius * 2 * Math.PI)) * 60;

        // Shift logic
        const shiftUpRPM = this.redline * 0.92;
        const shiftDownRPM = this.redline * 0.45;

        if (this.engineRPM > shiftUpRPM && this.gear < gearRatios.length) {
            this.gear++;
        } else if (this.engineRPM < shiftDownRPM && this.gear > 1) {
            this.gear--;
        }

        // Turbo spool simulation
        if (this.hasTurbo) {
            const _targetBoost = this.throttle * this.maxBoost;
            // Simplified - would need actual turbo physics
        }
    }

    updatePhysics(delta) {
        // More realistic physics simulation
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.quaternion);
        const speed = this.velocity.length();

        // Engine force with torque curve
        const rpmRatio = this.engineRPM / this.redline;
        const torqueCurve = Math.sin(rpmRatio * Math.PI * 0.8) * 0.8 + rpmRatio * 0.2;
        const engineForce = this.throttle * this.maxTorque * torqueCurve * this.gear * 4;
        this.velocity.addScaledVector(forward, (engineForce * delta) / this.mass);

        // Brake force
        if (this.brake > 0) {
            const brakeForce = this.brake * 15000;
            const brakeDir = this.velocity.clone().normalize().negate();
            this.velocity.addScaledVector(brakeDir, (brakeForce * delta) / this.mass);
        }

        // Convert normalized steering (-1 to 1) to radians once per frame
        const maxSteerRad = this.maxSteerAngle || Math.PI / 5;
        const steerRad = this.steering * maxSteerRad;

        // Handbrake - lock rear wheels
        if (this.handbrake && this.drivetrain === 'rwd') {
            const handbrakeForce = 8000;
            const brakeDir = this.velocity.clone().normalize().negate();
            this.velocity.addScaledVector(brakeDir, ((handbrakeForce * delta) / this.mass) * 0.5);
            // Induce rotation - convert normalized steering to radians
            this.angularVelocity.y += steerRad * 3 * delta;
        }

        // Drag
        const dragForce = 0.5 * 1.225 * this.dragCoefficient * this.frontalArea * speed * speed;
        this.velocity.addScaledVector(forward, (-dragForce * delta) / this.mass);

        // Rolling resistance
        const rollingResistance = this.mass * 9.81 * 0.015;
        this.velocity.addScaledVector(forward, (-rollingResistance * delta) / this.mass);

        // Lateral forces (cornering) - use radians for steering
        const lateralForce = steerRad * speed * this.tireGrip * 100 * (1 - this.tireWear.rl * 0.5);
        this.velocity.addScaledVector(right, (-lateralForce * delta) / this.mass);

        // Steering rotation - convert normalized steering (-1 to 1) to radians
        const turnRate = steerRad * 0.8 * (speed / 50 + 0.3);
        this.quaternion.multiply(
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turnRate * delta)
        );

        // Angular velocity damping
        this.angularVelocity.multiplyScalar(0.95);

        // Apply angular velocity
        if (Math.abs(this.angularVelocity.y) > 0.001) {
            this.quaternion.multiply(
                new THREE.Quaternion().setFromAxisAngle(
                    new THREE.Vector3(0, 1, 0),
                    this.angularVelocity.y * delta
                )
            );
        }

        this.quaternion.normalize();

        // Update position
        this.position.addScaledVector(this.velocity, delta);
        this.position.y = 0.5;

        // Track distance
        this.totalDistance += this.velocity.length() * delta;
        this.lapTime += delta * 1000;
    }

    updateTires(delta) {
        const speed = this.velocity.length() * 3.6;
        const loadFactor = Math.min(1, speed / 200);

        // Tire temperature model
        Object.keys(this.tireTemp).forEach(key => {
            // Heat from slip and braking
            const slipHeat = this.isDrifting ? 15 : 3;
            const brakeHeat = this.brake * 10;
            const cooling = (this.tireTemp[key] - 20) * 0.02;

            this.tireTemp[key] += (slipHeat + brakeHeat - cooling) * delta;
            this.tireTemp[key] = THREE.MathUtils.clamp(this.tireTemp[key], 20, 140);
        });

        // Tire wear
        const wearRate = (this.isDrifting ? 0.0002 : 0.00005) * loadFactor;
        Object.keys(this.tireWear).forEach(key => {
            this.tireWear[key] += wearRate * delta;
            this.tireWear[key] = Math.min(1, this.tireWear[key]);
        });

        // Brake temperature
        Object.keys(this.brakeTemp).forEach(key => {
            const heat = this.brake * 50;
            const cooling = this.brakeTemp[key] * 0.05;
            this.brakeTemp[key] += (heat - cooling) * delta;
            this.brakeTemp[key] = Math.max(0, this.brakeTemp[key]);
        });
    }

    updateSectorTimes(_delta) {
        if (this.sectorPoints.length === 0) {
            return;
        }

        const currentPoint = this.sectorPoints[this.currentSector];
        if (currentPoint && this.position.distanceTo(currentPoint) < 10) {
            const now = performance.now();
            this.sectorTimes[this.currentSector] = now - this.lastSectorTime;
            this.lastSectorTime = now;
            this.currentSector = (this.currentSector + 1) % 3;

            if (this.currentSector === 0) {
                // Completed lap
                this.lap++;
                if (this.lapTime < this.bestLapTime) {
                    this.bestLapTime = this.lapTime;
                }
                this.lapTime = 0;
            }
        }
    }

    // Self-rescue: recover if the AI wanders far off the racing line or gets stuck
    recoverIfLost(delta) {
        const result = this.recovery.update(
            delta,
            this.position,
            this.velocity,
            this.racingLine,
            this.racingLineIndex
        );
        if (result) {
            this.position.copy(result.position);
            this.quaternion.copy(result.quaternion);
            this.velocity.copy(result.velocity);
            this.angularVelocity.copy(result.angularVelocity);
            this.overtakeState = 'none';
            this.overtakeTarget = null;
        }
    }

    getRacingLineTarget() {
        if (!this.racingLine || this.racingLine.length === 0) {
            return this.position.clone().add(new THREE.Vector3(0, 0, 20));
        }

        // Find closest point ahead on racing line
        let bestIndex = this.racingLineIndex;
        let bestDist = Infinity;

        const searchRange = Math.min(40, this.racingLine.length - this.racingLineIndex);
        for (let i = this.racingLineIndex; i < this.racingLineIndex + searchRange; i++) {
            const idx = i % this.racingLine.length;
            const dist = this.position.distanceTo(this.racingLine[idx]);
            if (dist < bestDist) {
                bestDist = dist;
                bestIndex = idx;
            }
        }

        this.racingLineIndex = bestIndex;

        // Dynamic lookahead based on speed
        const speed = this.getSpeedKmh();
        this.lookaheadDistance = this.lookaheadBase + speed * 0.1;

        // Look ahead
        const targetIndex =
            (this.racingLineIndex + Math.floor(this.lookaheadDistance / 4)) %
            this.racingLine.length;
        return this.racingLine[targetIndex].clone();
    }

    updateMesh(delta = 1 / 60) {
        if (this.mesh) {
            // Smooth position/rotation interpolation
            this.mesh.position.lerp(this.position, delta * 15);
            this.mesh.quaternion.slerp(this.quaternion, delta * 15);

            // Animate wheels
            const wheels = this.mesh.userData?.wheels;
            if (wheels) {
                const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
                wheelKeys.forEach((key, i) => {
                    if (wheels[i] && wheels[i].rotation) {
                        wheels[i].rotation.x += this.velocity.length() * delta * 0.4;
                        wheels[i].rotation.z = this.steering * 0.4;
                    }
                });
            }

            // Brake glow
            if (this.mesh.userData?.wheels) {
                this.mesh.userData.wheels.forEach((wheel, i) => {
                    const glow = wheel.getObjectByName('brakeGlow');
                    if (glow && glow.material) {
                        const brakeHeat = this.brakeTemp[Object.keys(this.brakeTemp)[i]] || 0;
                        const glowIntensity = Math.min(1.0, brakeHeat / 800);
                        glow.material.opacity = glowIntensity * 0.7;
                        glow.material.color.setHSL(
                            0.6 - glowIntensity * 0.4,
                            1.0,
                            0.5 + glowIntensity * 0.5
                        );
                    }
                });
            }
        }
    }

    getSpeedKmh() {
        return this.velocity.length() * 3.6;
    }

    getPosition() {
        return this.position.clone();
    }

    getState() {
        return {
            position: this.position.clone(),
            velocity: this.velocity.clone(),
            quaternion: this.quaternion.clone(),
            speed: this.getSpeedKmh(),
            gear: this.gear,
            rpm: this.engineRPM,
            throttle: this.throttle,
            brake: this.brake,
            handbrake: this.handbrake,
            steering: this.steering,
            lap: this.lap,
            lapTime: this.lapTime,
            bestLapTime: this.bestLapTime,
            sectorTimes: [...this.sectorTimes],
            tireTemp: { ...this.tireTemp },
            tireWear: { ...this.tireWear },
            isDrifting: this.isDrifting,
            driftAngle: this.driftAngle,
            positionRank: this.positionRank,
        };
    }
}

export class AIManager {
    constructor(track, options = {}) {
        this.track = track;
        this.opponents = [];
        this.options = {
            opponentCount: options.opponentCount || 6,
            adaptiveDifficulty: options.adaptiveDifficulty !== false,
            targetLapTime: options.targetLapTime || 0,
            ...options,
        };
    }

    spawnOpponents(carSpecs, _mode = 'race') {
        this.opponents = [];
        const startPos = this.track.startPosition;
        const startRot = this.track.startRotation;
        const racingLine = generateRacingLine(this.track);

        // Calculate target lap time for adaptive difficulty
        const baseLapTime = this.estimateBaseLapTime(carSpecs, racingLine);

        for (let i = 0; i < this.options.opponentCount; i++) {
            const offset = new THREE.Vector3((Math.random() - 0.5) * 6, 0, -(i + 1) * 8);

            // Vary personalities
            const personalities = [
                { name: 'The Rookie', aggression: 0.3, skill: 0.4 },
                { name: 'The Racer', aggression: 0.5, skill: 0.6 },
                { name: 'The Drifter', aggression: 0.7, skill: 0.7 },
                { name: 'The Pro', aggression: 0.6, skill: 0.85 },
                { name: 'The Veteran', aggression: 0.4, skill: 0.9 },
                { name: 'The Alien', aggression: 0.8, skill: 0.95 },
            ];

            const personality = personalities[i % personalities.length];

            const opponent = new AIOpponent(i + 1, carSpecs, this.track, {
                name: personality.name,
                aggression: personality.aggression,
                skill: personality.skill,
                racingLine: racingLine,
                targetLapTime: baseLapTime * (1.2 - personality.skill * 0.3),
                battleMode: this.options.battleMode === true,
            });

            opponent.position.copy(startPos).add(offset);
            opponent.quaternion.copy(startRot);

            this.opponents.push(opponent);
        }

        return this.opponents;
    }

    estimateBaseLapTime(carSpecs, racingLine) {
        // Rough estimation based on track length and car performance
        let trackLength = 0;
        for (let i = 1; i < racingLine.length; i++) {
            trackLength += racingLine[i].distanceTo(racingLine[i - 1]);
        }
        const avgSpeed = (carSpecs.power / carSpecs.mass) * 150; // rough estimate
        return (trackLength / avgSpeed) * 3.6 * 1000; // ms
    }

    update(delta, playerVehicle) {
        this.opponents.forEach(opp => opp.update(delta, playerVehicle, this.opponents));

        // Update position rankings
        this.updateRankings(playerVehicle);
    }

    updateRankings(playerVehicle) {
        const allVehicles = [{ vehicle: playerVehicle, id: 'player' }];
        this.opponents.forEach((opp, i) => {
            allVehicles.push({ vehicle: opp, id: `ai-${i}` });
        });

        // Sort by lap progress (lap * trackLength + distance)
        const trackLength = this.track.racingLine?.length * 10 || 1000;
        allVehicles.sort((a, b) => {
            const progA = a.vehicle.lap * trackLength + a.vehicle.totalDistance;
            const progB = b.vehicle.lap * trackLength + b.vehicle.totalDistance;
            return progB - progA;
        });

        allVehicles.forEach((v, i) => {
            if (v.vehicle.positionRank !== undefined) {
                v.vehicle.positionRank = i + 1;
            }
        });
    }

    getOpponents() {
        return this.opponents;
    }

    setMeshes(meshes) {
        this.opponents.forEach((opp, i) => {
            if (meshes[i]) {
                opp.setMesh(meshes[i]);
            }
        });
    }

    setTrack(track) {
        this.track = track;
        const newRacingLine = generateRacingLine(track);
        this.opponents.forEach(opp => {
            opp.track = track;
            opp.racingLine = newRacingLine;
            opp.racingLineIndex = 0;
        });
    }

    getLeaderboard() {
        return this.opponents
            .map((opp, i) => ({
                id: `ai-${i}`,
                name: opp.name,
                position: opp.positionRank,
                lap: opp.lap,
                lapTime: opp.lapTime,
                bestLapTime: opp.bestLapTime,
                speed: opp.getSpeedKmh(),
            }))
            .sort((a, b) => a.position - b.position);
    }
}
