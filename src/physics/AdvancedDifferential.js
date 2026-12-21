import * as THREE from 'three';
// Advanced Differential System - Realistic LSD behavior for drifting
// Features: 1.5-way, 2-way, viscous, clutch-type, Torsen, electronic diffs with preload, ramp angles, lock ratios

export class AdvancedDifferential {
    constructor(options = {}) {
        this.options = {
            // Differential type
            type: 'clutch_1.5way', // 'open', 'clutch_1way', 'clutch_1.5way', 'clutch_2way', 'viscous', 'torsen', 'electronic'

            // Clutch-type LSD parameters
            initialPreload: 50, // Nm - base locking torque (static)
            accelRampAngle: 45, // degrees - acceleration lock (30-60)
            decelRampAngle: 35, // degrees - deceleration lock (0-45, 0 = open on decel)
            clutchPlateCount: 8, // number of friction surfaces
            clutchFaceArea: 0.0008, // m² per plate
            clutchFriction: 0.12, // friction coefficient

            // Viscous LSD parameters
            viscousCoeff: 500, // Nm/(rad/s) - viscous coupling strength

            // Torsen parameters
            torsenBiasRatio: 3.5, // torque bias ratio (2.5-5.0)
            torsenPreload: 20, // Nm

            // Electronic diff parameters
            electronicMaxLock: 1.0, // 0-1 lock ratio
            electronicResponseRate: 50, // Nm/s max lock change rate

            // General
            finalDriveRatio: 3.7, // final drive
            efficiency: 0.97, // mechanical efficiency

            // Drift-specific tuning
            driftModePreloadMult: 1.5, // preload multiplier in drift mode
            driftModeRampMult: 1.2, // ramp angle multiplier in drift mode

            ...options,
        };

        // State
        this.leftWheelSpeed = 0; // rad/s
        this.rightWheelSpeed = 0; // rad/s
        this.inputTorque = 0; // Nm from driveshaft
        this.lockTorque = 0; // Nm current locking torque
        this.lockRatio = 0; // 0 = open, 1 = locked
        this.driftMode = false;

        // Electronic diff control
        this.targetLockRatio = 0;
        this.currentLockRatio = 0;

        // History for smoothing
        this.torqueHistory = [];
        this.speedDiffHistory = [];
    }

    // Set differential type and parameters
    setType(type, params = {}) {
        this.options.type = type;
        Object.assign(this.options, params);
        this.reset();
    }

    // Enable drift mode (more aggressive locking)
    setDriftMode(enabled) {
        this.driftMode = enabled;
    }

    calculateLock(engineTorque, wheelSpeedDiff, throttle, brake) {
        // Compatibility bridge for PhysicsWorld
        this.update(0.016, 0, wheelSpeedDiff, engineTorque, throttle, brake, false, 0, 0);
        return this.lockRatio;
    }

    // Main update - called each physics step
    update(
        deltaTime,
        leftWheelSpeed,
        rightWheelSpeed,
        inputTorque,
        throttle,
        brake,
        handbrake,
        lateralAccel,
        yawRate
    ) {
        this.leftWheelSpeed = leftWheelSpeed;
        this.rightWheelSpeed = rightWheelSpeed;
        this.inputTorque = inputTorque;

        const speedDiff = rightWheelSpeed - leftWheelSpeed;
        const avgSpeed = (leftWheelSpeed + rightWheelSpeed) * 0.5;

        // Store history
        this.torqueHistory.push(inputTorque);
        this.speedDiffHistory.push(speedDiff);
        if (this.torqueHistory.length > 10) {
            this.torqueHistory.shift();
            this.speedDiffHistory.shift();
        }

        // Calculate lock torque based on type
        switch (this.options.type) {
            case 'open':
                this.lockTorque = 0;
                this.lockRatio = 0;
                break;

            case 'clutch_1way':
            case 'clutch_1.5way':
            case 'clutch_2way':
                this.updateClutchLSD(
                    deltaTime,
                    inputTorque,
                    speedDiff,
                    throttle,
                    brake,
                    handbrake,
                    lateralAccel
                );
                break;

            case 'viscous':
                this.updateViscousLSD(speedDiff);
                break;

            case 'torsen':
                this.updateTorsenLSD(inputTorque, speedDiff, lateralAccel);
                break;

            case 'electronic':
                this.updateElectronicLSD(
                    deltaTime,
                    inputTorque,
                    speedDiff,
                    throttle,
                    brake,
                    handbrake,
                    lateralAccel,
                    yawRate
                );
                break;
        }

        // Apply efficiency loss
        this.lockTorque *= this.options.efficiency;

        // Calculate output torques
        const outputTorques = this.calculateOutputTorques(inputTorque, speedDiff);

        return {
            leftTorque: outputTorques.left,
            rightTorque: outputTorques.right,
            lockTorque: this.lockTorque,
            lockRatio: this.lockRatio,
            speedDiff: speedDiff,
            biasRatio: this.getCurrentBiasRatio(),
        };
    }

