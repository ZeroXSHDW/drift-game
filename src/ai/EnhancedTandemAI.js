// Enhanced Tandem AI System - Realistic drift tandem behavior for lead/chase cars
// Features: Proximity maintenance, angle matching, transition synchronization, pressure simulation

import * as THREE from 'three';

export class EnhancedTandemAI {
    constructor(options = {}) {
        this.options = {
            // Tandem behavior parameters
            targetGap: 2.5, // meters behind lead car
            minGap: 1.0, // minimum safe gap
            maxGap: 8.0, // maximum gap before giving up
            gapTolerance: 0.5, // acceptable gap variance

            // Angle matching
            angleMatchSpeed: 2.0, // how fast to match lead angle (rad/s)
            angleTolerance: 0.15, // rad acceptable difference
            maxAngleDiff: 0.5, // rad before correction

            // Line following
            lineFollowWeight: 0.7, // how much to follow lead's line vs ideal
            lookaheadTime: 0.8, // seconds ahead to predict
            lookaheadDist: 15.0, // meters ahead to target

            // Transition synchronization
            transitionReactionTime: 0.15, // seconds to react to lead transition
            transitionAnticipation: 0.3, // how early to start transition
            maxTransitionRate: 3.0, // rad/s max transition speed

            // Pressure/chase behavior
            pressureBuildupRate: 0.1, // pressure increases per second close
            pressureReleaseRate: 0.05, // pressure decreases when backing off
            maxPressure: 1.0, // maximum pressure level
            pressureThreshold: 0.6, // pressure level for aggressive behavior

            // Mistake simulation
            mistakeProbability: 0.002, // per second base mistake chance
            mistakeTypes: [
                'late_brake',
                'early_brake',
                'early_transition',
                'late_transition',
                'oversteer',
                'understeer',
                'line_error',
                'throttle_lift',
                'handbrake_snap',
                'clutch_slip',
            ],
            mistakeSeverity: 0.3, // 0-1 how bad mistakes are

            // Skill levels
            skillLevels: {
                novice: { reactionTime: 0.35, precision: 0.6, aggression: 0.3, consistency: 0.5 },
                amateur: { reactionTime: 0.25, precision: 0.75, aggression: 0.5, consistency: 0.7 },
                pro: { reactionTime: 0.15, precision: 0.9, aggression: 0.7, consistency: 0.9 },
                champion: {
                    reactionTime: 0.08,
                    precision: 0.98,
                    aggression: 0.85,
                    consistency: 0.98,
                },
            },

            // Communication
            enableSignals: true, // blinkers, handbrake flashes
            signalDelay: 0.2,

            ...options,
        };

        this.tandemPairs = new Map(); // pairId -> tandem data
        this.time = 0;
    }

    // Create a tandem pair (lead + chase)
    createTandemPair(pairId, leadVehicle, chaseVehicle, chaseSkill = 'pro', role = 'chase') {
        const skill = this.options.skillLevels[chaseSkill] || this.options.skillLevels.pro;

        const pair = {
            id: pairId,
            lead: leadVehicle,
            chase: chaseVehicle,
            role, // 'chase' or 'lead' (for AI vs AI)
            skill,

            // State
            currentGap: this.options.targetGap,
            targetGap: this.options.targetGap,
            pressure: 0,
            lastLeadAngle: 0,
            lastLeadPos: new THREE.Vector3(),
            lastLeadVel: new THREE.Vector3(),

            // Transition tracking
            leadTransitioning: false,
            leadTransitionDir: 0,
            chaseTransitioning: false,
            chaseTransitionTimer: 0,

            // Mistake system
            nextMistakeTime: this.time + THREE.MathUtils.randFloat(5, 20),
            activeMistake: null,
            mistakeTimer: 0,

            // Signals
            pendingSignal: null,
            signalTimer: 0,

            // Performance metrics
            proximityScore: 0,
            angleMatchScore: 0,
            lineScore: 0,
            transitionScore: 0,
            overallScore: 0,

            // History for smoothing
            gapHistory: [],
            angleHistory: [],

            // Status
            status: 'active', // 'active', 'lost', 'crashed', 'completed'
            lossReason: null,
        };

        this.tandemPairs.set(pairId, pair);
        return pair;
    }

