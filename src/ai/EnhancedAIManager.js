// Enhanced AI System - Drift Battle AI, Adaptive Difficulty, Tire Strategy
import * as THREE from 'three';
import { createAIRecovery } from './AIRecovery.js';

export const AI_PERSONALITIES = {
    // Drift battle specialists
    drift_king: {
        name: 'Drift King',
        aggression: 0.9,
        skill: 0.95,
        reactionTime: 0.05,
        driftStyle: 'aggressive', // aggressive, smooth, chicanery
        tandemPreference: 'lead', // lead, chase, either
        consistency: 0.9,
        riskTolerance: 0.9,
        description: 'Master of tandem drifting, initiates early, high angle',
    },
    chaser: {
        name: 'The Chaser',
        aggression: 0.7,
        skill: 0.85,
        reactionTime: 0.08,
        driftStyle: 'smooth',
        tandemPreference: 'chase',
        consistency: 0.95,
        riskTolerance: 0.5,
        description: 'Excels at chase runs, mirrors lead driver perfectly',
    },
    gate_keeper: {
        name: 'Gate Keeper',
        aggression: 0.5,
        skill: 0.9,
        reactionTime: 0.1,
        driftStyle: 'technical',
        tandemPreference: 'lead',
        consistency: 0.98,
        riskTolerance: 0.3,
        description: 'Precision driver, hits every clipping point, conservative',
    },
    wild_card: {
        name: 'Wild Card',
        aggression: 0.95,
        skill: 0.75,
        reactionTime: 0.03,
        driftStyle: 'chicanery',
        tandemPreference: 'either',
        consistency: 0.6,
        riskTolerance: 1.0,
        description: 'Unpredictable, high risk high reward, spectacular crashes',
    },
    technician: {
        name: 'The Technician',
        aggression: 0.4,
        skill: 0.92,
        reactionTime: 0.12,
        driftStyle: 'smooth',
        tandemPreference: 'either',
        consistency: 0.99,
        riskTolerance: 0.2,
        description: 'Maximum consistency, perfect lines, minimal angle',
    },
    // Racing AI
    racer_balanced: {
        name: 'Balanced Racer',
        aggression: 0.6,
        skill: 0.75,
        reactionTime: 0.1,
        driftStyle: 'minimal',
        tandemPreference: 'none',
        consistency: 0.85,
        riskTolerance: 0.5,
        overtakeAggression: 0.7,
        defendAggression: 0.6,
        tireManagement: 0.8,
        fuelSaving: 0.5,
    },
    racer_aggressive: {
        name: 'Aggressive Racer',
        aggression: 0.85,
        skill: 0.8,
        reactionTime: 0.07,
        driftStyle: 'minimal',
        tandemPreference: 'none',
        consistency: 0.75,
        riskTolerance: 0.8,
        overtakeAggression: 0.95,
        defendAggression: 0.8,
        tireManagement: 0.5,
        fuelSaving: 0.3,
    },
    racer_defensive: {
        name: 'Defensive Racer',
        aggression: 0.4,
        skill: 0.8,
        reactionTime: 0.15,
        driftStyle: 'minimal',
        tandemPreference: 'none',
        consistency: 0.9,
        riskTolerance: 0.3,
        overtakeAggression: 0.4,
        defendAggression: 0.9,
        tireManagement: 0.9,
        fuelSaving: 0.8,
    },
    rookie: {
        name: 'Rookie',
        aggression: 0.3,
        skill: 0.4,
        reactionTime: 0.3,
        driftStyle: 'minimal',
        tandemPreference: 'none',
        consistency: 0.5,
        riskTolerance: 0.2,
        overtakeAggression: 0.2,
        defendAggression: 0.3,
        tireManagement: 0.3,
        fuelSaving: 0.2,
    },
};

