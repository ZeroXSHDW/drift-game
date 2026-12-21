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
import { TireModelV2, createTireSet } from './TireModelV2.js';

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
        this.maxRubberMarks = 2000; // More marks = longer visible trails
        this.markLife = 60; // Longer life = marks persist through session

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

        // ============================================================
        // CHASSIS FLEX SYSTEM - Body flex under load
        // ============================================================
        this.chassisFlex = {
            // Flex stiffness coefficients (Nm/rad)
            torsionalStiffness: 25000, // Roll axis
            lateralStiffness: 18000, // Lateral bend
            longitudinalStiffness: 30000, // Pitch axis

            // Current flex state
            torsionalAngle: 0,
            lateralAngle: 0,
            longitudinalAngle: 0,

            // Damping
            dampingRatio: 0.15,

            // Flex history for rate calculation
            prevTorsionalAngle: 0,
            prevLateralAngle: 0,
            prevLongitudinalAngle: 0,
        };

        // ============================================================
        // TRACK SURFACE EVOLUTION - Marbles, rubber, grip changes
        // ============================================================
        this.trackSurface = {
            // Rubber buildup on racing line (0-1)
            rubberBuildup: 0,
            maxRubberBuildup: 0.35,

            // Marbles off racing line (0-1)
            marbles: 0,
            maxMarbles: 0.5,

            // Grip multipliers by track position
            gripMap: new Map(), // Key: "x,z" -> {rubber, marbles, baseGrip}

            // Temperature of track surface
            surfaceTemp: 25,
            ambientTemp: 20,

            // Resolution for grid
            gridResolution: 4.0, // meters per cell
        };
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

        // Update chassis flex
        this.updateChassisFlex(delta);

        // Update track surface evolution
        this.updateTrackSurfaceEvolution(delta);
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
        // MORE SENSITIVE marking - marks appear at lower speeds, even slight slides
        const shouldMark =
            (speed > 10 && (vehicle.isDrifting || driftAngle > 8 || vehicle.handbrake)) ||
            (rearSpin > 0.3 && vehicle.throttle > 0.35);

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
        // Higher intensity = more visible marks
        const intensity = Math.min(1.0, Math.max(0.5, (driftAngle / 40) * 0.9 + rearSpin * 0.45));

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

    // ============================================================
    // CHASSIS FLEX SYSTEM - Body flex under lateral/longitudinal load
    // ============================================================
    updateChassisFlex(delta) {
        if (!this.vehicle) {
            return;
        }

        const flex = this.chassisFlex;
        const vehicle = this.vehicle;
        const driftAngle = vehicle.getDriftAngle?.() || 0;
        const lateralG = vehicle.forces ? Math.abs(vehicle.forces.x) / (vehicle.mass * 9.81) : 0;
        const longitudinalG = vehicle.forces
            ? Math.abs(vehicle.forces.z) / (vehicle.mass * 9.81)
            : 0;
        const steeringAngle = vehicle.steeringAngle || 0;

        // Torsional flex - from lateral acceleration and drift angle
        const torsionalMoment = lateralG * 5000 + Math.abs(driftAngle) * 2000;
        const targetTorsional = THREE.MathUtils.clamp(
            (torsionalMoment / flex.torsionalStiffness) * Math.sign(driftAngle || steeringAngle),
            -0.025, // Max ~1.4 degrees
            0.025
        );

        // Lateral flex - body bending sideways
        const lateralMoment = lateralG * 3000;
        const targetLateral = THREE.MathUtils.clamp(
            (lateralMoment / flex.lateralStiffness) * Math.sign(steeringAngle),
            -0.015,
            0.015
        );

        // Longitudinal flex - pitch from accel/braking
        const longitudinalMoment = longitudinalG * 4000;
        const targetLongitudinal = THREE.MathUtils.clamp(
            (longitudinalMoment / flex.longitudinalStiffness) *
                (vehicle.brake > vehicle.throttle ? 1 : -1),
            -0.02,
            0.02
        );

        // Apply damping
        const damping = flex.dampingRatio;

        // Torsional
        flex.torsionalAngle = THREE.MathUtils.lerp(
            flex.torsionalAngle,
            targetTorsional,
            1 - Math.exp(-damping * delta * 10)
        );

        // Lateral
        flex.lateralAngle = THREE.MathUtils.lerp(
            flex.lateralAngle,
            targetLateral,
            1 - Math.exp(-damping * delta * 12)
        );

        // Longitudinal
        flex.longitudinalAngle = THREE.MathUtils.lerp(
            flex.longitudinalAngle,
            targetLongitudinal,
            1 - Math.exp(-damping * delta * 8)
        );

        // Store for next frame rate calculation
        flex.prevTorsionalAngle = flex.torsionalAngle;
        flex.prevLateralAngle = flex.lateralAngle;
        flex.prevLongitudinalAngle = flex.longitudinalAngle;

        // Apply to vehicle chassis if it has a chassis body
        if (vehicle.chassisBody) {
            // Add flex to body rotation (subtle)
            vehicle.chassisBody.quaternion.multiply(
                new THREE.Quaternion().setFromEuler(
                    new THREE.Euler(
                        flex.longitudinalAngle * 0.3, // Pitch contribution
                        flex.lateralAngle * 0.2, // Yaw contribution (body steer)
                        flex.torsionalAngle * 0.15 // Roll contribution
                    )
                )
            );
        }
    }

    // ============================================================
    // TRACK SURFACE EVOLUTION - Rubber buildup, marbles, temperature
    // ============================================================
    updateTrackSurfaceEvolution(delta) {
        if (!this.vehicle) {
            return;
        }

        const surface = this.trackSurface;
        const vehicle = this.vehicle;
        const pos = vehicle.position;
        const speedKmh = vehicle.getSpeedKmh?.() || 0;
        const driftAngle = Math.abs(vehicle.getDriftAngle?.() || 0);
        const rearSlip = Math.max(
            Math.abs(vehicle.wheels?.rl?.slipRatio || 0),
            Math.abs(vehicle.wheels?.rr?.slipRatio || 0)
        );
        const throttle = vehicle.throttle || 0;
        const rearTemp = Math.max(
            vehicle.wheels?.rl?.temperature || 80,
            vehicle.wheels?.rr?.temperature || 80
        );

        // Grid position
        const gridX = Math.round(pos.x / surface.gridResolution);
        const gridZ = Math.round(pos.z / surface.gridResolution);
        const key = `${gridX},${gridZ}`;

        let cell = surface.gripMap.get(key);
        if (!cell) {
            cell = {
                rubber: 0,
                marbles: 0,
                baseGrip: 1.0,
                temp: surface.ambientTemp,
            };
            surface.gripMap.set(key, cell);
        }

        // Rubber deposition on racing line
        if (speedKmh > 30 && (driftAngle > 0.15 || rearSlip > 0.2)) {
            const depositionRate = THREE.MathUtils.clamp(
                (driftAngle * 0.5 + rearSlip * 0.3 + throttle * 0.2) * 0.001,
                0,
                0.002
            );
            cell.rubber = Math.min(surface.maxRubberBuildup, cell.rubber + depositionRate * delta);

            // Rubber increases grip
            cell.baseGrip = 1.0 + cell.rubber * 0.4;
        }

        // Marble formation off-line
        if (driftAngle > 0.3 && speedKmh > 40 && rearTemp > 100) {
            const marbleRate = THREE.MathUtils.clamp(
                (driftAngle * 0.8 + rearSlip * 0.5) * 0.0005,
                0,
                0.001
            );
            cell.marbles = Math.min(surface.maxMarbles, cell.marbles + marbleRate * delta);

            // Marbles reduce grip
            cell.baseGrip = Math.max(0.4, 1.0 - cell.marbles * 0.8);
        }

        // Track temperature evolution
        const heatInput = (driftAngle + rearSlip) * 0.5;
        cell.temp += (heatInput * 2 - (cell.temp - surface.ambientTemp) * 0.01) * delta;

        // Global rubber buildup (racing line overall)
        if (speedKmh > 50) {
            surface.rubberBuildup = Math.min(
                surface.maxRubberBuildup,
                surface.rubberBuildup + delta * 0.0002
            );
        }

        // Global marbles (off-line areas)
        if (driftAngle > 0.35 && speedKmh > 60) {
            surface.marbles = Math.min(surface.maxMarbles, surface.marbles + delta * 0.0001);
        }

        // Surface temperature
        surface.surfaceTemp += (cell.temp - surface.surfaceTemp) * delta * 0.1;

        // Apply surface properties to vehicle
        if (vehicle.wheels) {
            for (const [key, wheel] of Object.entries(vehicle.wheels)) {
                const wheelPos = new THREE.Vector3().copy(pos);
                // Approximate wheel position
                const offset = key === 'fl' || key === 'rl' ? -0.9 : 0.9;
                const zOffset = key === 'fl' || key === 'fr' ? 1.35 : -1.35;
                wheelPos.x += offset;
                wheelPos.z += zOffset;

                const wx = Math.round(wheelPos.x / surface.gridResolution);
                const wz = Math.round(wheelPos.z / surface.gridResolution);
                const wkey = `${wx},${wz}`;
                const wcell = surface.gripMap.get(wkey);

                if (wcell) {
                    // Apply grip multiplier from track evolution
                    const trackGrip = wcell.baseGrip;
                    // Marbles make surface slippery
                    const marbleSlip = wcell.marbles * 0.5;
                    wheel.trackGripMult = trackGrip * (1 - marbleSlip);
                    wheel.trackTemp = wcell.temp;
                }
            }
        }
    }

    // Get current chassis flex state for visualization
    getChassisFlex() {
        return {
            torsional: this.chassisFlex.torsionalAngle,
            lateral: this.chassisFlex.lateralAngle,
            longitudinal: this.chassisFlex.longitudinalAngle,
        };
    }

    // Get track surface state
    getTrackSurface() {
        return {
            rubberBuildup: this.trackSurface.rubberBuildup,
            marbles: this.trackSurface.marbles,
            surfaceTemp: this.trackSurface.surfaceTemp,
            gripMapSize: this.trackSurface.gripMap.size,
        };
    }
}