    // Update all tandem pairs
    update(deltaTime, allVehicles) {
        this.time += deltaTime;

        for (const [pairId, pair] of this.tandemPairs) {
            if (pair.status !== 'active') {
                continue;
            }

            this.updateTandemPair(pair, deltaTime, allVehicles);
        }
    }

    updateTandemPair(pair, deltaTime, allVehicles) {
        const { lead, chase, skill, currentGap, targetGap } = pair;

        if (!lead || !chase) {
            pair.status = 'lost';
            pair.lossReason = 'vehicle_missing';
            return;
        }

        // Get vehicle states
        const leadPos = lead.position || lead.chassisBody?.position;
        const leadVel = lead.velocity || lead.chassisBody?.velocity;
        const leadQuat = lead.quaternion || lead.chassisBody?.quaternion;
        const leadAngle = lead.getDriftAngle?.() || 0;
        const leadSpeed = lead.getSpeedKmh?.() || 0;

        const chasePos = chase.position || chase.chassisBody?.position;
        const chaseVel = chase.velocity || chase.chassisBody?.velocity;
        const chaseQuat = chase.quaternion || chase.chassisBody?.quaternion;
        const chaseAngle = chase.getDriftAngle?.() || 0;
        const chaseSpeed = chase.getSpeedKmh?.() || 0;

        if (!leadPos || !chasePos) {
            return;
        }

        // Calculate actual gap
        const leadForward = new THREE.Vector3(0, 0, 1).applyQuaternion(leadQuat);
        const toChase = new THREE.Vector3().subVectors(chasePos, leadPos);
        const longitudinalGap = -toChase.dot(leadForward); // Positive when behind
        const lateralGap = Math.abs(toChase.clone().projectOnPlane(leadForward).length());

        pair.currentGap = longitudinalGap;

        // Update gap history for smoothing
        pair.gapHistory.push(longitudinalGap);
        if (pair.gapHistory.length > 30) {
            pair.gapHistory.shift();
        }

        // Calculate pressure based on proximity
        this.updatePressure(pair, longitudinalGap, deltaTime);

        // Check for lead transitions
        const angleDiff = leadAngle - pair.lastLeadAngle;
        const isTransitioning = Math.abs(angleDiff) > 0.3;
        pair.leadTransitioning = isTransitioning;
        pair.leadTransitionDir = Math.sign(angleDiff);
        pair.lastLeadAngle = leadAngle;

        // Generate AI inputs for chase vehicle
        const inputs = this.calculateChaseInputs(
            pair,
            {
                leadPos,
                leadVel,
                leadQuat,
                leadAngle,
                leadSpeed,
                chasePos,
                chaseVel,
                chaseQuat,
                chaseAngle,
                chaseSpeed,
                longitudinalGap,
                lateralGap,
            },
            deltaTime
        );

        // Apply inputs to chase vehicle (if AI controlled)
        if (chase.ai && typeof chase.ai.setInputs === 'function') {
            chase.ai.setInputs(inputs);
        }

        // Update mistake system
        this.updateMistakes(pair, deltaTime);

        // Update signals
        this.updateSignals(pair, deltaTime);

        // Calculate performance scores
        this.calculateScores(pair, longitudinalGap, lateralGap, leadAngle, chaseAngle);

        // Check loss conditions
        this.checkLossConditions(pair, longitudinalGap, lateralGap);

        pair.lastLeadPos.copy(leadPos);
        pair.lastLeadVel.copy(leadVel);
    }

    updatePressure(pair, gap, deltaTime) {
        const { pressureBuildupRate, pressureReleaseRate, maxPressure, targetGap } = this.options;

        if (gap < targetGap * 1.2) {
            // Building pressure when close
            const gapRatio = THREE.MathUtils.clamp(gap / targetGap, 0.3, 1.2);
            const buildup = pressureBuildupRate * (1.2 - gapRatio) * deltaTime;
            pair.pressure = Math.min(maxPressure, pair.pressure + buildup);
        } else {
            // Releasing pressure when far
            pair.pressure = Math.max(0, pair.pressure - pressureReleaseRate * deltaTime);
        }
    }

