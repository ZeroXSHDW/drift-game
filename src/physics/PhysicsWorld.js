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
    SteeringSystem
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

export class PhysicsWorld {
    constructor() {
        this.world = null;
        this.vehicle = null;
        this.groundBody = null;
        this.coneBodies = [];
        this.timeStep = 1/60;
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
            ice: { grip: 0.08, damping: 0.99, rollingResistance: 0.005 }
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
            restitution: 0.1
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
    
    update(delta) {
        if (this.vehicle) {
            this.vehicle.update(delta);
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
            const pos = this.vehicle.position;
            const speed = this.vehicle.velocity.length();
            if (speed > 20) { // Only at speed
                this.rubberBuildup = Math.min(1.0, this.rubberBuildup + delta * 0.001);
            }
        }
    }

    depositRubberMarks(delta) {
        const vehicle = this.vehicle;
        if (!vehicle || !vehicle.isDrifting) return;

        // Only deposit marks when actively drifting at speed
        const speed = vehicle.getSpeedKmh();
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        if (speed < 40 || driftAngle < 15) return;

        // Deposit marks at rear wheels
        const rearWheels = ['rl', 'rr'];
        rearWheels.forEach(key => {
            if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) return;
            
            const wheelPos = vehicle.wheelPositions[key].clone()
                .applyQuaternion(vehicle.quaternion)
                .add(vehicle.position);

            // Randomize slightly for natural mark variation
            const jitter = (Math.random() - 0.5) * 0.3;
            const markX = wheelPos.x + jitter;
            const markZ = wheelPos.z + jitter;

            // Intensity based on drift angle and speed
            const intensity = Math.min(1.0, (driftAngle / 60) * (speed / 100));

            // Heat-based color: hotter tires = darker, more vivid marks
            const wheelTemp = vehicle.wheels[key]?.temperature || 80;
            const heatFactor = Math.min(1.0, (wheelTemp - 80) / 200);
            const markColor = 0x111111 + Math.floor(heatFactor * 0x555555);

            // Vehicle yaw angle for mark orientation
            const vehicleYaw = Math.atan2(vehicle.quaternion.x, vehicle.quaternion.w) * 2;
            
            // Get surface wear rate for mark persistence
            const surfaceProps = this.getSurfaceProperties(markX, markZ);
            const markLife = this.markLife * (1 / (surfaceProps.wearRate || 1.0));

            this.rubberMarks.push({
                x: markX,
                z: markZ,
                angle: vehicleYaw,
                intensity: intensity,
                color: markColor,
                temp: wheelTemp,
                time: Date.now(),
                life: markLife
            });
        });

        // Cap marks count
        if (this.rubberMarks.length > this.maxRubberMarks) {
            this.rubberMarks.splice(0, this.rubberMarks.length - this.maxRubberMarks);
        }
    }

    getRubberMarks() {
        return this.rubberMarks;
    }
    
    addCone(cone) {
        this.coneBodies.push(cone);
    }
    
