// Physics World with Advanced Vehicle Dynamics
import * as THREE from 'three';
import {
    PacejkaTireModel,
    EnhancedPacejkaTire,
    SuspensionSystem,
    Differential,
    AeroModel,
    ChassisFlexModel,
    DrivelineComplianceModel,
    BrakeSystem,
    SteeringSystem,
} from './AdvancedPhysics.js';
import { TireCompoundManager, TirePressureModel } from './TireCompounds.js';
import { TrackSurfaceManager } from '../tracks/TrackSurfaceManager.js';

// Module-scope scratch vectors to reduce GC pressure in hot loops
const _scratchForward = new THREE.Vector3(0, 0, 1);
const _scratchRight = new THREE.Vector3(1, 0, 0);
const _scratchUp = new THREE.Vector3(0, 1, 0);
const _scratchDown = new THREE.Vector3(0, -1, 0);
const _scratchWheelPos = new THREE.Vector3();
const _scratchWheelVel = new THREE.Vector3();
const _scratchCross = new THREE.Vector3();
const _scratchLocalVel = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchSteerQuat = new THREE.Quaternion();

export class PhysicsWorld {
    constructor() {
        this.world = null;
        this.vehicle = null;
        this.groundBody = null;
        this.coneBodies = [];
        this.timeStep = 1 / 60;
        this.maxSubSteps = 3;

        // Track surface manager
        this.trackSurfaceManager = new TrackSurfaceManager();

        // Surface properties (legacy fallback)
        this.surfaceGrip = 1.0;
        this.surfaceType = 'asphalt';
        this.rubberBuildup = 0;

        // Rubber marks / tire marks from drifting
        this.rubberMarks = []; // {x, z, angle, intensity, life}
        this.maxRubberMarks = 500;
        this.markLife = 30; // seconds

        // Tire compound system
        this.tireCompounds = new TireCompoundManager();
        this.tirePressureModel = new TirePressureModel();
    }

    async init(trackId = 'drift_course_1') {
        this.trackSurfaceManager.init(trackId);
        this.setupWorld();
        this.createGround();
    }

    setupWorld() {
        this.bodies = [];
        this.gravity = new THREE.Vector3(0, -9.81, 0);

        // Surface definitions
        this.surfaces = {
            asphalt: { grip: 1.0, damping: 0.9, rollingResistance: 0.015 },
            concrete: { grip: 0.95, damping: 0.85, rollingResistance: 0.018 },
            wet_asphalt: { grip: 0.6, damping: 0.95, rollingResistance: 0.02 },
            gravel: { grip: 0.4, damping: 0.7, rollingResistance: 0.05 },
            grass: { grip: 0.25, damping: 0.5, rollingResistance: 0.08 },
            dirt: { grip: 0.35, damping: 0.6, rollingResistance: 0.06 },
            kerb: { grip: 0.8, damping: 0.6, rollingResistance: 0.03 },
            ice: { grip: 0.08, damping: 0.99, rollingResistance: 0.005 },
        };

        // Surface map - variable grip across the track (racing line vs off-line)
        this.surfaceMap = new Map();
        this.racingLineWidth = 8;

        // Rubber buildup on racing line (improves grip over time)
        this.rubberBuildup = 0;
        this.maxRubberBuildup = 0.3;
    }

    createGround() {
        this.groundBody = {
            type: 'static',
            position: new THREE.Vector3(0, 0, 0),
            quaternion: new THREE.Quaternion(),
            mass: 0,
            friction: 0.8,
            restitution: 0.1,
        };
    }

    createVehicle(carSpecs) {
        this.vehicle = new AdvancedVehiclePhysics(carSpecs, this, this.tireCompounds);
        if (this.trackEvolution) {
            this.vehicle.trackEvolution = this.trackEvolution;
        }
        return this.vehicle;
    }

    setTrackEvolution(trackEvolution) {
        this.trackEvolution = trackEvolution;
        if (this.vehicle) {
            this.vehicle.trackEvolution = trackEvolution;
        }
    }

    update(rawDelta) {
        const delta = Math.min(Math.max(rawDelta || 0.016, 0.0005), 0.35);
        const subSteps = Math.max(1, Math.ceil(delta / 0.02));
        const stepDt = delta / subSteps;
        if (this.vehicle) {
            for (let s = 0; s < subSteps; s++) {
                this.vehicle.update(stepDt);
            }
            this.depositRubberMarks(delta);
        }

        this.coneBodies.forEach(cone => {
            if (cone.dynamic) {
                cone.velocity.y += this.gravity.y * delta;
                cone.position.addScaledVector(cone.velocity, delta);

                if (cone.position.y <= 0.5) {
                    cone.position.y = 0.5;
                    cone.velocity.y *= -0.3;
                    cone.velocity.x *= 0.9;
                    cone.velocity.z *= 0.9;
                }
            }
        });

        // Update track rubber buildup
        this.updateRubberBuildup(delta);

        // Age out old rubber marks
        const now = Date.now();
        this.rubberMarks = this.rubberMarks.filter(m => now - m.time < m.life * 1000);
    }

    updateRubberBuildup(delta) {
        // Simulate rubber deposition on racing line
        if (this.vehicle) {
            const _pos = this.vehicle.position;
            const speed = this.vehicle.velocity.length();
            if (speed > 20) {
                // Only at speed
                this.rubberBuildup = Math.min(1.0, this.rubberBuildup + delta * 0.001);
            }
        }
    }

    depositRubberMarks(_delta) {
        const vehicle = this.vehicle;
        if (!vehicle || !vehicle.position || !vehicle.quaternion) {
            return;
        }

        const speed = vehicle.getSpeedKmh();
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const rearSpin = Math.max(
            Math.abs(vehicle.wheels?.rl?.slipRatio || 0),
            Math.abs(vehicle.wheels?.rr?.slipRatio || 0)
        );
        const shouldMark =
            (speed > 18 && (vehicle.isDrifting || driftAngle > 11 || vehicle.handbrake)) ||
            (rearSpin > 0.42 && vehicle.throttle > 0.5);

        if (!this._prevWheelMark) {
            this._prevWheelMark = { rl: null, rr: null };
        }

        if (!shouldMark) {
            this._prevWheelMark.rl = null;
            this._prevWheelMark.rr = null;
            return;
        }

        const rearOffsets = {
            rl: new THREE.Vector3(-0.88, 0, -1.34),
            rr: new THREE.Vector3(0.88, 0, -1.34),
        };
        const intensity = Math.min(1.0, Math.max(0.35, (driftAngle / 45) * 0.8 + rearSpin * 0.35));

        ['rl', 'rr'].forEach(key => {
            const worldWheel = rearOffsets[key]
                .clone()
                .applyQuaternion(vehicle.quaternion)
                .add(vehicle.position);
            const prev = this._prevWheelMark[key];
            if (prev) {
                const segDist = Math.hypot(worldWheel.x - prev.x, worldWheel.z - prev.z);
                if (segDist >= 0.22 && segDist <= 4.2) {
                    const wheelTemp = vehicle.wheels?.[key]?.temperature || 90;
                    this.rubberMarks.push({
                        x: worldWheel.x,
                        z: worldWheel.z,
                        prevX: prev.x,
                        prevZ: prev.z,
                        angle: Math.atan2(worldWheel.x - prev.x, worldWheel.z - prev.z),
                        intensity,
                        color: 0x090a0d,
                        temp: wheelTemp,
                    });
                    this._prevWheelMark[key] = { x: worldWheel.x, z: worldWheel.z };
                } else if (segDist > 4.2) {
                    this._prevWheelMark[key] = { x: worldWheel.x, z: worldWheel.z };
                }
            } else {
                this._prevWheelMark[key] = { x: worldWheel.x, z: worldWheel.z };
            }
        });

        if (this.rubberMarks.length > this.maxRubberMarks) {
            this.rubberMarks.splice(0, this.rubberMarks.length - this.maxRubberMarks);
        }
    }

    drainRubberMarks() {
        if (this.rubberMarks.length === 0) {
            return [];
        }
        return this.rubberMarks.splice(0, this.rubberMarks.length);
    }

    getRubberMarks() {
        return this.rubberMarks;
    }

    // Get current surface type for feedback
    getSurfaceType() {
        return this.surfaceType || 'asphalt';
    }

    // Get track surface properties for the given position
    getSurfaceProperties(x, z) {
        return (
            this.trackSurfaceManager?.getSurfaceProperties?.(x, z) || {
                type: this.surfaceType,
                grip: this.surfaceGrip,
                drag: 0.01,
                noise: 0.1,
            }
        );
    }

    addCone(cone) {
        this.coneBodies.push(cone);
    }

    removeCone(cone) {
        const index = this.coneBodies.indexOf(cone);
        if (index > -1) {
            this.coneBodies.splice(index, 1);
        }
    }

    getVehicle() {
        return this.vehicle;
    }

    raycast(origin, direction, distance = 100) {
        if (direction.y < 0) {
            const t = -origin.y / direction.y;
            if (t > 0 && t < distance) {
                const point = origin.clone().addScaledVector(direction, t);

                // Determine surface type at point
                const surface = this.getSurfaceAt(point);

                return {
                    hit: true,
                    point: point,
                    normal: new THREE.Vector3(0, 1, 0),
                    distance: t,
                    surface: surface,
                };
            }
        }
        return { hit: false };
    }

    getSurfaceAt(point) {
        // Check surface map for variable grip (racing line vs off-line)
        const key = `${Math.round(point.x / 2)},${Math.round(point.z / 2)}`;
        if (this.surfaceMap.has(key)) {
            return this.surfaceMap.get(key);
        }

        // Default to current surface type
        return this.surfaceType;
    }