    calculateChaseInputs(pair, state, deltaTime) {
        const {
            leadPos,
            leadVel,
            leadQuat,
            leadAngle,
            leadSpeed,
            chasePos,
            chaseVel,
            chaseQuat,
            chaseAngle,
            chaseSpeed,
            longitudinalGap,
            lateralGap,
        } = state;

        const { lead, chase, skill, pressure, targetGap } = pair;
        const { reactionTime, precision, aggression, consistency } = skill;
        const gap = longitudinalGap ?? 0;
        const isDrifting = Math.abs(chaseAngle) > 0.15;

        // Base inputs
        const inputs = {
            throttle: 0,
            brake: 0,
            steering: 0,
            handbrake: false,
            clutchKick: false,
        };

        // === GAP CONTROL ===
        const gapError = longitudinalGap - targetGap;
        const gapErrorRate =
            (gapError - (pair.gapHistory[pair.gapHistory.length - 2] || gapError)) / deltaTime;

        // Throttle/brake for gap maintenance
        if (gapError > 1.0) {
            // Too far - accelerate
            inputs.throttle = THREE.MathUtils.clamp(gapError * 0.15 * aggression, 0, 1);
        } else if (gapError < -0.5) {
            // Too close - brake
            inputs.brake = THREE.MathUtils.clamp(-gapError * 0.2 * (1 + pressure), 0, 0.8);
        } else {
            // Good gap - maintain speed
            inputs.throttle = 0.3 + pressure * 0.2;
        }

        // Speed matching
        const speedDiff = leadSpeed - chaseSpeed;
        if (speedDiff > 5) {
            inputs.throttle = Math.max(inputs.throttle, 0.5);
        }
        if (speedDiff < -5) {
            inputs.brake = Math.max(inputs.brake, 0.3);
        }

        // === TIRE TEMPERATURE MANAGEMENT ===
        // Monitor tire temps and adjust driving style
        const chaseRearTemp = Math.max(
            chase.wheels?.rl?.temperature || 80,
            chase.wheels?.rr?.temperature || 80
        );
        const chaseFrontTemp = Math.max(
            chase.wheels?.fl?.temperature || 80,
            chase.wheels?.fr?.temperature || 80
        );
        const chaseRearWear = Math.max(chase.wheels?.rl?.wear || 0, chase.wheels?.rr?.wear || 0);
        const chaseFrontWear = Math.max(chase.wheels?.fl?.wear || 0, chase.wheels?.fr?.wear || 0);

        const rearTempOptimal = chaseRearTemp >= 85 && chaseRearTemp <= 115;
        const frontTempOptimal = chaseFrontTemp >= 85 && chaseFrontTemp <= 115;

        // If rear tires overheating, reduce aggression
        if (chaseRearTemp > 120) {
            inputs.throttle *= 0.6;
            inputs.steering *= 0.7;
        }
        // If front tires cold, reduce steering aggression
        if (chaseFrontTemp < 70) {
            inputs.steering *= 0.8;
        }
        // Tire wear management
        if (chaseRearWear > 0.7) {
            inputs.throttle *= 0.8;
            inputs.handbrake = false; // Avoid handbrake to preserve tires
        }
        if (chaseFrontWear > 0.7) {
            inputs.steering *= 0.75;
        }

        // Tire pressure monitoring
        const rearPressure = chase.wheels?.rl?.pressure || 2.1;
        if (rearPressure < 1.8) {
            // Low pressure - more sidewall flex, reduce aggressive inputs
            inputs.steering *= 0.85;
            inputs.throttle *= 0.9;
        }

        // === ANGLE MATCHING WITH ANTICIPATION ===
        // Predict lead angle change rate
        const leadAngleRate = (leadAngle - pair.lastLeadAngle) / deltaTime;
        const predictedLeadAngle = leadAngle + leadAngleRate * this.options.lookaheadTime;
        const angleError = predictedLeadAngle - chaseAngle;
        const angleErrorAbs = Math.abs(angleError);

        // Steering to match predicted angle
        if (angleErrorAbs > this.options.angleTolerance) {
            const steerDirection = angleError > 0 ? 1 : -1;
            const steerAmount = THREE.MathUtils.clamp(
                angleErrorAbs * this.options.angleMatchSpeed * precision * (1 + pressure * 0.5),
                0,
                1
            );
            inputs.steering = steerDirection * steerAmount;
        }

        // === LINE FOLLOWING WITH PREDICTION ===
        // Predict lead position with velocity and angular velocity
        const leadForward = new THREE.Vector3(0, 0, 1).applyQuaternion(leadQuat);
        const leadRight = new THREE.Vector3(1, 0, 0).applyQuaternion(leadQuat);
        const leadAngularVel = lead.angularVelocity || new THREE.Vector3();
        const leadYawRate = leadAngularVel.y;

        // More accurate prediction using yaw rate
        const predictedLeadPos = leadPos
            .clone()
            .add(leadVel.clone().multiplyScalar(this.options.lookaheadTime));

        // Vector from chase to predicted lead
        const toPredicted = new THREE.Vector3().subVectors(predictedLeadPos, chasePos);
        const lateralOffset = toPredicted.dot(leadRight);

        // Steer toward predicted lead line
        const lineSteer = THREE.MathUtils.clamp(
            lateralOffset * this.options.lineFollowWeight * precision * 0.5,
            -0.5,
            0.5
        );
        inputs.steering += lineSteer;

        // === TRANSITION HANDLING WITH ANTICIPATION ===
        // Detect upcoming transition before it happens
        const leadAngleRateAbs = Math.abs(leadAngle - pair.lastLeadAngle) / deltaTime;
        const upcomingTransition =
            leadAngleRateAbs > 1.5 &&
            Math.sign(leadAngle - pair.lastLeadAngle) !== Math.sign(pair.lastLeadAngle);

        if (upcomingTransition && !pair.leadTransitioning) {
            // Anticipate transition
            pair.transitionAnticipationTimer = (pair.transitionAnticipationTimer || 0) + deltaTime;

            if (pair.transitionAnticipationTimer > this.options.transitionAnticipation) {
                // Pre-load steering for transition - stronger anticipation
                const anticipatedDir = Math.sign(leadAngle - pair.lastLeadAngle);
                inputs.steering += anticipatedDir * 0.3 * precision;
                inputs.throttle = Math.min(inputs.throttle, 0.55); // Lift more for weight transfer

                // Pre-emptive clutch kick for faster rotation
                if (chaseSpeed > 50 && Math.random() < 0.3 * aggression) {
                    inputs.clutchKick = true;
                }
            }
        } else {
            pair.transitionAnticipationTimer = 0;
        }

        if (pair.leadTransitioning) {
            pair.chaseTransitionTimer += deltaTime;

            if (
                pair.chaseTransitionTimer >
                skill.reactionTime + this.options.transitionReactionTime
            ) {
                // React to transition
                const targetTransitionDir = pair.leadTransitionDir;
                const currentTransitionDir = Math.sign(chaseAngle - pair.lastLeadAngle);

                if (targetTransitionDir !== currentTransitionDir) {
                    // Need to transition - use appropriate technique
                    const transitionSpeed = chaseSpeed;

                    if (transitionSpeed > 75) {
                        // High speed: Scandinavian flick
                        inputs.steering =
                            targetTransitionDir * this.options.maxTransitionRate * precision * 0.5;
                        inputs.handbrake = false;
                        inputs.throttle = 0.25; // Lift more for weight transfer
                        inputs.clutchKick = Math.random() < 0.5 * aggression;
                    } else if (transitionSpeed > 45) {
                        // Medium speed: handbrake flick
                        inputs.steering =
                            targetTransitionDir * this.options.maxTransitionRate * precision * 0.4;
                        inputs.handbrake = true;
                        inputs.clutchKick = Math.random() < 0.5 * aggression;
                    } else {
                        // Low speed: power-over transition
                        inputs.steering =
                            targetTransitionDir * this.options.maxTransitionRate * precision * 0.35;
                        inputs.throttle = 0.75;
                        inputs.clutchKick = Math.random() < 0.4 * aggression;
                    }

                    pair.chaseTransitioning = true;
                }
            }
        } else {
            pair.chaseTransitionTimer = 0;
            pair.chaseTransitioning = false;
        }

        // === HANDBRAKE FOR GAP/ANGLE ===
        // Use handbrake to rotate quickly when angle error is large
        if (angleErrorAbs > 0.35 && Math.random() < 0.15 * aggression) {
            inputs.handbrake = true;
        }
        // Also use handbrake to close gap if too far behind
        if (gap > pair.targetGap * 1.5 && Math.random() < 0.1 * aggression) {
            inputs.handbrake = true;
        }

        // === CLUTCH KICK FOR POWER ===
        // Use clutch kick when needing more angle at speed
        if (leadAngle > 0.4 && chaseSpeed > 55 && chaseAngle < leadAngle - 0.15) {
            if (Math.random() < 0.08 * aggression) {
                inputs.clutchKick = true;
            }
        }
        // Also use clutch kick to close gap
        if (gap > pair.targetGap * 1.3 && chaseSpeed > 50 && Math.random() < 0.06 * aggression) {
            inputs.clutchKick = true;
        }

        // === POWER-OVER STEERING ===
        // Modulate throttle to steer the drift angle
        if (isDrifting && chaseSpeed > 35 && chaseAngle < leadAngle - 0.08) {
            inputs.throttle = Math.min(inputs.throttle + 0.2 * precision, 1.0);
        } else if (isDrifting && chaseAngle > leadAngle + 0.08) {
            inputs.throttle = Math.max(inputs.throttle - 0.15 * precision, 0.15);
        }

        // === MISTAKE INJECTION ===
        if (pair.activeMistake) {
            this.applyMistake(inputs, pair.activeMistake, pair.mistakeSeverity);
        }

        // === NOISE / IMPERFECTION ===
        // Add small random variations based on consistency
        const noise = (1 - consistency) * 0.1;
        inputs.steering += (Math.random() - 0.5) * noise;
        inputs.throttle += (Math.random() - 0.5) * noise * 0.5;
        inputs.brake += Math.random() * noise * 0.3;

        // Clamp
        inputs.throttle = THREE.MathUtils.clamp(inputs.throttle, 0, 1);
        inputs.brake = THREE.MathUtils.clamp(inputs.brake, 0, 1);
        inputs.steering = THREE.MathUtils.clamp(inputs.steering, -1, 1);

        return inputs;
    }