    removeCone(cone) {
        const index = this.coneBodies.indexOf(cone);
        if (index > -1) this.coneBodies.splice(index, 1);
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
                    surface: surface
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
            let surfaceGrip = this.trackSurfaceManager.getSurfaceGrip(surface.id, isWet, ambientTemp);

            // Gradient/hairpin modifiers (touge track augmentation)
            const gradient = surface.gradient || 0;
            const isHairpin = surface.isHairpin || false;

            // Hairpin apex: slightly reduced grip (marbles + tighter line)
            if (isHairpin) surfaceGrip *= 0.92;

            // Slope: uphill/downhill adds rolling resistance (subtle physical gradient effect)
            let rollingResistance = 0.01 + surface.roughness * 0.05 + Math.abs(gradient) * 0.001;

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
                isHairpin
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
        this.tireCompoundManager = tireCompoundManager || (world?.tireCompounds) || null;
        
        // Chassis state
        this.position = new THREE.Vector3(0, 1, 0);
        this.velocity = new THREE.Vector3();
        this.angularVelocity = new THREE.Vector3();
        this.quaternion = new THREE.Quaternion();
        this.euler = new THREE.Euler();
        this.forces = new THREE.Vector3();
        this.torque = 0;
        
        // Wheel positions (FL, FR, RL, RR)
        this.wheelPositions = {
            fl: new THREE.Vector3(-1.2, 0.35, 1.5),
            fr: new THREE.Vector3(1.2, 0.35, 1.5),
            rl: new THREE.Vector3(-1.2, 0.35, -1.5),
            rr: new THREE.Vector3(1.2, 0.35, -1.5)
        };
        
        this.wheels = {
            fl: { rotation: 0, steering: 0, spin: 0, contact: false, load: 0, slipRatio: 0, slipAngle: 0, camber: 0, temperature: 80, wear: 0, pressure: 2.2 },
            fr: { rotation: 0, steering: 0, spin: 0, contact: false, load: 0, slipRatio: 0, slipAngle: 0, camber: 0, temperature: 80, wear: 0, pressure: 2.2 },
            rl: { rotation: 0, steering: 0, spin: 0, contact: false, load: 0, slipRatio: 0, slipAngle: 0, camber: 0, temperature: 80, wear: 0, pressure: 2.2 },
            rr: { rotation: 0, steering: 0, spin: 0, contact: false, load: 0, slipRatio: 0, slipAngle: 0, camber: 0, temperature: 80, wear: 0, pressure: 2.2 }
        };
        
        // Tire compound
        this.currentTireCompound = 'medium';
        this.frontTirePressure = 2.2;
        this.rearTirePressure = 2.2;
        
        // Track evolution (rubber buildup, marbles, groove)
        this.trackEvolution = null;
        
        // Tire models (different per axle if needed)
        this.tireModels = {
            front: new PacejkaTireModel(specs.frontTire || {}),
            rear: new PacejkaTireModel(specs.rearTire || {})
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
            casterAngle: specs.casterAngle || 7.5
        });
        