// Advanced Vehicle Physics with Pacejka Tires, Suspension, Differential
export class AdvancedVehiclePhysics {
    // Drift character presets - maps character name to physics modifiers
    static DRIFT_CHARACTERS = {
        // Muscle cars - heavy, torquey, momentum-based
        muscle_momentum: {
            handbrakeBuildMult: 0.8, // Slower handbrake (heavy rear)
            handbrakeForceMult: 1.3, // But stronger when locked
            powerSlideMult: 1.4, // Torque breaks rear easily
            counterSteerMult: 0.85, // Heavy = slower counter-steer
            weightTransferMult: 1.25, // Heavy weight transfer
            transitionMult: 0.6, // Slow transitions
            inertiaMult: 1.3, // High polar moment
        },
        // Short wheelbase flick cars
        short_wheelbase_flick: {
            handbrakeBuildMult: 1.3,
            handbrakeForceMult: 1.1,
            powerSlideMult: 1.0,
            counterSteerMult: 1.2,
            weightTransferMult: 0.9,
            transitionMult: 1.15,
            inertiaMult: 0.7,
        },
        // Balanced precision cars
        balanced_precision: {
            handbrakeBuildMult: 1.0,
            handbrakeForceMult: 1.0,
            powerSlideMult: 1.1,
            counterSteerMult: 1.0,
            weightTransferMult: 1.0,
            transitionMult: 1.0,
            inertiaMult: 1.0,
        },
        // Ultra-light momentum
        momentum_feather: {
            handbrakeBuildMult: 1.2,
            handbrakeForceMult: 0.9,
            powerSlideMult: 0.7, // No torque
            counterSteerMult: 1.3,
            weightTransferMult: 0.7,
            transitionMult: 1.2,
            inertiaMult: 0.6,
        },
        // AWD grip slide (tuned drift-prepped AWD so starter car flicks and holds cleanly)
        awd_grip_slide: {
            handbrakeBuildMult: 1.0,
            handbrakeForceMult: 1.05,
            powerSlideMult: 1.35,
            counterSteerMult: 1.05,
            weightTransferMult: 1.1,
            transitionMult: 1.05,
            inertiaMult: 1.0,
        },
        // Turbo torque monsters
        turbo_torque_monster: {
            handbrakeBuildMult: 1.0,
            handbrakeForceMult: 1.0,
            powerSlideMult: 1.5, // Big torque hit
            counterSteerMult: 0.9,
            weightTransferMult: 1.1,
            transitionMult: 0.8,
            inertiaMult: 1.1,
        },
        // Rotary - light, revvy
        rotary_razor: {
            handbrakeBuildMult: 1.2,
            handbrakeForceMult: 1.0,
            powerSlideMult: 0.8, // No low-end torque
            counterSteerMult: 1.3,
            weightTransferMult: 0.85,
            transitionMult: 1.15,
            inertiaMult: 0.65,
        },
        // Momentum legend - AE86
        momentum_legend: {
            handbrakeBuildMult: 1.5, // Handbrake is primary tool
            handbrakeForceMult: 1.2,
            powerSlideMult: 0.5, // Almost no torque
            counterSteerMult: 1.4,
            weightTransferMult: 1.2,
            transitionMult: 1.25,
            inertiaMult: 0.55,
        },
        // Pro staple - Silvia
        pro_staple: {
            handbrakeBuildMult: 1.1,
            handbrakeForceMult: 1.1,
            powerSlideMult: 1.3,
            counterSteerMult: 1.05,
            weightTransferMult: 1.0,
            transitionMult: 1.0,
            inertiaMult: 0.95,
        },
        // V8 precision - M3
        v8_precision: {
            handbrakeBuildMult: 0.9,
            handbrakeForceMult: 1.0,
            powerSlideMult: 1.2,
            counterSteerMult: 1.0,
            weightTransferMult: 1.0,
            transitionMult: 0.9,
            inertiaMult: 1.05,
        },
        // Default fallback
        balanced_precision: {
            handbrakeBuildMult: 1.0,
            handbrakeForceMult: 1.0,
            powerSlideMult: 1.1,
            counterSteerMult: 1.0,
            weightTransferMult: 1.0,
            transitionMult: 1.0,
            inertiaMult: 1.0,
        },
    };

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