    updateMistakes(pair, deltaTime) {
        const { mistakeProbability, mistakeTypes, mistakeSeverity } = this.options;
        const { skill } = pair;

        // Adjust probability by skill consistency
        const adjustedProb = mistakeProbability * (2 - skill.consistency);

        if (!pair.activeMistake) {
            // Check for new mistake
            if (Math.random() < adjustedProb * deltaTime) {
                const mistakeType = mistakeTypes[Math.floor(Math.random() * mistakeTypes.length)];
                const duration = THREE.MathUtils.randFloat(0.5, 2.0);

                pair.activeMistake = {
                    type: mistakeType,
                    duration,
                    timer: 0,
                    severity: mistakeSeverity * (1 + Math.random() * 0.5),
                };
                pair.nextMistakeTime =
                    this.time + THREE.MathUtils.randFloat(10, 30) / skill.consistency;
            }
        } else {
            // Update active mistake
            pair.mistakeTimer += deltaTime;
            pair.activeMistake.timer += deltaTime;

            if (pair.activeMistake.timer >= pair.activeMistake.duration) {
                pair.activeMistake = null;
                pair.mistakeTimer = 0;
            }
        }
    }

    applyMistake(inputs, mistake, severity) {
        switch (mistake.type) {
            case 'late_brake':
                inputs.brake = Math.max(inputs.brake, 0.6 * severity);
                inputs.throttle = 0;
                break;
            case 'early_brake':
                inputs.brake = Math.max(inputs.brake, 0.8 * severity);
                inputs.throttle = 0;
                break;
            case 'early_transition':
                inputs.steering *= -1 * severity; // Wrong direction
                break;
            case 'late_transition':
                inputs.steering *= 0.5 * severity; // Too slow to react
                break;
            case 'oversteer':
                inputs.steering += Math.sign(inputs.steering || 1) * 0.3 * severity;
                inputs.throttle = Math.max(inputs.throttle, 0.4);
                break;
            case 'understeer':
                inputs.steering *= 0.5 * (1 - severity);
                inputs.throttle = Math.min(inputs.throttle, 0.3);
                break;
            case 'line_error':
                inputs.steering += (Math.random() - 0.5) * 0.5 * severity;
                break;
            case 'throttle_lift':
                // Sudden throttle lift mid-drift
                inputs.throttle = Math.min(inputs.throttle, 0.1 * severity);
                break;
            case 'handbrake_snap':
                // Accidental handbrake pull
                inputs.handbrake = Math.random() < 0.3 * severity;
                break;
            case 'clutch_slip':
                // Clutch slip / missed shift
                inputs.clutch = true;
                inputs.throttle = 0;
                break;
        }
    }