        // Differential
        this.differential = new Differential(specs.diffType || 'lsd', {
            preload: specs.diffPreload || 50,
            rampAngleAccel: specs.diffRampAccel || 45,
            rampAngleDecel: specs.diffRampDecel || 35,
            biasRatio: specs.diffBiasRatio || 3.5,
            viscousCoeff: specs.diffViscous || 200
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
            gearMeshLoss: 0.015 // Gear mesh losses
        };
        this.idealGearboxEfficiency = 1 - Object.values(this.gearboxEfficiency).reduce((a, b) => a + b, 0);
        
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
        
        // Speed-sensitive steering
        this.steerSpeedMin = 1.5; // at high speed
        this.steerSpeedMax = 5.0; // at low speed
        this.steerAngleMin = 0.25; // max angle at high speed (rad)
        this.steerAngleMax = Math.PI / 3; // max angle at low speed (rad)
        
        // Steering assist (helps counter-steer during drift)
        this.counterSteerAssist = specs.counterSteerAssist !== false;
        this.counterSteerStrength = specs.counterSteerStrength || 0.3;
        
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
        this.inertia = this.mass * (this.wheelbase * this.wheelbase + this.trackWidth * this.trackWidth) / 12;
        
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
            groundEffectRange: specs.groundEffectRange || 0.1
        });
        
        // Chassis Flex Model
        this.chassisFlexModel = new ChassisFlexModel({
            torsionalRigidity: this.torsionalRigidity,
            bendingRigidity: specs.bendingRigidity || 15000,
            maxTwist: specs.maxChassisTwist || 2.0
        });
        
        // Driveline Compliance Model
        this.drivelineCompliance = new DrivelineComplianceModel({
            stiffness: specs.drivelineStiffness || 5000,
            damping: specs.drivelineDamping || 50,
            inertia: specs.drivelineInertia || 0.5
        });
        
        // Brake System (advanced)
        this.brakeSystem = new BrakeSystem({
            maxPressure: specs.brakeMaxPressure || 100,
            brakeBias: this.brakeBias,
            frontRotorDiameter: specs.frontRotorDiameter || 0.34,
            rearRotorDiameter: specs.rearRotorDiameter || 0.30,
            frontPadArea: specs.frontPadArea || 0.004,
            rearPadArea: specs.rearPadArea || 0.003,
            padFriction: specs.padFriction || 0.4,
            absEnabled: specs.absEnabled !== false,
            absSlipThreshold: specs.absSlipThreshold || 0.15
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
            ffbFriction: specs.ffbFriction || 0.05
        });
        
        // Enhanced tire models with relaxation
        this.tireModels = {
            front: new EnhancedPacejkaTire(specs.frontTire || {}),
            rear: new EnhancedPacejkaTire(specs.rearTire || {})
        };
        
        // Brake system (legacy - keep for compatibility)
        this.brakeBias = specs.brakeBias || 0.65;
        this.brakePressure = [0, 0, 0, 0];
        this.brakeTemp = [20, 20, 20, 20];
        this.absActive = false;
        
        // Drivetrain type
        this.drivetrain = specs.drivetrain || 'rwd'; // rwd, fwd, awd
        this.awdSplit = specs.awdSplit || 0.5; // Front/rear torque split for AWD

        // Traction control (helps RWD cars put power down without spinning)
        this.tractionControlEnabled = this.drivetrain === 'rwd' || this.drivetrain === 'awd';
        this.tractionControlSlipThreshold = 0.15; // slip ratio where TC kicks in
        this.tractionControlReduction = 0.6; // throttle multiplier when TC active

        // Chassis reference for camera
        this.chassisBody = {
            position: this.position,
            quaternion: this.quaternion,
            velocity: this.velocity,
            angularVelocity: this.angularVelocity
        };
    }
    
    update(delta) {
        // A single non-finite value (bad external state, degenerate frame)
        // used to poison the suspension integration permanently because the
        // force accumulator was never cleared. Recover instead of locking up.
        if (!Number.isFinite(this.position.x) || !Number.isFinite(this.velocity.x) ||
            !Number.isFinite(this.quaternion.w)) {
            this.reset();
            return;
        }

        this.processInput(delta);
        this.updateSuspension(delta);
        
        // Update advanced physics models
        this.updateAdvancedPhysics(delta);
        
        this.calculateForces(delta);
        this.integrate(delta);
        this.updateWheels(delta);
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
        const flexResult = this.chassisFlexModel.update(engineTorque * this.throttle, lateralAccel, delta);
        this.chassisTwistAngle = flexResult.twistAngle;
        this.chassisBendDisplacement = flexResult.bendDisplacement;
        
        // Update Driveline Compliance
        const inputShaftTorque = engineTorque * this.throttle * (1 + this.boostPressure * 0.4);
        const outputShaftTorque = this.outputShaftTorque || 0;
        const drivelineResult = this.drivelineCompliance.update(inputShaftTorque, outputShaftTorque, delta);
        this.drivetrainAngle = drivelineResult.twistAngle;
        this.outputShaftTorque = drivelineResult.transmittedTorque;
        
        // Update Brake System
        const wheelSpeeds = [
            this.wheels.fl.spin * 0.35,
            this.wheels.fr.spin * 0.35,
            this.wheels.rl.spin * 0.35,
            this.wheels.rr.spin * 0.35
        ];
        const vehicleSpeed = this.velocity.length();
        const brakeTorques = this.brakeSystem.update(delta, this.throttle, this.brake, wheelSpeeds, vehicleSpeed);
        this.brakeTorques = brakeTorques;
        
        // Update Steering System
        const aligningTorque = (this.wheels.fl.aligningTorque || 0) + (this.wheels.fr.aligningTorque || 0);
        const steeringResult = this.steeringSystem.update(delta, this.targetSteering / this.steeringRatio, vehicleSpeed, aligningTorque);
        this.steeringAngle = steeringResult.flAngle; // Use inner wheel angle
        this.ffbTorque = steeringResult.ffbTorque;
    }
    
    processInput(delta = 0) {
        const input = window.driftGame?.input;
        if (!input) return;
        
        this.throttle = input.getThrottle();
        this.brake = input.getBrake();
        this.handbrake = input.isPressed('handbrake');
        
        // Speed-sensitive steering ratio and angle
        const speed = this.velocity.length();
        const speedKmh = speed * 3.6;
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 200, 0, 1);
        
        // Interpolate steer speed and max angle based on speed
        this.steerSpeed = THREE.MathUtils.lerp(this.steerSpeedMax, this.steerSpeedMin, speedFactor);
        this.maxSteerAngle = THREE.MathUtils.lerp(this.steerAngleMax, this.steerAngleMin, speedFactor);
        
        this.targetSteering = input.getSteerAxis() * this.maxSteerAngle;
        
        // Boost/turbo
        if (input.isPressed('boost') && this.hasTurbo) {
            this.wastegateDuty = Math.min(this.wastegateDuty + delta * 0.5, 1);
        } else {
            this.wastegateDuty = Math.max(this.wastegateDuty - delta * 0.3, 0);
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
        const right = _scratchRight.set(1, 0, 0).applyQuaternion(this.quaternion);
        const up = _scratchUp.set(0, 1, 0);
        
        const speed = this.velocity.length();
        const speedKmh = speed * 3.6;
        
        // Engine torque
        const engineTorque = this.getEngineTorque(this.engineRPM);
        
        // Traction control: reduce throttle when rear wheels are spinning too much
        let throttle = this.throttle;
        if (this.tractionControlEnabled && this.rearSlipRatio > this.tractionControlSlipThreshold) {
            const tcFactor = 1 - Math.min(1, (this.rearSlipRatio - this.tractionControlSlipThreshold) * 3) * (1 - this.tractionControlReduction);
            throttle *= tcFactor;
        }
        const totalTorque = engineTorque * throttle * (1 + this.boostPressure * 0.4);
        
        // Advanced Aerodynamic forces (from aero model updated in updateAdvancedPhysics)
        // Downforce
        if (this.aeroDownforce !== undefined) {
            this.forces.addScaledVector(up, this.aeroDownforce); // Negative = downforce
        }
        
        // Drag
        if (this.aeroDrag) {
            this.forces.add(this.aeroDrag);
        }
        
        // Rolling resistance
        const rollingResistance = this.mass * 9.81 * 0.015;
        this.forces.addScaledVector(forward, -rollingResistance * Math.sign(this.velocity.dot(forward)));
        
        // Weight transfer calculations for more realistic handling
        const accelLong = this.forces.z / this.mass; // Longitudinal acceleration
        const accelLat = this.forces.x / this.mass;  // Lateral acceleration
        
        // Longitudinal weight transfer (brake dive / accel squat)
        const longTransfer = this.mass * accelLong * this.cgHeight / this.wheelbase * this.weightTransferSensitivity;
        const frontLongTransfer = longTransfer * this.brakeDiveFactor;
        const rearLongTransfer = longTransfer * this.accelSquatFactor;
        
        // Lateral weight transfer (body roll)
        const latTransfer = this.mass * accelLat * this.cgHeight / this.trackWidth * this.weightTransferSensitivity * this.lateralTransferFactor;
        
        // Chassis flex effect on weight distribution
        if (this.chassisTwistAngle) {
            // Torsional flex shifts load diagonally
            const flexTransfer = Math.abs(this.chassisTwistAngle) * this.mass * 9.81 * 0.1;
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
            const wheelPos = _scratchWheelPos.copy(this.wheelPositions[key]).applyQuaternion(this.quaternion).add(this.position);
            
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
                // Wheel velocity in world space
                _scratchCross.copy(this.wheelPositions[key]).applyQuaternion(this.quaternion);
                _scratchWheelVel.copy(this.velocity).add(_scratchCross.crossVectors(this.angularVelocity, _scratchCross));
                
                // Local wheel velocity
                _scratchQuat.copy(this.quaternion).invert();
                const localVel = _scratchLocalVel.copy(_scratchWheelVel).applyQuaternion(_scratchQuat);
                
                // Steering angle
                const steerAngle = isFront ? this.steeringAngle : 0;
                
                // Slip calculations
                const slipAngle = Math.atan2(-localVel.x, Math.abs(localVel.z) + 0.1) - steerAngle;
                const slipRatio = localVel.z !== 0 ? (wheel.spin * 0.35 - localVel.z) / Math.abs(localVel.z) : 0;
                
                wheel.slipAngle = slipAngle;
                wheel.slipRatio = slipRatio;
                
                // Get load from suspension with weight transfer
                let normalLoad = this.cornerLoads[i];
                
                // Apply weight transfer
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
                
                // Ensure minimum load
                normalLoad = Math.max(normalLoad, 100);
                wheel.load = normalLoad;
                
                // Get tire compound properties
                const compound = this.tireCompoundManager ? this.tireCompoundManager.getCompound(this.currentTireCompound) : null;
                const surfaceGrip = surfaceProps.grip;
                const isWet = this.world?.weather?.getWetness?.() > 0.3 || surfaceProps.grip < 0.7;
                const compoundGrip = compound ? this.tireCompoundManager.calculateEffectiveGrip(
                    this.currentTireCompound, wheel.temperature, wheel.wear, surfaceGrip, isWet
                ) : surfaceGrip;
                
                // Track evolution grip multiplier (rubber buildup on racing line)
                let trackEvoGrip = 1.0;
                if (this.trackEvolution) {
                    trackEvoGrip = this.trackEvolution.getGripMultiplier(wheelPos);
                }
                
                // Tire pressure effect on grip
                const pressure = isFront ? this.frontTirePressure : this.rearTirePressure;
                const pressureEffect = 1 + (pressure - 2.2) * 0.1; // Optimal at 2.2 bar
                
                // Calculate tire forces using Pacejka model
                const tireForces = tireModel.calculateForces(
                    slipRatio,
                    slipAngle,
                    wheel.camber,
                    normalLoad * compoundGrip * pressureEffect * trackEvoGrip,
                    Math.abs(localVel.z),
                    !isFront && this.drivetrain !== 'fwd', // Driven wheels
                    delta
                );
                
                // Apply forces in world space
                _scratchQuat.copy(this.quaternion).setFromAxisAngle(up, steerAngle);
                const wheelForward = _scratchForward.set(0, 0, 1).applyQuaternion(_scratchQuat);
                const wheelRight = _scratchRight.set(1, 0, 0).applyQuaternion(_scratchQuat);
                
                // Longitudinal force (drive/brake)
                let longForce = tireForces.Fx;
                
                // Apply engine driving force to driven wheels
                const wheelRadius = 0.35;
                const isRearDriven = !isFront && this.drivetrain !== 'fwd';
                const isFrontDriven = isFront && (this.drivetrain === 'fwd' || this.drivetrain === 'awd');
                if (isRearDriven || isFrontDriven) {
                    const axleSplit = isRearDriven
                        ? (this.drivetrain === 'awd' ? this.awdSplit : 1.0)
                        : (this.drivetrain === 'awd' ? (1 - this.awdSplit) : 1.0);
                    longForce += (totalTorque / wheelRadius) * axleSplit * 0.5;
                }
                
                // Add brake force from advanced brake system
                if (this.brakeTorques && this.brakeTorques[i] > 0) {
                    const brakeForce = this.brakeTorques[i] / wheelRadius;
                    longForce -= brakeForce;
                }
                
                // Handbrake on rear - stronger effect for drift initiation
                // Speed-aware: handbrake force reduces at higher speeds
                if (this.handbrake && !isFront) {
                    const speedKmh = this.velocity.length() * 3.6;
                    const handbrakeForce = 15000 * Math.max(0, 1 - speedKmh / 100);
                    longForce -= handbrakeForce * delta;
                    // Reduce lateral grip on rear when handbrake active
                    tireForces.Fy *= 0.3;
                }
                
                // Apply forces
                const forceVec = wheelForward.clone().multiplyScalar(longForce)
                    .add(wheelRight.clone().multiplyScalar(tireForces.Fy));
                this.forces.add(forceVec);
                
                // Torque from forces
                const leverArm = this.wheelPositions[key].clone().applyQuaternion(this.quaternion);
                this.torque += leverArm.x * forceVec.z - leverArm.z * forceVec.x;
                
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
                    wheel.temperature = THREE.MathUtils.clamp(wheel.temperature, ambientTemp - 10, 180);
                    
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
                    wheel.pressure = this.world.tirePressureModel.getEffectivePressure(coldPressure, wheel.temperature);
                } else if (this.tireCompoundManager?.getEffectivePressure) {
                    // Backwards-compatible fallback if the pressure model was
                    // ever folded into the compound manager.
                    const coldPressure = isFront ? this.frontTirePressure : this.rearTirePressure;
                    wheel.pressure = this.tireCompoundManager.getEffectivePressure(coldPressure, wheel.temperature);
                }
                
                // Wheel spin
                // For driven wheels under throttle, target spin should be above road speed
                // to create slip ratio and generate drive force via the tire model.
                // This closes the drivetrain loop: engine torque → wheel spin → slip ratio → longitudinal force.
                let targetSpin;
                const isDriven = !isFront && this.drivetrain !== 'fwd' || isFront && (this.drivetrain === 'fwd' || this.drivetrain === 'awd');
                if (isDriven && this.throttle > 0) {
                    // Target spin = road speed + extra from engine torque / wheel radius
                    // The factor 60/(2π) converts RPM-derived torque to angular velocity,
                    // scaled by throttle and a physics factor to produce realistic slip.
                    const torqueFactor = Math.min(1, this.throttle * 2);
                    targetSpin = localVel.z / 0.35 + (totalTorque / Math.max(wheel.load, 100)) * 0.5 * torqueFactor;
                } else {
                    targetSpin = localVel.z / 0.35;
                }
                wheel.spin += (targetSpin - wheel.spin) * delta * 30;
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
        
        // Brake force on all wheels when braking hard
        if (this.brake > 0 && this.throttle <= 0) {
            const brakeForce = this.brake * 12000;
            this.forces.addScaledVector(forward, -brakeForce * Math.sign(this.velocity.dot(forward)));
        }
        
        // Drift detection - more responsive
        // Drift angle = rear slip angle - front slip angle (yaw rate difference)
        this.driftAngle = this.rearSlipAngle - this.frontSlipAngle;
        
        // Also consider angular velocity for drift detection
        const yawRate = this.angularVelocity.y;
        
        // Drift conditions:
        // 1. Significant slip angle difference (rear sliding more than front)
        // 2. Sufficient speed
        // 3. Yaw rate in same direction as drift
        const slipDiff = Math.abs(this.rearSlipAngle) - Math.abs(this.frontSlipAngle);
        const yawAgreement = Math.sign(this.driftAngle) === Math.sign(yawRate) || yawRate === 0;
        
        this.isDrifting = slipDiff > 0.1 && speedKmh > 25 && yawAgreement;
        
        // Drift intensity for scoring
        this.driftIntensity = THREE.MathUtils.clamp(Math.abs(this.driftAngle) * (speedKmh / 100), 0, 10);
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
        
        // Apply locking effect (simplified - redistributes torque)
        if (rearLock > 0 && this.drivetrain !== 'fwd') {
            // Locking effect applied via torque redistribution
        }
    }
    
    calculateAeroForces(delta) {
        const speed = this.velocity.length();
        const speedKmh = speed * 3.6;
        const forward = _scratchForward.set(0, 0, 1).applyQuaternion(this.quaternion);
        const up = _scratchUp;

        // Drag force
        const dragForce = 0.5 * 1.225 * this.dragCoefficient * this.frontalArea * speed * speed;
        this.forces.addScaledVector(forward, -dragForce * Math.sign(this.velocity.dot(forward)));

        // Downforce (speed squared dependent)
        const downforce = 0.5 * 1.225 * this.downforceCoefficient * this.frontalArea * speed * speed;
        this.forces.addScaledVector(up, -downforce);

        // Aerodynamic weight transfer - downforce shifts to front/rear based on aero balance
        const frontAero = downforce * this.aeroBalance;
        const rearAero = downforce * (1 - this.aeroBalance);

        // Store for suspension load calculations
        this.aeroFrontLoad = frontAero;
        this.aeroRearLoad = rearAero;
    }

    updateBrakes(delta) {
        // Brake temperature model
        for (let i = 0; i < 4; i++) {
            const key = ['fl', 'fr', 'rl', 'rr'][i];
            const wheel = this.wheels[key];
            const isFront = i < 2;
            
            // Heat generation
            const brakeForce = this.brake * 10000 * (isFront ? this.brakeBias : (1 - this.brakeBias));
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
        if (rpm < this.idleRPM) rpm = this.idleRPM;
        if (rpm > this.redline) rpm = this.redline;
        
        const normalizedRPM = rpm / this.redline;
        const torquePeakNorm = this.maxTorqueRPM / this.redline;
        const powerPeakNorm = this.maxPowerRPM / this.redline;
        
        // Torque curve (parabolic around peak torque RPM)
        const torqueCurve = 1 - Math.pow(normalizedRPM - torquePeakNorm, 2) * 1.8;
        
        let torque = this.maxTorque * Math.max(0.25, torqueCurve);
        
        // Power limit
        const power = torque * rpm / 9549; // kW
        if (power > this.maxPower) {
            torque = this.maxPower * 9549 / rpm;
        }
        
        // Turbo boost effect
        if (this.hasTurbo && this.boostPressure > 0) {
            torque *= (1 + this.boostPressure * 0.35);
        }
        
        return torque;
    }
    
    integrate(delta) {
        // Linear acceleration
        const accel = this.forces.clone().divideScalar(this.mass);
        this.velocity.addScaledVector(accel, delta);
        
        // Angular acceleration
        const angularAccel = this.torque / this.inertia;
        this.angularVelocity.y += angularAccel * delta;
        
        // Chassis flex - torsional twist lags behind angular velocity
        const targetFlex = this.angularVelocity.y * 0.1;
        this.flexAngle += (targetFlex - this.flexAngle) * delta * this.torsionalRigidity / 10000;
        // Flex must scale with delta like any angular rate. Treating it as a
        // fixed per-frame angle made it exceed the real yaw (0.46 rad vs
        // ~0.02 rad at 60 Hz) and sent the car into an uncontrollable spin.
        const flexEffectiveYaw = (this.angularVelocity.y - this.flexAngle * this.chassisFlex) * delta;
        
        // Angular damping (aero + tire resistance) - frame-rate independent
        this.angularVelocity.y *= Math.pow(0.985, delta);
        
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
        // Speed-sensitive steering with counter-steer assist
        const speed = this.velocity.length();
        const speedKmh = speed * 3.6;
        
        // Counter-steer assist: when drifting, help the player counter-steer
        let targetSteering = this.targetSteering;
        if (this.counterSteerAssist && this.isDrifting && Math.abs(this.driftAngle) > 0.2) {
            // Add counter-steer assistance proportional to drift angle
            const counterSteer = -Math.sign(this.driftAngle) * Math.min(Math.abs(this.driftAngle) * this.counterSteerStrength, this.maxSteerAngle * 0.5);
            targetSteering += counterSteer;
        }
        
        // Smooth steering with speed-sensitive rate
        this.steeringAngle += (targetSteering - this.steeringAngle) * delta * this.steerSpeed;
        
        // Clamp to max steer angle
        this.steeringAngle = THREE.MathUtils.clamp(this.steeringAngle, -this.maxSteerAngle, this.maxSteerAngle);
        
        this.wheels.fl.steering = this.steeringAngle;
        this.wheels.fr.steering = this.steeringAngle;
        
        // Apply handbrake drag to rear wheels
        if (this.handbrake) {
            this.wheels.rl.spin *= this.handbrakeDrag;
            this.wheels.rr.spin *= this.handbrakeDrag;
        }
    }
    
    updateDrivetrain(delta) {
        // Wheel speeds
        const flSpeed = this.wheels.fl.spin * 0.35;
        const frSpeed = this.wheels.fr.spin * 0.35;
        const rlSpeed = this.wheels.rl.spin * 0.35;
        const rrSpeed = this.wheels.rr.spin * 0.35;
        
        const frontWheelSpeed = (flSpeed + frSpeed) / 2;
        const rearWheelSpeed = (rlSpeed + rrSpeed) / 2;
        
        // Engine RPM from driven wheels
        let drivenWheelSpeed;
        if (this.drivetrain === 'fwd') drivenWheelSpeed = frontWheelSpeed;
        else if (this.drivetrain === 'rwd') drivenWheelSpeed = rearWheelSpeed;
        else drivenWheelSpeed = (frontWheelSpeed + rearWheelSpeed) / 2;
        
        if (this.gear !== 0 && !this.clutchSlipping) {
            const gearRatio = this.gearRatios[Math.abs(this.gear) - 1] * this.finalDrive;
            this.engineRPM = Math.abs(drivenWheelSpeed) * gearRatio * 60 / (2 * Math.PI);
            this.engineRPM = THREE.MathUtils.clamp(this.engineRPM, this.idleRPM, this.redline);
        } else {
            const targetRPM = this.idleRPM + this.throttle * (this.redline - this.idleRPM);
            this.engineRPM += (targetRPM - this.engineRPM) * delta * 8;
        }
        
        // Turbo dynamics
        if (this.hasTurbo) {
            const exhaustEnergy = this.engineRPM / this.redline * this.throttle;
            const targetBoost = this.maxBoost * this.wastegateDuty * exhaustEnergy;
            this.boostPressure += (targetBoost - this.boostPressure) * delta * 3;
            this.boostPressure = THREE.MathUtils.clamp(this.boostPressure, 0, this.maxBoost);
        }
        
        // Auto gear shifting
        if (this.gear > 0 && this.engineRPM > this.redline * 0.97 && this.gear < this.gearRatios.length) {
            this.gear++;
        } else if (this.gear > 1 && this.engineRPM < this.redline * 0.35) {
            this.gear--;
        }
        
        // Reverse gear logic
        _scratchQuat.copy(this.quaternion);
        const forwardVel = this.velocity.dot(_scratchForward.set(0, 0, 1).applyQuaternion(_scratchQuat));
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
            rr: this.wheels.rr.temperature
        };
    }

    getTireWear() {
        return {
            fl: this.wheels.fl.wear,
            fr: this.wheels.fr.wear,
            rl: this.wheels.rl.wear,
            rr: this.wheels.rr.wear
        };
    }

    getTirePressures() {
        return {
            fl: this.wheels.fl.pressure,
            fr: this.wheels.fr.pressure,
            rl: this.wheels.rl.pressure,
            rr: this.wheels.rr.pressure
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
            rr: this.suspension.rearTravel[1]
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
            this.wheels[key].pressure = key.startsWith('f') ? this.frontTirePressure : this.rearTirePressure;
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
    }
}