    setSurfaceAt(x, z, surfaceType) {
        const key = `${Math.round(x / 2)},${Math.round(z / 2)}`;
        this.surfaceMap.set(key, surfaceType);
    }

    getSurfaceProperties(x, z) {
        // Use track surface manager for position-based surface properties
        if (this.trackSurfaceManager) {
            const surface = this.trackSurfaceManager.getSurfaceAtPosition(x, z);
            const isWet = this.weather?.getWetness?.() > 0.3 || false;
            const ambientTemp = this.weather?.getAmbientTemp?.() || 20;
            let surfaceGrip = this.trackSurfaceManager.getSurfaceGrip(
                surface.id,
                isWet,
                ambientTemp
            );

            // Gradient/hairpin modifiers (touge track augmentation)
            const gradient = surface.gradient || 0;
            const isHairpin = surface.isHairpin || false;

            // Hairpin apex: slightly reduced grip (marbles + tighter line)
            if (isHairpin) {
                surfaceGrip *= 0.92;
            }

            // Slope: uphill/downhill adds rolling resistance (subtle physical gradient effect)
            const rollingResistance = 0.01 + surface.roughness * 0.05 + Math.abs(gradient) * 0.001;

            return {
                grip: surfaceGrip,
                damping: 0.9 - surface.roughness * 0.2,
                rollingResistance,
                surfaceType: surface.id,
                color: surface.color,
                roughness: surface.roughness,
                dustMultiplier: surface.dustMultiplier || 0.1,
                wearRate: surface.wearRate || 1.0,
                gradient,
                isHairpin,
            };
        }

        // Fallback to legacy surfaces
        return this.surfaces[this.surfaceType] || this.surfaces.asphalt;
    }

    // Legacy method for backward compatibility
    getSurfacePropertiesLegacy(surfaceType) {
        return this.surfaces[surfaceType] || this.surfaces.asphalt;
    }

    // Build a racing line surface map for a track (higher grip on racing line)
    buildRacingLineSurface(points, width = 8) {
        this.surfaceMap.clear();
        const step = 2;
        for (let i = 0; i < points.length; i++) {
            const p = points[i];
            const next = points[(i + 1) % points.length];
            // Sample along segment
            const segments = Math.ceil(p.distanceTo(next) / step);
            for (let s = 0; s <= segments; s++) {
                const t = s / segments;
                const x = p.x + (next.x - p.x) * t;
                const z = p.z + (next.z - p.z) * t;
                // Racing line gets asphalt, wider area gets concrete/grass
                this.setSurfaceAt(x, z, 'asphalt');
                // Mark edges as lower grip
                const offset = width / 2;
                const nx = -(next.z - p.z) / p.distanceTo(next);
                const nz = (next.x - p.x) / p.distanceTo(next);
                this.setSurfaceAt(x + nx * offset, z + nz * offset, 'kerb');
                this.setSurfaceAt(x - nx * offset, z - nz * offset, 'kerb');
            }
        }
    }
}

