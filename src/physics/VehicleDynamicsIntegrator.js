// Vehicle Dynamics Integrator - Unified physics integration layer
// Ensures all advanced systems (tires, diff, clutch, engine, aero, suspension, surface) work together correctly

import * as THREE from 'three';

export class VehicleDynamicsIntegrator {
    constructor(options = {}) {
        this.options = {
            // Integration settings
            subSteps: 4, // Physics sub-steps per frame
            maxSubStepDt: 0.005, // Max dt per sub-step (200Hz)

            // Tire model
            useTireModelV2: true,

            // Feature toggles (can be disabled for performance)
            enableDifferential: true,
            enableClutch: true,
            enableEngine: true,
            enableAerodynamics: true,
            enableSuspensionKinematics: true,
            enableTrackSurface: true,
            enableWetWeather: true,

            // Drift assistance
            counterSteerAssist: true,
            counterSteerGain: 0.68,
            counterSteerRate: 18,
            driftAngleSmoothing: 0.05,

            // Stability
            velocityClamp: 100, // m/s max
            angularVelocityClamp: 20, // rad/s max

            ...options,
        };

        // References to subsystems (set externally)
        this.tireModels = null; // { fl, fr, rl, rr } TireModelV2 instances
        this.differential = null; // AdvancedDifferential
        this.clutchSystem = null; // ClutchSystem
        this.engineTransmission = null; // EngineTransmission
        this.aerodynamics = null; // Aerodynamics
        this.suspensionKinematics = null; // SuspensionKinematics
        this.trackSurfaceDetail = null; // TrackSurfaceDetail
        this.wetWeatherPhysics = null; // WetWeatherPhysics

        // Vehicle state (updated each frame)
        this.state = {
            // Position/orientation
            position: new THREE.Vector3(),
            velocity: new THREE.Vector3(),
            quaternion: new THREE.Quaternion(),
            angularVelocity: new THREE.Vector3(),

            // Inputs
            throttle: 0,
            brake: 0,
            clutch: 0,
            handbrake: false,
            steeringAngle: 0,
            shiftUp: false,
            shiftDown: false,

            // Wheel state
            wheels: {
                fl: {
                    position: new THREE.Vector3(),
                    velocity: new THREE.Vector3(),
                    angularVelocity: 0,
                    steering: 0,
                    load: 3000,
                    slipAngle: 0,
                    slipRatio: 0,
                    camber: 0,
                },
                fr: {
                    position: new THREE.Vector3(),
                    velocity: new THREE.Vector3(),
                    angularVelocity: 0,
                    steering: 0,
                    load: 3000,
                    slipAngle: 0,
                    slipRatio: 0,
                    camber: 0,
                },
                rl: {
                    position: new THREE.Vector3(),
                    velocity: new THREE.Vector3(),
                    angularVelocity: 0,
                    steering: 0,
                    load: 3000,
                    slipAngle: 0,
                    slipRatio: 0,
                    camber: 0,
                },
                rr: {
                    position: new THREE.Vector3(),
                    velocity: new THREE.Vector3(),
                    angularVelocity: 0,
                    steering: 0,
                    load: 3000,
                    slipAngle: 0,
                    slipRatio: 0,
                    camber: 0,
                },
            },

            // Derived state
            speed: 0,
            speedKmh: 0,
            driftAngle: 0,
            lateralAccel: 0,
            longitudinalAccel: 0,
            yawRate: 0,
            chassisRoll: 0,
            chassisPitch: 0,

            // Engine
            engineRPM: 800,
            gear: 1,
            boost: 0,
            engineTorque: 0,
            engineLoad: 0,
            engineTemp: 90,

            // Clutch
            clutchPosition: 0,
            clutchSlip: 0,
            clutchTorque: 0,
            clutchEngagement: 1,
            clutchTemp: 20,

            // Differential
            diffLockRatio: 0,
            diffBiasRatio: 1,
            diffLockTorque: 0,

            // Aero
            dragForce: 0,
            downforceFront: 0,
            downforceRear: 0,
            totalDownforce: 0,
            aeroBalance: 0.5,

            // Suspension kinematics
            frontCamber: 0,
            rearCamber: 0,
            frontToe: 0,
            rearToe: 0,

            // Surface
            surfaceGrip: 1.0,
            surfaceRoughness: 0.002,
            onCurb: false,
            curbType: null,
            onRumbleStrip: false,

            // Wet weather
            wetGripMult: 1.0,
            hydroplaning: { fl: false, fr: false, rl: false, rr: false },

            // FFB
            aligningMoment: 0,
            pneumaticTrail: 0.02,
            verticalLoad: [3000, 3000, 3000, 3000],
            frontSlipAngle: 0,
            rearSlipAngle: 0,
            frontSlipRatio: 0,
            rearSlipRatio: 0,

            // Flags
            isDrifting: false,
            transitioning: false,
            transitionDirection: 0,
            shifting: false,
            flatShifting: false,
            launchActive: false,
            antiLagActive: false,

            // Damage/wear
            clutchWear: 0,
            tireWear: { fl: 0, fr: 0, rl: 0, rr: 0 },
            engineHealth: 1.0,
        };

        // Previous state for derivatives
        this.prevState = { ...this.state };
        this.prevWheelSpeeds = { fl: 0, fr: 0, rl: 0, rr: 0 };

        // Accumulators
        this.forces = new THREE.Vector3();
        this.torque = new THREE.Vector3();
        this.wheelTorques = { fl: 0, fr: 0, rl: 0, rr: 0 };
    }