export class EnhancedAIOpponent {
    constructor(id, carSpecs, track, personality = 'racer_balanced', options = {}) {
        this.id = id;
        this.personalityKey = personality;
        this.personality = { ...AI_PERSONALITIES[personality], ...options.personalityOverrides };
        this.name = options.name || this.personality.name;
        this.carSpecs = carSpecs;
        this.track = track;

        // Physics state
        this.position = new THREE.Vector3().copy(track.startPosition);
        this.velocity = new THREE.Vector3();
        this.angularVelocity = new THREE.Vector3();
        this.quaternion = new THREE.Quaternion().copy(track.startRotation);
        this.euler = new THREE.Euler();

        // Control inputs
        this.throttle = 0;
        this.brake = 0;
        this.handbrake = false;
        this.clutch = 0;
        this.steering = 0;
        this.gear = 1;
        this.engineRPM = 800;

        // Racing line with multiple variants
        this.racingLines = {
            optimal: options.racingLine || [],
            wet: options.wetRacingLine || [],
            drift: options.driftRacingLine || [],
            defensive: options.defensiveRacingLine || [],
            overtaking: options.overtakingRacingLine || [],
        };
        this.currentLineKey = 'optimal';
        this.racingLineIndex = 0;
        this.lookaheadDistance = 15;
        this.lookaheadBase = 15;

        // Driver state
        this.lap = 0;
        this.lapTime = 0;
        this.lapStartTime = 0;
        this.sectorTimes = [0, 0, 0];
        this.sectorStartTime = 0;
        this.bestLapTime = Infinity;
        this.finished = false;
        this.positionRank = 0;
        this.gapAhead = 0;
        this.gapBehind = 0;

        // Drift battle state
        this.driftBattleMode = false;
        this.driftRole = 'lead'; // 'lead', 'chase', 'solo'
        this.tandemPartner = null;
        this.proximityScore = 0;
        this.angleScore = 0;
        this.lineScore = 0;
        this.driftInitiated = false;
        this.clippingPoints = [];
        this.currentClippingPoint = 0;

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
        this.gearRatios = carSpecs.gearRatios || [3.5, 2.2, 1.5, 1.1, 0.8, 0.65];
        this.finalDrive = carSpecs.finalDrive || 3.7;
        this.redline = carSpecs.redline || 7000;
        this.idleRPM = carSpecs.idleRPM || 800;

        // Tire strategy
        this.tireCompound = 'medium';
        this.tireWear = { fl: 0, fr: 0, rl: 0, rr: 0 };
        this.tireTemp = { fl: 80, fr: 80, rl: 80, rr: 80 };
        this.fuelLevel = 100;
        this.fuelPerLap = 3; // %
        this.pitStopPlanned = false;
        this.pitLap = -1;

        // Adaptive difficulty
        this.performanceModifier = 1.0;
        this.targetGap = 2.0; // seconds
        this.adaptationRate = 0.02;

        // Learning
        this.cornerKnowledge = new Map(); // cornerIndex -> { bestSpeed, bestLine, mistakes }
        this.trackExperience = 0;

        // Visual mesh reference
        this.mesh = null;
        this.ghostMesh = null; // For replay/ghost mode

        // Off-track / stuck recovery (delegated to shared AIRecovery module)
        this.recovery = createAIRecovery({
            maxOffTrackDistance: 40,
            stuckSpeedThreshold: 3,
            stuckDistanceThreshold: 8,
            farOffTrackGrace: 0.8,
            stuckGrace: 2.0,
            cooldown: 3,
        });
        this.offTrackTime = 0;

        // Telemetry for analysis
        this.telemetry = [];
        this.maxTelemetryFrames = 3600; // 1 minute at 60Hz
    }

    // Backward-compatible getters/setters for recovery state
    get recoveryCooldown() {
        return this.recovery.recoveryCooldown;
    }
    set recoveryCooldown(value) {
        this.recovery.recoveryCooldown = value;
    }
    get offTrackTime() {
        return this.recovery.offTrackTime;
    }
    set offTrackTime(value) {
        this.recovery.offTrackTime = value;
    }

    setMesh(mesh) {
        this.mesh = mesh;
        this.mesh.position.copy(this.position);
        this.mesh.quaternion.copy(this.quaternion);
    }

    setGhostMesh(mesh) {
        this.ghostMesh = mesh;
    }

    update(delta, playerVehicle, allOpponents, gameMode = 'race') {
        this.updateAI(delta, playerVehicle, allOpponents, gameMode);
        this.updatePhysics(delta);
        this.updateMesh(delta);
        this.recordTelemetry(delta);
    }

    updateAI(delta, playerVehicle, allOpponents, gameMode) {
        // Select racing line based on conditions
        this.selectRacingLine(gameMode);

        // Get target from racing line
        let targetPos = this.getRacingLineTarget();

        // Drift battle logic
        if (gameMode === 'drift_battle' && this.driftBattleMode) {
            targetPos = this.updateDriftBattle(delta, playerVehicle, allOpponents, targetPos);
        }

        // Race logic: overtaking, defending, gap management
        if (gameMode === 'race' || gameMode === 'endurance') {
            targetPos = this.updateRaceCraft(delta, playerVehicle, allOpponents, targetPos);
        }

        // Apply adaptive difficulty
        this.applyAdaptiveDifficulty(delta, playerVehicle);

        // Steer toward target
        const steerInput = this.calculateSteering(targetPos, delta);
        this.steering = this.applySteeringSmoothing(steerInput, delta);

        // Speed control with trail braking
        this.calculateSpeedControl(delta, targetPos);

        // Drift initiation (for drift modes and RWD cars in corners)
        this.calculateDriftInitiation(delta);

        // Gear shifting with rev matching
        this.calculateGearShift(delta);

        // Tire/fuel management
        this.manageTiresAndFuel(delta);

        // Update drift detection
        this.updateDriftState();

        // Self-rescue: recover if the AI wanders far off the racing line or gets stuck
        this.recoverIfLost(delta);
    }

    selectRacingLine(gameMode) {
        const track = this.track;
        const wetness = track.weather?.getWetness?.() || 0;

        if (gameMode === 'drift_battle' || gameMode === 'gymkhana') {
            this.currentLineKey = 'drift';
        } else if (wetness > 0.5) {
            this.currentLineKey = 'wet';
        } else if (this.positionRank > 1 && this.gapAhead < 1.0) {
            this.currentLineKey = 'overtaking';
        } else if (this.gapBehind < 1.0 && this.positionRank > 1) {
            this.currentLineKey = 'defensive';
        } else {
            this.currentLineKey = 'optimal';
        }
    }