        // Tire compound - use car spec or default to drift spec for drift game
        this.currentTireCompound = specs.tireCompound || 'drift';
        this.frontTirePressure = specs.frontTirePressure || 2.2;
        this.rearTirePressure = specs.rearTirePressure || 2.2;

        // Track evolution (rubber buildup, marbles, groove)
        this.trackEvolution = null;

        // Tire models - use new thermomechanical TireModelV2 per wheel
        const tireConfig = {
            compound: specs.tireCompound || 'drift',
            radius: 0.35,
            width: 0.27,
            rimRadius: 0.23,
            pressure: specs.frontTirePressure || 2.1,
            ambientTemp: 20,
            initialTemp: 80,
            optimalTempMin: 80,
            optimalTempMax: 110,
            overheatTemp: 125,
            initialTreadDepth: 8.0,
            wearRate: 1.0,
            sidewallStiffness: 180000,
            treadStiffness: 350000,
            flatSpotThreshold: 0.85,
            grainingThreshold: 0.4,
            blisteringThreshold: 130,
        };
        this.tireModels = createTireSet(tireConfig);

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
        this.maxSteerAngle = specs.maxSteerAngle || Math.PI / 4;
        this.steerSpeed = 3;
        this.steeringRatio = specs.steeringRatio || 14; // degrees steering wheel per degree wheel

        // Speed-sensitive Wisefab drift angle steering kit (up to 55° lock at drift speeds!)
        this.steerSpeedMin = specs.steerSpeedMin || 6.0; // Faster steering at high speed for transitions
        this.steerSpeedMax = specs.steerSpeedMax || 16.0; // Quicker at low speed for initiation
        this.steerAngleMin = specs.steerAngleMin || 0.55; // ~31 deg at 200 km/h - more high-speed lock
        this.steerAngleMax = specs.steerAngleMax || 0.96; // ~55 deg full drift lock (Wisefab spec)

        // Steering assist (natural self-aligning caster + counter-steer assist during slides)
        // STRONGER for drift game - helps hold angle so the car feels "on rails"
        this.counterSteerAssist = specs.counterSteerAssist !== false;
        this.counterSteerStrength =
            specs.counterSteerStrength !== undefined ? specs.counterSteerStrength : 0.78;
        this.counterSteerSpeedFactor = specs.counterSteerSpeedFactor || 0.85; // Less assist at high speed

        // Drift state
        this.isDrifting = false;
        this.driftAngle = 0;
        this.driftIntensity = 0;
        this.rearSlipAngle = 0;
        this.frontSlipAngle = 0;
        this.rearSlipRatio = 0;

        // Handbrake - Progressive hydraulic pressure for strong, controllable drift initiation
        this.handbrake = false;
        this.handbrakeStrength = 1.0;
        this.handbrakeDrag = 0.95; // velocity multiplier when handbrake active
        this.handbrakePressure = 0; // Current hydraulic pressure (0-1)
        this.handbrakeBuildRate = 18.0; // Even faster buildup for instant flick response
        this.handbrakeReleaseRate = 25.0; // Very snappy release
        this.handbrakeMaxForce = 7000; // Higher locking force for definitive flicks
        this.handbrakeLateralGripMult = 0.18; // More aggressive rear breakaway
        this.handbrakeLongitudinalGripMult = 0.12; // Allow rear to slide longitudinally too

        // === DRIFT CHARACTER APPLICATION ===
        // Apply car-specific drift character tuning to physics parameters
        this.applyDriftCharacter(specs.driftCharacter || 'balanced_precision');

        // Vehicle properties
        this.wheelbase = specs.wheelbase || 2.8;
        this.trackWidth = specs.trackWidth || 1.6;
        this.mass = specs.mass || 1600;
        this.cgHeight = specs.cgHeight || 0.5;
        this.inertia =
            (this.mass * (this.wheelbase * this.wheelbase + this.trackWidth * this.trackWidth)) /
            12;

        // Weight transfer - increased for more communicative drift feel
        this.weightTransferSensitivity = specs.weightTransferSensitivity || 1.3;
        this.brakeDiveFactor = specs.brakeDiveFactor || 1.2;
        this.accelSquatFactor = specs.accelSquatFactor || 1.15;
        this.lateralTransferFactor = specs.lateralTransferFactor || 1.4;
        this.liftOffOversteerMult = specs.liftOffOversteerMult || 1.22; // Lift-off oversteer boost

        // Anti-dive / anti-squat suspension geometry (reduces weight transfer under braking/accel)
        this.antiDiveFactor = specs.antiDiveFactor || 0.15; // 15% of brake dive resisted by geometry
        this.antiSquatFactor = specs.antiSquatFactor || 0.12; // 12% of accel squat resisted by geometry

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
        this._kickCooldownDuration = 0.6; // Reduced cooldown for more frequent kicks
        this._kickWindowDuration = 0.5; // Longer window for easier timing
        this._kickMinSpeed = 12; // Lower minimum speed for kick
        this._kickThrottleRate = 0.25; // More lenient throttle delta
        this._prevThrottle = 0; // Initialize to prevent false clutch kick on first input
        this._kickTorqueMultiplier = 1.8; // Extra torque during kick window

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

    // Apply drift character physics modifiers
    applyDriftCharacter(characterName) {
        const chars = AdvancedVehiclePhysics.DRIFT_CHARACTERS;
        const char = chars[characterName] || chars.balanced_precision;

        // Handbrake
        this.handbrakeBuildRate *= char.handbrakeBuildMult;
        this.handbrakeMaxForce *= char.handbrakeForceMult;

        // Power slide (throttle oversteer)
        this.powerSlideMult = char.powerSlideMult || 1.0;

        // Counter-steer assist
        this.counterSteerStrength *= char.counterSteerMult;

        // Weight transfer
        this.weightTransferSensitivity *= char.weightTransferMult;
        this.lateralTransferFactor *= char.weightTransferMult;

        // Inertia (polar moment)
        this.inertia *= char.inertiaMult;

        // Transition speed (how fast car changes direction)
        this.transitionMult = char.transitionMult || 1.0;

        // Store for reference
        this.driftCharacter = characterName;
        this.driftCharacterMods = char;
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
        const handbrakePressed = input.isPressed('handbrake');

        // Progressive handbrake pressure buildup/release
        if (handbrakePressed) {
            this.handbrakePressure = THREE.MathUtils.clamp(
                this.handbrakePressure + delta * this.handbrakeBuildRate,
                0,
                1
            );
            this.handbrake = true;
        } else {
            this.handbrakePressure = THREE.MathUtils.clamp(
                this.handbrakePressure - delta * this.handbrakeReleaseRate,
                0,
                1
            );
            this.handbrake = this.handbrakePressure > 0.02;
        }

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
                Math.sign(rawSteer) *
                Math.pow(Math.abs(rawSteer) / this.maxSteerAngle, 0.75) *
                this.maxSteerAngle;
        }