    // Set subsystem references
    setSubsystems(subsystems) {
        if (subsystems.tireModels) {
            this.tireModels = subsystems.tireModels;
        }
        if (subsystems.differential) {
            this.differential = subsystems.differential;
        }
        if (subsystems.clutchSystem) {
            this.clutchSystem = subsystems.clutchSystem;
        }
        if (subsystems.engineTransmission) {
            this.engineTransmission = subsystems.engineTransmission;
        }
        if (subsystems.aerodynamics) {
            this.aerodynamics = subsystems.aerodynamics;
        }
        if (subsystems.suspensionKinematics) {
            this.suspensionKinematics = subsystems.suspensionKinematics;
        }
        if (subsystems.trackSurfaceDetail) {
            this.trackSurfaceDetail = subsystems.trackSurfaceDetail;
        }
        if (subsystems.wetWeatherPhysics) {
            this.wetWeatherPhysics = subsystems.wetWeatherPhysics;
        }
    }

    // Main integration step
    integrate(deltaTime, inputs) {
        // Update inputs
        this.updateInputs(inputs);

        // Sub-stepping for stability
        const subSteps = this.options.subSteps;
        const subDt = deltaTime / subSteps;

        for (let i = 0; i < subSteps; i++) {
            this.integrateSubStep(subDt);
        }

        // Update derived state
        this.updateDerivedState();

        // Store previous state
        this.storePreviousState();

        return this.getOutputState();
    }

    updateInputs(inputs) {
        this.state.throttle = inputs.throttle || 0;
        this.state.brake = inputs.brake || 0;
        this.state.clutch = inputs.clutch || 0;
        this.state.handbrake = inputs.handbrake || false;
        this.state.steeringAngle = inputs.steeringAngle || 0;
        this.state.shiftUp = inputs.shiftUp || false;
        this.state.shiftDown = inputs.shiftDown || false;
    }