// Advanced Vehicle Physics with Pacejka Tires, Suspension, Differential
export class AdvancedVehiclePhysics {
    constructor(specs, world, tireCompoundManager = null) {
        this.specs = specs;
        this.world = world;
        this.tireCompoundManager = tireCompoundManager || world?.tireCompounds || null;

        // Chassis state
        this.position = new THREE.Vector3(0, 1, 0);
        this.velocity = new THREE.Vector3();
        this.angularVelocity = new THREE.Vector3();
        this.quaternion = new THREE.Quaternion();
        this.euler = new THREE.Euler();
        this.forces = new THREE.Vector3();
        this.torque = 0;

        // Wheel positions (FL, FR, RL, RR) matched to realistic JDM coupe track/wheelbase
        this.wheelPositions = {
            fl: new THREE.Vector3(-0.9, 0.35, 1.35),
            fr: new THREE.Vector3(0.9, 0.35, 1.35),
            rl: new THREE.Vector3(-0.9, 0.35, -1.35),
            rr: new THREE.Vector3(0.9, 0.35, -1.35),
        };

        this.wheels = {
            fl: {
                rotation: 0,
                steering: 0,
                spin: 0,
                contact: false,
                load: 0,
                slipRatio: 0,
                slipAngle: 0,
                camber: 0,
                temperature: 80,
                wear: 0,
                pressure: 2.2,
            },
            fr: {
                rotation: 0,
                steering: 0,
                spin: 0,
                contact: false,
                load: 0,
                slipRatio: 0,
                slipAngle: 0,
                camber: 0,
                temperature: 80,
                wear: 0,
                pressure: 2.2,
            },
            rl: {
                rotation: 0,
                steering: 0,
                spin: 0,
                contact: false,
                load: 0,
                slipRatio: 0,
                slipAngle: 0,
                camber: 0,
                temperature: 80,
                wear: 0,
                pressure: 2.2,
            },
            rr: {
                rotation: 0,
                steering: 0,
                spin: 0,
                contact: false,
                load: 0,
                slipRatio: 0,
                slipAngle: 0,
                camber: 0,
                temperature: 80,
                wear: 0,
                pressure: 2.2,
            },
        };

        // Tire compound - default to drift spec for drift game
        this.currentTireCompound = 'drift';
        this.frontTirePressure = 2.2;
        this.rearTirePressure = 2.2;

        // Track evolution (rubber buildup, marbles, groove)
        this.trackEvolution = null;

        // Tire models (different per axle if needed)
        this.tireModels = {
            front: new PacejkaTireModel(specs.frontTire || {}),
            rear: new PacejkaTireModel(specs.rearTire || {}),
        };

        // Suspension system
        this.suspension = new SuspensionSystem({
            wheelbase: specs.wheelbase || 2.8,
            trackWidth: specs.trackWidth || 1.6,
            cgHeight: specs.cgHeight || 0.5,
            frontSpringRate: specs.frontSpringRate || 45000,
            rearSpringRate: specs.rearSpringRate || 50000,
            frontDamperRate: specs.frontDamperRate || 3500,
            rearDamperRate: specs.rearDamperRate || 4000,
            frontDamperRateRebound: specs.frontDamperRateRebound || 5000,
            rearDamperRateRebound: specs.rearDamperRateRebound || 6000,
            frontARBRate: specs.frontARBRate || 25000,
            rearARBRate: specs.rearARBRate || 20000,
            frontCamberGain: specs.frontCamberGain || -0.5,
            rearCamberGain: specs.rearCamberGain || -0.3,
            casterAngle: specs.casterAngle || 7.5,
        });

        // Differential
        this.differential = new Differential(specs.diffType || 'lsd', {
            preload: specs.diffPreload || 50,
            rampAngleAccel: specs.diffRampAccel || 45,
            rampAngleDecel: specs.diffRampDecel || 35,
            biasRatio: specs.diffBiasRatio || 3.5,
            viscousCoeff: specs.diffViscous || 200,
        });

        // Engine/transmission
        this.engineRPM = 800;
        this.gear = 1;
        this.gearRatios = specs.gearRatios || [3.5, 2.2, 1.5, 1.1, 0.8, 0.65];
        this.finalDrive = specs.finalDrive || 3.7;

        // Gearbox efficiency losses (per gear + final drive)
        this.gearboxEfficiency = specs.gearboxEfficiency || {
            diffEfficiency: 0.98, // Differential efficiency
            shaftLoss: 0.01, // Power loss in drivetrain shaft
            clutchLoss: 0.02, // Clutch engagement loss
            gearMeshLoss: 0.015, // Gear mesh losses
        };
        this.idealGearboxEfficiency =
            1 - Object.values(this.gearboxEfficiency).reduce((a, b) => a + b, 0);

        // Driveshaft compliance model properties
        this.drivetrainCompliance = 0.02; // Torsional compliance (radians/Nm)
        this.drivetrainInertia = 0.5; // Rotational inertia (kg*m^2)
        this.drivetrainLag = 0.05; // Time constant for shaft twist (seconds)
        this.drivetrainAngle = 0; // Current shaft twist angle (radians)
        this.inputShaftTorque = 0; // Input torque from engine to driveshaft
        this.outputShaftTorque = 0; // Output torque to differential

        // Clutch thermal model
        this.clutchTemperature = 80; // Initial temperature (Celsius)
        this.clutchFrictionMax = 0.9;
        this.clutchFriction = 0.9;
        this.clutchSlipping = false;
        this.clutchHeatCapacity = 500; // J/°C
        this.clutchMass = 2.0; // kg
        this.clutchThermalEfficiency = 0.85; // 15% of heat lost goes to clutch
        this.clutchCooldownRate = 0.02; // °C/s when not slipping

        // Steering
        this.steeringAngle = 0;
        this.targetSteering = 0;
        this.maxSteerAngle = Math.PI / 4;
        this.steerSpeed = 3;
        this.steeringRatio = specs.steeringRatio || 14; // degrees steering wheel per degree wheel

        // Speed-sensitive Wisefab drift angle steering kit (up to 50° lock at drift speeds!)
        this.steerSpeedMin = 8.0;
        this.steerSpeedMax = 14.0;
        this.steerAngleMin = 0.5; // ~29 deg at 200 km/h (more lock at high speed)
        this.steerAngleMax = 0.87; // ~50 deg full drift lock (increased from 47°)

        // Steering assist (natural self-aligning caster + counter-steer assist during slides)
        this.counterSteerAssist = specs.counterSteerAssist !== false;
        this.counterSteerStrength = specs.counterSteerStrength || 0.7; // Increased from 0.52 for stronger counter-steer assist

        // Drift state
        this.isDrifting = false;
        this.driftAngle = 0;
        this.driftIntensity = 0;
        this.rearSlipAngle = 0;
        this.frontSlipAngle = 0;
        this.rearSlipRatio = 0;

        // Handbrake
        this.handbrake = false;
        this.handbrakeStrength = 1.0;
        this.handbrakeDrag = 0.95; // velocity multiplier when handbrake active

        // Vehicle properties
        this.wheelbase = specs.wheelbase || 2.8;
        this.trackWidth = specs.trackWidth || 1.6;
        this.mass = specs.mass || 1600;
        this.cgHeight = specs.cgHeight || 0.5;
        this.inertia =
            (this.mass * (this.wheelbase * this.wheelbase + this.trackWidth * this.trackWidth)) /
            12;

        // Weight transfer
        this.weightTransferSensitivity = specs.weightTransferSensitivity || 1.0;
        this.brakeDiveFactor = specs.brakeDiveFactor || 1.0;
        this.accelSquatFactor = specs.accelSquatFactor || 1.0;
        this.lateralTransferFactor = specs.lateralTransferFactor || 1.0;

        // Aero
        this.dragCoefficient = specs.dragCoefficient || 0.32;
        this.downforceCoefficient = specs.downforceCoefficient || 0.1;
        this.frontalArea = specs.frontalArea || 2.4;
        this.aeroBalance = specs.aeroBalance || 0.5; // Front aero distribution

        // DRS - Drag Reduction System
        this.drsFlapState = 0; // 0 = closed, 1 = open
        this.drsActivationSpeed = specs.drsActivationSpeed || 80; // km/h
        this.drsActivationRpm = specs.drsActivationRpm || 8000;
        this.drsDragReduction = specs.drsDragReduction || 0.3; // 30% drag reduction when open

        // Ground effect map parameters
        this.groundEffectScale = specs.groundEffectScale || 2.0;
        this.groundEffectMinRideHeight = specs.groundEffectMinRideHeight || 0.05;
        this.groundEffectMaxRideHeight = specs.groundEffectMaxRideHeight || 0.3;

        // Chassis flex (torsional rigidity affects handling)
        this.chassisFlex = specs.chassisFlex || 1.0; // 1.0 = rigid, lower = more flex
        this.torsionalRigidity = specs.torsionalRigidity || 20000; // Nm/deg
        this.flexAngle = 0; // Current chassis twist angle

        // Turbo/Boost
        this.hasTurbo = specs.hasTurbo || false;
        this.boostPressure = 0;
        this.maxBoost = specs.maxBoost || 1.5;
        this.turboRPM = 0;
        this.wastegateDuty = 0;

        // Engine specs
        this.maxPower = specs.power || 300;
        this.maxTorque = specs.torque || 500;
        this.maxPowerRPM = specs.maxPowerRPM || 6000;
        this.maxTorqueRPM = specs.maxTorqueRPM || 3000;
        this.redline = specs.redline || 7000;
        this.idleRPM = 800;

        // Clutch initialization (requires maxTorque)
        this.clutchMaxTorque = this.maxTorque * 1.5; // clutch max torque capacity (Nm)
        this.clutchCapacity = this.clutchMaxTorque; // clutch capacity (Nm)
        this.clutchEngagementRate = 15; // how fast pedal moves toward engaged (1/s)
        this.clutchDisengagementRate = 30; // how fast pedal moves toward disengaged (1/s)

        // Clutch pedal / engagement state
        this.clutchPedal = 1.0; // 1.0 = fully engaged, 0 = fully disengaged
        this.clutchLocked = true;
        this.clutchTransmittedTorque = 0;
        this.clutchSlipSpeed = 0; // rad/s difference between engine and gearbox
        this.autoShiftCooldown = 0; // Seconds until next automatic shift allowed

        // Differential torque bias factors (for LSD torque distribution)
        this.rearTorqueBiasRL = 1.0;
        this.rearTorqueBiasRR = 1.0;
        this.frontTorqueBiasFL = 1.0;
        this.frontTorqueBiasFR = 1.0;

        // Clutch kick / kick detection - tuned for easier drift initiation
        this._kickTimer = 0;
        this._kickCooldown = 0;
        this._kickCooldownDuration = 0.8; // seconds before another kick can trigger (was 1.0)
        this._kickWindowDuration = 0.4; // seconds the kick window stays open (was 0.3)
        this._kickMinSpeed = 16; // minimum speed (km/h) for kick to trigger (was 25 - easier clutch kick initiation)
        this._kickThrottleRate = 0.3; // throttle delta threshold for kick (was 0.4 - more lenient)
        this._prevThrottle = 0; // Initialize to prevent false clutch kick on first input

        // Feedback-system state (used by main.js exhaust pop / turbo flutter detection)
        this.prevThrottle = 0;
        this.prevBoostPressure = 0;

        // Engine braking torque coefficient (20% for better drift transitions)
        this.engineBrakingCoeff = 0.2;

        // Aero Model (advanced)
        this.aeroModel = new AeroModel({
            liftCoeff: this.downforceCoefficient,
            dragCoeff: this.dragCoefficient,
            area: this.frontalArea,
            frontDownforceRatio: this.aeroBalance,
            drsEnabled: specs.drsEnabled || false,
            drsDragReduction: this.drsDragReduction,
            drsDownforceReduction: specs.drsDownforceReduction || 0.5,
            groundEffectEnabled: specs.groundEffectEnabled || false,
            groundEffectPeak: specs.groundEffectPeak || 0.15,
            groundEffectRange: specs.groundEffectRange || 0.1,
        });

        // Chassis Flex Model
        this.chassisFlexModel = new ChassisFlexModel({
            torsionalRigidity: this.torsionalRigidity,
            bendingRigidity: specs.bendingRigidity || 15000,
            maxTwist: specs.maxChassisTwist || 2.0,
        });

        // Driveline Compliance Model
        this.drivelineCompliance = new DrivelineComplianceModel({
            stiffness: specs.drivelineStiffness || 5000,
            damping: specs.drivelineDamping || 50,
            inertia: specs.drivelineInertia || 0.5,
        });

        // Brake System (advanced)
        this.brakeSystem = new BrakeSystem({
            maxPressure: specs.brakeMaxPressure || 100,
            brakeBias: this.brakeBias,
            frontRotorDiameter: specs.frontRotorDiameter || 0.34,
            rearRotorDiameter: specs.rearRotorDiameter || 0.3,
            frontPadArea: specs.frontPadArea || 0.004,
            rearPadArea: specs.rearPadArea || 0.003,
            padFriction: specs.padFriction || 0.4,
            absEnabled: specs.absEnabled !== false,
            absSlipThreshold: specs.absSlipThreshold || 0.15,
        });

        // Steering System (advanced)
        this.steeringSystem = new SteeringSystem({
            maxAngle: this.maxSteerAngle,
            steeringRatio: this.steeringRatio,
            ackermannPercentage: specs.ackermannPercentage || 1.0,
            speedSensitivity: this.speedSensitiveSteering !== false,
            minRatio: specs.steeringMinRatio || 10,
            maxRatio: specs.steeringMaxRatio || 20,
            speedFactor: specs.steeringSpeedFactor || 100,
            powerAssist: specs.powerSteering !== false,
            ffbEnabled: specs.ffbEnabled !== false,
            ffbStrength: specs.ffbStrength || 1.0,
            ffbDamping: specs.ffbDamping || 0.1,
            ffbFriction: specs.ffbFriction || 0.05,
        });

        // Enhanced tire models with relaxation
        this.tireModels = {
            front: new EnhancedPacejkaTire(specs.frontTire || {}),
            rear: new EnhancedPacejkaTire(specs.rearTire || {}),
        };

        // Brake system (legacy - keep for compatibility)
        this.brakeBias = specs.brakeBias || 0.65;
        this.brakePressure = [0, 0, 0, 0];
        this.brakeTemp = [20, 20, 20, 20];
        this.absActive = false;

        // Drivetrain type
        this.drivetrain = (specs.drivetrain || 'rwd').toLowerCase(); // rwd, fwd, awd
        this.awdSplit = specs.awdSplit || 0.7; // Rear-biased AWD torque split for GT-R / R32 driftability!

        // Traction control OFF by default in a drifting game so rear tires break loose on throttle!
        this.tractionControlEnabled = specs.tractionControlEnabled === true;
        this.tractionControlSlipThreshold = 0.35;
        this.tractionControlReduction = 0.75;

        // Chassis reference for camera
        this.chassisBody = {
            position: this.position,
            quaternion: this.quaternion,
            velocity: this.velocity,
            angularVelocity: this.angularVelocity,
        };
    }

    update(rawDelta) {
        const delta = Math.min(Math.max(rawDelta || 0.016, 0.0005), 0.05);
        // A single non-finite value (bad external state, degenerate frame)
        // used to poison the suspension integration permanently because the
        // force accumulator was never cleared. Recover instead of locking up.
        if (
            !Number.isFinite(this.position.x) ||
            !Number.isFinite(this.velocity.x) ||
            !Number.isFinite(this.quaternion.w)
        ) {
            this.reset();
            return;
        }

        this.processInput(delta);
        // Update steering BEFORE calculateForces so front wheel slip angles use true full-lock steering!
        this.updateWheels(delta);
        this.updateSuspension(delta);

        // Update advanced physics models
        this.updateAdvancedPhysics(delta);

        this.calculateForces(delta);
        this.integrate(delta);
        this.updateDrivetrain(delta);
        this.updateBrakes(delta);
    }

