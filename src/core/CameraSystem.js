// Dynamic Chase Camera System - Drift-optimized camera with look-ahead, dynamic FOV, and smooth tracking
import * as THREE from 'three';

export class CameraSystem {
    constructor(camera, options = {}) {
        this.camera = camera;
        this.vehicle = null;

        // Camera modes
        this.mode = options.mode || 'chase'; // 'chase', 'drift', 'hood', 'cockpit', 'drone', 'tandem', 'replay', 'tv'
        this.modes = ['chase', 'drift', 'hood', 'cockpit', 'drone', 'tandem', 'replay', 'tv'];

        // Chase camera settings - DRIFT TUNED for maximum communication
        this.chaseSettings = {
            // Base position offset from car center
            baseOffset: new THREE.Vector3(0, 1.9, -7.0),
            // Minimum/maximum distance
            minDistance: 4.5,
            maxDistance: 14.0,
            // Height
            baseHeight: 1.9,
            minHeight: 1.2,
            maxHeight: 4.0,
            // Smoothing - slightly tighter for responsive drift feel
            positionLerp: 0.1,
            rotationLerp: 0.12,
            // Look-ahead
            lookAheadDistance: 10.0,
            lookAheadLerp: 0.15,
            lookAheadMaxAngle: Math.PI / 2.5, // 72 degrees max
            // Dynamic FOV
            baseFov: 72,
            minFov: 58,
            maxFov: 100,
            fovLerp: 0.1,
            fovSpeedFactor: 0.001, // More speed FOV
            fovDriftFactor: 0.25, // STRONGER drift FOV - communicates angle
            // Drift offset - camera moves to OUTSIDE of drift
            driftLateralOffset: 4.0, // More dramatic outside move
            driftOffsetLerp: 0.12, // Faster response
            // Height adjustment during drift
            driftHeightIncrease: 1.2,
            // Camera roll to communicate body lean
            driftRollFactor: 0.12, // Roll degrees per radian drift angle
            rollLerp: 0.15,
            // Collision avoidance
            collisionCheck: true,
            collisionRadius: 0.5,
            collisionOffset: 1.0,
        };

        // DRIFT CAMERA MODE - Optimized for drift angle visualization
        this.driftSettings = {
            baseOffset: new THREE.Vector3(0, 2.2, -8.5),
            minDistance: 5.0,
            maxDistance: 18.0,
            baseHeight: 2.2,
            minHeight: 1.5,
            maxHeight: 5.0,
            positionLerp: 0.08,
            rotationLerp: 0.1,
            lookAheadDistance: 15.0,
            lookAheadLerp: 0.12,
            baseFov: 78,
            minFov: 65,
            maxFov: 110,
            fovLerp: 0.08,
            fovSpeedFactor: 0.0015,
            fovDriftFactor: 0.35, // Even stronger drift FOV
            driftLateralOffset: 6.0, // Very dramatic outside move
            driftOffsetLerp: 0.1,
            driftHeightIncrease: 1.8,
            driftRollFactor: 0.18,
            rollLerp: 0.12,
            collisionCheck: true,
            collisionRadius: 0.5,
            collisionOffset: 1.0,
            // Angle indicator
            showAngleIndicator: true,
        };

        // Hood camera settings
        this.hoodSettings = {
            offset: new THREE.Vector3(0, 0.8, 1.2),
            rotationLerp: 0.15,
            fov: 80,
        };

        // Cockpit camera settings
        this.cockpitSettings = {
            offset: new THREE.Vector3(0, 0.95, 0.4),
            rotationLerp: 0.05,
            fov: 75,
            headMovement: 0.3, // Head follows G-forces
        };

        // Drone camera settings
        this.droneSettings = {
            height: 25,
            distance: 15,
            positionLerp: 0.03,
            rotationLerp: 0.05,
            fov: 60,
        };

        // Tandem camera settings - for watching drift battles
        this.tandemSettings = {
            baseOffset: new THREE.Vector3(0, 3.5, -12.0),
            minDistance: 8.0,
            maxDistance: 25.0,
            baseHeight: 3.5,
            minHeight: 2.0,
            maxHeight: 8.0,
            positionLerp: 0.05,
            rotationLerp: 0.08,
            lookAheadDistance: 20.0,
            lookAheadLerp: 0.1,
            baseFov: 70,
            minFov: 55,
            maxFov: 95,
            fovLerp: 0.08,
            fovSpeedFactor: 0.001,
            fovDriftFactor: 0.2,
            collisionCheck: true,
            collisionRadius: 1.0,
            collisionOffset: 2.0,
            // Track both cars
            trackLeadCar: true,
            trackChaseCar: true,
        };

        // Replay camera settings - cinematic angles
        this.replaySettings = {
            cameraIndex: 0,
            cameras: [
                { name: 'Chase', offset: new THREE.Vector3(0, 2.5, -10), fov: 75 },
                { name: 'Low Chase', offset: new THREE.Vector3(0, 1.0, -8), fov: 85 },
                { name: 'Side', offset: new THREE.Vector3(8, 2, 0), fov: 70 },
                { name: 'Front', offset: new THREE.Vector3(0, 1.5, 15), fov: 65 },
                { name: 'Drone', offset: new THREE.Vector3(0, 20, 0), fov: 55 },
                { name: 'Cockpit', offset: new THREE.Vector3(0, 0.95, 0.4), fov: 80 },
                { name: 'Hood', offset: new THREE.Vector3(0, 0.8, 1.2), fov: 90 },
            ],
            positionLerp: 0.08,
            rotationLerp: 0.1,
            autoCycle: false,
            cycleInterval: 5.0,
            lastCycle: 0,
        };

        // TV Director / Spectator camera - Automatic cinematic angles based on action
        this.tvSettings = {
            // Available camera angles
            angles: [
                { name: 'Wide Chase', offset: new THREE.Vector3(0, 3, -15), fov: 65, priority: 1 },
                { name: 'Low Drift', offset: new THREE.Vector3(0, 0.8, -8), fov: 95, priority: 3 },
                { name: 'Side Profile', offset: new THREE.Vector3(12, 2, 0), fov: 70, priority: 2 },
                { name: 'Front 3/4', offset: new THREE.Vector3(-8, 2, 15), fov: 60, priority: 2 },
                { name: 'Helicopter', offset: new THREE.Vector3(0, 30, 0), fov: 50, priority: 1 },
                { name: 'Inside Corner', offset: new THREE.Vector3(0, 0, 0), fov: 80, priority: 3 }, // Dynamic
                { name: 'Trackside', offset: new THREE.Vector3(0, 0, 0), fov: 75, priority: 2 }, // Dynamic
            ],
            positionLerp: 0.05,
            rotationLerp: 0.08,
            fovLerp: 0.05,
            // Auto-switching
            autoSwitch: true,
            switchInterval: 3.0,
            minSwitchInterval: 1.5,
            lastSwitch: 0,
            currentAngleIndex: 0,
            // Action detection thresholds
            highDriftAngleThreshold: 0.5, // ~28 deg
            transitionThreshold: 0.3,
            speedThreshold: 60, // km/h
            // Dynamic angle positioning
            dynamicAngleDistance: 15,
            dynamicAngleHeight: 3,
            // Smooth transitions between angles
            transitionLerp: 0.03,
            // Tandem awareness
            tandemLeadCar: null,
            trackChaseCar: true,
        };

        // State
        this.currentOffset = new THREE.Vector3();
        this.targetPosition = new THREE.Vector3();
        this.targetLookAt = new THREE.Vector3();
        this.currentFov = this.chaseSettings.baseFov;
        this.driftOffset = 0;
        this.velocityHistory = [];
        this.maxVelocityHistory = 5;

        // Shake effects
        this.shakeIntensity = 0;
        this.shakeDecay = 0.9;
        this.shakeOffset = new THREE.Vector3();

        // Input for mode switching
        this.lastModeSwitch = 0;
    }