    getRacingLineTarget() {
        const line = this.racingLines[this.currentLineKey] || this.racingLines.optimal;
        if (!line || line.length === 0) {
            return this.position.clone().add(new THREE.Vector3(0, 0, 20));
        }

        // Find closest point ahead
        let bestIndex = this.racingLineIndex;
        let bestDist = Infinity;
        const searchRange = Math.min(50, line.length - this.racingLineIndex);

        for (let i = 0; i < searchRange; i++) {
            const idx = (this.racingLineIndex + i) % line.length;
            const dist = this.position.distanceTo(line[idx]);
            if (dist < bestDist) {
                bestDist = dist;
                bestIndex = idx;
            }
        }

        this.racingLineIndex = bestIndex;

        // Dynamic lookahead based on speed
        const speed = this.velocity.length();
        const speedFactor = THREE.MathUtils.clamp(speed / 30, 0.5, 2.5);
        const lookahead = this.lookaheadBase * speedFactor * (this.personality.skill * 0.5 + 0.5);

        const targetIndex = (bestIndex + Math.floor(lookahead / 5)) % line.length;
        // Guard against an index that can fall out of range when speed or
        // skill is not finite (e.g. a bad frame upstream), which previously
        // threw and froze the whole race loop.
        const target = line[targetIndex] || line[bestIndex] || line[0];
        if (!target) {
            return this.position.clone().add(new THREE.Vector3(0, 0, 20));
        }
        return target.clone();
    }

    updateDriftBattle(delta, playerVehicle, allOpponents, targetPos) {
        // Find tandem partner
        if (!this.tandemPartner) {
            this.findTandemPartner(playerVehicle, allOpponents);
        }

        if (this.tandemPartner) {
            const partner = this.tandemPartner;
            const distToPartner = this.position.distanceTo(partner.position);
            const speedDiff = this.getSpeedKmh() - partner.getSpeedKmh();

            if (this.driftRole === 'chase') {
                // Chase: stay close, match angle, don't hit
                const targetDist = 3.0 + speedDiff * 0.05; // 3-5m depending on speed diff
                const distError = distToPartner - targetDist;

                // Proportional control for distance
                const speedAdjust = distError * 0.5;
                this.throttle = THREE.MathUtils.clamp(this.throttle + speedAdjust * delta, 0, 1);

                // Angle matching
                const angleDiff = this.driftAngle - partner.driftAngle;
                this.angleScore = Math.max(0, 100 - Math.abs(angleDiff) * 5);

                // Line score - stay on racing line
                const lineDist = this.getDistanceToRacingLine();
                this.lineScore = Math.max(0, 100 - lineDist * 20);
            } else if (this.driftRole === 'lead') {
                // Lead: consistent line, good angle, don't brake check
                this.proximityScore = 100; // Lead doesn't get proximity scored
                this.angleScore = Math.max(0, 100 - Math.abs(this.driftAngle - 45) * 2); // Target ~45 deg
                this.lineScore = Math.max(0, 100 - this.getDistanceToRacingLine() * 20);

                // Slightly vary line to make it interesting
                if (Math.random() < 0.001) {
                    this.addLineVariation();
                }
            }
        }

        return targetPos;
    }

    findTandemPartner(playerVehicle, allOpponents) {
        // In drift battle, pair with player or another AI
        if (playerVehicle && this.driftRole === 'chase') {
            this.tandemPartner = {
                position: playerVehicle.position,
                velocity: playerVehicle.velocity,
                quaternion: playerVehicle.quaternion,
                driftAngle: Math.abs(playerVehicle.getDriftAngle?.() || 0),
                getSpeedKmh: () => playerVehicle.getSpeedKmh?.() || 0,
            };
        } else {
            // Pair with closest AI
            let closest = null;
            let minDist = Infinity;
            allOpponents.forEach(opp => {
                if (opp !== this) {
                    const dist = this.position.distanceTo(opp.position);
                    if (dist < minDist) {
                        minDist = dist;
                        closest = opp;
                    }
                }
            });
            if (closest) {
                this.tandemPartner = closest;
            }
        }
    }

    updateRaceCraft(delta, playerVehicle, allOpponents, targetPos) {
        // Overtaking logic
        if (this.gapAhead < 3.0 && this.gapAhead > 0.5) {
            const targetAhead = this.getVehicleAhead(allOpponents, playerVehicle);
            if (targetAhead && this.canOvertake(targetAhead)) {
                return this.calculateOvertakeLine(targetAhead, targetPos);
            }
        }

        // Defending logic
        if (this.gapBehind < 2.0 && this.positionRank > 1) {
            return this.calculateDefensiveLine(targetPos);
        }

        // DRS/slipstream effect
        if (this.gapAhead < 2.0 && this.gapAhead > 0.5) {
            this.applySlipstream(targetPos);
        }

        return targetPos;
    }

    getVehicleAhead(allOpponents, playerVehicle) {
        let closest = null;
        let minGap = Infinity;

        if (playerVehicle) {
            const gap = this.position.distanceTo(playerVehicle.position);
            if (gap < minGap && this.isAhead(playerVehicle)) {
                minGap = gap;
                closest = { ...playerVehicle, isPlayer: true };
            }
        }

        allOpponents.forEach(opp => {
            if (opp !== this) {
                const gap = this.position.distanceTo(opp.position);
                if (gap < minGap && this.isAhead(opp)) {
                    minGap = gap;
                    closest = opp;
                }
            }
        });

        this.gapAhead = minGap;
        return closest;
    }