    updateClutchLSD(deltaTime, inputTorque, speedDiff, throttle, brake, handbrake, lateralAccel) {
        const opts = this.options;

        // Determine operating mode
        const isAccelerating = throttle > 0.1 && inputTorque > 50;
        const isDecelerating = (brake > 0.1 || handbrake) && inputTorque < -50;
        const isCoasting = !isAccelerating && !isDecelerating;

        // Select ramp angle based on mode and diff type
        let rampAngle;
        if (isAccelerating) {
            rampAngle = opts.accelRampAngle;
        } else if (isDecelerating) {
            if (opts.type === 'clutch_1way') {
                rampAngle = 90; // Open on decel for 1-way
            } else if (opts.type === 'clutch_1.5way') {
                rampAngle = opts.decelRampAngle; // Partial lock on decel
            } else {
                rampAngle = opts.accelRampAngle; // Full lock on decel for 2-way
            }
        } else {
            rampAngle = 90; // Open when coasting
        }

        // Drift mode adjustments
        if (this.driftMode) {
            rampAngle *= opts.driftModeRampMult;
        }

        // Calculate clamping force from input torque (ramp effect)
        // Torque on spider gears creates axial force on clutch packs
        // Use atan for smoother ramp transition instead of tan (avoids blow-up at 90°)
        const rampAngleClamped = THREE.MathUtils.clamp(rampAngle, 1, 89);
        const rampForce = Math.abs(inputTorque) * Math.atan(Math.tan((rampAngleClamped * Math.PI) / 180)) * 0.5;

        // Preload force (always present)
        let preloadForce = opts.initialPreload;
        if (this.driftMode) {
            preloadForce *= opts.driftModePreloadMult;
        }

        // Total clamping force
        const totalClampForce = preloadForce + rampForce;

        // Friction torque = clamping force × friction coefficient × plate count × effective radius
        // Effective radius calculated from plate area for physical accuracy
        const effectiveRadius = Math.max(0.01, Math.sqrt(Math.max(0.0001, opts.clutchFaceArea) / Math.PI));
        this.lockTorque =
            totalClampForce * opts.clutchFriction * Math.max(1, opts.clutchPlateCount) * effectiveRadius;

        // Limit by speed difference (can't lock more than speed diff allows)
        // More realistic: lock limit proportional to wheel speed, not just speed difference
        const wheelAvgSpeed = Math.max(Math.abs(this.leftWheelSpeed), Math.abs(this.rightWheelSpeed));
        const maxLockFromSpeed = Math.min(200, Math.abs(speedDiff) * 50 + max(wheelAvgSpeed * 0.1, 10)); // Nm
        this.lockTorque = Math.min(this.lockTorque, maxLockFromSpeed + preloadForce);

        // Lock ratio (0-1) - smoothed with input torque denominator
        this.lockRatio = THREE.MathUtils.clamp(
            this.lockTorque / (Math.abs(inputTorque) + 100),
            0,
            1
        );
    }

    updateViscousLSD(speedDiff) {
        // Viscous coupling: torque proportional to speed difference
        this.lockTorque = this.options.viscousCoeff * Math.abs(speedDiff);
        this.lockRatio = THREE.MathUtils.clamp(this.lockTorque / 2000, 0, 1);
    }