    setVehicle(vehicle) {
        this.vehicle = vehicle;
        // Reset state on vehicle change
        this.currentOffset.set(0, 0, 0);
        this.targetPosition.set(0, 0, 0);
        this.targetLookAt.set(0, 0, 0);
        this.driftOffset = 0;
        this.velocityHistory = [];
        this.shakeIntensity = 0;
        this.shakeOffset.set(0, 0, 0);
    }

    update(delta) {
        if (!this.vehicle) {
            return;
        }

        switch (this.mode) {
            case 'chase':
                this.updateChaseCamera(delta);
                break;
            case 'drift':
                this.updateDriftCamera(delta);
                break;
            case 'hood':
                this.updateHoodCamera(delta);
                break;
            case 'cockpit':
                this.updateCockpitCamera(delta);
                break;
            case 'drone':
                this.updateDroneCamera(delta);
                break;
            case 'tandem':
                this.updateTandemCamera(delta);
                break;
            case 'replay':
                this.updateReplayCamera(delta);
                break;
            case 'tv':
                this.updateTVCamera(delta);
                break;
        }

        // Apply shake
        this.applyShake(delta);

        // Update camera - use appropriate settings for lerp
        const settings = this.getCurrentSettings();
        this.camera.position.lerp(this.targetPosition, settings.positionLerp || 0.1);
        this.camera.lookAt(this.targetLookAt);
        this.camera.fov = THREE.MathUtils.lerp(
            this.camera.fov,
            this.currentFov,
            settings.fovLerp || 0.1
        );
        this.camera.updateProjectionMatrix();
    }