    isAhead(vehicle) {
        if (!vehicle.position || !this.position || !this.quaternion) {
            return false;
        }

        const toVehicle = vehicle.position.clone().sub(this.position);
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        return forward.dot(toVehicle.normalize()) > 0;
    }

    canOvertake(target) {
        const skillCheck = this.personality.overtakeAggression * this.personality.skill;
        const targetDefense = target.personality?.defendAggression || 0.5;
        return skillCheck > targetDefense * 0.8 && Math.random() < skillCheck;
    }

    calculateOvertakeLine(target, baseTarget) {
        // Move to side for overtake
        const _forward = new THREE.Vector3(0, 0, 1).applyQuaternion(target.quaternion);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(target.quaternion);
        const side = this.position.x > target.position.x ? 1 : -1;
        const overtakeOffset = right.clone().multiplyScalar(side * 4);

        return baseTarget.clone().add(overtakeOffset);
    }

    calculateDefensiveLine(baseTarget) {
        // Move to inside line
        const _forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.quaternion);
        const trackWidth = this.track.width || 12;
        const defendOffset = right
            .clone()
            .multiplyScalar(-trackWidth * 0.3 * this.personality.defendAggression);

        return baseTarget.clone().add(defendOffset);
    }

    applySlipstream(_targetPos) {
        // Reduce drag when close behind another car
        this.throttle = Math.min(this.throttle * 1.1, 1.0);
    }

    calculateSteering(targetPos, delta = 1 / 60) {
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        const toTarget = targetPos.clone().sub(this.position);
        toTarget.y = 0;
        const _distToTarget = toTarget.length();
        toTarget.normalize();

        const _dot = forward.dot(toTarget);
        const cross = forward.cross(toTarget).y;

        let steerInput = cross * 2.5; // Base sensitivity

        // Speed-sensitive steering
        const speed = this.velocity.length();
        steerInput *= THREE.MathUtils.clamp(1.5 - speed / 100, 0.5, 1.5);

        // Skill-based precision
        steerInput *= this.personality.skill * 0.5 + 0.5;

        // Reaction delay simulation
        if (!this.lastSteerTarget) {
            this.lastSteerTarget = steerInput;
        }
        const maxChange = (1 / this.personality.reactionTime) * delta;
        steerInput = THREE.MathUtils.lerp(this.lastSteerTarget, steerInput, maxChange);
        this.lastSteerTarget = steerInput;

        return THREE.MathUtils.clamp(steerInput, -1, 1);
    }

    applySteeringSmoothing(steerInput, delta) {
        // Smooth steering input
        const smoothing = 8 * delta;
        return THREE.MathUtils.lerp(this.steering, steerInput, smoothing);
    }

    calculateSpeedControl(delta, _targetPos) {
        const speed = this.velocity.length();
        const speedKmh = speed * 3.6;

        // Target speed from racing line curvature
        const curvature = this.getUpcomingCurvature();
        const baseTargetSpeed = THREE.MathUtils.lerp(140, 40, curvature);

        // Adjust for personality
        const skillSpeedMod = 0.8 + this.personality.skill * 0.4; // 0.8-1.2
        const aggressionSpeedMod = 0.9 + this.personality.aggression * 0.2; // 0.9-1.1
        let targetSpeed = baseTargetSpeed * skillSpeedMod * aggressionSpeedMod;

        // Drift battle speed targets
        if (this.driftBattleMode) {
            if (this.driftRole === 'chase') {
                // Match partner speed
                if (this.tandemPartner) {
                    targetSpeed = this.tandemPartner.getSpeedKmh();
                }
            } else {
                // Lead maintains consistent pace
                targetSpeed *= 0.95;
            }
        }

        // Gap management
        if (this.gapAhead < 1.5) {
            targetSpeed *= 0.8; // Back off
        } else if (this.gapAhead > 5.0 && this.gapBehind < 1.0) {
            targetSpeed *= 1.05; // Push gap
        }

        // PID-like control
        const speedError = targetSpeed - speedKmh;
        const throttleAdjust = speedError * 0.01;

        if (speedError > 5) {
            this.throttle = THREE.MathUtils.clamp(this.throttle + throttleAdjust * delta * 5, 0, 1);
            this.brake = 0;
        } else if (speedError < -5) {
            this.throttle = THREE.MathUtils.clamp(this.throttle + throttleAdjust * delta * 3, 0, 1);
            this.brake = THREE.MathUtils.clamp(this.brake - throttleAdjust * delta * 2, 0, 0.8);
        } else {
            // Trail braking in corners
            if (curvature > 0.3 && speedKmh > targetSpeed * 1.1) {
                this.brake = THREE.MathUtils.clamp(this.brake + delta * 0.3, 0, 0.6);
                this.throttle = 0;
            } else {
                this.brake = Math.max(this.brake - delta * 0.5, 0);
                this.throttle = THREE.MathUtils.clamp(this.throttle + delta * 0.2, 0.2, 0.5);
            }
        }

        // Traffic management: if close to car ahead, reduce speed
        if (this.gapAhead > 0 && this.gapAhead < 3.0) {
            // Traffic ahead: reduce speed and increase caution
            targetSpeed *= 0.9;
            this.brake = THREE.MathUtils.clamp(this.brake + delta * 0.1, 0, 0.5);
            this.throttle = THREE.MathUtils.clamp(this.throttle - delta * 0.1, 0, 0.8);
        }

        // Tire temperature consideration
        const avgTireTemp = (this.tireTemp.fl + this.tireTemp.fr + this.tireTemp.rl + this.tireTemp.rr) / 4;
        if (avgTireTemp > 110) {
            // Hot tires: reduce speed to prevent overheating
            targetSpeed *= 0.97;
        } else if (avgTireTemp < 80 && this.drivetrain === 'rwd') {
            // Cold RWD tires: gentle acceleration to build heat
            targetSpeed *= 0.98;
        }
    }

    getUpcomingCurvature() {
        const line = this.racingLines[this.currentLineKey] || this.racingLines.optimal;
        if (!line || line.length < 10) {
            return 0;
        }

        let totalAngle = 0;
        const checkPoints = 10;
        for (let i = 1; i < checkPoints; i++) {
            const idx = (this.racingLineIndex + i) % line.length;
            const prevIdx = (this.racingLineIndex + i - 1) % line.length;
            const nextIdx = (this.racingLineIndex + i + 1) % line.length;

            const v1 = line[prevIdx].clone().sub(line[idx]).normalize();
            const v2 = line[nextIdx].clone().sub(line[idx]).normalize();
            const angle = Math.acos(THREE.MathUtils.clamp(v1.dot(v2), -1, 1));
            totalAngle += angle;
        }

        return totalAngle / checkPoints; // Average curvature
    }

    calculateDriftInitiation(_delta) {
        // Only RWD/AWD cars can drift effectively
        if (this.drivetrain === 'fwd') {
            this.handbrake = false;
            return;
        }

        const speed = this.velocity.length() * 3.6;
        const curvature = this.getUpcomingCurvature();

        // Drift battle mode: always try to drift in corners
        if (this.driftBattleMode) {
            if (curvature > 0.2 && speed > 50 && !this.isDrifting) {
                const shouldInitiate =
                    Math.random() <
                    0.05 * this.personality.aggression * this.personality.riskTolerance;
                if (shouldInitiate) {
                    this.initiateDrift();
                }
            }
            return;
        }

        // Race mode: minimal drift, only for rotation
        if (curvature > 0.5 && speed > 60 && this.drivetrain === 'rwd') {
            const driftChance =
                0.01 * this.personality.aggression * (1 - this.personality.skill * 0.3);
            if (Math.random() < driftChance) {
                this.handbrake = true;
                setTimeout(() => (this.handbrake = false), 200);
            }
        }
    }

    initiateDrift() {
        this.handbrake = true;
        this.driftInitiated = true;
        this.driftRole = this.driftRole || (Math.random() < 0.5 ? 'lead' : 'chase');

        // Counter-steer
        this.steering *= -1.5;

        // Handbrake duration based on corner
        const curvature = this.getUpcomingCurvature();
        const duration = 150 + curvature * 500; // 150-650ms
        setTimeout(() => {
            this.handbrake = false;
            this.driftInitiated = false;
        }, duration);
    }

    calculateGearShift(_delta) {
        // Optimal shift points based on power curve
        const shiftUpRPM = this.redline * 0.95;
        const shiftDownRPM = this.redline * 0.4;

        if (this.engineRPM > shiftUpRPM && this.gear < this.gearRatios.length) {
            this.gear++;
            this.engineRPM *= this.gearRatios[this.gear - 2] / this.gearRatios[this.gear - 1];
        } else if (this.engineRPM < shiftDownRPM && this.gear > 1) {
            this.gear--;
            this.engineRPM *= this.gearRatios[this.gear] / this.gearRatios[this.gear - 1];
        }

        // Rev matching on downshift
        if (this.engineRPM > this.redline * 0.9 && this.gear > 1) {
            this.clutch = 0.5;
            setTimeout(() => (this.clutch = 0), 100);
        }
    }

    manageTiresAndFuel(delta) {
        const speed = this.velocity.length();
        const lapDistance = this.track.length || 5000;

        // Tire wear based on slip and speed
        const avgSlip =
            (Math.abs(this.slipAngleFL || 0) +
                Math.abs(this.slipAngleFR || 0) +
                Math.abs(this.slipAngleRL || 0) +
                Math.abs(this.slipAngleRR || 0)) /
            4;
        const wearRate =
            (avgSlip * 0.001 + speed * 0.00001) *
            delta *
            (1.1 - this.personality.tireManagement * 0.2);

        ['fl', 'fr', 'rl', 'rr'].forEach(wheel => {
            this.tireWear[wheel] = Math.min(1.0, this.tireWear[wheel] + wearRate);
        });

        // Tire temperature
        const targetTemp = 90 + avgSlip * 50;
        ['fl', 'fr', 'rl', 'rr'].forEach(wheel => {
            this.tireTemp[wheel] += (targetTemp - this.tireTemp[wheel]) * delta * 0.1;
        });

        // Fuel consumption
        this.fuelLevel -= (this.fuelPerLap / (lapDistance / (speed + 0.1))) * delta;
        this.fuelLevel = Math.max(0, this.fuelLevel);

        // Pit stop logic
        if (this.fuelLevel < 10 || Math.max(...Object.values(this.tireWear)) > 0.9) {
            if (!this.pitStopPlanned && this.lap > 2) {
                this.pitStopPlanned = true;
                this.pitLap = this.lap + 1;
            }
        }
    }

    // Self-rescue: recover if the AI wanders far off the racing line or gets stuck
    recoverIfLost(delta) {
        // Snap the AI back onto its active racing line if it wanders far off or
        // stops in place, so enhanced opponents never get permanently stuck.
        if (this.recoveryCooldown > 0) {
            this.recoveryCooldown -= delta;
            return;
        }
        const line = this.racingLines[this.currentLineKey] || this.racingLines.optimal;
        if (!line || line.length < 3) {
            return;
        }

        const speed = this.getSpeedKmh();
        // True nearest point on the active line (full scan to beat a stale index).
        let nearestIdx = 0;
        let nearestDist = Infinity;
        for (let i = 0; i < line.length; i++) {
            const d = this.position.distanceTo(line[i]);
            if (d < nearestDist) {
                nearestDist = d;
                nearestIdx = i;
            }
        }
        this.racingLineIndex = nearestIdx;

        const farOffTrack = nearestDist > 40;
        const stuck = speed < 3 && nearestDist > 8;
        if (!farOffTrack && !stuck) {
            this.offTrackTime = 0;
            return;
        }

        this.offTrackTime += delta;
        if (farOffTrack ? this.offTrackTime < 0.8 : this.offTrackTime < 2.0) {
            return;
        }

        const point = line[nearestIdx];
        const next = line[(nearestIdx + 2) % line.length];
        this.position.copy(point);
        this.position.y = 0.5;
        this.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 0, 1),
            next.clone().sub(point).normalize()
        );
        this.velocity.set(0, 0, 8);
        this.angularVelocity.set(0, 0, 0);
        this.offTrackTime = 0;
        this.recoveryCooldown = 3;
    }

    updateDriftState() {
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        const velocityDir = this.velocity.clone().normalize();
        const driftAngleRad = Math.acos(THREE.MathUtils.clamp(forward.dot(velocityDir), -1, 1));
        this.driftAngle = THREE.MathUtils.radToDeg(driftAngleRad);
        this.isDrifting = this.driftAngle > 10 && this.velocity.length() > 10;
    }

    getDistanceToRacingLine() {
        const line = this.racingLines[this.currentLineKey] || this.racingLines.optimal;
        if (!line || line.length === 0) {
            return 0;
        }

        let minDist = Infinity;
        for (let i = 0; i < Math.min(20, line.length); i++) {
            const idx = (this.racingLineIndex + i) % line.length;
            const dist = this.position.distanceTo(line[idx]);
            minDist = Math.min(minDist, dist);
        }
        return minDist;
    }

    addLineVariation() {
        // Slight variation to racing line for realism
        const line = this.racingLines[this.currentLineKey];
        if (line && this.racingLineIndex < line.length) {
            const variation = new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                0,
                (Math.random() - 0.5) * 2
            );
            line[this.racingLineIndex].add(variation);
        }
    }

    applyAdaptiveDifficulty(delta, playerVehicle) {
        if (!playerVehicle) {
            return;
        }

        const playerSpeed = playerVehicle.getSpeedKmh?.() || 0;
        const aiSpeed = this.getSpeedKmh();
        const _speedDiff = playerSpeed - aiSpeed;

        // Adjust performance to maintain target gap
        const gap = this.gapAhead;
        const gapError = gap - this.targetGap;

        if (Math.abs(gapError) > 0.5) {
            const adjustment = gapError * this.adaptationRate * delta;
            this.performanceModifier = THREE.MathUtils.clamp(
                this.performanceModifier + adjustment,
                0.7,
                1.3
            );
        }

        // Apply modifier to throttle
        this.throttle *= this.performanceModifier;
    }

    recordTelemetry(_delta) {
        this.telemetry.push({
            t: this.lapTime,
            pos: this.position.clone(),
            rot: this.quaternion.clone(),
            speed: this.getSpeedKmh(),
            rpm: this.engineRPM,
            gear: this.gear,
            throttle: this.throttle,
            brake: this.brake,
            steering: this.steering,
            driftAngle: this.driftAngle,
            isDrifting: this.isDrifting,
            tireWear: { ...this.tireWear },
            tireTemp: { ...this.tireTemp },
            fuel: this.fuelLevel,
        });

        if (this.telemetry.length > this.maxTelemetryFrames) {
            this.telemetry.shift();
        }
    }

    updatePhysics(delta) {
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.quaternion);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.quaternion);
        const speed = this.velocity.length();

        // Engine torque curve
        const rpmRatio = this.engineRPM / this.redline;
        const torqueCurve = Math.sin(rpmRatio * Math.PI) * 0.8 + rpmRatio * 0.2;
        const engineTorque = this.maxTorque * torqueCurve * this.performanceModifier;
        const wheelTorque = engineTorque * this.gearRatios[this.gear - 1] * this.finalDrive * 0.9;

        // Forces
        const driveForce = (this.throttle * wheelTorque) / (this.wheelbase / 2);
        const brakeForce = this.brake * 15000; // Nm

        // Apply forces
        this.velocity.addScaledVector(forward, ((driveForce - brakeForce) * delta) / this.mass);

        // Drag
        const dragForce = 0.5 * 1.225 * this.dragCoefficient * this.frontalArea * speed * speed;
        this.velocity.addScaledVector(forward, (-dragForce * delta) / this.mass);

        // Lateral force (simplified cornering)
        const lateralAccel = this.steering * speed * 0.5;
        this.velocity.addScaledVector(right, lateralAccel * delta);

        // Update position
        this.position.addScaledVector(this.velocity, delta);
        this.position.y = 0.5;

        // Update rotation
        const turnRate = this.steering * this.maxSteerAngle * (speed / 50 + 0.5) * delta;
        this.quaternion.multiply(
            new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turnRate)
        );
        this.quaternion.normalize();

        // Engine RPM from wheel speed
        const wheelSpeed = speed;
        const gearRatio = this.gearRatios[this.gear - 1] * this.finalDrive;
        this.engineRPM = (wheelSpeed * gearRatio * 60) / (2 * Math.PI * 0.35); // 0.35m tire radius
        this.engineRPM = THREE.MathUtils.clamp(this.engineRPM, this.idleRPM, this.redline * 1.1);

        // Slip angles (estimated)
        const yawRate = turnRate / delta;
        this.slipAngleFL = this.steering - (yawRate * this.wheelbase) / 2 / speed;
        this.slipAngleFR = this.steering - (yawRate * this.wheelbase) / 2 / speed;
        this.slipAngleRL = (-yawRate * this.wheelbase) / 2 / speed;
        this.slipAngleRR = (-yawRate * this.wheelbase) / 2 / speed;

        // Lap timing
        this.lapTime += delta;
    }

    updateMesh(delta = 1 / 60) {
        if (this.mesh) {
            this.mesh.position.copy(this.position);
            this.mesh.quaternion.copy(this.quaternion);

            // Animate wheels
            const wheels = this.mesh.userData?.wheels;
            if (wheels) {
                const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
                wheelKeys.forEach((key, i) => {
                    if (wheels[i]) {
                        const wheelSpeed = this.velocity.length() * delta * 0.3;
                        wheels[i].rotation.x += wheelSpeed;
                        wheels[i].rotation.z = this.steering * 0.5 * (key.startsWith('f') ? 1 : 0);
                    }
                });
            }
        }

        if (this.ghostMesh) {
            this.ghostMesh.position.copy(this.position);
            this.ghostMesh.quaternion.copy(this.quaternion);
        }
    }

    getSpeedKmh() {
        return this.velocity.length() * 3.6;
    }

    getPosition() {
        return this.position.clone();
    }

    getDriftScore() {
        return {
            proximity: this.proximityScore,
            angle: this.angleScore,
            line: this.lineScore,
            total: (this.proximityScore + this.angleScore + this.lineScore) / 3,
        };
    }

    reset() {
        this.position.copy(this.track.startPosition);
        this.velocity.set(0, 0, 0);
        this.quaternion.copy(this.track.startRotation);
        this.throttle = this.brake = this.handbrake = this.clutch = this.steering = 0;
        this.gear = 1;
        this.engineRPM = this.idleRPM;
        this.lap = 0;
        this.lapTime = 0;
        this.sectorTimes = [0, 0, 0];
        this.finished = false;
        this.tireWear = { fl: 0, fr: 0, rl: 0, rr: 0 };
        this.tireTemp = { fl: 80, fr: 80, rl: 80, rr: 80 };
        this.fuelLevel = 100;
        this.performanceModifier = 1.0;
        this.telemetry = [];
    }
}