    updateTorsenLSD(inputTorque, speedDiff, lateralAccel) {
        const opts = this.options;

        // Torsen uses worm gear geometry - bias ratio determines torque split
        // Under acceleration, bias ratio applies; under decel, it's different
        const isAccel = inputTorque > 0;

        // Base bias ratio
        let biasRatio = opts.torsenBiasRatio;

        // Reduce bias under high lateral acceleration (allows differentiation in corners)
        const latReduction = THREE.MathUtils.clamp(Math.abs(lateralAccel) * 0.1, 0, 0.3);
        biasRatio *= 1 - latReduction;

        // Calculate lock torque from bias ratio
        // Torsen doesn't have preload in traditional sense, but has internal friction
        const baseLock = opts.torsenPreload;
        const torqueLock = (Math.abs(inputTorque) * (biasRatio - 1)) / (biasRatio + 1);

        this.lockTorque = baseLock + torqueLock;
        this.lockRatio = THREE.MathUtils.clamp(
            this.lockTorque / (Math.abs(inputTorque) + 500),
            0,
            1
        );
    }

    updateElectronicLSD(
        deltaTime,
        inputTorque,
        speedDiff,
        throttle,
        brake,
        handbrake,
        lateralAccel,
        yawRate
    ) {
        const opts = this.options;

        // Electronic diff controller - calculates optimal lock ratio
        let targetLock = 0;

        // Base lock from throttle/brake
        if (throttle > 0.1) {
            targetLock = THREE.MathUtils.mapLinear(throttle, 0.1, 1.0, 0.15, 0.8);
        } else if (brake > 0.1 || handbrake) {
            targetLock = THREE.MathUtils.mapLinear(
                brake + (handbrake ? 0.5 : 0),
                0.1,
                1.0,
                0.1,
                0.6
            );
        } else {
            targetLock = 0.05; // Slight preload
        }

        // Drift mode - more aggressive
        if (this.driftMode) {
            targetLock = Math.max(targetLock, 0.7);
        }

        // Yaw rate feedback - increase lock if car is rotating too fast (oversteer correction)
        const yawThreshold = 0.8; // rad/s
        if (Math.abs(yawRate) > yawThreshold) {
            const yawCorrection = THREE.MathUtils.clamp(
                (Math.abs(yawRate) - yawThreshold) * 0.3,
                0,
                0.4
            );
            targetLock += yawCorrection;
        }

        // Lateral acceleration - more lock for sustained drift
        if (Math.abs(lateralAccel) > 5) {
            targetLock += THREE.MathUtils.clamp(Math.abs(lateralAccel) * 0.02, 0, 0.2);
        }

        // Speed difference feedback - if one wheel spinning too fast, lock more
        if (Math.abs(speedDiff) > 10) {
            targetLock += THREE.MathUtils.clamp(Math.abs(speedDiff) * 0.005, 0, 0.3);
        }

        // Clamp target
        targetLock = THREE.MathUtils.clamp(targetLock, 0, opts.electronicMaxLock);

        // Rate-limited approach to target
        const maxChange = (opts.electronicResponseRate * deltaTime) / 1000; // Convert to ratio per frame
        if (this.currentLockRatio < targetLock) {
            this.currentLockRatio = Math.min(this.currentLockRatio + maxChange, targetLock);
        } else {
            this.currentLockRatio = Math.max(this.currentLockRatio - maxChange, targetLock);
        }

        this.targetLockRatio = targetLock;
        this.lockRatio = this.currentLockRatio;

        // Convert lock ratio to torque
        this.lockTorque = this.lockRatio * (Math.abs(inputTorque) + 1000);
    }

    calculateOutputTorques(inputTorque, speedDiff) {
        // Open diff baseline: 50/50 split
        let leftTorque = inputTorque * 0.5;
        let rightTorque = inputTorque * 0.5;

        // Apply locking effect
        // Lock torque resists speed difference
        const lockEffect = this.lockTorque * Math.sign(speedDiff);

        // The locking torque transfers from faster to slower wheel
        leftTorque += lockEffect * 0.5;
        rightTorque -= lockEffect * 0.5;

        // Ensure total torque is conserved (minus losses)
        const totalOutput = leftTorque + rightTorque;
        const lossFactor = this.options.efficiency;

        if (Math.abs(totalOutput) > 0.001) {
            const correction = (inputTorque * lossFactor - totalOutput) * 0.5;
            leftTorque += correction;
            rightTorque += correction;
        }

        return { left: leftTorque, right: rightTorque };
    }