    updateAdvancedPhysics(delta) {
        // Update Aero Model
        const aeroResult = this.aeroModel.update(
            this.velocity,
            0, // angle of attack
            this.suspension.rideHeight ? this.suspension.rideHeight[2] : 0.15, // rear ride height
            false // drs zone - could be track-dependent
        );

        // Store aero results for force calculation
        this.aeroDownforce = aeroResult.downforce;
        this.aeroDrag = aeroResult.drag;
        this.aeroFrontDownforce = aeroResult.frontDownforce;
        this.aeroRearDownforce = aeroResult.rearDownforce;
        this.drsActive = aeroResult.drsActive;

        // Update Chassis Flex
        const engineTorque = this.getEngineTorque(this.engineRPM);
        const lateralAccel = this.forces.x / this.mass;
        const flexResult = this.chassisFlexModel.update(
            engineTorque * this.throttle,
            lateralAccel,
            delta
        );
        this.chassisTwistAngle = flexResult.twistAngle;
        this.chassisBendDisplacement = flexResult.bendDisplacement;

        // Update Driveline Compliance
        const inputShaftTorque = engineTorque * this.throttle * (1 + this.boostPressure * 0.4);
        const outputShaftTorque = this.outputShaftTorque || 0;
        const drivelineResult = this.drivelineCompliance.update(
            inputShaftTorque,
            outputShaftTorque,
            delta
        );
        this.drivetrainAngle = drivelineResult.twistAngle;
        this.outputShaftTorque = drivelineResult.transmittedTorque;

        // Update Brake System
        const wheelSpeeds = [
            this.wheels.fl.spin * 0.35,
            this.wheels.fr.spin * 0.35,
            this.wheels.rl.spin * 0.35,
            this.wheels.rr.spin * 0.35,
        ];
        const vehicleSpeed = this.velocity.length();
        const brakeTorques = this.brakeSystem.update(
            delta,
            this.throttle,
            this.brake,
            wheelSpeeds,
            vehicleSpeed
        );
        this.brakeTorques = brakeTorques;

        // Update Steering FFB torque without clobbering full-lock wheel steeringAngle
        const aligningTorque =
            (this.wheels.fl.aligningTorque || 0) + (this.wheels.fr.aligningTorque || 0);
        const steeringResult = this.steeringSystem.update(
            delta,
            this.steeringAngle,
            vehicleSpeed,
            aligningTorque,
            this.isDrifting,
            this.driftAngle
        );
        this.ffbTorque = steeringResult.ffbTorque;
    }

    processInput(delta = 0) {
        const input = window.driftGame?.input;
        if (!input) {
            return;
        }

        const prevThrottle = this._prevThrottle ?? 0;
        this.throttle = input.getThrottle();
        this.brake = input.getBrake();
        this.handbrake = input.isPressed('handbrake');

        // Clutch kick detection: rapid throttle stab triggers a kick window
        const throttleDelta = this.throttle - prevThrottle;
        const speedKmh =
            typeof this.getSpeedKmh === 'function'
                ? this.getSpeedKmh()
                : this.velocity.length() * 3.6;
        if (
            this._kickCooldown <= 0 &&
            speedKmh > this._kickMinSpeed &&
            throttleDelta > this._kickThrottleRate * delta &&
            this.throttle > 0.7 &&
            !this.handbrake
        ) {
            this._kickTimer = this._kickWindowDuration;
            this._kickCooldown = this._kickCooldownDuration;
            this._clutchKickTriggered = true; // Flag for feedback systems
        } else {
            this._clutchKickTriggered = false;
        }
        this._prevThrottle = this.throttle;

        // Speed-sensitive steering ratio and angle
        const _speed = this.velocity.length();
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 200, 0, 1);

        // Interpolate steer speed and max angle based on speed
        this.steerSpeed = THREE.MathUtils.lerp(this.steerSpeedMax, this.steerSpeedMin, speedFactor);
        this.maxSteerAngle = THREE.MathUtils.lerp(
            this.steerAngleMax,
            this.steerAngleMin,
            speedFactor
        );

        this.targetSteering = input.getSteerAxis() * this.maxSteerAngle;
        // Response curve: fine precision around center, full lock authority at the extremes
        const rawSteer = this.targetSteering;
        if (rawSteer !== 0) {
            this.targetSteering =
                Math.sign(rawSteer) * Math.pow(Math.abs(rawSteer) / this.maxSteerAngle, 0.8) *
                this.maxSteerAngle;
        }