        // Drift-mode steering assist: when drifting, reduce steering sensitivity for stability
        if (this.isDrifting && speedKmh > 40) {
            const driftStabilityFactor = THREE.MathUtils.clamp(
                1.0 - (speedKmh - 40) * 0.005,
                0.7,
                1.0
            );
            this.targetSteering *= driftStabilityFactor;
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
        // Progressive: more transfer at higher acceleration, saturates at limits
        const longTransferRaw = (this.mass * accelLong * this.cgHeight) / this.wheelbase;
        const longTransfer = THREE.MathUtils.lerp(
            longTransferRaw * this.weightTransferSensitivity,
            Math.sign(longTransferRaw) * (this.mass * 9.81 * 0.4), // Cap at 40% weight transfer
            THREE.MathUtils.clamp(Math.abs(longTransferRaw) / 15, 0, 1)
        );

        // Separate factors for dive vs squat - more realistic
        const isBraking = this.brake > 0.1;
        let frontLongTransfer = longTransfer * (isBraking ? this.brakeDiveFactor : 0.6);
        let rearLongTransfer = longTransfer * (isBraking ? 0.4 : this.accelSquatFactor);

        // Lateral weight transfer (body roll) - progressive with speed
        const latTransferRaw = (this.mass * accelLat * this.cgHeight) / this.trackWidth;
        // More roll at speed, less at low speed (stiffer effective suspension)
        // Use already-calculated speedKmh from line 1385
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 120, 0, 1);
        const rollStiffnessFactor = THREE.MathUtils.lerp(1.0, 0.6, speedFactor); // Stiffer at speed
        const latTransfer =
            latTransferRaw *
            this.weightTransferSensitivity *
            this.lateralTransferFactor *
            rollStiffnessFactor;

        // Chassis flex effect on weight distribution

        // Anti-dive / anti-squat geometry effect
        // Reduces weight transfer under braking/acceleration based on suspension geometry
        const antiDive = this.antiDiveFactor || 0.15;
        const antiSquat = this.antiSquatFactor || 0.12;

        if (isBraking) {
            // Anti-dive reduces front weight transfer under braking
            frontLongTransfer *= 1 - antiDive;
        } else {
            // Anti-squat reduces rear weight transfer under acceleration
            rearLongTransfer *= 1 - antiSquat;
        }