    getCurrentBiasRatio() {
        if (this.options.type === 'torsen') {
            return this.options.torsenBiasRatio;
        }
        if (this.lockRatio > 0.01) {
            return 1 + this.lockRatio * 4; // Approximate
        }
        return 1.0;
    }

    // Get torque to each wheel for physics engine
    getWheelTorques() {
        return {
            left: this.leftWheelTorque || 0,
            right: this.rightWheelTorque || 0,
        };
    }

    // Set wheel torques (called after calculateOutputTorques)
    setWheelTorques(left, right) {
        this.leftWheelTorque = left;
        this.rightWheelTorque = right;
    }

    // Get state for telemetry
    getState() {
        return {
            type: this.options.type,
            lockTorque: this.lockTorque,
            lockRatio: this.lockRatio,
            speedDiff: this.rightWheelSpeed - this.leftWheelSpeed,
            biasRatio: this.getCurrentBiasRatio(),
            driftMode: this.driftMode,
            preload: this.options.initialPreload,
            targetLock: this.targetLockRatio,
        };
    }

    // Reset to initial state
    reset() {
        this.leftWheelSpeed = 0;
        this.rightWheelSpeed = 0;
        this.inputTorque = 0;
        this.lockTorque = 0;
        this.lockRatio = 0;
        this.currentLockRatio = 0;
        this.targetLockRatio = 0;
        this.torqueHistory = [];
        this.speedDiffHistory = [];
    }

    // Preset configurations for common differentials
    static getPresets() {
        return {
            // Open differential
            open: {
                type: 'open',
            },

            // Street 1.5-way (mild)
            street_15way: {
                type: 'clutch_1.5way',
                initialPreload: 40,
                accelRampAngle: 50,
                decelRampAngle: 40,
                clutchPlateCount: 6,
                clutchFriction: 0.1,
            },

            // Drift 1.5-way (aggressive)
            drift_15way: {
                type: 'clutch_1.5way',
                initialPreload: 80,
                accelRampAngle: 35,
                decelRampAngle: 25,
                clutchPlateCount: 10,
                clutchFriction: 0.14,
                driftModePreloadMult: 2.0,
                driftModeRampMult: 1.3,
            },

            // Drift 2-way (maximum lock)
            drift_2way: {
                type: 'clutch_2way',
                initialPreload: 100,
                accelRampAngle: 30,
                decelRampAngle: 30,
                clutchPlateCount: 12,
                clutchFriction: 0.15,
                driftModePreloadMult: 2.5,
                driftModeRampMult: 1.5,
            },

            // Viscous (OEM Subaru STI style)
            viscous_sti: {
                type: 'viscous',
                viscousCoeff: 800,
            },

            // Torsen (OEM Toyota GR86/GT86 style)
            torsen_gr86: {
                type: 'torsen',
                torsenBiasRatio: 3.0,
                torsenPreload: 25,
            },

            // Electronic (modern BMW M, Nissan GT-R)
            electronic_modern: {
                type: 'electronic',
                electronicMaxLock: 1.0,
                electronicResponseRate: 100,
            },

            // Welded (drift missile)
            welded: {
                type: 'clutch_2way',
                initialPreload: 500,
                accelRampAngle: 15,
                decelRampAngle: 15,
                clutchPlateCount: 20,
                clutchFriction: 0.2,
                driftModePreloadMult: 1.0,
                driftModeRampMult: 1.0,
            },
        };
    }
}

// Factory for creating differential with preset
export function createDifferential(presetName, customOptions = {}) {
    const presets = AdvancedDifferential.getPresets();
    const preset = presets[presetName] || presets.drift_15way;
    const options = { ...preset, ...customOptions };
    return new AdvancedDifferential(options);
}