        // Boost/turbo (works on all cars as nitro/overboost kick when Shift is held!)
        if (input.isPressed('boost')) {
            this.wastegateDuty = Math.min(this.wastegateDuty + delta * 2.2, 1);
            if (!this.hasTurbo) {
                this.boostPressure = THREE.MathUtils.lerp(
                    this.boostPressure,
                    0.75,
                    Math.min(1, delta * 5)
                );
            }
        } else {
            this.wastegateDuty = Math.max(this.wastegateDuty - delta * 1.6, 0);
            if (!this.hasTurbo) {
                this.boostPressure = THREE.MathUtils.lerp(
                    this.boostPressure,
                    0,
                    Math.min(1, delta * 4)
                );
            }
        }
    }

    updateSuspension(delta) {
        // Update suspension with current vehicle state
        this.suspension.update(delta, this);

        // Get corner loads from suspension
        this.cornerLoads = this.suspension.calculateCornerLoads(this);

        // Update wheel camber from suspension geometry
        if (this.wheelGeometry) {
            this.wheels.fl.camber = this.wheelGeometry[0]?.camber || 0;
            this.wheels.fr.camber = this.wheelGeometry[1]?.camber || 0;
            this.wheels.rl.camber = this.wheelGeometry[2]?.camber || 0;
            this.wheels.rr.camber = this.wheelGeometry[3]?.camber || 0;
        }
    }

    calculateForces(delta) {
        this.forces.set(0, 0, 0);
        this.torque = 0;

        const forward = _scratchForward.set(0, 0, 1).applyQuaternion(this.quaternion);
        const _right = _scratchRight.set(1, 0, 0).applyQuaternion(this.quaternion);
        const up = _scratchUp;

        const speed = this.velocity.length();
        const speedKmh = speed * 3.6;

        // Engine torque
        const engineTorque = this.getEngineTorque(this.engineRPM);

        // Traction control: reduce throttle when rear wheels are spinning too much
        let throttle = this.throttle;
        if (this.tractionControlEnabled && this.rearSlipRatio > this.tractionControlSlipThreshold) {
            const tcFactor =
                1 -
                Math.min(1, (this.rearSlipRatio - this.tractionControlSlipThreshold) * 3) *
                    (1 - this.tractionControlReduction);
            throttle *= tcFactor;
        }

        // Apply clutch state: when clutch is not locked, limit torque transmission
        // clutchPedal = 1.0 = engaged, clutchPedal = 0 = disengaged
        // When clutch slips (not locked), torque transmission is limited proportionally
        const clutchFactor = this.clutchLocked ? 1.0 : Math.min(1.0, this.clutchPedal * 0.4 + 0.6);
        const totalTorque = engineTorque * throttle * (1 + this.boostPressure * 0.4) * clutchFactor;

        // Advanced Aerodynamic forces (from aero model updated in updateAdvancedPhysics)
        // Apply aero multiplier from damage/wear
        const aeroMult = this.aeroMultiplier !== undefined ? this.aeroMultiplier : 1.0;
        // Downforce
        if (this.aeroDownforce !== undefined) {
            this.forces.addScaledVector(up, this.aeroDownforce * aeroMult); // Negative = downforce
        }

        // Drag
        if (this.aeroDrag) {
            this.forces.add(this.aeroDrag.clone().multiplyScalar(aeroMult));
        }

        // Rolling resistance - reduced from 0.015 to 0.008 for drift cars (lower resistance for sustained slides)
        const rollingResistance = this.mass * 9.81 * 0.008;
        this.forces.addScaledVector(
            forward,
            -rollingResistance * Math.sign(this.velocity.dot(forward))
        );

        // Weight transfer calculations for more realistic handling
        const accelLong = this.forces.z / this.mass; // Longitudinal acceleration
        const accelLat = this.forces.x / this.mass; // Lateral acceleration

        // Longitudinal weight transfer (brake dive / accel squat)
        const longTransfer =
            ((this.mass * accelLong * this.cgHeight) / this.wheelbase) *
            this.weightTransferSensitivity;
        const frontLongTransfer = longTransfer * this.brakeDiveFactor;
        const rearLongTransfer = longTransfer * this.accelSquatFactor;

        // Lateral weight transfer (body roll)
        const latTransfer =
            ((this.mass * accelLat * this.cgHeight) / this.trackWidth) *
            this.weightTransferSensitivity *
            this.lateralTransferFactor;

        // Chassis flex effect on weight distribution
        if (this.chassisTwistAngle) {
            // Torsional flex shifts load diagonally
            const _flexTransfer = Math.abs(this.chassisTwistAngle) * this.mass * 9.81 * 0.1;
            // This is a simplified model - in reality would depend on corner stiffness
        }

        // Process each wheel with Pacejka tire model
        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];

        wheelKeys.forEach((key, i) => {
            const wheel = this.wheels[key];
            const isFront = key.startsWith('f');
            const isLeft = key.endsWith('l');
            const tireModel = isFront ? this.tireModels.front : this.tireModels.rear;

            // Wheel world position
            const wheelPos = _scratchWheelPos
                .copy(this.wheelPositions[key])
                .applyQuaternion(this.quaternion)
                .add(this.position);

            // Guard against null world (e.g., during initialization/destruction)
            if (!this.world) {
                wheel.contact = false;
                return;
            }

            // Raycast for ground contact. The chassis origin rides at ~0.5m
            // and wheel attachment points sit ~0.35m above it, so a 0.5m ray
            // can never reach the y=0 ground plane. Use a wheel-radius-scale
            // reach so tyres actually make contact and generate force.
            const raycast = this.world.raycast(wheelPos, _scratchDown, 2.0);
            wheel.contact = raycast.hit;

            // Get surface properties from track surface manager (position-based)
            const surfaceProps = this.world.getSurfaceProperties(wheelPos.x, wheelPos.z);

            if (wheel.contact) {
                // Wheel velocity in world space: v_wheel = v_cm + omega x r_world
                const rWorld = _scratchCross
                    .copy(this.wheelPositions[key])
                    .applyQuaternion(this.quaternion);
                _scratchWheelVel.crossVectors(this.angularVelocity, rWorld).add(this.velocity);

                // Steer angle (+steerAngle = steer RIGHT => -Y rotation in right-handed +Z-forward space)
                const steerAngle = isFront ? this.steeringAngle : 0;
                _scratchSteerQuat.setFromAxisAngle(up, -steerAngle);
                _scratchQuat.copy(this.quaternion).multiply(_scratchSteerQuat);

                const wheelForward = _scratchForward.set(0, 0, 1).applyQuaternion(_scratchQuat);
                const wheelRight = _scratchRight.set(-1, 0, 0).applyQuaternion(_scratchQuat);

                // Wheel velocity components in the steered wheel's own frame
                const vForward = _scratchWheelVel.dot(wheelForward);
                const vRight = _scratchWheelVel.dot(wheelRight);

                // Slip angle (>0 when sliding RIGHT, <0 when sliding LEFT) & longitudinal slip ratio
                const lowSpeedFade = THREE.MathUtils.clamp(
                    Math.hypot(vForward, vRight) / 1.6,
                    0,
                    1
                );
                const slipAngle = Math.atan2(vRight, Math.abs(vForward) + 0.65) * lowSpeedFade;
                const denom = Math.max(Math.abs(vForward), 1.5);
                const slipRatio = THREE.MathUtils.clamp(
                    (wheel.spin * 0.35 - vForward) / denom,
                    -2.5,
                    2.5
                );

                wheel.slipAngle = slipAngle;
                wheel.slipRatio = slipRatio;

                // Corner normal load with weight transfer
                let normalLoad = this.cornerLoads[i];
                if (isFront) {
                    normalLoad -= frontLongTransfer / 2;
                } else {
                    normalLoad += rearLongTransfer / 2;
                }
                if (isLeft) {
                    normalLoad += latTransfer / 2;
                } else {
                    normalLoad -= latTransfer / 2;
                }
                normalLoad = Math.max(normalLoad, 250);
                wheel.load = normalLoad;

                // Compound & surface grip
                const compound = this.tireCompoundManager
                    ? this.tireCompoundManager.getCompound(this.currentTireCompound)
                    : null;
                const surfaceGrip = surfaceProps.grip;
                const isWet = this.world?.weather?.getWetness?.() > 0.3 || surfaceProps.grip < 0.7;
                const compoundGrip = compound
                    ? this.tireCompoundManager.calculateEffectiveGrip(
                          this.currentTireCompound,
                          wheel.temperature,
                          wheel.wear,
                          surfaceGrip,
                          isWet
                      )
                    : surfaceGrip;

                let trackEvoGrip = 1.0;
                if (this.trackEvolution) {
                    trackEvoGrip = this.trackEvolution.getGripMultiplier(wheelPos);
                }

                const pressure = isFront ? this.frontTirePressure : this.rearTirePressure;
                const pressureEffect = 1 + (pressure - 2.2) * 0.08;

                // Front tires get crisp drift-spec bite; rear tires break loose predictably under power/e-brake
                const axleBalance = isFront ? 1.2 : 0.88; // Front: more bite, Rear: easier breakaway

                const tireForces = tireModel.calculateForces(
                    slipRatio,
                    slipAngle,
                    wheel.camber,
                    normalLoad * compoundGrip * pressureEffect * trackEvoGrip * axleBalance,
                    Math.abs(vForward),
                    !isFront && this.drivetrain !== 'fwd',
                    delta
                );

                // Longitudinal drive force (scaled cleanly with gear torque multiplication)
                // Increased from 0.35 to 0.85 for proper acceleration - the tire model already handles slip
                let longForce = tireForces.Fx * 0.85;
                const wheelRadius = 0.35;
                const isRearDriven = !isFront && this.drivetrain !== 'fwd';
                const isFrontDriven =
                    isFront && (this.drivetrain === 'fwd' || this.drivetrain === 'awd');
                if ((isRearDriven || isFrontDriven) && this.gear !== 0) {
                    const axleSplit = isRearDriven
                        ? this.drivetrain === 'awd'
                            ? this.awdSplit
                            : 1.0
                        : this.drivetrain === 'awd'
                          ? 1 - this.awdSplit
                          : 1.0;
                    const gearIdx = Math.max(
                        0,
                        Math.min(this.gearRatios.length - 1, Math.abs(this.gear) - 1)
                    );
                    // Increased gear multiplication: removed 0.58 scaling, raised cap from 9.5 to 14
                    // This allows proper torque multiplication through the gearbox
                    const gearMult = Math.min(14.0, this.gearRatios[gearIdx] * this.finalDrive);
                    const revLimiter =
                        this.engineRPM > this.redline * 0.985
                            ? Math.max(
                                  0.15,
                                  1 -
                                      (this.engineRPM - this.redline * 0.985) /
                                          (this.redline * 0.025)
                              )
                            : 1.0;
                    const dirSign = this.gear < 0 ? -1 : 1;

                    // Differential torque bias - applies LSD locking effect
                    // When lock > 0, more torque goes to the slower wheel
                    let diffBias = 1.0;
                    if (isRearDriven) {
                        // RL gets rearTorqueBiasRL, RR gets rearTorqueBiasRR
                        diffBias =
                            key === 'rl'
                                ? this.rearTorqueBiasRL || 1.0
                                : this.rearTorqueBiasRR || 1.0;
                    } else if (isFrontDriven) {
                        // FL gets frontTorqueBiasFL, FR gets frontTorqueBiasFR
                        diffBias =
                            key === 'fl'
                                ? this.frontTorqueBiasFL || 1.0
                                : this.frontTorqueBiasFR || 1.0;
                    }

                    // Increased from 0.5 to 0.85 for stronger drive force application
                    longForce +=
                        dirSign *
                        ((totalTorque * revLimiter * gearMult) / wheelRadius) *
                        axleSplit *
                        0.85 *
                        diffBias;
                }

                // Reverse / service braking
                if (this.brake > 0) {
                    if (vForward > 0.6) {
                        const brakeForce =
                            this.brakeTorques && this.brakeTorques[i] > 0
                                ? Math.min(7500, this.brakeTorques[i] / wheelRadius)
                                : this.brake * 4200;
                        // Apply brake multiplier from damage/wear
                        const brakeMult =
                            this.brakeMultiplier !== undefined ? this.brakeMultiplier : 1.0;
                        longForce -= brakeForce * brakeMult;
                    } else if (this.throttle <= 0.05 && (isRearDriven || isFrontDriven)) {
                        // Smooth reverse drive when holding S / Down at rest
                        const brakeMult =
                            this.brakeMultiplier !== undefined ? this.brakeMultiplier : 1.0;
                        longForce -= this.brake * 3200 * brakeMult;
                    }
                }

                // Power-over lateral grip softening on rear driven tires (throttle steers the drift angle!)
                if (!isFront && this.throttle > 0.3) { // Lower threshold for easier initiation
                    const powerSlideFactor = THREE.MathUtils.clamp(
                        1.0 - (this.throttle - 0.3) * 0.35 - this.boostPressure * 0.1,
                        0.6, // Higher minimum for more control
                        1.0
                    );
                    tireForces.Fy *= powerSlideFactor;
                }

                // Hydraulic Drift Handbrake (Space): locks rear tires & breaks rear lateral grip cleanly!
                if (this.handbrake && !isFront) {
                    if (Math.abs(vForward) > 0.4) {
                        longForce -= Math.sign(vForward) * 4200;
                    }
                    tireForces.Fy *= 0.35; // Easier breakaway with handbrake
                }

                // World force vector from wheel
                const forceVec = wheelForward
                    .clone()
                    .multiplyScalar(longForce)
                    .addScaledVector(wheelRight, tireForces.Fy);
                this.forces.add(forceVec);

                // EXACT 3D right-handed vertical torque: (r x F)_y = r_z * F_x - r_x * F_z
                this.torque += rWorld.z * forceVec.x - rWorld.x * forceVec.z;

                // Aligning torque (steering feedback)
                wheel.aligningTorque = tireForces.Mz;

                // Update wheel temperature using tire compound model
                if (this.tireCompoundManager) {
                    const ambientTemp = this.world?.weather?.getAmbientTemp?.() || 20;
                    const tempChange = this.tireCompoundManager.calculateTempChange(
                        this.currentTireCompound,
                        slipAngle,
                        slipRatio,
                        speedKmh,
                        ambientTemp,
                        wheel.temperature
                    );
                    wheel.temperature += tempChange * delta;
                    wheel.temperature = THREE.MathUtils.clamp(
                        wheel.temperature,
                        ambientTemp - 10,
                        180
                    );

                    // Update tire wear
                    const wearRate = this.tireCompoundManager.calculateWearRate(
                        this.currentTireCompound,
                        slipAngle,
                        slipRatio,
                        speedKmh,
                        normalLoad,
                        wheel.temperature
                    );
                    wheel.wear += wearRate * delta;
                    wheel.wear = Math.min(1.0, wheel.wear);
                } else {
                    // Fallback
                    wheel.temperature = tireForces.temperature;
                    wheel.wear = tireForces.wear;
                }

                // Update pressure based on temperature
                if (this.world?.tirePressureModel) {
                    const coldPressure = isFront ? this.frontTirePressure : this.rearTirePressure;
                    wheel.pressure = this.world.tirePressureModel.getEffectivePressure(
                        coldPressure,
                        wheel.temperature
                    );
                } else if (this.tireCompoundManager?.getEffectivePressure) {
                    // Backwards-compatible fallback if the pressure model was
                    // ever folded into the compound manager.
                    const coldPressure = isFront ? this.frontTirePressure : this.rearTirePressure;
                    wheel.pressure = this.tireCompoundManager.getEffectivePressure(
                        coldPressure,
                        wheel.temperature
                    );
                }

                // Wheel spin
                // For driven wheels under throttle, target spin should be above road speed
                // to create slip ratio and generate drive force via the tire model.
                // This closes the drivetrain loop: engine torque → wheel spin → slip ratio → longitudinal force.
                let targetSpin;
                const isDriven =
                    (!isFront && this.drivetrain !== 'fwd') ||
                    (isFront && (this.drivetrain === 'fwd' || this.drivetrain === 'awd'));
                if (this.handbrake && !isFront) {
                    targetSpin = 0;
                } else if (isDriven && this.throttle > 0) {
                    const torqueFactor = Math.min(2.0, this.throttle * 2.5); // Increased for easier burnout/initiation
                    targetSpin =
                        vForward / 0.35 +
                        (totalTorque / Math.max(wheel.load, 250)) * 12.0 * torqueFactor; // Increased for more wheelspin authority
                } else {
                    targetSpin = vForward / 0.35;
                }
                wheel.spin += (targetSpin - wheel.spin) * Math.min(1, delta * 24);
                wheel.rotation += wheel.spin * delta;

                // Track slip for drift detection
                if (isFront) {
                    this.frontSlipAngle = slipAngle;
                } else {
                    this.rearSlipAngle = slipAngle;
                }
            }
        });

        // Save rear slip ratio for traction control next frame
        const rearSlipRatios = [this.wheels.rl.slipRatio, this.wheels.rr.slipRatio];
        this.rearSlipRatio = Math.max(Math.abs(rearSlipRatios[0]), Math.abs(rearSlipRatios[1]));

        // Differential torque distribution
        this.applyDifferential();

        // Handbrake flick yaw initiation boost when steering into a corner (tapers smoothly past ~35 deg)
        if (this.handbrake && speedKmh > 12 && Math.abs(this.targetSteering) > 0.05) {
            const angleTaper = Math.max(0, 1 - Math.abs(this.driftAngle) / 0.92);
            // Steering RIGHT (+targetSteering) kicks nose RIGHT (-Y torque)
            this.torque -=
                Math.sign(this.targetSteering) * Math.min(4200, speedKmh * 62) * angleTaper;

            // Flag for drift initiation feedback
            this._driftInitiated = true;
        } else {
            this._driftInitiated = false;
        }

        // Power-over drift initiation: throttle + counter-steer at speed
        if (
            !this.handbrake &&
            this.throttle > 0.45 &&
            speedKmh > 20 &&
            Math.abs(this.targetSteering) > 0.05
        ) {
            this._powerOverInitiated = true;
        } else {
            this._powerOverInitiated = false;
        }

        // True chassis body slip angle (angle between car heading and velocity vector)
        // Signed so >0 = tail swung LEFT / nose pointed RIGHT; <0 = tail swung RIGHT / nose pointed LEFT
        _scratchQuat.copy(this.quaternion).invert();
        const chassisLocalVel = _scratchLocalVel.copy(this.velocity).applyQuaternion(_scratchQuat);
        const horizSpeed = Math.hypot(chassisLocalVel.x, chassisLocalVel.z);
        if (horizSpeed > 1.8 && chassisLocalVel.z > -1.0) {
            // In car frame, -X is right, +X is left. If tail swings left (sliding +X while nose points right),
            // vRight_chassis = -chassisLocalVel.x < 0 => nose is pointed RIGHT of travel!
            const rawBeta = Math.atan2(chassisLocalVel.x, Math.max(0.5, chassisLocalVel.z));
            this.driftAngle = THREE.MathUtils.lerp(
                this.driftAngle,
                rawBeta,
                Math.min(1, delta * 18)
            );
        } else {
            this.driftAngle = THREE.MathUtils.lerp(this.driftAngle, 0, Math.min(1, delta * 10));
        }

        const absBetaDeg = THREE.MathUtils.radToDeg(Math.abs(this.driftAngle));
        this.isDrifting = absBetaDeg > 8 && speedKmh > 12; // Lowered thresholds so drift assist engages earlier
        this.driftIntensity = THREE.MathUtils.clamp((absBetaDeg / 35) * (speedKmh / 75), 0, 10);
    }

    applyDifferential() {
        // Calculate wheel speed difference for LSD
        const rearDiff = this.wheels.rr.spin - this.wheels.rl.spin;
        const frontDiff = this.wheels.fr.spin - this.wheels.fl.spin;

        // Get lock percentage from differential
        const rearLock = this.differential.calculateLock(
            this.getEngineTorque(this.engineRPM),
            rearDiff,
            this.throttle,
            this.brake
        );

        // Apply locking effect - bias torque to slower wheel
        // Store for use in calculateForces
        this.rearDiffLock = rearLock;
        this.frontDiffLock =
            frontDiff > 0
                ? this.differential.calculateLock(
                      this.getEngineTorque(this.engineRPM),
                      frontDiff,
                      this.throttle,
                      this.brake
                  )
                : 0;

        // Pre-calculate torque bias factors for driven wheels
        // When lock > 0, torque is biased toward the slower wheel
        // bias = 0.5 means 50/50 split (open diff)
        // bias > 0.5 means more torque to slower wheel
        if (this.drivetrain !== 'fwd') {
            // Rear driven: if rr spins faster than rl, bias torque to rl
            const rearBias = 0.5 + rearLock * 0.5; // 0.5 to 1.0
            this.rearTorqueBiasRL = rearBias; // Torque fraction to RL
            this.rearTorqueBiasRR = 1.0 - rearBias; // Torque fraction to RR
        }
        if (this.drivetrain === 'fwd' || this.drivetrain === 'awd') {
            // Front driven
            const frontBias = 0.5 + this.frontDiffLock * 0.5;
            this.frontTorqueBiasFL = frontBias;
            this.frontTorqueBiasFR = 1.0 - frontBias;
        }
    }

    calculateAeroForces(_delta) {
        const speed = this.velocity.length();
        const _speedKmh = speed * 3.6;
        const forward = _scratchForward.set(0, 0, 1).applyQuaternion(this.quaternion);
        const up = _scratchUp;

        // Drag force - reduced drag coefficient multiplier for more playable drift experience
        // Using 0.7x the calculated drag to prevent excessive top-speed limitation
        const dragForce =
            0.5 * 1.225 * this.dragCoefficient * this.frontalArea * speed * speed * 0.7;
        this.forces.addScaledVector(forward, -dragForce * Math.sign(this.velocity.dot(forward)));

        // Downforce (speed squared dependent)
        const downforce =
            0.5 * 1.225 * this.downforceCoefficient * this.frontalArea * speed * speed;
        this.forces.addScaledVector(up, -downforce);

        // Aerodynamic weight transfer - downforce shifts to front/rear based on aero balance
        const frontAero = downforce * this.aeroBalance;
        const rearAero = downforce * (1 - this.aeroBalance);

        // Store for suspension load calculations
        this.aeroFrontLoad = frontAero;
        this.aeroRearLoad = rearAero;
    }

    updateBrakes(_delta) {
        // Brake temperature model
        for (let i = 0; i < 4; i++) {
            const key = ['fl', 'fr', 'rl', 'rr'][i];
            const wheel = this.wheels[key];
            const isFront = i < 2;

            // Heat generation
            const brakeForce = this.brake * 10000 * (isFront ? this.brakeBias : 1 - this.brakeBias);
            const heatGen = brakeForce * Math.abs(wheel.spin * 0.35) * 0.0001;

            // Cooling
            const cooling = (this.brakeTemp[i] - 20) * 0.02 * (1 + this.velocity.length() * 0.1);

            this.brakeTemp[i] += heatGen - cooling;
            this.brakeTemp[i] = THREE.MathUtils.clamp(this.brakeTemp[i], 20, 800);

            // Brake fade at high temp
            if (this.brakeTemp[i] > 400) {
                // Brake effectiveness reduction would be applied here
            }
        }
    }

    getEngineTorque(rpm) {
        if (rpm < this.idleRPM) {
            rpm = this.idleRPM;
        }
        if (rpm > this.redline) {
            rpm = this.redline;
        }

        const normalizedRPM = rpm / this.redline;
        const torquePeakNorm = this.maxTorqueRPM / this.redline;
        const _powerPeakNorm = this.maxPowerRPM / this.redline;

        // Torque curve (parabolic around peak torque RPM) - slightly flatter curve for broader powerband
        const torqueCurve = 1 - Math.pow(normalizedRPM - torquePeakNorm, 2) * 1.5;

        // Increased minimum torque from 0.25 to 0.35 for better low-end response
        // Apply power/torque multipliers from damage/wear systems (default 1.0)
        const powerMult = this.powerMultiplier !== undefined ? this.powerMultiplier : 1.0;
        const torqueMult = this.torqueMultiplier !== undefined ? this.torqueMultiplier : 1.0;

        let torque = this.maxTorque * torqueMult * Math.max(0.35, torqueCurve);

        // Power limit (with power multiplier)
        const power = (torque * rpm) / 9549; // kW
        const effectiveMaxPower = this.maxPower * powerMult;
        if (power > effectiveMaxPower) {
            torque = (effectiveMaxPower * 9549) / rpm;
        }

        // Turbo boost effect
        if (this.hasTurbo && this.boostPressure > 0) {
            torque *= 1 + this.boostPressure * 0.35;
        }

        return torque;
    }

    integrate(delta) {
        // Linear acceleration with realistic terminal speed ceiling (95 m/s = 342 km/h)
        const accel = this.forces.clone().divideScalar(this.mass);
        this.velocity.addScaledVector(accel, delta);
        if (this.velocity.lengthSq() > 95 * 95) {
            this.velocity.setLength(95);
        }

        // Angular acceleration
        const angularAccel = this.torque / this.inertia;
        this.angularVelocity.y += angularAccel * delta;

        // Auto spin-recovery assist: beyond ~65° of slip, gently pull the nose
        // back toward the travel direction so the car won't accidentally 360.
        if (this.counterSteerAssist && this.velocity.length() > 4) {
            const excessDeg = THREE.MathUtils.radToDeg(Math.abs(this.driftAngle));
            if (excessDeg > 65) {
                const excess = Math.min(1, (excessDeg - 65) / 30);
                this.torque += Math.sign(this.driftAngle) * excess * this.mass * 9.81 * 0.45;
                this.angularVelocity.y *= Math.exp(-excess * 1.5 * delta);
            }
        }

        // Chassis flex - torsional twist lags behind angular velocity
        const targetFlex = this.angularVelocity.y * 0.1;
        this.flexAngle +=
            (targetFlex - this.flexAngle) * Math.min(1, (delta * this.torsionalRigidity) / 10000);
        // Flex must scale with delta like any angular rate. Treating it as a
        // fixed per-frame angle made it exceed the real yaw (0.46 rad vs
        // ~0.02 rad at 60 Hz) and sent the car into an uncontrollable spin.
        const flexEffectiveYaw =
            (this.angularVelocity.y - this.flexAngle * this.chassisFlex) * delta;

        // Frame-rate independent aerodynamic & tire scrub yaw damping (prevents uncontrollable ice-top spinout!)
        // Drift-hold stabilization: extra yaw damping while sliding (not on handbrake)
        // so the car settles into a steady, controllable angle instead of penduluming.
        let yawDampRate = this.handbrake ? 1.0 : 1.5;
        if (this.isDrifting && !this.handbrake) {
            yawDampRate += Math.min(1.2, Math.abs(this.driftAngle) * 0.8);
        }
        this.angularVelocity.y *= Math.exp(-yawDampRate * delta);
        this.angularVelocity.y = THREE.MathUtils.clamp(this.angularVelocity.y, -4.0, 4.0);

        // Low-speed rolling stop damping so car settles cleanly when pedals are released
        // Reduced from 3.0 to 1.5 and increased speed threshold from 1.5 to 2.5
        if (this.throttle < 0.02 && this.velocity.lengthSq() < 2.5) {
            this.velocity.multiplyScalar(Math.exp(-1.5 * delta));
        }

        // Update position
        this.position.addScaledVector(this.velocity, delta);

        // Update rotation (include chassis flex effect)
        _scratchQuat.setFromAxisAngle(_scratchUp.set(0, 1, 0), flexEffectiveYaw);
        this.quaternion.multiply(_scratchQuat);
        this.quaternion.normalize();

        // Update euler
        this.euler.setFromQuaternion(this.quaternion, 'YXZ');

        // Keep on ground
        this.position.y = Math.max(this.position.y, 0.5);
        if (this.position.y <= 0.5) {
            this.velocity.y = 0;
        }
    }

    updateWheels(delta) {
        // Natural self-aligning caster + drift counter-steer assist:
        // When chassis slip angle > 0 (car sliding left while nose points right),
        // front wheels naturally self-align left (-steer) to catch & hold the drift angle!
        // Progressive: gentle at small slides, firmer at big angles so big drifts hold without spinning.
        let targetSteering = this.targetSteering;
        if (
            this.counterSteerAssist &&
            Math.abs(this.driftAngle) > 0.05 &&
            this.velocity.lengthSq() > 4
        ) {
            const driftProgress = THREE.MathUtils.clamp(Math.abs(this.driftAngle) / 0.75, 0, 1);
            const assist = this.counterSteerStrength * (0.55 + 0.65 * driftProgress);
            const selfAlign = -this.driftAngle * assist;
            targetSteering = THREE.MathUtils.clamp(
                targetSteering + selfAlign,
                -this.maxSteerAngle,
                this.maxSteerAngle
            );
        }

        const step = Math.min(1, delta * this.steerSpeed);
        this.steeringAngle += (targetSteering - this.steeringAngle) * step;
        this.steeringAngle = THREE.MathUtils.clamp(
            this.steeringAngle,
            -this.maxSteerAngle,
            this.maxSteerAngle
        );

        this.wheels.fl.steering = this.steeringAngle;
        this.wheels.fr.steering = this.steeringAngle;

        if (this.handbrake) {
            const hbDecay = Math.exp(-14 * delta);
            this.wheels.rl.spin *= hbDecay;
            this.wheels.rr.spin *= hbDecay;
        }
    }

    updateDrivetrain(delta) {
        // Wheel angular velocities (rad/s) for accurate engine RPM coupling
        const frontWheelSpin = (this.wheels.fl.spin + this.wheels.fr.spin) * 0.5;
        const rearWheelSpin = (this.wheels.rl.spin + this.wheels.rr.spin) * 0.5;

        let drivenWheelSpin;
        if (this.drivetrain === 'fwd') {
            drivenWheelSpin = frontWheelSpin;
        } else if (this.drivetrain === 'rwd') {
            drivenWheelSpin = rearWheelSpin;
        } else {
            drivenWheelSpin = (frontWheelSpin + rearWheelSpin) * 0.5;
        }

        // Update kick/cooldown timers
        if (this._kickTimer > 0) {
            this._kickTimer -= delta;
        }
        if (this._kickCooldown > 0) {
            this._kickCooldown -= delta;
        }

        // Determine clutch pedal target based on conditions
        let targetClutchPedal = 1.0; // Fully engaged by default

        // Auto clutch-in on handbrake (like a real drifter)
        if (this.handbrake) {
            targetClutchPedal = 0.0;
        }

        // Clutch kick: drop pedal during kick window
        if (this._kickTimer > 0) {
            targetClutchPedal = 0.0;
        }

        // Smooth clutch pedal engagement/disengagement
        const rate =
            targetClutchPedal > this.clutchPedal
                ? this.clutchEngagementRate
                : this.clutchDisengagementRate;
        this.clutchPedal = THREE.MathUtils.clamp(
            this.clutchPedal + (targetClutchPedal - this.clutchPedal) * rate * delta,
            0,
            1
        );
        // Clamp to exactly 0 when very close (for handbrake auto clutch-in)
        if (this.clutchPedal < 0.001) {
            this.clutchPedal = 0;
        }

        // Calculate clutch capacity (decreases with temperature)
        const tempFactor = THREE.MathUtils.clamp(1 - (this.clutchTemperature - 80) * 0.005, 0.3, 1);
        const clutchCapacity = this.clutchMaxTorque * tempFactor * this.clutchPedal;

        if (this.gear !== 0) {
            const gearIdx = Math.max(
                0,
                Math.min(this.gearRatios.length - 1, Math.abs(this.gear) - 1)
            );
            const gearRatio = this.gearRatios[gearIdx] * this.finalDrive;
            const wheelCoupledRPM = (Math.abs(drivenWheelSpin) * gearRatio * 60) / (2 * Math.PI);

            // Engine torque at current RPM
            const engineTorque = this.getEngineTorque(this.engineRPM) * this.throttle;

            // Determine if clutch should lock
            const rpmDiff = Math.abs(this.engineRPM - wheelCoupledRPM);
            const lockThreshold = 200; // RPM difference threshold for locking

            // Clutch locks when pedal is near full and RPMs are close
            this.clutchLocked =
                this.clutchPedal > 0.95 &&
                rpmDiff < lockThreshold &&
                !this.handbrake &&
                this._kickTimer <= 0;

            if (this.clutchLocked) {
                // Locked: engine RPM follows wheels exactly
                this.engineRPM = THREE.MathUtils.clamp(
                    Math.max(wheelCoupledRPM, this.idleRPM),
                    this.idleRPM,
                    this.redline
                );
                this.clutchSlipping = false;
                // Engine braking (compression braking): when throttle is very low/closed,
                // engine internal friction creates drag torque even at matched RPM
                // REDUCED from 30% to 10% for drift cars - allows maintaining momentum through transitions
                if (this.throttle <= 0.05) {
                    // Compression braking torque ~ 20% of max torque for drift cars - helps rotation on lift-off
                    const engineDragTorque = Math.abs(this.getEngineTorque(this.engineRPM)) * this.engineBrakingCoeff;
                    this.clutchTransmittedTorque = -Math.min(
                        this.maxTorque * this.engineBrakingCoeff,
                        engineDragTorque * gearRatio
                    );
                } else {
                    this.clutchTransmittedTorque = engineTorque * gearRatio;
                }
            } else {
                // Slipping: engine RPM independent, clutch transmits limited torque
                this.clutchSlipping = true;

                // Clutch kick flare: during kick window, engine free-revs upward with minimal load
                if (this._kickTimer > 0) {
                    const kickFlareRPM = this.redline * 0.85;
                    this.engineRPM += (kickFlareRPM - this.engineRPM) * delta * 12;
                    this.engineRPM = THREE.MathUtils.clamp(
                        this.engineRPM,
                        this.idleRPM,
                        this.redline * 1.1
                    );
                    // During flare: clutch transmits zero torque
                    this.clutchTransmittedTorque = 0;
                    this.clutchSlipping = true;
                    this.clutchLocked = false;
                } else if (
                    this._kickCooldown > 0 &&
                    this._kickCooldown < this._kickCooldownDuration * 0.5
                ) {
                    // Just after kick window: clutch slams at capacity -> capacity shock
                    this.clutchPedal = 1.0; // slam
                    // Engine flared above gearbox RPM -> mismatch positive -> clutch drives wheels at capacity
                    this.clutchTransmittedTorque = Math.min(
                        this.maxTorque * 1.2 * gearRatio,
                        this.clutchCapacity * 1.5
                    );
                } else {
                    // Normal slipping
                    const targetRPM = this.idleRPM + this.throttle * (this.redline - this.idleRPM);
                    this.engineRPM += (targetRPM - this.engineRPM) * delta * 8;
                    this.engineRPM = THREE.MathUtils.clamp(
                        this.engineRPM,
                        this.idleRPM,
                        this.redline
                    );

                    // Transmitted torque limited by clutch capacity
                    this.clutchTransmittedTorque = Math.min(
                        engineTorque * gearRatio,
                        clutchCapacity
                    );

                    // Clutch heating from slip power
                    const slipPower =
                        (Math.abs(this.engineRPM - wheelCoupledRPM) / 60) *
                        2 *
                        Math.PI *
                        this.clutchTransmittedTorque;
                    const heatToClutch = slipPower * this.clutchThermalEfficiency * delta;
                    this.clutchTemperature += heatToClutch / this.clutchHeatCapacity;
                }
            }
        } else {
            // Neutral: engine freewheels
            const targetRPM = this.idleRPM + this.throttle * (this.redline - this.idleRPM);
            this.engineRPM += (targetRPM - this.engineRPM) * delta * 8;
            this.engineRPM = THREE.MathUtils.clamp(this.engineRPM, this.idleRPM, this.redline);
            this.clutchTransmittedTorque = 0;
            this.clutchSlipping = false;
            this.clutchLocked = false;
        }

        // Clutch cooldown when not slipping
        if (!this.clutchSlipping && this.clutchTemperature > 80) {
            this.clutchTemperature -= this.clutchCooldownRate * delta;
        }

        // Turbo dynamics
        if (this.hasTurbo) {
            const exhaustEnergy = (this.engineRPM / this.redline) * this.throttle;
            const targetBoost = this.maxBoost * this.wastegateDuty * exhaustEnergy;
            this.boostPressure += (targetBoost - this.boostPressure) * delta * 3;
            this.boostPressure = THREE.MathUtils.clamp(this.boostPressure, 0, this.maxBoost);
        }

        // Auto gear shifting (pauses briefly when player manually paddle-shifts with Q / E)
        //
        // Shift decisions are based on WHEEL-COUPLED RPM (the speed the drivetrain
        // sees), NOT raw engine RPM. When the clutch is slipping (e.g. standing
        // start, burnout, clutch kick) the engine free-revs independently of the
        // wheels, so engine-RPM-based shifting would slam through every gear at
        // 0 km/h and strand the car in 6th with zero wheel torque.
        const drivenWheelSpinForShift =
            this.drivetrain === 'fwd'
                ? frontWheelSpin
                : this.drivetrain === 'rwd'
                  ? rearWheelSpin
                  : (frontWheelSpin + rearWheelSpin) * 0.5;
        const shiftGearRatio =
            (this.gearRatios[
                Math.max(0, Math.min(this.gearRatios.length - 1, Math.abs(this.gear) - 1))
            ] || 1) * this.finalDrive;
        const wheelCoupledRPMForShift =
            (Math.abs(drivenWheelSpinForShift) * shiftGearRatio * 60) / (2 * Math.PI);

        if ((this.manualShiftHoldTimer || 0) > 0) {
            this.manualShiftHoldTimer = Math.max(0, this.manualShiftHoldTimer - delta);
        } else if (
            this.gear > 0 &&
            this.gear < this.gearRatios.length &&
            this.engineRPM > this.redline * 0.94 &&
            (this.autoShiftCooldown || 0) <= 0
        ) {
            // Upshift when engine is at 94% redline and not in cooldown.
            // Auto-shift cooldown prevents rapid-fire gear changes in the simulator.
            this.gear++;
            this.autoShiftCooldown = 1.0; // 1 second cooldown after automatic shift
        }

        // Decrement auto-shift cooldown
        if (this.autoShiftCooldown > 0) {
            this.autoShiftCooldown = Math.max(0, this.autoShiftCooldown - delta);
        }

        if (
            this.gear > 1 &&
            (this.clutchLocked
                ? wheelCoupledRPMForShift < this.redline * 0.25
                : Math.abs(drivenWheelSpinForShift) < 0.5 || wheelCoupledRPMForShift < 200) &&
            this.engineRPM < this.redline * 0.5
        ) {
            // Downshift when wheels slow below 25% redline RPM, or when clutch slips and
            // wheels are nearly stationary (recovery to 1st after stop).
            // Also require engine RPM below 50% redline to prevent premature downshifts.
            this.gear--;
            this.autoShiftCooldown = 0.5; // Small cooldown on downshift too
        }

        // Reverse gear logic
        _scratchQuat.copy(this.quaternion);
        const forwardVel = this.velocity.dot(
            _scratchForward.set(0, 0, 1).applyQuaternion(_scratchQuat)
        );
        if (this.gear === 1 && forwardVel < -2 && this.brake > 0.5) {
            this.gear = -1;
        } else if (this.gear === -1 && forwardVel > 1) {
            this.gear = 1;
        }
    }

    getSpeedKmh() {
        return this.velocity.length() * 3.6;
    }

    getRPM() {
        return this.engineRPM;
    }

    getGear() {
        return this.gear;
    }

    getDriftAngle() {
        return THREE.MathUtils.radToDeg(this.driftAngle);
    }

    getDriftIntensity() {
        return this.driftIntensity;
    }

    getWheelData(index) {
        const key = ['fl', 'fr', 'rl', 'rr'][index];
        return this.wheels[key];
    }

    getTireTemperatures() {
        return {
            fl: this.wheels.fl.temperature,
            fr: this.wheels.fr.temperature,
            rl: this.wheels.rl.temperature,
            rr: this.wheels.rr.temperature,
        };
    }

    getTireWear() {
        return {
            fl: this.wheels.fl.wear,
            fr: this.wheels.fr.wear,
            rl: this.wheels.rl.wear,
            rr: this.wheels.rr.wear,
        };
    }

    getTirePressures() {
        return {
            fl: this.wheels.fl.pressure,
            fr: this.wheels.fr.pressure,
            rl: this.wheels.rl.pressure,
            rr: this.wheels.rr.pressure,
        };
    }

    getTireCompound() {
        return this.currentTireCompound;
    }

    getTireCompoundData() {
        if (this.tireCompoundManager) {
            return this.tireCompoundManager.getCompound(this.currentTireCompound);
        }
        return null;
    }

    setTireCompound(compoundId) {
        if (this.tireCompoundManager && this.tireCompoundManager.compounds[compoundId]) {
            this.currentTireCompound = compoundId;
            return true;
        }
        return false;
    }

    setTirePressure(front, rear) {
        this.frontTirePressure = front;
        this.rearTirePressure = rear;
        this.wheels.fl.pressure = front;
        this.wheels.fr.pressure = front;
        this.wheels.rl.pressure = rear;
        this.wheels.rr.pressure = rear;
    }

    setTrackEvolution(trackEvolution) {
        this.trackEvolution = trackEvolution;
    }

    getBrakeTemperatures() {
        return [...this.brakeTemp];
    }

    getSuspensionTravel() {
        return {
            fl: this.suspension.frontTravel[0],
            fr: this.suspension.frontTravel[1],
            rl: this.suspension.rearTravel[0],
            rr: this.suspension.rearTravel[1],
        };
    }

    reset() {
        this.position.set(0, 1, 0);
        this.velocity.set(0, 0, 0);
        this.angularVelocity.set(0, 0, 0);
        this.quaternion.identity();
        this.engineRPM = this.idleRPM;
        this.gear = 1;
        this.throttle = 0;
        this.brake = 0;
        this.handbrake = false;
        this.steeringAngle = 0;
        this.targetSteering = 0;
        this.driftAngle = 0;
        this.driftIntensity = 0;
        this.isDrifting = false;
        this.boostPressure = 0;
        this.wastegateDuty = 0;
        this.brakeTemp = [20, 20, 20, 20];

        // Clear integrator state so stale (possibly non-finite) values from
        // earlier frames cannot poison the next suspension step.
        this.forces.set(0, 0, 0);
        this.torque = 0;
        this.cornerLoads = [0, 0, 0, 0];
        this.euler.set(0, 0, 0);
        this.angularVelocity.set(0, 0, 0);

        // Reset wheels
        Object.keys(this.wheels).forEach(key => {
            this.wheels[key].rotation = 0;
            this.wheels[key].steering = 0;
            this.wheels[key].spin = 0;
            this.wheels[key].contact = false;
            this.wheels[key].temperature = 80;
            this.wheels[key].wear = 0;
            this.wheels[key].pressure = key.startsWith('f')
                ? this.frontTirePressure
                : this.rearTirePressure;
        });

        // Reset suspension
        this.suspension.frontTravel = [0, 0];
        this.suspension.rearTravel = [0, 0];
        this.suspension.frontVelocity = [0, 0];
        this.suspension.rearVelocity = [0, 0];
        this.suspension.rideHeight = [0.15, 0.15, 0.15, 0.15];

        // Reset differential
        this.differential.lockState = 0;
        this.differential.temperature = 80;

        // Reset tire models
        this.tireModels.front.temperature = 80;
        this.tireModels.front.wear = 0;
        this.tireModels.rear.temperature = 80;
        this.tireModels.rear.wear = 0;

        // Reset clutch state
        this.clutchTemperature = 80;
        this.clutchPedal = 1.0;
        this.clutchLocked = true;
        this.clutchTransmittedTorque = 0;
        this.clutchSlipping = false;
        this._kickTimer = 0;
        this._kickCooldown = 0;
        this._prevThrottle = 0;
        this.autoShiftCooldown = 0;

        // Feedback-system state (used by main.js exhaust pop / turbo flutter detection)
        this.prevThrottle = 0;
        this.prevBoostPressure = 0;
    }
}