    integrateSubStep(dt) {
        // 1. Update suspension kinematics (camber, toe, roll centers)
        if (this.options.enableSuspensionKinematics && this.suspensionKinematics) {
            this.updateSuspensionKinematics(dt);
        }

        // 2. Get surface properties at each wheel
        if (this.options.enableTrackSurface && this.trackSurfaceDetail) {
            this.updateTrackSurface(dt);
        }

        // 3. Update wet weather physics
        if (this.options.enableWetWeather && this.wetWeatherPhysics) {
            this.updateWetWeather(dt);
        }

        // 4. Calculate wheel loads (weight transfer + aero + suspension)
        this.calculateWheelLoads(dt);

        // 5. Calculate wheel kinematics (slip angles, slip ratios)
        this.calculateWheelKinematics(dt);

        // 6. Update tire models (forces, temps, wear)
        if (this.options.useTireModelV2 && this.tireModels) {
            this.updateTireModels(dt);
        }

        // 7. Update engine & transmission
        if (this.options.enableEngine && this.engineTransmission) {
            this.updateEngineTransmission(dt);
        }

        // 8. Update clutch system
        if (this.options.enableClutch && this.clutchSystem) {
            this.updateClutchSystem(dt);
        }

        // 9. Update differential
        if (this.options.enableDifferential && this.differential) {
            this.updateDifferential(dt);
        }

        // 10. Update aerodynamics
        if (this.options.enableAerodynamics && this.aerodynamics) {
            this.updateAerodynamics(dt);
        }

        // 11. Apply forces to chassis
        this.applyChassisForces(dt);

        // 12. Integrate rigid body motion
        this.integrateRigidBody(dt);
    }

    updateSuspensionKinematics(dt) {
        const kin = this.suspensionKinematics.update(dt, {
            rideHeightFront: this.state.wheels.fl.position.y + 0.33, // approx
            rideHeightRear: this.state.wheels.rl.position.y + 0.33,
            steeringAngle: this.state.steeringAngle,
            chassisRoll: this.state.chassisRoll,
            chassisPitch: this.state.chassisPitch,
            lateralAccel: this.state.lateralAccel,
            longitudinalAccel: this.state.longitudinalAccel,
        });

        this.state.frontCamber = kin.front.camber;
        this.state.rearCamber = kin.rear.camber;
        this.state.frontToe = kin.front.toe;
        this.state.rearToe = kin.rear.toe;
    }

    updateTrackSurface(dt) {
        // Get surface data from track surface detail
        const surfaceData = this.state.surfaceData;
        if (!surfaceData) {
            return;
        }

        // Average grip from all wheels
        const grips = Object.values(surfaceData).map(d => d.grip || 1);
        this.state.surfaceGrip = grips.reduce((a, b) => a + b, 0) / grips.length;
        this.state.surfaceRoughness =
            Object.values(surfaceData).reduce((a, b) => a + (b.roughness || 0.002), 0) / 4;
        this.state.onCurb = Object.values(surfaceData).some(d => d.onCurb);
        this.state.curbType = Object.values(surfaceData).find(d => d.curbType)?.curbType || null;
        this.state.onRumbleStrip = Object.values(surfaceData).some(
            d => d.surfaceType === 'rumble_strip'
        );
    }

    updateWetWeather(dt) {
        if (!this.wetWeatherPhysics) {
            return;
        }

        const hydroState = this.wetWeatherPhysics.getHydroplaningState?.('player') || {};
        this.state.hydroplaning = hydroState;

        const vehicle = {
            position: this.state.position,
            chassisBody: { position: this.state.position },
        };
        const waterDepths = this.wetWeatherPhysics.getWaterDepthData?.(vehicle) || {};

        // Calculate wet grip multiplier
        let totalWetMult = 0;
        for (const key of ['fl', 'fr', 'rl', 'rr']) {
            totalWetMult += this.wetWeatherPhysics.getWetGripMultiplier?.(vehicle, key) || 1;
        }
        this.state.wetGripMult = totalWetMult / 4;
    }