export class EnhancedAIManager {
    constructor(track, options = {}) {
        this.track = track;
        this.opponents = [];
        this.options = {
            opponentCount: options.opponentCount || 8,
            difficulty: options.difficulty || 'medium', // 'easy', 'medium', 'hard', 'expert', 'adaptive'
            driftBattleMode: false,
            ...options,
        };

        this.difficultySettings = {
            easy: { skillRange: [0.3, 0.5], aggressionRange: [0.2, 0.4], count: 4 },
            medium: { skillRange: [0.5, 0.7], aggressionRange: [0.4, 0.7], count: 6 },
            hard: { skillRange: [0.7, 0.85], aggressionRange: [0.6, 0.9], count: 8 },
            expert: { skillRange: [0.85, 0.98], aggressionRange: [0.7, 1.0], count: 10 },
            adaptive: { skillRange: [0.4, 0.9], aggressionRange: [0.3, 0.9], count: 8 },
        };
    }

    spawnOpponents(carSpecs, mode = 'race') {
        this.opponents = [];
        const settings =
            this.difficultySettings[this.options.difficulty] || this.difficultySettings.medium;
        const count = this.options.opponentCount || settings.count;

        const startPos = this.track.startPosition;
        const startRot = this.track.startRotation;
        const racingLine = this.track.racingLine || [];

        // Select personalities based on mode
        let personalityPool;
        if (mode === 'drift_battle' || mode === 'drift_train') {
            personalityPool = ['drift_king', 'chaser', 'gate_keeper', 'wild_card', 'technician'];
        } else if (mode === 'endurance') {
            personalityPool = ['racer_balanced', 'racer_defensive', 'technician'];
        } else {
            personalityPool = ['racer_balanced', 'racer_aggressive', 'racer_defensive', 'rookie'];
        }

        for (let i = 0; i < count; i++) {
            const offset = new THREE.Vector3((Math.random() - 0.5) * 8, 0, -(i + 1) * 10);

            // Select personality with difficulty bias
            let personality;
            if (this.options.difficulty === 'adaptive') {
                // Will be adjusted based on player performance
                personality = personalityPool[Math.floor(Math.random() * personalityPool.length)];
            } else {
                const skillBias = (settings.skillRange[0] + settings.skillRange[1]) / 2;
                const personalitySkills = personalityPool.map(p => AI_PERSONALITIES[p].skill);
                const _avgSkill =
                    personalitySkills.reduce((a, b) => a + b, 0) / personalitySkills.length;
                // Weight towards personalities matching difficulty
                const weights = personalityPool.map(
                    p => 1 - Math.abs(AI_PERSONALITIES[p].skill - skillBias)
                );
                const totalWeight = weights.reduce((a, b) => a + b, 0);
                let rand = Math.random() * totalWeight;
                personality =
                    personalityPool[weights.findIndex((w, i) => (rand -= weights[i]) < 0)];
            }

            const opponent = new EnhancedAIOpponent(i + 1, carSpecs, this.track, personality, {
                name: `${AI_PERSONALITIES[personality].name} ${i + 1}`,
                racingLine: racingLine,
            });

            opponent.position.copy(startPos).add(offset);
            opponent.quaternion.copy(startRot);

            // Set drift battle mode
            if (mode === 'drift_battle' || mode === 'drift_train') {
                opponent.driftBattleMode = true;
                opponent.driftRole = i % 2 === 0 ? 'lead' : 'chase';
            }

            this.opponents.push(opponent);
        }

        return this.opponents;
    }