    getCurrentSettings() {
        switch (this.mode) {
            case 'drift':
                return this.driftSettings;
            case 'tandem':
                return this.tandemSettings;
            case 'replay':
                return this.replaySettings;
            case 'tv':
                return this.tvSettings;
            case 'hood':
                return this.hoodSettings;
            case 'cockpit':
                return this.cockpitSettings;
            case 'drone':
                return this.droneSettings;
            default:
                return this.chaseSettings;
        }
    }

    updateChaseCamera(delta) {
        const s = this.chaseSettings;
        const vehicle = this.vehicle;
        const speed = vehicle.velocity.length();
        const speedKmh = speed * 3.6;
        const driftAngle = Math.abs(vehicle.driftAngle || 0);
        const isDrifting = vehicle.isDrifting || driftAngle > 0.15;

        // Store velocity for smoothing
        this.velocityHistory.push(vehicle.velocity.clone());
        if (this.velocityHistory.length > this.maxVelocityHistory) {
            this.velocityHistory.shift();
        }

        // Average velocity for look-ahead
        const avgVel = new THREE.Vector3();
        this.velocityHistory.forEach(v => avgVel.add(v));
        avgVel.divideScalar(this.velocityHistory.length);

        // Base offset from car
        const baseOffset = s.baseOffset.clone();

        // Dynamic distance based on speed
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 200, 0, 1);
        const dynamicDistance = THREE.MathUtils.lerp(
            s.minDistance,
            s.maxDistance,
            speedFactor * 0.7
        );
        baseOffset.z = -dynamicDistance;

        // Dynamic height based on speed and drift
        let targetHeight = s.baseHeight + speedFactor * 0.6;
        if (isDrifting) {
            targetHeight += s.driftHeightIncrease * THREE.MathUtils.clamp(driftAngle / 0.7, 0, 1);
        }
        baseOffset.y = targetHeight;

        // Look-ahead: camera looks toward velocity vector during drift
        const lookAheadTarget = vehicle.position.clone();
        if (avgVel.lengthSq() > 0.1) {
            const lookAheadDir = avgVel.clone().normalize();
            const lookAheadDist =
                s.lookAheadDistance * THREE.MathUtils.clamp(speedKmh / 100, 0.3, 1);

            // During drift, look more toward the drift direction (velocity vector)
            if (isDrifting) {
                const driftLookAhead = THREE.MathUtils.lerp(
                    0,
                    1,
                    THREE.MathUtils.clamp(driftAngle / 0.5, 0, 1)
                );
                lookAheadTarget.addScaledVector(lookAheadDir, lookAheadDist * driftLookAhead);
            } else {
                // Normal driving: slight look-ahead
                lookAheadTarget.addScaledVector(lookAheadDir, lookAheadDist * 0.3);
            }
        }

        // Drift lateral offset - camera moves to outside of drift
        let targetDriftOffset = 0;
        if (isDrifting && speedKmh > 20) {
            // Drift angle sign: positive = counter-clockwise (tail left)
            // Camera should move to outside (right for CCW drift)
            const driftSign = Math.sign(vehicle.driftAngle || 0);
            targetDriftOffset =
                -driftSign * s.driftLateralOffset * THREE.MathUtils.clamp(driftAngle / 0.6, 0, 1);
        }
        this.driftOffset = THREE.MathUtils.lerp(
            this.driftOffset,
            targetDriftOffset,
            s.driftOffsetLerp
        );