    calculateWheelLoads(dt) {
        const mass = 1500; // kg
        const cgHeight = 0.45;
        const wheelbase = 2.65;
        const trackWidth = 1.55;
        const weightDistFront = 0.52;

        // Static loads
        const staticFront = (mass * 9.81 * weightDistFront) / 2;
        const staticRear = (mass * 9.81 * (1 - weightDistFront)) / 2;

        // Longitudinal weight transfer
        const longTransfer = (mass * this.state.longitudinalAccel * cgHeight) / wheelbase;

        // Lateral weight transfer
        const latTransferFront = ((mass * this.state.lateralAccel * cgHeight) / trackWidth) * 0.55;
        const latTransferRear = ((mass * this.state.lateralAccel * cgHeight) / trackWidth) * 0.45;

        // Aero loads
        const aeroFront = this.state.downforceFront / 2;
        const aeroRear = this.state.downforceRear / 2;

        // Calculate per-wheel loads
        this.state.wheels.fl.load = staticFront - longTransfer / 2 - latTransferFront + aeroFront;
        this.state.wheels.fr.load = staticFront - longTransfer / 2 + latTransferFront + aeroFront;
        this.state.wheels.rl.load = staticRear + longTransfer / 2 - latTransferRear + aeroRear;
        this.state.wheels.rr.load = staticRear + longTransfer / 2 + latTransferRear + aeroRear;

        // Clamp to reasonable values
        for (const key of ['fl', 'fr', 'rl', 'rr']) {
            this.state.wheels[key].load = Math.max(100, this.state.wheels[key].load);
        }

        // Store for FFB
        this.state.verticalLoad = [
            this.state.wheels.fl.load,
            this.state.wheels.fr.load,
            this.state.wheels.rl.load,
            this.state.wheels.rr.load,
        ];
    }

    calculateWheelKinematics(dt) {
        // Transform velocity to wheel local space
        const q = this.state.quaternion;
        const localVel = new THREE.Vector3()
            .copy(this.state.velocity)
            .applyQuaternion(q.clone().invert());

        // Wheel positions relative to CG
        const wheelPositions = {
            fl: new THREE.Vector3(-0.775, 0, 1.325),
            fr: new THREE.Vector3(0.775, 0, 1.325),
            rl: new THREE.Vector3(-0.775, 0, -1.325),
            rr: new THREE.Vector3(0.775, 0, -1.325),
        };

        // Calculate wheel velocities (including yaw rotation)
        for (const [key, pos] of Object.entries(wheelPositions)) {
            const wheel = this.state.wheels[key];

            // Velocity at wheel center = chassis velocity + angular velocity × position
            const rotVel = new THREE.Vector3().crossVectors(this.state.angularVelocity, pos);
            const wheelVel = new THREE.Vector3().addVectors(this.state.velocity, rotVel);

            // Transform to wheel local space
            const wheelQuat = q.clone();
            if (key === 'fl' || key === 'fr') {
                // Apply steering rotation
                const steerQuat = new THREE.Quaternion().setFromAxisAngle(
                    new THREE.Vector3(0, 1, 0),
                    wheel.steering
                );
                wheelQuat.multiply(steerQuat);
            }

            const localWheelVel = wheelVel.clone().applyQuaternion(wheelQuat.clone().invert());

            // Slip ratio (longitudinal)
            const wheelSpeed = wheel.angularVelocity * 0.33; // tire radius
            const longSpeed = -localWheelVel.z; // Forward in local space
            wheel.slipRatio = longSpeed > 0.1 ? (wheelSpeed - longSpeed) / longSpeed : 0;

            // Slip angle (lateral)
            const latSpeed = localWheelVel.x;
            if (Math.abs(longSpeed) > 0.5) {
                wheel.slipAngle = Math.atan2(latSpeed, Math.abs(longSpeed));
            } else {
                wheel.slipAngle = 0;
            }

            wheel.velocity.copy(wheelVel);
        }

        // Average slip angles for state
        this.state.frontSlipAngle =
            (this.state.wheels.fl.slipAngle + this.state.wheels.fr.slipAngle) / 2;
        this.state.rearSlipAngle =
            (this.state.wheels.rl.slipAngle + this.state.wheels.rr.slipAngle) / 2;
        this.state.frontSlipRatio =
            (this.state.wheels.fl.slipRatio + this.state.wheels.fr.slipRatio) / 2;
        this.state.rearSlipRatio =
            (this.state.wheels.rl.slipRatio + this.state.wheels.rr.slipRatio) / 2;
    }