    updateSignals(pair, deltaTime) {
        if (!this.options.enableSignals) {
            return;
        }

        pair.signalTimer += deltaTime;

        // Signal transitions
        if (
            pair.leadTransitioning &&
            !pair.pendingSignal &&
            pair.signalTimer > this.options.signalDelay
        ) {
            pair.pendingSignal = {
                type: 'transition',
                direction: pair.leadTransitionDir > 0 ? 'right' : 'left',
                duration: 0.5,
            };
            pair.signalTimer = 0;
        }

        // Signal braking
        if (pair.pressure > this.options.pressureThreshold && !pair.pendingSignal) {
            pair.pendingSignal = {
                type: 'brake',
                duration: 0.3,
            };
            pair.signalTimer = 0;
        }
    }

    calculateScores(pair, longitudinalGap, lateralGap, leadAngle, chaseAngle) {
        // Proximity score (0-1)
        const gapError = Math.abs(longitudinalGap - this.options.targetGap);
        pair.proximityScore = THREE.MathUtils.clamp(1 - gapError / this.options.maxGap, 0, 1);

        // Angle match score (0-1)
        const angleError = Math.abs(leadAngle - chaseAngle);
        pair.angleMatchScore = THREE.MathUtils.clamp(
            1 - angleError / this.options.maxAngleDiff,
            0,
            1
        );

        // Line score (0-1)
        pair.lineScore = THREE.MathUtils.clamp(1 - lateralGap / 3.0, 0, 1);

        // Transition score (0-1)
        if (pair.leadTransitioning && pair.chaseTransitioning) {
            pair.transitionScore = THREE.MathUtils.lerp(pair.transitionScore, 1, 0.1);
        } else if (!pair.leadTransitioning) {
            pair.transitionScore = THREE.MathUtils.lerp(pair.transitionScore, 0.5, 0.05);
        }

        // Overall score
        pair.overallScore =
            pair.proximityScore * 0.3 +
            pair.angleMatchScore * 0.3 +
            pair.lineScore * 0.2 +
            pair.transitionScore * 0.2;
    }