        // Apply offset in world space
        const carQuat = vehicle.quaternion.clone();
        const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(carQuat);
        const upVec = new THREE.Vector3(0, 1, 0);
        const forwardVec = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);

        this.currentOffset.lerp(baseOffset, s.positionLerp);

        this.targetPosition
            .copy(vehicle.position)
            .addScaledVector(forwardVec, this.currentOffset.z)
            .addScaledVector(upVec, this.currentOffset.y)
            .addScaledVector(rightVec, this.currentOffset.x + this.driftOffset);

        // Collision avoidance - raycast from target to car
        if (s.collisionCheck && this.vehicle.world) {
            const toCar = vehicle.position.clone().sub(this.targetPosition);
            const dist = toCar.length();
            if (dist > s.collisionRadius) {
                const dir = toCar.normalize();
                const raycast = this.vehicle.world.raycast(
                    this.targetPosition,
                    dir,
                    dist - s.collisionRadius
                );
                if (raycast.hit) {
                    this.targetPosition.copy(raycast.point).addScaledVector(dir, s.collisionOffset);
                }
            }
        }

        // Look-at target with smoothing
        this.targetLookAt.lerp(lookAheadTarget, s.lookAheadLerp);

        // Dynamic FOV
        let targetFov = s.baseFov;
        targetFov += speedKmh * s.fovSpeedFactor;
        if (isDrifting) {
            targetFov += THREE.MathUtils.radToDeg(driftAngle) * s.fovDriftFactor;
        }
        targetFov = THREE.MathUtils.clamp(targetFov, s.minFov, s.maxFov);
        this.currentFov = targetFov;

        // Camera roll - communicates body lean during drift
        if (s.driftRollFactor && driftAngle > 0.1) {
            const driftSign = Math.sign(vehicle.driftAngle || 0);
            const targetRoll = -driftSign * driftAngle * s.driftRollFactor;
            this.targetRoll = THREE.MathUtils.lerp(this.targetRoll || 0, targetRoll, s.rollLerp);
            this.camera.rotation.z = this.targetRoll;
        } else {
            this.targetRoll = THREE.MathUtils.lerp(this.targetRoll || 0, 0, s.rollLerp);
            this.camera.rotation.z = this.targetRoll;
        }
    }

    updateHoodCamera(delta) {
        const s = this.hoodSettings;
        const vehicle = this.vehicle;

        const carQuat = vehicle.quaternion.clone();
        const forwardVec = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);
        const upVec = new THREE.Vector3(0, 1, 0);

        this.targetPosition
            .copy(vehicle.position)
            .addScaledVector(upVec, s.offset.y)
            .addScaledVector(forwardVec, s.offset.z);

        this.targetLookAt.copy(vehicle.position).addScaledVector(forwardVec, 20);

        this.currentFov = s.fov;
    }

    updateCockpitCamera(delta) {
        const s = this.cockpitSettings;
        const vehicle = this.vehicle;
        const speed = vehicle.velocity.length();
        const speedKmh = speed * 3.6;

        // Head movement based on G-forces
        const latG = Math.abs(vehicle.forces?.x || 0) / (vehicle.mass * 9.81);
        const longG = Math.abs(vehicle.forces?.z || 0) / (vehicle.mass * 9.81);

        const carQuat = vehicle.quaternion.clone();
        const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(carQuat);
        const upVec = new THREE.Vector3(0, 1, 0);
        const forwardVec = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);

        const headOffset = new THREE.Vector3();
        headOffset.addScaledVector(
            rightVec,
            -latG * s.headMovement * Math.sign(vehicle.forces?.x || 0)
        );
        headOffset.addScaledVector(
            forwardVec,
            -longG * s.headMovement * 0.5 * Math.sign(vehicle.forces?.z || 0)
        );

        this.targetPosition
            .copy(vehicle.position)
            .addScaledVector(upVec, s.offset.y)
            .addScaledVector(forwardVec, s.offset.z)
            .add(headOffset);

        this.targetLookAt.copy(vehicle.position).addScaledVector(forwardVec, 30).add(headOffset);

        this.currentFov = s.fov;
    }

    updateDroneCamera(delta) {
        const s = this.droneSettings;
        const vehicle = this.vehicle;

        const targetPos = vehicle.position.clone();
        targetPos.y += s.height;

        this.targetPosition.lerp(targetPos, s.positionLerp);
        this.targetLookAt.lerp(vehicle.position, s.rotationLerp);
        this.currentFov = s.fov;
    }

    // DRIFT CAMERA MODE - Optimized for drift angle visualization with dramatic outside view
    updateDriftCamera(delta) {
        const s = this.driftSettings;
        const vehicle = this.vehicle;
        const speed = vehicle.velocity.length();
        const speedKmh = speed * 3.6;
        const driftAngle = vehicle.driftAngle || 0;
        const driftAngleAbs = Math.abs(driftAngle);
        const isDrifting = vehicle.isDrifting || driftAngleAbs > 0.15;

        // Store velocity for smoothing
        this.velocityHistory.push(vehicle.velocity.clone());
        if (this.velocityHistory.length > this.maxVelocityHistory) {
            this.velocityHistory.shift();
        }

        // Average velocity for look-ahead
        const avgVel = new THREE.Vector3();
        this.velocityHistory.forEach(v => avgVel.add(v));
        avgVel.divideScalar(this.velocityHistory.length);

        // Base offset from car
        const baseOffset = s.baseOffset.clone();

        // Dynamic distance based on speed
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 200, 0, 1);
        const dynamicDistance = THREE.MathUtils.lerp(
            s.minDistance,
            s.maxDistance,
            speedFactor * 0.8
        );
        baseOffset.z = -dynamicDistance;

        // Dynamic height based on speed and drift
        let targetHeight = s.baseHeight + speedFactor * 0.8;
        if (isDrifting) {
            targetHeight +=
                s.driftHeightIncrease * THREE.MathUtils.clamp(driftAngleAbs / 0.7, 0, 1);
        }
        baseOffset.y = targetHeight;

        // Look-ahead: camera looks toward velocity vector during drift
        const lookAheadTarget = vehicle.position.clone();
        if (avgVel.lengthSq() > 0.1) {
            const lookAheadDir = avgVel.clone().normalize();
            const lookAheadDist =
                s.lookAheadDistance * THREE.MathUtils.clamp(speedKmh / 60, 0.5, 1);

            // During drift, look strongly toward the drift direction
            if (isDrifting) {
                const driftLookAhead = THREE.MathUtils.lerp(
                    0,
                    1,
                    THREE.MathUtils.clamp(driftAngleAbs / 0.35, 0, 1)
                );
                lookAheadTarget.addScaledVector(lookAheadDir, lookAheadDist * driftLookAhead);

                // Add lateral offset to look-ahead based on drift direction
                const carQuat = vehicle.quaternion.clone();
                const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(carQuat);
                const driftLookAside = Math.sign(driftAngle) * driftAngleAbs * 3;
                lookAheadTarget.addScaledVector(rightVec, driftLookAside);
            } else {
                lookAheadTarget.addScaledVector(lookAheadDir, lookAheadDist * 0.4);
            }
        }

        // Drift lateral offset - camera moves dramatically to outside of drift
        let targetDriftOffset = 0;
        if (isDrifting && speedKmh > 10) {
            const driftSign = Math.sign(driftAngle);
            targetDriftOffset =
                -driftSign *
                s.driftLateralOffset *
                THREE.MathUtils.clamp(driftAngleAbs / 0.45, 0, 1);
        }
        this.driftOffset = THREE.MathUtils.lerp(
            this.driftOffset,
            targetDriftOffset,
            s.driftOffsetLerp
        );

        // Apply offset in world space
        const carQuat = vehicle.quaternion.clone();
        const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(carQuat);
        const upVec = new THREE.Vector3(0, 1, 0);
        const forwardVec = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);

        this.currentOffset.lerp(baseOffset, s.positionLerp);

        this.targetPosition
            .copy(vehicle.position)
            .addScaledVector(forwardVec, this.currentOffset.z)
            .addScaledVector(upVec, this.currentOffset.y)
            .addScaledVector(rightVec, this.currentOffset.x + this.driftOffset);

        // Collision avoidance
        if (s.collisionCheck && this.vehicle.world) {
            const toCar = vehicle.position.clone().sub(this.targetPosition);
            const dist = toCar.length();
            if (dist > s.collisionRadius) {
                const dir = toCar.normalize();
                const raycast = this.vehicle.world.raycast(
                    this.targetPosition,
                    dir,
                    dist - s.collisionRadius
                );
                if (raycast.hit) {
                    this.targetPosition.copy(raycast.point).addScaledVector(dir, s.collisionOffset);
                }
            }
        }

        // Look-at target with smoothing
        this.targetLookAt.lerp(lookAheadTarget, s.lookAheadLerp);

        // Dynamic FOV - very responsive to drift angle
        let targetFov = s.baseFov;
        targetFov += speedKmh * s.fovSpeedFactor;
        if (isDrifting) {
            targetFov += THREE.MathUtils.radToDeg(driftAngleAbs) * s.fovDriftFactor;

            // Additional FOV boost during transitions
            if (vehicle.driftPhase === 'transition' || vehicle.driftPhase === 'building') {
                targetFov += 5;
            }
        }
        targetFov = THREE.MathUtils.clamp(targetFov, s.minFov, s.maxFov);
        this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, s.fovLerp);

        // Camera roll - communicates body lean during drift (stronger in drift mode)
        if (s.driftRollFactor && driftAngleAbs > 0.08) {
            const driftSign = Math.sign(driftAngle);
            // Add dynamic roll based on lateral G and drift angle
            const lateralG = vehicle.forces
                ? Math.abs(vehicle.forces.x) / (vehicle.mass * 9.81)
                : 0;
            const targetRoll = -driftSign * (driftAngleAbs * s.driftRollFactor + lateralG * 0.08);
            this.targetRoll = THREE.MathUtils.lerp(this.targetRoll || 0, targetRoll, s.rollLerp);
            this.camera.rotation.z = this.targetRoll;
        } else {
            this.targetRoll = THREE.MathUtils.lerp(this.targetRoll || 0, 0, s.rollLerp * 1.5);
            this.camera.rotation.z = this.targetRoll;
        }
    }

    // TANDEM CAMERA MODE - Tracks both lead and chase cars in drift battles
    updateTandemCamera(delta) {
        const s = this.tandemSettings;
        const vehicle = this.vehicle;

        // Get lead car if available (from tandem AI)
        const leadCar = this.tandemLeadCar || (this.vehicle.world && this.vehicle.world.tandemLead);

        if (leadCar && leadCar.position) {
            // Position camera between both cars
            const midPoint = vehicle.position.clone().add(leadCar.position).multiplyScalar(0.5);
            const toLead = leadCar.position.clone().sub(vehicle.position);
            const gap = toLead.length();

            // Camera height based on gap
            const targetHeight = THREE.MathUtils.lerp(
                s.minHeight,
                s.maxHeight,
                THREE.MathUtils.clamp(gap / 20, 0, 1)
            );

            // Camera behind midpoint, looking at midpoint
            const avgVel = vehicle.velocity
                .clone()
                .add(leadCar.velocity || new THREE.Vector3())
                .multiplyScalar(0.5);
            const backDir =
                avgVel.lengthSq() > 0.1
                    ? avgVel.clone().normalize().negate()
                    : new THREE.Vector3(0, 0, -1);

            const distance = THREE.MathUtils.lerp(
                s.minDistance,
                s.maxDistance,
                THREE.MathUtils.clamp(gap / 30, 0, 1)
            );

            const targetPos = midPoint
                .clone()
                .addScaledVector(backDir, distance)
                .addScaledVector(new THREE.Vector3(0, 1, 0), targetHeight);

            this.targetPosition.lerp(targetPos, s.positionLerp);
            this.targetLookAt.lerp(midPoint, s.rotationLerp);

            // Dynamic FOV based on gap
            this.currentFov = THREE.MathUtils.lerp(
                s.minFov,
                s.maxFov,
                THREE.MathUtils.clamp(gap / 25, 0, 1)
            );
        } else {
            // Fallback to chase camera
            this.updateChaseCamera(delta);
        }
    }

    // REPLAY CAMERA MODE - Cinematic camera angles for replay playback
    updateReplayCamera(delta) {
        const s = this.replaySettings;
        const vehicle = this.vehicle;

        // Auto-cycle cameras if enabled
        if (s.autoCycle) {
            s.lastCycle += delta;
            if (s.lastCycle >= s.cycleInterval) {
                s.lastCycle = 0;
                this.nextReplayCamera();
            }
        }

        const cam = s.cameras[s.cameraIndex];
        const carQuat = vehicle.quaternion.clone();
        const forwardVec = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);
        const upVec = new THREE.Vector3(0, 1, 0);
        const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(carQuat);

        const targetPos = vehicle.position
            .clone()
            .addScaledVector(forwardVec, cam.offset.z)
            .addScaledVector(upVec, cam.offset.y)
            .addScaledVector(rightVec, cam.offset.x);

        // Look slightly ahead of car
        const lookTarget = vehicle.position.clone().addScaledVector(forwardVec, 15);

        this.targetPosition.lerp(targetPos, s.positionLerp);
        this.targetLookAt.lerp(lookTarget, s.rotationLerp);
        this.currentFov = cam.fov;
    }

    nextReplayCamera() {
        const s = this.replaySettings;
        s.cameraIndex = (s.cameraIndex + 1) % s.cameras.length;
    }

    prevReplayCamera() {
        const s = this.replaySettings;
        s.cameraIndex = (s.cameraIndex - 1 + s.cameras.length) % s.cameras.length;
    }

    setTandemLeadCar(leadCar) {
        this.tandemLeadCar = leadCar;
    }

    // TV DIRECTOR CAMERA - Automatic cinematic angles based on drift action
    updateTVCamera(delta) {
        const s = this.tvSettings;
        const vehicle = this.vehicle;
        const speed = vehicle.velocity.length();
        const speedKmh = speed * 3.6;
        const driftAngle = vehicle.driftAngle || 0;
        const driftAngleAbs = Math.abs(driftAngle);
        const isDrifting = vehicle.isDrifting || driftAngleAbs > 0.15;
        const isTransitioning = vehicle.transitioning || false;
        const rearSlip = Math.max(
            Math.abs(vehicle.wheels?.rl?.slipRatio || 0),
            Math.abs(vehicle.wheels?.rr?.slipRatio || 0)
        );

        // Check for tandem lead car
        const leadCar = this.tandemLeadCar || (this.vehicle.world && this.vehicle.world.tandemLead);

        // Determine action intensity
        let actionIntensity = 0;
        let actionType = 'cruise'; // 'cruise', 'drift', 'transition', 'high_angle', 'tandem'

        if (isDrifting) {
            actionIntensity = driftAngleAbs;
            actionType = 'drift';

            if (driftAngleAbs > s.highDriftAngleThreshold) {
                actionType = 'high_angle';
                actionIntensity = driftAngleAbs;
            }

            if (isTransitioning) {
                actionType = 'transition';
                actionIntensity = 1.0;
            }
        }

        if (leadCar && s.trackChaseCar) {
            const gap = vehicle.position.distanceTo(leadCar.position);
            if (gap < 15 && isDrifting) {
                actionType = 'tandem';
                actionIntensity = Math.max(actionIntensity, 1.5 - gap / 15);
            }
        }

        // Auto-switch camera angles based on action
        if (s.autoSwitch) {
            s.lastSwitch += delta;

            // Determine desired camera angle based on action
            let desiredAngleIndex = 0;
            let minSwitchInterval = s.minSwitchInterval;

            switch (actionType) {
                case 'high_angle':
                    // Low drift camera for high angle shots
                    desiredAngleIndex = 1; // Low Drift
                    minSwitchInterval = 2.0;
                    break;
                case 'transition':
                    // Side profile for transitions
                    desiredAngleIndex = 2; // Side Profile
                    minSwitchInterval = 1.5;
                    break;
                case 'tandem':
                    // Wide chase for tandem
                    desiredAngleIndex = 0; // Wide Chase
                    minSwitchInterval = 2.5;
                    break;
                case 'drift':
                    // Mix of low drift and side
                    desiredAngleIndex = Math.random() < 0.6 ? 1 : 2;
                    minSwitchInterval = 3.0;
                    break;
                default:
                    // Cruise - wide chase or helicopter
                    desiredAngleIndex = speedKmh > 100 ? 4 : 0;
                    minSwitchInterval = s.switchInterval;
            }

            // Switch if enough time has passed and angle is different
            if (s.lastSwitch >= minSwitchInterval && desiredAngleIndex !== s.currentAngleIndex) {
                s.currentAngleIndex = desiredAngleIndex;
                s.lastSwitch = 0;
            }

            // Also occasionally switch for variety during same action
            if (s.lastSwitch >= minSwitchInterval * 2) {
                // Pick a different angle with same priority
                const currentAngle = s.angles[s.currentAngleIndex];
                const alternatives = s.angles
                    .map((a, i) => ({ angle: a, index: i }))
                    .filter(
                        a =>
                            a.angle.priority === currentAngle.priority &&
                            a.index !== s.currentAngleIndex
                    );

                if (alternatives.length > 0 && Math.random() < 0.3) {
                    const chosen = alternatives[Math.floor(Math.random() * alternatives.length)];
                    s.currentAngleIndex = chosen.index;
                    s.lastSwitch = 0;
                }
            }
        }

        const cam = s.angles[s.currentAngleIndex];
        const carQuat = vehicle.quaternion.clone();
        const forwardVec = new THREE.Vector3(0, 0, 1).applyQuaternion(carQuat);
        const upVec = new THREE.Vector3(0, 1, 0);
        const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(carQuat);

        let targetPos, lookTarget;

        // Handle dynamic angles (Inside Corner, Trackside)
        if (cam.name === 'Inside Corner' || cam.name === 'Trackside') {
            // Position at upcoming corner apex
            const lookAheadDist = s.dynamicAngleDistance;
            const cornerPos = vehicle.position.clone().addScaledVector(forwardVec, lookAheadDist);
            cornerPos.y += s.dynamicAngleHeight;

            if (cam.name === 'Inside Corner') {
                // Inside of corner - offset perpendicular to velocity
                const velDir = vehicle.velocity.clone().normalize();
                const perp = new THREE.Vector3(-velDir.z, 0, velDir.x);
                cornerPos.addScaledVector(perp, -8); // Inside
            } else {
                // Trackside - outside of corner
                const velDir = vehicle.velocity.clone().normalize();
                const perp = new THREE.Vector3(-velDir.z, 0, velDir.x);
                cornerPos.addScaledVector(perp, 12); // Outside
            }

            targetPos = cornerPos;
            lookTarget = vehicle.position.clone().addScaledVector(forwardVec, 10);
        } else if (leadCar && actionType === 'tandem' && s.trackChaseCar) {
            // Tandem camera - between both cars
            const midPoint = vehicle.position.clone().add(leadCar.position).multiplyScalar(0.5);
            const avgVel = vehicle.velocity
                .clone()
                .add(leadCar.velocity || new THREE.Vector3())
                .multiplyScalar(0.5);
            const backDir =
                avgVel.lengthSq() > 0.1
                    ? avgVel.clone().normalize().negate()
                    : new THREE.Vector3(0, 0, -1);
            const distance = THREE.MathUtils.lerp(
                12,
                25,
                THREE.MathUtils.clamp(vehicle.position.distanceTo(leadCar.position) / 30, 0, 1)
            );

            targetPos = midPoint
                .clone()
                .addScaledVector(backDir, distance)
                .addScaledVector(
                    upVec,
                    THREE.MathUtils.lerp(
                        3,
                        8,
                        THREE.MathUtils.clamp(
                            vehicle.position.distanceTo(leadCar.position) / 20,
                            0,
                            1
                        )
                    )
                );
            lookTarget = midPoint;
        } else {
            // Standard offset-based camera
            targetPos = vehicle.position
                .clone()
                .addScaledVector(forwardVec, cam.offset.z)
                .addScaledVector(upVec, cam.offset.y)
                .addScaledVector(rightVec, cam.offset.x);

            // Look slightly ahead of car
            lookTarget = vehicle.position.clone().addScaledVector(forwardVec, 15);
        }

        // Dynamic FOV based on action
        let targetFov = cam.fov;
        if (actionType === 'high_angle') {
            targetFov += 15; // Wider for high angle
        } else if (actionType === 'transition') {
            targetFov += 10;
        }

        // Smooth transitions
        this.targetPosition.lerp(targetPos, s.transitionLerp);
        this.targetLookAt.lerp(lookTarget, s.rotationLerp);
        this.currentFov = THREE.MathUtils.lerp(this.currentFov, targetFov, s.fovLerp);

        // Add subtle roll during drift
        if (isDrifting && driftAngleAbs > 0.2) {
            const driftSign = Math.sign(driftAngle);
            const targetRoll = -driftSign * driftAngleAbs * 0.08;
            this.targetRoll = THREE.MathUtils.lerp(this.targetRoll || 0, targetRoll, 0.1);
            this.camera.rotation.z = this.targetRoll;
        } else {
            this.targetRoll = THREE.MathUtils.lerp(this.targetRoll || 0, 0, 0.1);
            this.camera.rotation.z = this.targetRoll;
        }
    }

    applyShake(delta) {
        if (this.shakeIntensity > 0.001) {
            this.shakeOffset.set(
                (Math.random() - 0.5) * this.shakeIntensity,
                (Math.random() - 0.5) * this.shakeIntensity * 0.5,
                (Math.random() - 0.5) * this.shakeIntensity * 0.3
            );
            this.targetPosition.add(this.shakeOffset);
            this.shakeIntensity *= this.shakeDecay;
        } else {
            this.shakeIntensity = 0;
            this.shakeOffset.set(0, 0, 0);
        }
    }

    addShake(intensity) {
        this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    }

    setMode(mode) {
        if (this.modes.includes(mode)) {
            this.mode = mode;
            // Reset smoothing on mode switch
            this.driftOffset = 0;
            this.velocityHistory = [];
        }
    }

    nextMode() {
        const idx = this.modes.indexOf(this.mode);
        this.setMode(this.modes[(idx + 1) % this.modes.length]);
    }

    prevMode() {
        const idx = this.modes.indexOf(this.mode);
        this.setMode(this.modes[(idx - 1 + this.modes.length) % this.modes.length]);
    }

    // Settings getters/setters for UI
    getSettings() {
        return {
            mode: this.mode,
            chase: { ...this.chaseSettings },
            drift: { ...this.driftSettings },
            hood: { ...this.hoodSettings },
            cockpit: { ...this.cockpitSettings },
            drone: { ...this.droneSettings },
            tandem: { ...this.tandemSettings },
            replay: { ...this.replaySettings },
            tv: { ...this.tvSettings },
        };
    }

    updateSettings(category, settings) {
        if (this[category + 'Settings']) {
            Object.assign(this[category + 'Settings'], settings);
        }
    }
}