    updateTireModels(dt) {
        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];

        wheelKeys.forEach((key, i) => {
            const tireModel = this.tireModels[key];
            const wheel = this.state.wheels[key];

            if (!tireModel) {
                return;
            }

            // Prepare inputs
            const slipAngle = wheel.slipAngle;
            const slipRatio = wheel.slipRatio;
            const Fz = wheel.load;
            const camber = key.startsWith('f') ? this.state.frontCamber : this.state.rearCamber;
            const surfaceGrip = this.state.surfaceGrip * this.state.wetGripMult;

            // Apply camber factor from suspension kinematics
            const camberDeg = (Math.abs(camber) * 180) / Math.PI;
            const optimalCamber = 4; // degrees
            let camberFactor = 1 - Math.abs(camberDeg - optimalCamber) * 0.05;
            camberFactor = THREE.MathUtils.clamp(camberFactor, 0.7, 1.1);

            // Apply surface and wet multipliers
            const totalGripMult = surfaceGrip * camberFactor;

            // Update tire model
            if (tireModel.update) {
                const outputs = tireModel.update(dt, {
                    slipAngle,
                    slipRatio,
                    Fz,
                    camber,
                    surfaceGrip: totalGripMult,
                    speed: this.state.speed,
                });

                // Store outputs
                wheel.Fx = outputs.Fx || 0;
                wheel.Fy = outputs.Fy || 0;
                wheel.Fz = outputs.Fz || Fz;
                wheel.Mz = outputs.Mz || 0;
                wheel.gripMult = outputs.gripMult || 1;
                wheel.temperature = outputs.surfaceTemp || 80;
                wheel.wear = outputs.treadDepth ? 1 - outputs.treadDepth / 0.008 : 0;
                wheel.contactPatchLength = outputs.contactPatchLength || 0;
                wheel.contactPatchWidth = outputs.contactPatchWidth || 0;
                wheel.sidewallBulge = outputs.sidewallBulge || 0;
                wheel.hasFlatSpot = outputs.hasFlatSpot || false;
                wheel.flatSpotDepth = outputs.flatSpotDepth || 0;
                wheel.grainingLevel = outputs.grainingLevel || 0;
                wheel.blisteringLevel = outputs.blisteringLevel || 0;
            }
        });