    update(delta, playerVehicle, gameMode = 'race') {
        this.opponents.forEach(opp => opp.update(delta, playerVehicle, this.opponents, gameMode));

        // Update position ranks
        this.updateRanks(playerVehicle);

        // Adaptive difficulty adjustments
        if (this.options.difficulty === 'adaptive' && playerVehicle) {
            this.adjustAdaptiveDifficulty(playerVehicle);
        }
    }

    updateRanks(playerVehicle) {
        const allVehicles = this.opponents.map(opp => ({
            opp,
            dist: opp.position.distanceTo(this.track.startPosition),
        }));

        if (playerVehicle) {
            allVehicles.push({
                opp: { position: playerVehicle.position, isPlayer: true },
                dist: playerVehicle.position.distanceTo(this.track.startPosition),
            });
        }

        // Sort by distance along track (simplified)
        allVehicles.sort((a, b) => b.dist - a.dist);

        allVehicles.forEach((entry, index) => {
            if (!entry.opp.isPlayer) {
                entry.opp.positionRank = index + 1;
                entry.opp.gapBehind = index > 0 ? allVehicles[index - 1].dist - entry.dist : 0;
                entry.opp.gapAhead =
                    index < allVehicles.length - 1 ? entry.dist - allVehicles[index + 1].dist : 0;
            }
        });
    }