        // Process each wheel with Pacejka tire model
        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];

        wheelKeys.forEach((key, i) => {
            const wheel = this.wheels[key];
            const isFront = key.startsWith('f');
            const isLeft = key.endsWith('l');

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

                // Get tire model for this wheel (TireModelV2)
                const tireModelV2 = this.tireModels[isFront ? 'front' : 'rear'];

                // Surface properties
                const surfaceGrip = surfaceProps.grip;
                const isWet = this.world?.weather?.getWetness?.() > 0.3 || surfaceProps.grip < 0.7;

                // Track evolution grip multiplier
                let trackEvoGrip = 1.0;
                if (this.trackEvolution) {
                    trackEvoGrip = this.trackEvolution.getGripMultiplier(wheelPos);
                }

                // Set wet grip multiplier on tire model if supported
                if (tireModelV2 && typeof tireModelV2.setWetGripMult === 'function') {
                    tireModelV2.setWetGripMult(isWet ? 0.6 : 1.0);
                }

                // Update TireModelV2 with current state
                const tireInputs = {
                    slipRatio: slipRatio,
                    slipAngle: slipAngle,
                    Fz: normalLoad * surfaceGrip * trackEvoGrip,
                    speed: vForward,
                    steerAngle: isFront ? this.steeringAngle : 0,
                    throttle: this.throttle,
                    brake: this.brake,
                    handbrake: this.handbrake && !isFront,
                };

                // Update the tire model (this calculates forces internally)
                let tireOutputs;
                if (tireModelV2 && typeof tireModelV2.update === 'function') {
                    tireOutputs = tireModelV2.update(delta, tireInputs, {
                        velocity: this.velocity,
                        position: this.position,
                    });
                } else if (tireModelV2 && typeof tireModelV2.calculateForces === 'function') {
                    tireOutputs = tireModelV2.calculateForces(
                        tireInputs.slipRatio,
                        tireInputs.slipAngle,
                        wheel.camber || 0,
                        tireInputs.Fz,
                        vForward,
                        !isFront, // isDriven (rear-wheel drive)
                        delta
                    );
                } else {
                    // Fallback to basic Pacejka if no model found
                    tireOutputs = { Fx: 0, Fy: 0, Mz: 0 };
                }

                // === AXLE BALANCE - DRIFT TUNED ===
                // Front keeps strong lateral grip for steering authority;
                // rear has reduced lateral grip so it breaks away and rotates.
                // Longitudinal (drive/brake) grip is kept high on the rear for power delivery.
                // Progressive rear grip reduction based on drift angle for controllable slides
                const driftAngleAbs = Math.abs(this.driftAngle);
                // Gentler progression curve = more predictable, less jumpy angle response
                const angleNorm = THREE.MathUtils.clamp(driftAngleAbs / 0.7, 0, 1);
                // Smoothstep for progressive, non-linear feel
                const angleSmooth = angleNorm * angleNorm * (3 - 2 * angleNorm);
                const rearGripProgression = THREE.MathUtils.lerp(0.72, 0.44, angleSmooth);

                // Speed-dependent: more grip at low speed (control), less at high speed (momentum)
                const speedFactor = THREE.MathUtils.clamp(this.getSpeedKmh() / 130, 0, 1);
                const rearLateralGripReduction = THREE.MathUtils.lerp(
                    rearGripProgression,
                    rearGripProgression * 0.78,
                    speedFactor
                );

                // COUNTER-STEER AUTHORITY: when counter-steering against the drift,
                // temporarily boost front lateral grip so the driver can steer the angle
                let frontCounterSteerBoost = 1.0;
                if (isFront) {
                    const steerDir = Math.sign(this.targetSteering);
                    const driftDir = Math.sign(this.driftAngle);
                    // Counter-steering = steering opposite to the drift direction
                    const isCounter = steerDir !== 0 && driftDir !== 0 && steerDir !== driftDir;
                    if (isCounter && this.isDrifting) {
                        // More authority the more counter-steering input is applied
                        const counterInput = THREE.MathUtils.clamp(
                            Math.abs(this.targetSteering) / this.maxSteerAngle,
                            0,
                            1
                        );
                        frontCounterSteerBoost = 1.0 + counterInput * 0.45;
                    }
                }

                const frontGripMult = 1.36 * frontCounterSteerBoost; // crisp front turn-in + counter authority
                const rearLongMult = 1.22; // strong drive force for power-over

                // Get forces from TireModelV2
                const Fx = tireOutputs.Fx * (isFront ? frontGripMult : rearLongMult);
                const Fy = tireOutputs.Fy * (isFront ? frontGripMult : rearLateralGripReduction);
                // Rear aligning torque reduced so it rotates; front keeps full self-aligning for steering feel
                const Mz = tireOutputs.Mz * (isFront ? 1.0 : 0.65);

                // Update wheel with tire model outputs (with safe fallbacks)
                wheel.temperature = tireOutputs.surfaceTemp ?? tireOutputs.temperature ?? 80;
                wheel.wear =
                    tireOutputs.treadDepth !== undefined
                        ? 1.0 - tireOutputs.treadDepth / 8.0
                        : (tireOutputs.wear ?? 0);
                wheel.pressure =
                    tireOutputs.compound && tireModelV2.config
                        ? tireModelV2.config.pressure
                        : isFront
                          ? this.frontTirePressure
                          : this.rearTirePressure;
                wheel.aligningTorque = Mz;

                // Store additional telemetry (guarded: TireModelV2 vs EnhancedPacejkaTire fields differ)
                wheel.contactPatchLength = tireOutputs.contactPatchLength;
                wheel.contactPatchWidth = tireOutputs.contactPatchWidth;
                wheel.contactPressure = tireOutputs.contactPressure;
                wheel.deflection = tireOutputs.deflection;
                wheel.sidewallBulge = tireOutputs.sidewallBulge;
                wheel.gripMult = tireOutputs.gripMult ?? tireOutputs.gripLevel;
                wheel.longitudinalGripMult =
                    tireOutputs.longitudinalGripMult ?? tireOutputs.gripLevel;
                wheel.lateralGripMult = tireOutputs.lateralGripMult ?? tireOutputs.gripLevel;
                wheel.hasFlatSpot = tireOutputs.hasFlatSpot;
                wheel.flatSpotDepth = tireOutputs.flatSpotDepth;
                wheel.grainingLevel = tireOutputs.grainingLevel;
                wheel.blisteringLevel = tireOutputs.blisteringLevel;
                wheel.compound = tireOutputs.compound;
                wheel.compoundName = tireOutputs.compoundName;

                const tireForces = { Fx, Fy, Mz };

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

                // Power-over: throttle steers the drift angle (rear lateral grip softening)
                // Lower threshold + smoother curve so light throttle feeds the slide,
                // heavy throttle (or boost) opens it up wide. Controllable, not jumpy.
                // Modified by drift character (muscle cars = more power oversteer)
                const charPowerSlideMult = this.powerSlideMult || 1.0;
                if (!isFront && this.throttle > 0.12) {
                    const overInput = THREE.MathUtils.clamp((this.throttle - 0.12) / 0.88, 0, 1);
                    const boostBoost = this.boostPressure * 0.45; // boost opens the slide more
                    const liftOffBoost =
                        this._prevThrottle > this.throttle && this.throttle < 0.25 ? 0.18 : 0;
                    const baseReduction = overInput * 0.55 + boostBoost + liftOffBoost;
                    const powerSlideFactor = THREE.MathUtils.smoothstep(
                        1.0 - baseReduction * charPowerSlideMult,
                        0.15,
                        1.0
                    );
                    tireForces.Fy *= powerSlideFactor;
                }

                // Hydraulic Drift Handbrake (Space): progressive pressure buildup for realistic modulation!
                if (this.handbrake && !isFront) {
                    const hbPressure = this.handbrakePressure;
                    if (Math.abs(vForward) > 0.3) {
                        // Progressive locking force based on pressure
                        const lockForce = this.handbrakeMaxForce * hbPressure;
                        longForce -= Math.sign(vForward) * lockForce;
                    }
                    // Progressive lateral grip reduction - at 0 pressure = 1.0, at 1 pressure = 0.12 (more aggressive)
                    // Uses smoothstep for natural feel rather than linear lerp
                    const lateralMult = THREE.MathUtils.smoothstep(1.0, 0.12, hbPressure);
                    tireForces.Fy *= lateralMult;

                    // Also reduce longitudinal grip for full lockup feel
                    // Uses curve: stronger effect at high pressure, gentler at low pressure
                    const longitudinalMult = THREE.MathUtils.smoothstep(1.0, 0.08, hbPressure);
                    tireForces.Fx *= longitudinalMult;

                    // Also reduce target spin progressively for smoother lockup
                    // Quicker initial drop-off, then more stable at high pressure
                    if (hbPressure > 0.1) {
                        const spinFade = THREE.MathUtils.smoothstep(1.0, 0.05, hbPressure);
                        wheel.spin *= spinFade;
                    }
                }

                // World force vector from wheel
                const forceVec = wheelForward
                    .clone()
                    .multiplyScalar(longForce)
                    .addScaledVector(wheelRight, tireForces.Fy);
                this.forces.add(forceVec);

                // EXACT 3D right-handed vertical torque: (r x F)_y = r_z * F_x - r_x * F_z
                this.torque += rWorld.z * forceVec.x - rWorld.x * forceVec.z;

                // Aligning torque (steering feedback) - already set from tireOutputs.Mz above
                // Temperature, wear, pressure, and all tire telemetry already updated from TireModelV2
                // Pressure is updated based on temperature in TireModelV2
                // We just sync the pressure back to the vehicle spec for reference
                if (isFront) {
                    this.frontTirePressure = wheel.pressure;
                } else {
                    this.rearTirePressure = wheel.pressure;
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

        // Handbrake flick yaw initiation boost - progressive + modulated for controllable drifts
        // The flick torque is gated by BOTH handbrake pressure AND steering input,
        // and fades smoothly with accumulated drift angle so oversteer is self-limiting.
        if (this.handbrake && speedKmh > 3 && Math.abs(this.targetSteering) > 0.012) {
            // Steering authority for the flick (0..1): more steer = bigger kick
            const steerAuthority = THREE.MathUtils.clamp(
                Math.abs(this.targetSteering) / this.maxSteerAngle,
                0,
                1
            );
            // Self-limiting: as angle builds the handbrake adds less yaw so you don't spin out
            const angleTaper = Math.max(0, 1 - Math.abs(this.driftAngle) / 1.1);
            // Progressive pressure gate: weak when just tapped, strong when held
            const pressureBoost = THREE.MathUtils.smoothstep(this.handbrakePressure, 0.15, 0.85);

            // Base flick torque scales with speed (need more torque to rotate fast cars)
            // but is capped so it's never jumpy
            const speedTorque = THREE.MathUtils.clamp(speedKmh * 95, 1500, 6500);
            const hbTorque =
                Math.sign(this.targetSteering) *
                speedTorque *
                angleTaper *
                pressureBoost *
                (0.6 + steerAuthority * 0.4);
            this.torque -= hbTorque;

            // Extra low-speed assist for parking-lot / tight transitions
            if (speedKmh < 45) {
                this.torque -=
                    Math.sign(this.targetSteering) *
                    THREE.MathUtils.clamp(speedKmh * 120, 800, 3000) *
                    angleTaper *
                    pressureBoost *
                    0.5;
            }

            // Flag for drift initiation feedback
            this._driftInitiated = true;
            this._driftInitiationMethod = 'handbrake';
        } else {
            this._driftInitiated = false;
        }

        // Power-over drift initiation: full-throttle torque breaks the rear loose.
        // Add a real yaw torque proportional to throttle so it steers the angle,
        // gated by speed (higher speed = more stable, needs more throttle to kick).
        const powerOverActive =
            !this.handbrake &&
            this.throttle > 0.45 &&
            speedKmh > 25 &&
            Math.abs(this.targetSteering) > 0.02;
        if (powerOverActive) {
            this._powerOverInitiated = true;
            this._driftInitiationMethod = 'powerover';
            // Torque oversteer: excess throttle past the grip point kicks the rear out.
            // Scaled by powerSlideMult so torquey cars (muscle/turbo) rotate harder.
            const overPower = THREE.MathUtils.clamp((this.throttle - 0.45) / 0.55, 0, 1);
            const charPowerMult = this.powerSlideMult || 1.0;
            const poTorque =
                Math.sign(this.targetSteering) *
                overPower *
                overPower *
                THREE.MathUtils.clamp(speedKmh * 25, 800, 4500) *
                charPowerMult;
            this.torque -= poTorque;
        } else {
            this._powerOverInitiated = false;
        }

        // Clutch kick initiation boost: a sharp torque spike + yaw kick during the kick window
        if (this._kickTimer > 0 && speedKmh > 8 && Math.abs(this.targetSteering) > 0.02) {
            const kickProgress = THREE.MathUtils.clamp(
                this._kickTimer / this._kickWindowDuration,
                0,
                1
            );
            // Kick torque peaks early then decays, matching an engine-inertia lurch
            const kickEnvelope = kickProgress * (1.0 - kickProgress) * 4; // peaks at 0.5
            const kickTorque =
                Math.sign(this.targetSteering) *
                THREE.MathUtils.clamp(speedKmh * 90, 1500, 6000) *
                kickEnvelope *
                (this.powerSlideMult || 1.0);
            this.torque -= kickTorque;
            this._driftInitiationMethod = 'clutchkick';
        }

        // Scandinavian Flick / Pendulum Turn detection - rapid steering reversal
        if (this._prevSteering !== undefined) {
            const steerDelta = this.targetSteering - this._prevSteering;
            if (
                Math.abs(steerDelta) > 0.12 &&
                Math.sign(this.targetSteering) !== Math.sign(this._prevSteering) &&
                speedKmh > 30
            ) {
                // Rapid opposite lock = scandinavian flick
                const flickTorque =
                    Math.sign(this.targetSteering) * Math.min(5000, speedKmh * 70) * 1.3;
                this.torque -= flickTorque;
                this._driftInitiationMethod = 'scandinavian';
            }
        }
        this._prevSteering = this.targetSteering;

        // Lift-off oversteer for transitions - when lifting throttle mid-drift
        const throttleDelta = this.throttle - (this._prevThrottle || 0);
        if (
            this.isDrifting &&
            throttleDelta < -0.1 &&
            speedKmh > 20 &&
            Math.abs(this.targetSteering) > 0.03
        ) {
            // Lifting off throttle mid-drift creates rear weight transfer + engine braking = oversteer
            const liftOffBoost = Math.min(0.35, -throttleDelta * 1.0);
            this.torque -=
                Math.sign(this.targetSteering) *
                Math.min(5000, speedKmh * 70) *
                liftOffBoost *
                this.liftOffOversteerMult;
        }

        // Braking drift entry - trail braking rotates the car
        if (
            this.brake > 0.25 &&
            !this.handbrake &&
            speedKmh > 15 &&
            Math.abs(this.targetSteering) > 0.03
        ) {
            const brakeSteer =
                Math.sign(this.targetSteering) * Math.min(3000, speedKmh * 45) * this.brake * 0.6;
            this.torque -= brakeSteer;
            if (!this._driftInitiated) {
                this._driftInitiationMethod = 'braking';
            }
        }

        // True chassis body slip angle (angle between car heading and velocity vector)
        // Signed so >0 = tail swung LEFT / nose pointed RIGHT; <0 = tail swung RIGHT / nose pointed LEFT
        _scratchQuat.copy(this.quaternion).invert();
        const chassisLocalVel = _scratchLocalVel.copy(this.velocity).applyQuaternion(_scratchQuat);
        const horizSpeed = Math.hypot(chassisLocalVel.x, chassisLocalVel.z);
        if (horizSpeed > 1.5 && chassisLocalVel.z > -1.5) {
            // In car frame, -X is right, +X is left. If tail swings left (sliding +X while nose points right),
            // vRight_chassis = -chassisLocalVel.x < 0 => nose is pointed RIGHT of travel!
            const rawBeta = Math.atan2(chassisLocalVel.x, Math.max(0.5, chassisLocalVel.z));
            this.driftAngle = THREE.MathUtils.lerp(
                this.driftAngle,
                rawBeta,
                Math.min(1, delta * 20)
            );
        } else {
            this.driftAngle = THREE.MathUtils.lerp(this.driftAngle, 0, Math.min(1, delta * 12));
        }

        const absBetaDeg = THREE.MathUtils.radToDeg(Math.abs(this.driftAngle));
        // Drift detection threshold based on car power-to-weight and drift character
        // Higher power/wgt → easier drift (lower threshold), lighter/more precise → harder (higher threshold)
        const carSpecs = this.specs || {};
        const powerToWeight = (carSpecs.power || 300) / Math.max(1, carSpecs.mass || 1500);
        const driftCharacter = carSpecs.driftCharacter || 'balanced_precision';
        // Tuned thresholds per car class for distinct drifting feel
        const driftThresholds = {
            // Muscle cars: heavy, torquey → drift easily
            muscle_momentum: powerToWeight < 0.25 ? 5 : 8,
            // Short wheelbase flick cars
            short_wheelbase_flick: 8,
            // Balanced precision
            balanced_precision: 12,
            // Ultra-light momentum cars
            momentum_feather: powerToWeight < 0.15 ? 10 : 14,
            // AWD grip slide
            awd_grip_slide: 5,
            // Turbo torque monsters
            turbo_torque_monster: powerToWeight > 0.18 ? 12 : 18,
            // Rotary razor
            rotary_razor: 14,
            // Momentum legend (AE86)
            momentum_legend: powerToWeight < 0.14 ? 20 : 25,
            // Pro staple (Silvia)
            pro_staple: 16,
            // V8 precision (M3)
            v8_precision: 15,
        };
        const defaultThreshold = 12;
        const threshold = driftThresholds[driftCharacter] || defaultThreshold;
        this.isDrifting = absBetaDeg > threshold && speedKmh > 10;
        this.driftIntensity = THREE.MathUtils.clamp((absBetaDeg / 40) * (speedKmh / 80), 0, 10);

        // Track drift state for feedback systems
        this.driftAngleDeg = absBetaDeg;
        this.driftDirection = Math.sign(this.driftAngle);

        // Counter-steer detection
        if (this.isDrifting) {
            const counterSteer = Math.sign(this.targetSteering) !== Math.sign(this.driftAngle);
            this.isCounterSteering = counterSteer;
            if (counterSteer) {
                this.counterSteerAngle = Math.abs(this.targetSteering);
            }
        } else {
            this.isCounterSteering = false;
            this.counterSteerAngle = 0;
        }

        // Drift phase detection for audio/visual feedback
        if (this._prevDriftAngleDeg !== undefined) {
            const angleDelta = absBetaDeg - this._prevDriftAngleDeg;
            if (!this._wasDrifting && absBetaDeg > 12) {
                this.driftPhase = 'initiation';
            } else if (this._wasDrifting && absBetaDeg < 6) {
                this.driftPhase = 'exit';
            } else if (angleDelta > 3) {
                this.driftPhase = 'building';
            } else if (angleDelta < -3) {
                this.driftPhase = 'reducing';
            } else if (absBetaDeg > 55) {
                this.driftPhase = 'overdriven';
            } else if (absBetaDeg >= 30) {
                this.driftPhase = 'optimal';
            } else {
                this.driftPhase = 'hold';
            }
        } else {
            this.driftPhase = 'idle';
        }
        this._prevDriftAngleDeg = absBetaDeg;
        this._wasDrifting = this.isDrifting;

        // === STYLE SCORE TRACKING (D1-Style Scoring) ===
        // Smoothness: penalty for steering corrections - heavier penalty for over-correction
        const steerCorrection = Math.abs(this.targetSteering - (this._prevTargetSteering || 0));
        // Weight corrections based on how much they deviate from optimal - big corrections = lower smoothness
        const weightedSteerCorrection =
            steerCorrection * (1 + THREE.MathUtils.clamp(Math.abs(absBetaDeg) - 40, 0, 20) / 60);
        this._steerCorrectionAccum =
            (this._steerCorrectionAccum || 0) + weightedSteerCorrection * delta;
        this._prevTargetSteering = this.targetSteering;

        // Angle consistency: reward holding angle close to optimal (40° for D1 scoring)
        // Different phases have different optimal angles
        let phaseTargetAngle = 30; // default
        if (this.driftPhase === 'optimal') {
            phaseTargetAngle = 40;
        } else if (this.driftPhase === 'hold') {
            phaseTargetAngle = 35;
        } else if (this.driftPhase === 'building') {
            phaseTargetAngle = 30;
        }

        const angleError = Math.abs(absBetaDeg - phaseTargetAngle);
        // Exponential penalty: small errors lightly punished, large errors heavily punished
        const angleErrorFactor = Math.pow(1.02, angleError);
        this._angleErrorAccum = (this._angleErrorAccum || 0) + angleErrorFactor * delta;

        // Speed score: reward higher speed in drift, but with diminishing returns
        // Higher speed = more points, but only up to the grip limit
        const speedScore = THREE.MathUtils.clamp(speedKmh / 120, 0, 1);

        // Phase-appropriate scoring with bonuses for technique
        // Smoothness reward: fewer corrections = higher score
        const smoothnessScore = Math.max(0, 100 - this._steerCorrectionAccum * 30);

        // Angle consistency reward: holding the precise target angle
        const angleConsistency = Math.max(0, 100 - angleError * 1.5);

        // Counter-steering bonus: maintaining control during the drift
        const counterSteerBonus = this.isCounterSteering ? 20 : 0;

        // Speed bands: different speed ranges get different multipliers
        let speedBandBonus = 0;
        if (speedKmh >= 80 && speedKmh <= 100) {
            speedBandBonus = 5;
        } // Sweet spot
        else if (speedKmh > 100 && speedKmh <= 130) {
            speedBandBonus = 3;
        } // Still good
        else if (speedKmh > 130) {
            speedBandBonus = 1;
        } // Too fast, losing control

        this.styleScore = THREE.MathUtils.clamp(
            (smoothnessScore * 0.35 +
                angleConsistency * 0.3 +
                speedScore * 20 +
                counterSteerBonus +
                speedBandBonus) /
                1.35,
            0,
            100
        );

        // === DRIFT SCORE (D1-style) ===
        if (this.isDrifting) {
            // Angle points (0-100 based on proximity to target)
            const anglePoints = Math.max(0, 100 - Math.abs(absBetaDeg - 40) * 2.5);

            // Speed points (0-100)
            const speedPoints = THREE.MathUtils.clamp((speedKmh / 100) * 100, 0, 100);

            // Style points
            const stylePoints = this.styleScore;

            // Combo multiplier increases with sustained drift
            this._driftTimeAccum = (this._driftTimeAccum || 0) + delta;
            if (this._driftTimeAccum > 2.0) {
                this.driftComboMultiplier = Math.min(3.0, 1.0 + this._driftTimeAccum * 0.1);
            } else {
                this.driftComboMultiplier = 1.0;
            }

            // Base drift score per frame
            const frameScore =
                (anglePoints * 0.4 + speedPoints * 0.25 + stylePoints * 0.15 + 100 * 0.2) *
                this.driftComboMultiplier;
            this.driftScore = (this.driftScore || 0) + frameScore * delta;
        } else {
            this._driftTimeAccum = 0;
            this.driftComboMultiplier = 1.0;
        }

        // Reset accumulators on drift exit
        if (this.driftPhase === 'exit' || this.driftPhase === 'idle') {
            this._steerCorrectionAccum = 0;
            this._angleErrorAccum = 0;
        }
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

    // External powertrain integration - called from main game loop
    // This allows advanced EngineTransmission, ClutchSystem, Differential, Aerodynamics
    // to override internal calculations
    updateExternalPowertrain(vehicle) {
        if (!vehicle) {
            return;
        }

        // Engine & Transmission
        if (vehicle.engineTransmission) {
            const et = vehicle.engineTransmission;
            this.engineRPM = et.rpm || this.engineRPM;
            this.gear = et.gear || this.gear;
            this.boostPressure = et.boost || this.boostPressure;
            this.engineTorque = et.engineTorque || this.engineTorque;
            this.clutchTransmittedTorque = et.outputTorque || this.clutchTransmittedTorque;
            this.isShifting = et.isShifting || false;
            this.shiftProgress = et.shiftProgress || 0;
            this.antiLagActive = et.antiLagActive || false;
            this.launchActive = et.launchActive || false;
        }

        // Clutch System
        if (vehicle.clutchSystem) {
            const cs = vehicle.clutchSystem;
            this.clutchPedal = cs.clutchPosition || this.clutchPedal;
            this.clutchSlip = cs.slip || this.clutchSlip;
            this.clutchTorque = cs.clutchTorque || this.clutchTorque;
            this.clutchEngagement = cs.engagement || this.clutchEngagement;
            this.clutchTemperature = cs.temperature || this.clutchTemperature;
            this.clutchWear = cs.wear || this.clutchWear;
        }

        // Differential
        if (vehicle.differential) {
            const diff = vehicle.differential;
            this.diffLockRatio = diff.lockRatio || this.diffLockRatio;
            this.diffBiasRatio = diff.biasRatio || this.diffBiasRatio;
            this.diffLockTorque = diff.lockTorque || this.diffLockTorque;
            this.rearDiffLock = diff.lockRatio || this.rearDiffLock;
        }

        // Aerodynamics
        if (vehicle.aerodynamics) {
            const aero = vehicle.aerodynamics;
            this.dragForce = aero.drag || this.dragForce;
            this.aeroFrontLoad = aero.downforceFront || this.aeroFrontLoad;
            this.aeroRearLoad = aero.downforceRear || this.aeroRearLoad;
            this.aeroBalance = aero.balance || this.aeroBalance;
            this.totalDownforce = aero.totalDownforce || this.totalDownforce;
        }

        // Store external powertrain flag
        this.hasExternalPowertrain = !!(
            vehicle.engineTransmission ||
            vehicle.clutchSystem ||
            vehicle.differential ||
            vehicle.aerodynamics
        );
    }

    // Override engine torque calculation when external powertrain is available
    getEngineTorque(rpm) {
        // If external engine/transmission is available, use its torque
        if (this.hasExternalPowertrain && this.engineTorque !== undefined) {
            return this.engineTorque;
        }

        // Fallback to internal calculation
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
        let yawDampRate = this.handbrake ? 1.0 : 1.8;
        if (this.isDrifting && !this.handbrake) {
            // More progressive damping based on drift angle
            yawDampRate += Math.min(1.5, Math.abs(this.driftAngle) * 1.0);
            // Extra stability at high angles
            if (Math.abs(this.driftAngle) > 0.7) {
                yawDampRate += 0.5;
            }
        }
        this.angularVelocity.y *= Math.exp(-yawDampRate * delta);
        this.angularVelocity.y = THREE.MathUtils.clamp(this.angularVelocity.y, -4.5, 4.5);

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
        // Speed-dependent: less assist at high speed for more player control.
        let targetSteering = this.targetSteering;
        const speedKmh = this.getSpeedKmh();
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 120, 0, 1);
        if (
            this.counterSteerAssist &&
            Math.abs(this.driftAngle) > 0.05 &&
            this.velocity.lengthSq() > 4
        ) {
            const driftProgress = THREE.MathUtils.clamp(Math.abs(this.driftAngle) / 0.75, 0, 1);
            // Reduce assist at high speed - player must counter-steer manually
            const speedMult = THREE.MathUtils.lerp(1.0, this.counterSteerSpeedFactor, speedFactor);

            // More natural assist curve - stronger at optimal drift angles, tapering at extreme
            const assistCurve = 0.4 + 0.6 * driftProgress * (1 - driftProgress * 0.3);
            const assist = this.counterSteerStrength * assistCurve * speedMult;
            const selfAlign = -this.driftAngle * assist;
            targetSteering = THREE.MathUtils.clamp(
                targetSteering + selfAlign,
                -this.maxSteerAngle,
                this.maxSteerAngle
            );
        }

        // TRANSITION BOOST: when actively counter-steering (steering against drift),
        // speed up steering response so transitions feel snappy and controllable
        const steerSign = Math.sign(targetSteering);
        const driftSign = Math.sign(this.driftAngle);
        const isCounterSteering = steerSign !== 0 && driftSign !== 0 && steerSign !== driftSign;

        // Transition speed modified by drift character (light cars = faster transitions)
        const transMult = this.transitionMult || 1.0;
        let steerSpeed = this.steerSpeed * transMult;

        if (isCounterSteering && this.isDrifting) {
            // Boost steering speed when counter-steering for faster correction
            // More boost the more counter-steering is needed (bigger drift angle)
            const driftMagnitude = THREE.MathUtils.clamp(Math.abs(this.driftAngle) / 0.6, 0, 1);
            const counterBoost = 1.0 + driftMagnitude * 0.8; // Up to 1.8x faster steering
            steerSpeed *= counterBoost;
        } else if (this.isDrifting && speedFactor < 0.5) {
            // At low speed in a drift, reduce steering speed slightly for precision
            // This helps with tight transitions and precise angle control
            steerSpeed *= 0.9;
        }

        const step = Math.min(1, delta * steerSpeed);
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
                    const engineDragTorque =
                        Math.abs(this.getEngineTorque(this.engineRPM)) * this.engineBrakingCoeff;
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
                    const kickFlareRPM = this.redline * 0.95; // Higher flare for more dramatic kick
                    this.engineRPM += (kickFlareRPM - this.engineRPM) * delta * 15; // Faster rev
                    this.engineRPM = THREE.MathUtils.clamp(
                        this.engineRPM,
                        this.idleRPM,
                        this.redline * 1.1
                    );
                    // During flare: clutch transmits zero torque
                    this.clutchTransmittedTorque = 0;
                    this.clutchSlipping = true;
                    this.clutchLocked = false;
                    this._clutchKickActive = true; // For feedback systems
                } else if (
                    this._kickCooldown > 0 &&
                    this._kickCooldown < this._kickCooldownDuration * 0.5
                ) {
                    // Just after kick window: clutch slams at capacity -> capacity shock
                    this.clutchPedal = 1.0; // slam
                    // Engine flared above gearbox RPM -> mismatch positive -> clutch drives wheels at capacity
                    this.clutchTransmittedTorque = Math.min(
                        this.maxTorque * 1.5 * gearRatio, // Increased from 1.2 for harder hit
                        this.clutchCapacity * 2.0 // Increased from 1.5
                    );
                    this._clutchKickActive = false;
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