    checkLossConditions(pair, longitudinalGap, lateralGap) {
        // Lost lead car
        if (longitudinalGap > this.options.maxGap) {
            pair.status = 'lost';
            pair.lossReason = 'gap_exceeded';
            return;
        }

        // Crashed (too close laterally)
        if (lateralGap > 4.0) {
            pair.status = 'crashed';
            pair.lossReason = 'line_lost';
            return;
        }

        // Collision (too close longitudinally)
        if (longitudinalGap < this.options.minGap) {
            pair.status = 'crashed';
            pair.lossReason = 'collision';
            return;
        }
    }

    // Get tandem data for UI/scoring
    getTandemData(pairId) {
        return this.tandemPairs.get(pairId) || null;
    }

    // Get all active tandems
    getActiveTandems() {
        const active = [];
        for (const [pairId, pair] of this.tandemPairs) {
            if (pair.status === 'active') {
                active.push({ pairId, ...pair });
            }
        }
        return active;
    }

    // Set chase vehicle skill level
    setChaseSkill(pairId, skillLevel) {
        const pair = this.tandemPairs.get(pairId);
        if (pair && this.options.skillLevels[skillLevel]) {
            pair.skill = this.options.skillLevels[skillLevel];
        }
    }

    // Configure tandem parameters
    configure(options) {
        Object.assign(this.options, options);
    }

    dispose() {
        this.tandemPairs.clear();
    }
}

// Factory for creating tandem battles
export function createTandemBattle(leadVehicle, chaseVehicles, skillLevels = ['pro']) {
    const tandemAI = new EnhancedTandemAI();

    chaseVehicles.forEach((chaseVehicle, i) => {
        const skill = skillLevels[i % skillLevels.length];
        const pairId = `tandem_${i}`;
        tandemAI.createTandemPair(pairId, leadVehicle, chaseVehicle, skill, 'chase');
    });

    return tandemAI;
}