    adjustAdaptiveDifficulty(playerVehicle) {
        const playerLapTime = playerVehicle.lapTime || 0;
        if (playerLapTime === 0) {
            return;
        }

        const avgAILapTime =
            this.opponents.reduce((sum, opp) => sum + (opp.bestLapTime || 0), 0) /
            this.opponents.filter(o => o.bestLapTime < Infinity).length;

        if (avgAILapTime === 0 || avgAILapTime === Infinity) {
            return;
        }

        const ratio = playerLapTime / avgAILapTime;

        // If player is much faster, increase AI skill
        if (ratio < 0.95) {
            this.opponents.forEach(opp => {
                opp.performanceModifier = Math.min(1.3, opp.performanceModifier + 0.01);
            });
        } else if (ratio > 1.05) {
            this.opponents.forEach(opp => {
                opp.performanceModifier = Math.max(0.7, opp.performanceModifier - 0.01);
            });
        }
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

    setGhostMeshes(meshes) {
        this.opponents.forEach((opp, i) => {
            if (meshes[i]) {
                opp.setGhostMesh(meshes[i]);
            }
        });
    }

    setDriftBattleMode(enabled) {
        this.options.driftBattleMode = enabled;
        this.opponents.forEach(opp => {
            opp.driftBattleMode = enabled;
            if (enabled) {
                opp.driftRole = Math.random() < 0.5 ? 'lead' : 'chase';
            }
        });
    }

    getLeaderboard() {
        return this.opponents
            .map(opp => ({
                name: opp.name,
                position: opp.positionRank,
                lap: opp.lap,
                lapTime: opp.lapTime,
                bestLap: opp.bestLapTime,
                gap: opp.gapAhead,
                driftScore: opp.getDriftScore?.()?.total || 0,
            }))
            .sort((a, b) => a.position - b.position);
    }

    dispose() {
        this.opponents.forEach(opp => {
            if (opp.mesh) {
                opp.mesh.geometry?.dispose();
                opp.mesh.material?.dispose();
            }
        });
        this.opponents = [];
    }
}