        // Calculate aligning moment for FFB
        this.state.aligningMoment = (this.state.wheels.fl.Mz + this.state.wheels.fr.Mz) / 2;
        this.state.pneumaticTrail = 0.02 + Math.abs(this.state.frontSlipAngle) * 0.05;
    }

    updateEngineTransmission(dt) {
        if (!this.engineTransmission) {
            return;
        }

        const inputs = {
            throttle: this.state.throttle,
            brake: this.state.brake,
            clutch: this.state.clutch,
            handbrake: this.state.handbrake,
            shiftUp: this.state.shiftUp,
            shiftDown: this.state.shiftDown,
            vehicleSpeed: this.state.speed,
        };

        const engineState = this.engineTransmission.update(dt, inputs);

        this.state.engineRPM = engineState.rpm;
        this.state.gear = engineState.gear;
        this.state.boost = engineState.boost;
        this.state.engineTorque = engineState.engineTorque;
        this.state.engineLoad = engineState.engineLoad;
        this.state.engineTemp = engineState.engineTemp;
        this.state.oilTemp = engineState.oilTemp;
        this.state.oilPressure = engineState.oilPressure;
        this.state.antiLagActive = engineState.antiLagActive;
        this.state.launchActive = engineState.launchActive;
        this.state.shifting = engineState.isShifting;
        this.state.flatShifting = engineState.flatShifting;
    }

    updateClutchSystem(dt) {
        if (!this.clutchSystem) {
            return;
        }

        const clutchState = this.clutchSystem.update(
            dt,
            this.state.engineRPM,
            this.state.engineRPM * 0.95, // Approximate transmission input speed
            this.state.engineTorque,
            this.state.throttle,
            this.state.gear,
            this.state.shifting
        );

        this.state.clutchPosition = clutchState.pedalPosition || this.state.clutch;
        this.state.clutchSlip = clutchState.slip;
        this.state.clutchTorque = clutchState.clutchTorque;
        this.state.clutchEngagement = clutchState.engagement;
        this.state.clutchTemp = clutchState.temperature;
        this.state.clutchWear = clutchState.wear;
    }

    updateDifferential(dt) {
        if (!this.differential) {
            return;
        }

        const wheelSpeeds = {
            fl: this.state.wheels.fl.angularVelocity,
            fr: this.state.wheels.fr.angularVelocity,
            rl: this.state.wheels.rl.angularVelocity,
            rr: this.state.wheels.rr.angularVelocity,
        };

        const avgRearSpeed = (wheelSpeeds.rl + wheelSpeeds.rr) * 0.5;
        const avgFrontSpeed = (wheelSpeeds.fl + wheelSpeeds.fr) * 0.5;

        const isDrifting = Math.abs(this.state.driftAngle) > 0.2 && this.state.speedKmh > 20;
        this.differential.setDriftMode(isDrifting);

        const diffState = this.differential.update(
            dt,
            avgFrontSpeed,
            avgRearSpeed,
            this.state.engineTorque,
            this.state.throttle,
            this.state.brake,
            this.state.handbrake,
            this.state.lateralAccel,
            this.state.yawRate
        );

        this.state.diffLockRatio = diffState.lockRatio;
        this.state.diffBiasRatio = diffState.biasRatio;
        this.state.diffLockTorque = diffState.lockTorque;
    }

    updateAerodynamics(dt) {
        if (!this.aerodynamics) {
            return;
        }

        const rideHeightFront = this.state.wheels.fl.position.y + 0.33;
        const rideHeightRear = this.state.wheels.rl.position.y + 0.33;

        this.aerodynamics.setRideHeights(rideHeightFront, rideHeightRear);

        const aeroState = this.aerodynamics.update(dt, {
            speed: this.state.speed,
            yawAngle: this.state.driftAngle,
            rideHeightFront,
            rideHeightRear,
            steeringAngle: this.state.steeringAngle,
            throttle: this.state.throttle,
            brake: this.state.brake,
        });

        this.state.dragForce = aeroState.drag;
        this.state.downforceFront = aeroState.downforceFront;
        this.state.downforceRear = aeroState.downforceRear;
        this.state.totalDownforce = aeroState.totalDownforce;
        this.state.aeroBalance = aeroState.balance;
    }

    applyChassisForces(dt) {
        this.forces.set(0, 0, 0);
        this.torque.set(0, 0, 0);

        // Tire forces at each wheel
        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
        wheelKeys.forEach(key => {
            const wheel = this.state.wheels[key];
            const pos = this.getWheelWorldPosition(key);

            // Force in world space
            const force = new THREE.Vector3(wheel.Fx || 0, 0, wheel.Fy || 0);

            // Transform to world space based on steering
            const wheelQuat = this.state.quaternion.clone();
            if (key === 'fl' || key === 'fr') {
                const steerQuat = new THREE.Quaternion().setFromAxisAngle(
                    new THREE.Vector3(0, 1, 0),
                    wheel.steering
                );
                wheelQuat.multiply(steerQuat);
            }
            force.applyQuaternion(wheelQuat);

            // Apply at wheel contact patch
            this.forces.add(force);

            // Torque from force at contact patch
            const r = new THREE.Vector3().subVectors(pos, this.state.position);
            this.torque.add(new THREE.Vector3().crossVectors(r, force));
        });

        // Aero forces
        this.forces.y -= this.state.totalDownforce;

        // Drag
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.state.quaternion);
        this.forces.addScaledVector(forward, -this.state.dragForce);

        // Engine torque to rear wheels (via differential)
        if (!this.state.handbrake && this.state.clutchEngagement > 0.1) {
            const rearTorque = this.state.clutchTorque * this.state.diffLockRatio;
            this.wheelTorques.rl = rearTorque * this.state.diffBiasRatio;
            this.wheelTorques.rr = rearTorque * (1 - this.state.diffBiasRatio);
        }
    }

    integrateRigidBody(dt) {
        const mass = 1500;
        const inertia = new THREE.Vector3(3000, 4000, 5000); // Approximate inertia tensor

        // Linear acceleration
        const accel = this.forces.clone().divideScalar(mass);
        this.state.velocity.addScaledVector(accel, dt);

        // Clamp velocity
        const maxVel = this.options.velocityClamp;
        if (this.state.velocity.length() > maxVel) {
            this.state.velocity.setLength(maxVel);
        }

        // Position
        this.state.position.addScaledVector(this.state.velocity, dt);

        // Angular acceleration
        const invInertia = new THREE.Vector3(1 / inertia.x, 1 / inertia.y, 1 / inertia.z);
        const angAccel = new THREE.Vector3().multiplyVectors(this.torque, invInertia);
        this.state.angularVelocity.addScaledVector(angAccel, dt);

        // Clamp angular velocity
        const maxAngVel = this.options.angularVelocityClamp;
        if (this.state.angularVelocity.length() > maxAngVel) {
            this.state.angularVelocity.setLength(maxAngVel);
        }

        // Orientation
        const angle = this.state.angularVelocity.length() * dt;
        if (angle > 0.0001) {
            const axis = this.state.angularVelocity.clone().normalize();
            const dq = new THREE.Quaternion().setFromAxisAngle(axis, angle);
            this.state.quaternion.multiply(dq).normalize();
        }
    }

    updateDerivedState() {
        this.state.speed = this.state.velocity.length();
        this.state.speedKmh = this.state.speed * 3.6;

        // Drift angle (body slip angle) - SIGNED: >0 = tail left/nose right, <0 = tail right/nose left
        const localVel = new THREE.Vector3()
            .copy(this.state.velocity)
            .applyQuaternion(this.state.quaternion.clone().invert());
        if (localVel.z > 0.5) {
            this.state.driftAngle = Math.atan2(localVel.x, localVel.z);
        }

        // Accelerations
        const dt = 1 / 60; // Approximate
        const localAccel = this.state.velocity
            .clone()
            .applyQuaternion(this.state.quaternion.clone().invert());
        this.state.lateralAccel = localAccel.x / dt;
        this.state.longitudinalAccel = localAccel.z / dt;
        this.state.yawRate = this.state.angularVelocity.y;

        // Chassis roll/pitch (approximate)
        this.state.chassisRoll = Math.atan2(this.state.lateralAccel, 9.81) * 0.3;
        this.state.chassisPitch = -Math.atan2(this.state.longitudinalAccel, 9.81) * 0.2;

        // Drifting state - lower threshold for earlier engagement
        const absDriftAngle = Math.abs(this.state.driftAngle);
        this.state.isDrifting = absDriftAngle > 0.1 && this.state.speedKmh > 12;

        // Transition detection with hysteresis
        const driftDir = Math.sign(this.state.driftAngle);
        const prevDriftDir = Math.sign(this.prevState?.driftAngle || 0);
        const wasTransitioning = this.prevState?.transitioning || false;
        const angleMagnitude = absDriftAngle;

        // Detect transition: direction change with sufficient angle
        if (driftDir !== prevDriftDir && angleMagnitude > 0.08) {
            this.state.transitioning = true;
            this.state.transitionDirection = driftDir;
        } else if (wasTransitioning && angleMagnitude < 0.05) {
            // Exit transition when angle stabilizes near zero
            this.state.transitioning = false;
            this.state.transitionDirection = 0;
        } else if (!wasTransitioning && driftDir === prevDriftDir && angleMagnitude > 0.12) {
            // Deep in drift, not transitioning
            this.state.transitioning = false;
        }

        // Counter-steer assist calculation (for FFB and AI)
        // When drifting, the front wheels should naturally counter-steer
        if (this.state.isDrifting && this.options.counterSteerAssist) {
            const targetCounterSteer = -this.state.driftAngle * this.options.counterSteerGain;
            const currentSteer = this.state.steeringAngle;
            const steerError = targetCounterSteer - currentSteer;

            // Apply counter-steer assist to steering angle (helps catch the slide)
            const assistRate = this.options.counterSteerRate * 0.016; // per frame at 60Hz
            const assistAmount = THREE.MathUtils.clamp(steerError * assistRate, -0.05, 0.05);
            this.state.steeringAngle += assistAmount;
        }

        // Calculate slip angle consistency for scoring
        this.state.frontSlipAngle =
            (this.state.wheels.fl.slipAngle + this.state.wheels.fr.slipAngle) / 2;
        this.state.rearSlipAngle =
            (this.state.wheels.rl.slipAngle + this.state.wheels.rr.slipAngle) / 2;
        this.state.frontSlipRatio =
            (this.state.wheels.fl.slipRatio + this.state.wheels.fr.slipRatio) / 2;
        this.state.rearSlipRatio =
            (this.state.wheels.rl.slipRatio + this.state.wheels.rr.slipRatio) / 2;

        // Aligning moment for FFB (from front tires)
        const flMz = this.state.wheels.fl.Mz || 0;
        const frMz = this.state.wheels.fr.Mz || 0;
        this.state.aligningMoment = (flMz + frMz) / 2;
        this.state.pneumaticTrail = 0.02 + Math.abs(this.state.frontSlipAngle) * 0.05;

        // Drift intensity for visual/audio effects
        this.state.driftIntensity = THREE.MathUtils.clamp(
            (absDriftAngle / 0.7) * (this.state.speedKmh / 80),
            0,
            1
        );
    }

    getWheelWorldPosition(key) {
        const offsets = {
            fl: new THREE.Vector3(-0.775, -0.05, 1.325),
            fr: new THREE.Vector3(0.775, -0.05, 1.325),
            rl: new THREE.Vector3(-0.775, -0.05, -1.325),
            rr: new THREE.Vector3(0.775, -0.05, -1.325),
        };
        const offset = offsets[key];
        return offset.clone().applyQuaternion(this.state.quaternion).add(this.state.position);
    }

    storePreviousState() {
        this.prevState = { ...this.state };
        this.prevWheelSpeeds = {
            fl: this.state.wheels.fl.angularVelocity,
            fr: this.state.wheels.fr.angularVelocity,
            rl: this.state.wheels.rl.angularVelocity,
            rr: this.state.wheels.rr.angularVelocity,
        };
    }

    getOutputState() {
        return { ...this.state };
    }

    // Reset for new session
    reset() {
        this.state.position.set(0, 0.3, 0);
        this.state.velocity.set(0, 0, 0);
        this.state.quaternion.set(0, 0, 0, 1);
        this.state.angularVelocity.set(0, 0, 0);
        this.state.engineRPM = 800;
        this.state.gear = 1;
        this.state.throttle = 0;
        this.state.brake = 0;
        this.state.clutch = 0;
        this.state.handbrake = false;
        this.state.steeringAngle = 0;

        // Reset subsystems
        if (this.tireModels) {
            Object.values(this.tireModels).forEach(t => t.reset?.());
        }
        if (this.clutchSystem) {
            this.clutchSystem.reset();
        }
        if (this.engineTransmission) {
            this.engineTransmission.reset();
        }
        if (this.differential) {
            this.differential.reset();
        }
    }
}
