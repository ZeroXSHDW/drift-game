// Car Manager - Hyper-Realistic Car Visuals with PBR, Reflections, and Dynamic Effects
import * as THREE from 'three';
import { ModelLoader, CarModelManager } from '../core/ModelLoader.js';
import { carVisuals } from './CarVisuals.js';
import { applyDriftTuning, CarDriftTuning } from '../config/DriftTuning.js';
import { CarDetailBuilder } from './DetailBuilder.js';
import { getCarShapeProfile, getCarDetailConfig } from './CarShapeProfiles.js';
import { carDetails } from './CarDetails.js';

export class CarManager {
    constructor() {
        this.cars = {};
        this.currentCar = null;
        this.currentCarId = 'audi_s3';
        this.scene = null;
        this.physics = null;
        this.carMeshes = {};
        this.modelLoader = null;
        this.carModelManager = null;
        this.useGLTF = false;
        this.envMap = null;
        this.underglowEnabled = false;
        this.underglowColorIndex = 0;
        this.underglowPalette = [0x00e5ff, 0xff2a85, 0xff6b1a, 0x39ff14, 0xa855f7];
    }

    async init(scene, physics, options = {}) {
        this.scene = scene;
        this.physics = physics;
        this.useGLTF = options.useGLTF === true;

        this.defineCars();

        // Initialize high-quality car visuals
        await carVisuals.init();

        if (this.useGLTF) {
            this.modelLoader = new ModelLoader({ modelsPath: '/assets/models/' });
            this.carModelManager = new CarModelManager(scene, this.modelLoader);
        }

        // Pre-create all car 3D mesh representations upfront to ensure immediate availability and prevent runtime pop-in/lag spikes when switching cars
        await this.createCarMeshes();

        this.selectCar(this.currentCarId);
    }

    setEnvironmentMap(envMap) {
        this.envMap = envMap;
        // Push env map into the shared PBR material factory so newly created car
        // materials (e.g. after a car switch) also get proper reflections.
        carVisuals.setEnvironmentMap(envMap);
        Object.values(this.carMeshes).forEach(mesh => {
            this.applyEnvMapToMesh(mesh);
        });
    }

    defineCars() {
        this.cars = {
            charger: {
                id: 'charger',
                name: '1969 Dodge Charger R/T',
                category: 'Muscle Car',
                drivetrain: 'RWD',
                specs: {
                    mass: 1760,
                    power: 375,
                    torque: 480,
                    maxPowerRPM: 6000,
                    maxTorqueRPM: 4500,
                    redline: 6500,
                    dragCoefficient: 0.32,
                    downforceCoefficient: 0.08,
                    frontalArea: 2.3,
                    tireGrip: 1.15,
                    tireStiffness: 28,
                    diffType: 'lsd',
                    diffPreload: 60,
                    diffRampAccel: 50,
                    diffRampDecel: 40,
                    diffBiasRatio: 3.0,
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.92,
                    torsionalRigidity: 19500,
                    // Drift-specific tuning
                    wheelbase: 2.95,
                    trackWidth: 1.62,
                    cgHeight: 0.55,
                    frontSpringRate: 40000,
                    rearSpringRate: 48000,
                    frontDamperRate: 3000,
                    rearDamperRate: 3500,
                    frontARBRate: 20000,
                    rearARBRate: 18000,
                    steeringRatio: 16,
                    maxSteerAngle: 0.87, // ~50 deg
                    counterSteerAssist: true,
                    counterSteerStrength: 0.4,
                    weightTransferSensitivity: 1.2,
                    lateralTransferFactor: 1.3,
                    tireCompound: 'drift',
                    frontTirePressure: 2.1,
                    rearTirePressure: 2.0,
                    brakeBias: 0.62,
                    frontCamber: -2.5,
                    rearCamber: -1.5,
                    frontToe: 0.05,
                    rearToe: 0.15,
                    casterAngle: 6.0,
                    ackermannPercentage: 0.8,
                    finalDrive: 3.55,
                    gearRatios: [3.36, 2.07, 1.43, 1.0, 0.74, 0.58],
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'muscle_momentum',
                    driftStyle:
                        'High torque, heavy momentum. Initiate with clutch-kick or handbrake flick, hold with massive throttle. Slow to rotate but unstoppable once sideways.',
                    initMethod: 'clutch_kick', // best initiation: clutch-kick > handbrake > power-over
                    holdMethod: 'throttle', // hold angle with: throttle > counter-steer > brake
                    transitionSpeed: 0.6, // how fast it changes direction (0-1)
                    angleStability: 0.85, // how well it holds angle (0-1)
                    entrySpeed: 'high', // 'low' | 'medium' | 'high'
                },
                color: 0x000000,
                secondaryColor: 0x660000,
                wheelColor: 0x222222,
                brakeColor: 0xff0000,
                bodyType: 'muscle',
                paint: {
                    metallic: 0.92,
                    roughness: 0.12,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.08,
                },
                description:
                    'Iconic American muscle. Big V8, rear-wheel drive, and a legendary drift silhouette. Heavy but massive torque.',
                engineSound: {
                    type: 'v8',
                    cylinders: 8,
                    idleRpm: 650,
                    redline: 6500,
                    character: 'deep_rumble',
                    exhaustNote: 'loud',
                    turboWhistle: false,
                    gearWhine: 0.15,
                },
            },
            nissan_370z: {
                id: 'nissan_370z',
                name: 'Nissan 370Z Nismo',
                category: 'Sports Coupe',
                drivetrain: 'RWD',
                specs: {
                    mass: 1520,
                    power: 257,
                    torque: 374,
                    maxPowerRPM: 7000,
                    maxTorqueRPM: 5200,
                    redline: 7500,
                    dragCoefficient: 0.3,
                    downforceCoefficient: 0.15,
                    frontalArea: 2.1,
                    tireGrip: 1.2,
                    tireStiffness: 26,
                    diffType: 'lsd',
                    diffPreload: 80,
                    diffRampAccel: 45,
                    diffRampDecel: 35,
                    diffBiasRatio: 3.5,
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.95,
                    torsionalRigidity: 17000,
                    // Drift-specific tuning
                    wheelbase: 2.55,
                    trackWidth: 1.58,
                    cgHeight: 0.5,
                    frontSpringRate: 48000,
                    rearSpringRate: 52000,
                    frontDamperRate: 3800,
                    rearDamperRate: 4200,
                    frontARBRate: 25000,
                    rearARBRate: 22000,
                    steeringRatio: 14.5,
                    maxSteerAngle: 0.92, // ~53 deg
                    counterSteerAssist: true,
                    counterSteerStrength: 0.45,
                    weightTransferSensitivity: 1.1,
                    lateralTransferFactor: 1.2,
                    tireCompound: 'drift',
                    frontTirePressure: 2.2,
                    rearTirePressure: 2.1,
                    brakeBias: 0.65,
                    frontCamber: -3.0,
                    rearCamber: -2.0,
                    frontToe: 0.08,
                    rearToe: 0.12,
                    casterAngle: 7.5,
                    ackermannPercentage: 0.9,
                    finalDrive: 3.69,
                    gearRatios: [3.5, 2.2, 1.5, 1.1, 0.85, 0.7],
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'short_wheelbase_flick',
                    driftStyle:
                        'Short wheelbase = instant rotation. Flick it in with handbrake, catch with counter-steer. Low polar moment = snappy transitions but needs quick hands.',
                    initMethod: 'handbrake_flick',
                    holdMethod: 'counter_steer',
                    transitionSpeed: 0.95,
                    angleStability: 0.7,
                    entrySpeed: 'medium',
                },
                color: 0xff6600,
                secondaryColor: 0x000000,
                wheelColor: 0x222222,
                brakeColor: 0xff6600,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.88,
                    roughness: 0.16,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.14,
                },
                description:
                    'Classic Z-car. High-revving NA V6, legendary drift pedigree. Short wheelbase = quick rotation.',
                engineSound: {
                    type: 'v6',
                    cylinders: 6,
                    idleRpm: 750,
                    redline: 7500,
                    character: 'raspy',
                    exhaustNote: 'sport',
                    turboWhistle: false,
                    gearWhine: 0.1,
                },
            },
            toyota_gr86: {
                id: 'toyota_gr86',
                name: 'Toyota GR86',
                category: 'Sports Coupe',
                drivetrain: 'RWD',
                specs: {
                    mass: 1270,
                    power: 171,
                    torque: 250,
                    maxPowerRPM: 7000,
                    maxTorqueRPM: 3700,
                    redline: 7500,
                    dragCoefficient: 0.29,
                    downforceCoefficient: 0.1,
                    frontalArea: 2.0,
                    tireGrip: 1.15,
                    tireStiffness: 24,
                    diffType: 'lsd',
                    diffPreload: 50,
                    diffRampAccel: 45,
                    diffRampDecel: 30,
                    diffBiasRatio: 3.2,
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.96,
                    torsionalRigidity: 15000,
                    // Drift-specific tuning - THE balanced drift car
                    wheelbase: 2.57,
                    trackWidth: 1.55,
                    cgHeight: 0.48,
                    frontSpringRate: 38000,
                    rearSpringRate: 42000,
                    frontDamperRate: 3200,
                    rearDamperRate: 3800,
                    frontARBRate: 22000,
                    rearARBRate: 18000,
                    steeringRatio: 13.5,
                    maxSteerAngle: 0.96, // ~55 deg (Wisefab kit)
                    counterSteerAssist: true,
                    counterSteerStrength: 0.35, // Less assist = more skill
                    weightTransferSensitivity: 1.15,
                    lateralTransferFactor: 1.25,
                    tireCompound: 'drift',
                    frontTirePressure: 2.3,
                    rearTirePressure: 2.2,
                    brakeBias: 0.63,
                    frontCamber: -3.5,
                    rearCamber: -2.5,
                    frontToe: 0.1,
                    rearToe: 0.15,
                    casterAngle: 8.0,
                    ackermannPercentage: 1.0,
                    finalDrive: 4.1,
                    gearRatios: [3.6, 2.1, 1.45, 1.05, 0.8, 0.68],
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'balanced_precision',
                    driftStyle:
                        'Perfect 50:50 balance. Does everything well - handbrake, clutch-kick, power-over. Forgiving but rewards precision. The benchmark drift car.',
                    initMethod: 'any',
                    holdMethod: 'any',
                    transitionSpeed: 0.85,
                    angleStability: 0.9,
                    entrySpeed: 'medium',
                },
                color: 0xff3366,
                secondaryColor: 0x111111,
                wheelColor: 0x333333,
                brakeColor: 0xff3366,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.85,
                    roughness: 0.18,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.16,
                },
                description:
                    'Lightweight, balanced, affordable. The modern drift king. 50:50 weight dist, boxer rumble, infinite angle.',
                engineSound: {
                    type: 'boxer4',
                    cylinders: 4,
                    idleRpm: 800,
                    redline: 7500,
                    character: 'boxer_rumble',
                    exhaustNote: 'sport',
                    turboWhistle: false,
                    gearWhine: 0.08,
                },
            },
            mazda_mx5: {
                id: 'mazda_mx5',
                name: 'Mazda MX-5 Miata ND2',
                category: 'Roadster',
                drivetrain: 'RWD',
                specs: {
                    mass: 1060,
                    power: 135,
                    torque: 205,
                    maxPowerRPM: 7000,
                    maxTorqueRPM: 4000,
                    redline: 7500,
                    dragCoefficient: 0.32,
                    downforceCoefficient: 0.05,
                    frontalArea: 1.9,
                    tireGrip: 1.1,
                    tireStiffness: 22,
                    diffType: 'lsd',
                    diffPreload: 40,
                    diffRampAccel: 50,
                    diffRampDecel: 35,
                    diffBiasRatio: 2.8,
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.98,
                    torsionalRigidity: 12000,
                    // Drift-specific tuning - momentum drift specialist
                    wheelbase: 2.31,
                    trackWidth: 1.48,
                    cgHeight: 0.46,
                    frontSpringRate: 32000,
                    rearSpringRate: 36000,
                    frontDamperRate: 2800,
                    rearDamperRate: 3200,
                    frontARBRate: 18000,
                    rearARBRate: 15000,
                    steeringRatio: 12.5,
                    maxSteerAngle: 0.82, // ~47 deg
                    counterSteerAssist: true,
                    counterSteerStrength: 0.3,
                    weightTransferSensitivity: 1.1,
                    lateralTransferFactor: 1.15,
                    tireCompound: 'drift',
                    frontTirePressure: 2.2,
                    rearTirePressure: 2.1,
                    brakeBias: 0.6,
                    frontCamber: -3.0,
                    rearCamber: -2.0,
                    frontToe: 0.05,
                    rearToe: 0.1,
                    casterAngle: 7.0,
                    ackermannPercentage: 1.1,
                    finalDrive: 4.3,
                    gearRatios: [3.5, 2.0, 1.4, 1.0, 0.75, 0.6],
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'momentum_feather',
                    driftStyle:
                        'Ultra-light (1060kg). No torque - you MUST carry momentum. Brake late, turn in hard, never lift. If you stop sliding, you stop. Pure momentum drifting.',
                    initMethod: 'braking_flick',
                    holdMethod: 'momentum',
                    transitionSpeed: 1.0,
                    angleStability: 0.6,
                    entrySpeed: 'high',
                },
                color: 0xcc0000,
                secondaryColor: 0x000000,
                wheelColor: 0x444444,
                brakeColor: 0xcc0000,
                bodyType: 'roadster',
                paint: {
                    metallic: 0.87,
                    roughness: 0.15,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.13,
                },
                description: 'Ultra-light, perfect balance. Momentum drifting at its finest.',
                engineSound: {
                    type: 'inline4',
                    cylinders: 4,
                    idleRpm: 800,
                    redline: 7500,
                    character: 'high_revving',
                    exhaustNote: 'crisp',
                    turboWhistle: false,
                    gearWhine: 0.05,
                },
            },
            nissan_gt_r: {
                id: 'nissan_gt_r',
                name: 'Nissan GT-R R35',
                category: 'Supercar',
                drivetrain: 'AWD',
                specs: {
                    mass: 1745,
                    power: 419,
                    torque: 633,
                    maxPowerRPM: 6400,
                    maxTorqueRPM: 3200,
                    redline: 7000,
                    dragCoefficient: 0.26,
                    downforceCoefficient: 0.28,
                    frontalArea: 2.0,
                    tireGrip: 1.45,
                    tireStiffness: 32,
                    diffType: 'awd',
                    hasTurbo: true,
                    maxBoost: 1.4,
                    chassisFlex: 0.95,
                    torsionalRigidity: 28000,
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'awd_grip_slide',
                    driftStyle:
                        'AWD with rear bias. Launch hard, front pulls you straight, rear pushes wide. Drift with throttle vectoring - not angle, but speed through corners. Different discipline entirely.',
                    initMethod: 'power_over',
                    holdMethod: 'throttle_vectoring',
                    transitionSpeed: 0.5,
                    angleStability: 0.95,
                    entrySpeed: 'very_high',
                },
                color: 0xb70000,
                secondaryColor: 0x1a1a1a,
                wheelColor: 0x0a0a0a,
                brakeColor: 0xb70000,
                bodyType: 'coupe',
                paint: { metallic: 0.96, roughness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.06 },
                description:
                    'Godzilla. AWD launch control, telemetry-driven precision, ultimate grip.',
                engineSound: {
                    type: 'v6_turbo',
                    cylinders: 6,
                    idleRpm: 700,
                    redline: 7000,
                    character: 'mechanical_growl',
                    exhaustNote: 'aggressive',
                    turboWhistle: true,
                    gearWhine: 0.25,
                },
            },
            toyota_supra: {
                id: 'toyota_supra',
                name: 'Toyota Supra Mk4',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 1470,
                    power: 235,
                    torque: 427,
                    maxPowerRPM: 5600,
                    maxTorqueRPM: 4000,
                    redline: 7000,
                    dragCoefficient: 0.31,
                    downforceCoefficient: 0.18,
                    frontalArea: 2.0,
                    tireGrip: 1.25,
                    tireStiffness: 28,
                    diffType: 'lsd',
                    hasTurbo: true,
                    maxBoost: 1.0,
                    chassisFlex: 0.9,
                    torsionalRigidity: 20000,
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'turbo_torque_monster',
                    driftStyle:
                        '2JZ torque hits like a hammer. Lag then BANG - rear snaps loose. Manage the boost, catch the snap, ride the wave. Violent but infinitely controllable once you learn the rhythm.',
                    initMethod: 'power_over',
                    holdMethod: 'boost_modulation',
                    transitionSpeed: 0.65,
                    angleStability: 0.8,
                    entrySpeed: 'high',
                },
                color: 0xffcc00,
                secondaryColor: 0x111111,
                wheelColor: 0x222222,
                brakeColor: 0xffcc00,
                bodyType: 'coupe',
                paint: { metallic: 0.9, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.11 },
                description:
                    'Legendary 2JZ inline-6. Tuner favorite with endless aftermarket potential.',
                engineSound: {
                    type: 'inline6_turbo',
                    cylinders: 6,
                    idleRpm: 750,
                    redline: 7000,
                    character: 'smooth_growl',
                    exhaustNote: 'legendary',
                    turboWhistle: true,
                    gearWhine: 0.15,
                },
            },
            mazda_rx7: {
                id: 'mazda_rx7',
                name: 'Mazda RX-7 FD',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 1280,
                    power: 182,
                    torque: 213,
                    maxPowerRPM: 6500,
                    maxTorqueRPM: 5000,
                    redline: 8000,
                    dragCoefficient: 0.3,
                    downforceCoefficient: 0.15,
                    frontalArea: 1.8,
                    tireGrip: 1.2,
                    tireStiffness: 26,
                    diffType: 'lsd',
                    diffPreload: 70,
                    diffRampAccel: 50,
                    diffRampDecel: 40,
                    diffBiasRatio: 3.5,
                    hasTurbo: true,
                    maxBoost: 0.8,
                    chassisFlex: 0.92,
                    torsionalRigidity: 16000,
                    // Drift-specific tuning - rotary lightweight magic
                    wheelbase: 2.43,
                    trackWidth: 1.52,
                    cgHeight: 0.47,
                    frontSpringRate: 42000,
                    rearSpringRate: 46000,
                    frontDamperRate: 3500,
                    rearDamperRate: 4000,
                    frontARBRate: 24000,
                    rearARBRate: 20000,
                    steeringRatio: 13.0,
                    maxSteerAngle: 0.96, // ~55 deg
                    counterSteerAssist: true,
                    counterSteerStrength: 0.35,
                    weightTransferSensitivity: 1.2,
                    lateralTransferFactor: 1.3,
                    tireCompound: 'drift',
                    frontTirePressure: 2.2,
                    rearTirePressure: 2.1,
                    brakeBias: 0.62,
                    frontCamber: -3.5,
                    rearCamber: -2.5,
                    frontToe: 0.08,
                    rearToe: 0.15,
                    casterAngle: 8.0,
                    ackermannPercentage: 1.0,
                    finalDrive: 4.44,
                    gearRatios: [3.5, 2.0, 1.4, 1.0, 0.78, 0.65],
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'rotary_razor',
                    driftStyle:
                        '13B rotary - no torque, infinite revs. Keep it screaming at 7000+ RPM. Feather-light front end turns on a thought. Zero polar moment = telepathic transitions. The scalpel of drift cars.',
                    initMethod: 'braking_flick',
                    holdMethod: 'revs_and_steer',
                    transitionSpeed: 1.0,
                    angleStability: 0.75,
                    entrySpeed: 'high',
                },
                color: 0xff0000,
                secondaryColor: 0x000000,
                wheelColor: 0x444444,
                brakeColor: 0xff0000,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.87,
                    roughness: 0.15,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.13,
                },
                description:
                    'Rotary engine wail. Lightweight, balanced, perfect drift machine. 13B-REW, 50:50, infinite angle.',
                engineSound: {
                    type: 'rotary',
                    cylinders: 2,
                    idleRpm: 900,
                    redline: 8000,
                    character: 'rotary_scream',
                    exhaustNote: 'unique',
                    turboWhistle: true,
                    gearWhine: 0.1,
                },
            },
            toyota_ae86: {
                id: 'toyota_ae86',
                name: 'Toyota AE86 Sprinter Trueno',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 940,
                    power: 128,
                    torque: 152,
                    maxPowerRPM: 6600,
                    maxTorqueRPM: 5200,
                    redline: 7800,
                    dragCoefficient: 0.36,
                    downforceCoefficient: 0.02,
                    frontalArea: 1.8,
                    tireGrip: 1.0,
                    tireStiffness: 18,
                    diffType: 'lsd',
                    diffPreload: 30,
                    diffRampAccel: 60,
                    diffRampDecel: 45,
                    diffBiasRatio: 2.5,
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 1.0,
                    torsionalRigidity: 9000,
                    // Drift-specific tuning - THE momentum drift legend
                    wheelbase: 2.41,
                    trackWidth: 1.42,
                    cgHeight: 0.5,
                    frontSpringRate: 28000,
                    rearSpringRate: 32000,
                    frontDamperRate: 2200,
                    rearDamperRate: 2800,
                    frontARBRate: 15000,
                    rearARBRate: 12000,
                    steeringRatio: 15.0,
                    maxSteerAngle: 0.92, // ~53 deg with kit
                    counterSteerAssist: false, // NO assists - pure skill
                    counterSteerStrength: 0.0,
                    weightTransferSensitivity: 1.3,
                    lateralTransferFactor: 1.4,
                    tireCompound: 'drift',
                    frontTirePressure: 2.0,
                    rearTirePressure: 1.9,
                    brakeBias: 0.58,
                    frontCamber: -4.0,
                    rearCamber: -3.0,
                    frontToe: 0.0,
                    rearToe: 0.2,
                    casterAngle: 5.0,
                    ackermannPercentage: 0.7,
                    finalDrive: 4.3,
                    gearRatios: [3.5, 2.0, 1.4, 1.0, 0.8, 0.65],
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'momentum_legend',
                    driftStyle:
                        'The ORIGINAL. 940kg, 128hp, zero assists. You drift this with BRAKING and COMMITMENT. No handbrake crutch, no torque bailout. Enter hot, brake late, turn in, NEVER LIFT. If you spin, you spun. Pure driver skill.',
                    initMethod: 'braking_commitment',
                    holdMethod: 'faith_and_momentum',
                    transitionSpeed: 0.95,
                    angleStability: 0.5,
                    entrySpeed: 'very_high',
                },
                color: 0xf5f5f0,
                secondaryColor: 0x111111,
                wheelColor: 0x555555,
                brakeColor: 0xf5f5f0,
                bodyType: 'coupe',
                paint: { metallic: 0.82, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.18 },
                description:
                    'The tofu-delivery legend. Featherweight, low-grip, pure momentum drifting. Tsuchiya-approved. No assists, all skill.',
                engineSound: {
                    type: 'inline4',
                    cylinders: 4,
                    idleRpm: 850,
                    redline: 7800,
                    character: 'high_revving',
                    exhaustNote: 'crisp',
                    turboWhistle: false,
                    gearWhine: 0.05,
                },
            },
            nissan_silvia: {
                id: 'nissan_silvia',
                name: 'Nissan Silvia S15 Spec-R',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 1200,
                    power: 247,
                    torque: 275,
                    maxPowerRPM: 6400,
                    maxTorqueRPM: 4800,
                    redline: 7500,
                    dragCoefficient: 0.32,
                    downforceCoefficient: 0.08,
                    frontalArea: 1.9,
                    tireGrip: 1.18,
                    tireStiffness: 25,
                    diffType: 'lsd',
                    diffPreload: 80,
                    diffRampAccel: 45,
                    diffRampDecel: 35,
                    diffBiasRatio: 3.8,
                    hasTurbo: true,
                    maxBoost: 0.9,
                    chassisFlex: 0.94,
                    torsionalRigidity: 14500,
                    // Drift-specific tuning - THE pro drift staple
                    wheelbase: 2.52,
                    trackWidth: 1.55,
                    cgHeight: 0.49,
                    frontSpringRate: 45000,
                    rearSpringRate: 48000,
                    frontDamperRate: 3800,
                    rearDamperRate: 4200,
                    frontARBRate: 26000,
                    rearARBRate: 22000,
                    steeringRatio: 13.5,
                    maxSteerAngle: 0.96, // ~55 deg
                    counterSteerAssist: true,
                    counterSteerStrength: 0.4,
                    weightTransferSensitivity: 1.15,
                    lateralTransferFactor: 1.25,
                    tireCompound: 'drift',
                    frontTirePressure: 2.2,
                    rearTirePressure: 2.1,
                    brakeBias: 0.64,
                    frontCamber: -3.5,
                    rearCamber: -2.5,
                    frontToe: 0.1,
                    rearToe: 0.15,
                    casterAngle: 8.0,
                    ackermannPercentage: 0.9,
                    finalDrive: 4.1,
                    gearRatios: [3.5, 2.1, 1.45, 1.05, 0.8, 0.68],
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'pro_staple',
                    driftStyle:
                        'The competition standard. SR20DET hits boost at 3000 RPM. Massive angle, 2-way LSD locks instantly. Enter on boost, hold on boost, transition on boost. Forgiving enough for practice, sharp enough for Formula Drift.',
                    initMethod: 'boost_flick',
                    holdMethod: 'boost_management',
                    transitionSpeed: 0.8,
                    angleStability: 0.9,
                    entrySpeed: 'medium',
                },
                color: 0x2244cc,
                secondaryColor: 0x0a0a0a,
                wheelColor: 0x333333,
                brakeColor: 0x2244cc,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.89,
                    roughness: 0.15,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.13,
                },
                description:
                    'The drift silhouette. SR20DET turbo, short wheelbase, instant angle. Pro drift staple. 2-way LSD, massive angle.',
                engineSound: {
                    type: 'inline4_turbo',
                    cylinders: 4,
                    idleRpm: 800,
                    redline: 7500,
                    character: 'turbo_whistle',
                    exhaustNote: 'aggressive',
                    turboWhistle: true,
                    gearWhine: 0.12,
                },
            },
            bmw_m3: {
                id: 'bmw_m3',
                name: 'BMW M3 E92',
                category: 'German Tuner',
                drivetrain: 'RWD',
                specs: {
                    mass: 1480,
                    power: 414,
                    torque: 440,
                    maxPowerRPM: 8300,
                    maxTorqueRPM: 3700,
                    redline: 8200,
                    dragCoefficient: 0.28,
                    downforceCoefficient: 0.12,
                    frontalArea: 2.1,
                    tireGrip: 1.22,
                    tireStiffness: 27,
                    diffType: 'lsd',
                    hasTurbo: true,
                    maxBoost: 0.7,
                    chassisFlex: 0.97,
                    torsionalRigidity: 25000,
                    // === DRIFT CHARACTER ===
                    driftCharacter: 'v8_precision',
                    driftStyle:
                        'S65 V8 - 414hp at 8300 RPM. Linear power, no turbo lag. Perfect 50:50. Turn-in is surgical, mid-corner adjustable on throttle. Not the most angle, but the CLEANEST lines. German engineering at its drift finest.',
                    initMethod: 'power_over',
                    holdMethod: 'throttle_modulation',
                    transitionSpeed: 0.7,
                    angleStability: 0.88,
                    entrySpeed: 'high',
                },
                color: 0x0066cc,
                secondaryColor: 0x1a1a1a,
                wheelColor: 0x444444,
                brakeColor: 0x0066cc,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.93,
                    roughness: 0.11,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.09,
                },
                description:
                    'German perfection. High-revving NA inline-6, precise steering, track-capable suspension. Timeless M aesthetic.',
                engineSound: {
                    type: 'v8',
                    cylinders: 8,
                    idleRpm: 700,
                    redline: 8200,
                    character: 'high_rev_v8',
                    exhaustNote: 'race',
                    turboWhistle: false,
                    gearWhine: 0.2,
                },
            },
            audi_s3: {
                id: 'audi_s3',
                name: 'Audi S3 Sportback',
                category: 'German Tuner',
                drivetrain: 'RWD',
                specs: {
                    mass: 1460,
                    power: 300,
                    torque: 380,
                    maxPowerRPM: 5200,
                    maxTorqueRPM: 4000,
                    redline: 6800,
                    dragCoefficient: 0.29,
                    downforceCoefficient: 0.1,
                    frontalArea: 2.05,
                    tireGrip: 1.18,
                    tireStiffness: 26,
                    diffType: 'lsd',
                    hasTurbo: true,
                    maxBoost: 0.8,
                    chassisFlex: 0.96,
                    torsionalRigidity: 18500,
                },
                color: 0x3399ff,
                secondaryColor: 0x1a1a1a,
                wheelColor: 0x333333,
                brakeColor: 0x3399ff,
                bodyType: 'coupe',
                paint: { metallic: 0.91, roughness: 0.13, clearcoat: 1.0, clearcoatRoughness: 0.1 },
                description:
                    'German tuner profile. Turbo inline-5, precise handling, rally-inspired AWD heritage that shines on Tarmac.',
                engineSound: {
                    type: 'inline5_turbo',
                    cylinders: 5,
                    idleRpm: 750,
                    redline: 6800,
                    character: 'five_cylinder_growl',
                    exhaustNote: 'rally',
                    turboWhistle: true,
                    gearWhine: 0.15,
                },
            },
            nissan_180sx: {
                id: 'nissan_180sx',
                name: 'Nissan 180SX Type X',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 1150,
                    power: 202,
                    torque: 275,
                    maxPowerRPM: 6400,
                    maxTorqueRPM: 4800,
                    redline: 7200,
                    dragCoefficient: 0.33,
                    downforceCoefficient: 0.08,
                    frontalArea: 1.9,
                    tireGrip: 1.15,
                    tireStiffness: 24,
                    diffType: 'lsd',
                    hasTurbo: true,
                    maxBoost: 0.9,
                    chassisFlex: 0.93,
                    torsionalRigidity: 13500,
                },
                color: 0x66aaff,
                secondaryColor: 0x111111,
                wheelColor: 0x333333,
                brakeColor: 0x66aaff,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.88,
                    roughness: 0.16,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.14,
                },
                description:
                    'S13 hatchback sibling to the Silvia. CA18DET/SR20DET turbo, pop-up headlights, drift culture icon.',
                engineSound: {
                    type: 'inline4_turbo',
                    cylinders: 4,
                    idleRpm: 850,
                    redline: 7200,
                    character: 'turbo_whistle',
                    exhaustNote: 'aggressive',
                    turboWhistle: true,
                    gearWhine: 0.12,
                },
            },
            bmw_e30: {
                id: 'bmw_e30',
                name: 'BMW M3 E30',
                category: 'German Tuner',
                drivetrain: 'RWD',
                specs: {
                    mass: 1200,
                    power: 192,
                    torque: 240,
                    maxPowerRPM: 6750,
                    maxTorqueRPM: 4750,
                    redline: 7200,
                    dragCoefficient: 0.34,
                    downforceCoefficient: 0.05,
                    frontalArea: 1.95,
                    tireGrip: 1.15,
                    tireStiffness: 23,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.98,
                    torsionalRigidity: 14000,
                },
                color: 0x990000,
                secondaryColor: 0x000000,
                wheelColor: 0x444444,
                brakeColor: 0x990000,
                bodyType: 'sedan',
                paint: {
                    metallic: 0.85,
                    roughness: 0.18,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.16,
                },
                description:
                    'The original M3. S14 inline-4, boxy perfection, touring car legend. Raw analog driving.',
                engineSound: {
                    type: 'inline4',
                    cylinders: 4,
                    idleRpm: 850,
                    redline: 7200,
                    character: 'motorsport',
                    exhaustNote: 'race',
                    turboWhistle: false,
                    gearWhine: 0.1,
                },
            },
            mazda_rx8: {
                id: 'mazda_rx8',
                name: 'Mazda RX-8 Spirit R',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 1320,
                    power: 228,
                    torque: 216,
                    maxPowerRPM: 8250,
                    maxTorqueRPM: 5500,
                    redline: 9000,
                    dragCoefficient: 0.31,
                    downforceCoefficient: 0.12,
                    frontalArea: 1.9,
                    tireGrip: 1.18,
                    tireStiffness: 25,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.95,
                    torsionalRigidity: 16500,
                },
                color: 0xff3300,
                secondaryColor: 0x000000,
                wheelColor: 0x333333,
                brakeColor: 0xff3300,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.87,
                    roughness: 0.15,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.13,
                },
                description:
                    'Last rotary production car. 13B-MSP Renesis, 9000 RPM redline, 50:50 weight balance. Unique wail.',
                engineSound: {
                    type: 'rotary',
                    cylinders: 2,
                    idleRpm: 900,
                    redline: 9000,
                    character: 'rotary_scream',
                    exhaustNote: 'unique',
                    turboWhistle: false,
                    gearWhine: 0.08,
                },
            },
            honda_s2000: {
                id: 'honda_s2000',
                name: 'Honda S2000 CR',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 1265,
                    power: 247,
                    torque: 218,
                    maxPowerRPM: 8300,
                    maxTorqueRPM: 7500,
                    redline: 9000,
                    dragCoefficient: 0.3,
                    downforceCoefficient: 0.15,
                    frontalArea: 1.8,
                    tireGrip: 1.2,
                    tireStiffness: 26,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.97,
                    torsionalRigidity: 18000,
                },
                color: 0xffff00,
                secondaryColor: 0x000000,
                wheelColor: 0x333333,
                brakeColor: 0xffff00,
                bodyType: 'roadster',
                paint: { metallic: 0.9, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.11 },
                description:
                    'F20C inline-4, highest specific output NA engine. 9000 RPM, digital precision, roadster perfection.',
                engineSound: {
                    type: 'inline4_highrev',
                    cylinders: 4,
                    idleRpm: 900,
                    redline: 9000,
                    character: 'vtec_scream',
                    exhaustNote: 'high_rev',
                    turboWhistle: false,
                    gearWhine: 0.05,
                },
            },
            nissan_r32: {
                id: 'nissan_r32',
                name: 'Nissan Skyline GT-R R32',
                category: 'JDM Icon',
                drivetrain: 'AWD',
                specs: {
                    mass: 1430,
                    power: 276,
                    torque: 353,
                    maxPowerRPM: 6800,
                    maxTorqueRPM: 4400,
                    redline: 7600,
                    dragCoefficient: 0.33,
                    downforceCoefficient: 0.2,
                    frontalArea: 2.1,
                    tireGrip: 1.35,
                    tireStiffness: 30,
                    diffType: 'awd',
                    hasTurbo: true,
                    maxBoost: 1.0,
                    chassisFlex: 0.94,
                    torsionalRigidity: 22000,
                },
                color: 0x003366,
                secondaryColor: 0x1a1a1a,
                wheelColor: 0x0a0a0a,
                brakeColor: 0x003366,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.94,
                    roughness: 0.12,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.08,
                },
                description:
                    "Godzilla's birth. RB26DETT, ATTESA E-TS AWD, Super-HICAS. Group A dominator.",
                engineSound: {
                    type: 'rb26',
                    cylinders: 6,
                    idleRpm: 800,
                    redline: 7600,
                    character: 'rb26_growl',
                    exhaustNote: 'legendary',
                    turboWhistle: true,
                    gearWhine: 0.2,
                },
            },
            toyota_ke70: {
                id: 'toyota_ke70',
                name: 'Toyota Corolla KE70',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 880,
                    power: 75,
                    torque: 124,
                    maxPowerRPM: 5600,
                    maxTorqueRPM: 3600,
                    redline: 6200,
                    dragCoefficient: 0.38,
                    downforceCoefficient: 0.01,
                    frontalArea: 1.8,
                    tireGrip: 0.9,
                    tireStiffness: 16,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 1.05,
                    torsionalRigidity: 7500,
                },
                color: 0xffcc00,
                secondaryColor: 0x111111,
                wheelColor: 0x555555,
                brakeColor: 0xffcc00,
                bodyType: 'coupe',
                paint: {
                    metallic: 0.75,
                    roughness: 0.25,
                    clearcoat: 1.0,
                    clearcoatRoughness: 0.22,
                },
                description:
                    'Ultra-lightweight budget drift missile. 3K/4K/5K/7K engines, live axle, infinite angle potential.',
                engineSound: {
                    type: 'classic_inline4',
                    cylinders: 4,
                    idleRpm: 850,
                    redline: 6200,
                    character: 'classic',
                    exhaustNote: 'retro',
                    turboWhistle: false,
                    gearWhine: 0.03,
                },
            },
        };
    }

    // Apply drift tuning to all cars
    applyDriftTuning() {
        for (const [carId, car] of Object.entries(this.cars)) {
            if (car.specs) {
                applyDriftTuning(carId, car.specs);
            }
        }
    }

    async createCarMeshes() {
        // Shared procedural textures & materials so 17 cars build instantaneously with zero GPU bloat
        this._sharedTireTex = this.createTireTexture();
        this._sharedShadowTex = this.createContactShadowTexture();
        this._sharedUnderglowTex = this.createUnderglowTexture();
        this._sharedRotorTex = this.createBrakeRotorTexture();
        // Per-car license plate textures
        this._plateTextures = {};
        for (const [id] of Object.entries(this.cars)) {
            this._plateTextures[id] = this.createLicensePlateTexture(id);
        }
        for (const [id, car] of Object.entries(this.cars)) {
            this.carMeshes[id] = this.createCarMesh(car);
            this.carMeshes[id].visible = false;
        }
    }

    createContactShadowTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, 128, 256);
        const grad = ctx.createRadialGradient(64, 128, 10, 64, 128, 62);
        grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.82)');
        grad.addColorStop(0.62, 'rgba(0, 0, 0, 0.55)');
        grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
        ctx.save();
        ctx.scale(1.0, 1.95);
        ctx.beginPath();
        ctx.arc(64, 65.5, 60, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
        return tex;
    }

    createUnderglowTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, 128, 256);
        const grad = ctx.createRadialGradient(64, 128, 6, 64, 128, 60);
        grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
        grad.addColorStop(0.48, 'rgba(255, 255, 255, 0.45)');
        grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
        ctx.save();
        ctx.scale(1.0, 1.9);
        ctx.beginPath();
        ctx.arc(64, 67, 58, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
        return tex;
    }

    createLicensePlateTexture(carId = 'default') {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 256, 128);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 6;
        ctx.strokeRect(4, 4, 248, 120);
        ctx.fillStyle = '#065f46';
        ctx.font = 'bold 24px monospace';
        ctx.textAlign = 'center';

        // Car-specific license plates
        const plates = {
            toyota_ae86: { top: 'INITIAL D', bottom: '13-954' },
            nissan_silvia: { top: 'S15 SPEC-R', bottom: '24-07' },
            toyota_gr86: { top: 'GR86', bottom: '86-86' },
            nissan_180sx: { top: '180SX', bottom: 'SR-20' },
            mazda_rx7: { top: 'RX-7 FD', bottom: '13B-REW' },
            nissan_r32: { top: 'GT-R R32', bottom: 'RB26' },
            toyota_supra: { top: 'SUPRA MK4', bottom: '2JZ-GTE' },
            nissan_370z: { top: '370Z NISMO', bottom: 'VQ37' },
            bmw_m3: { top: 'M3 E92', bottom: 'S65' },
            bmw_e30: { top: 'M3 E30', bottom: 'S14' },
            honda_s2000: { top: 'S2000 CR', bottom: 'F20C' },
            charger: { top: '69 CHARGER', bottom: '426 HEMI' },
            audi_s3: { top: 'S3 SPORTBACK', bottom: 'TFSI' },
            mazda_mx5: { top: 'MX-5 ND', bottom: 'JINBA' },
            toyota_ke70: { top: 'KE70', bottom: '4K-C' },
        };
        const plate = plates[carId] || { top: 'DRIFT', bottom: '35-86' };
        ctx.fillText(plate.top, 128, 36);
        ctx.font = 'bold 54px monospace';
        ctx.fillText(plate.bottom, 128, 98);
        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
        return tex;
    }

    createBrakeRotorTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#78808c';
        ctx.fillRect(0, 0, 128, 128);
        for (let r = 18; r < 60; r += 4) {
            ctx.strokeStyle = r % 8 === 0 ? 'rgba(220,230,242,0.45)' : 'rgba(40,45,55,0.35)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(64, 64, r, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.fillStyle = '#14171f';
        for (let s = 0; s < 12; s++) {
            const a = (s / 12) * Math.PI * 2;
            for (let k = 0; k < 3; k++) {
                const rad = 32 + k * 9;
                const ang = a + k * 0.11;
                ctx.beginPath();
                ctx.arc(64 + Math.cos(ang) * rad, 64 + Math.sin(ang) * rad, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.needsUpdate = true;
        return tex;
    }

    toggleUnderglow(forceState = null) {
        if (forceState !== null) {
            this.underglowEnabled = Boolean(forceState);
        } else if (!this.underglowEnabled) {
            this.underglowEnabled = true;
        } else {
            this.underglowColorIndex =
                (this.underglowColorIndex + 1) % (this.underglowPalette.length + 1);
            if (this.underglowColorIndex === this.underglowPalette.length) {
                this.underglowEnabled = false;
                this.underglowColorIndex = 0;
            }
        }
        const activeHex = this.underglowPalette[this.underglowColorIndex] || 0x00e5ff;
        Object.values(this.carMeshes).forEach(mesh => {
            const ug = mesh?._carParts?.underglowMesh;
            if (ug) {
                ug.visible = this.underglowEnabled;
                ug.material.color.setHex(activeHex);
            }
        });
        return { enabled: this.underglowEnabled, color: activeHex };
    }

    createCarMesh(car) {
        const group = new THREE.Group();
        // Ground is at local y = -0.50 because physics vehicle center rides at world y = 0.50
        const groundY = -0.5;

        // Soft ambient-occlusion contact shadow anchored right above tarmac (never rolls with body)
        const shadowGeo = new THREE.PlaneGeometry(2.45, 5.15);
        shadowGeo.rotateX(-Math.PI / 2);
        const shadowMat = new THREE.MeshBasicMaterial({
            map: this._sharedShadowTex || this.createContactShadowTexture(),
            transparent: true,
            depthWrite: false,
            opacity: 0.88,
        });
        const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
        contactShadow.position.set(0, groundY + 0.035, 0);
        contactShadow.renderOrder = 2;
        group.add(contactShadow);

        // Soft JDM Neon Underglow ground projection (toggled with 'U' / NEON button or auto-lit at night)
        const underglowMat = new THREE.MeshBasicMaterial({
            map: this._sharedUnderglowTex || this.createUnderglowTexture(),
            color: this.underglowPalette[this.underglowColorIndex] || 0x00e5ff,
            transparent: true,
            depthWrite: false,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
        });
        const underglowMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(2.35, 4.75).rotateX(-Math.PI / 2),
            underglowMat
        );
        underglowMesh.position.set(0, groundY + 0.042, 0);
        underglowMesh.renderOrder = 3;
        underglowMesh.visible = this.underglowEnabled;
        group.add(underglowMesh);

        // Sprung chassis group (rolls and pitches under lateral/longitudinal G-forces)
        const chassisGroup = new THREE.Group();
        chassisGroup.name = 'sprung_chassis';
        group.add(chassisGroup);

        const dims = this.getBodyDimensions(car.bodyType, car.id);
        const halfW = dims.width * 0.5;
        const halfL = dims.length * 0.5;

        // Primary glossy automotive basecoat-clearcoat body shell with high-quality paint shader
        const bodyGeo = this.createBodyGeometry(car.bodyType, car.id);
        const paint = car.paint || {
            metallic: 0.34,
            roughness: 0.22,
            clearcoat: 0.88,
            clearcoatRoughness: 0.08,
        };

        // Enhanced paint material with car-specific flake properties
        const carFlakeProps = this.getCarFlakeProperties(car.id);
        const bodyMat = carVisuals.createPaintMaterial(car.color, {
            metallic: paint.metallic,
            roughness: paint.roughness,
            clearcoat: paint.clearcoat,
            clearcoatRoughness: paint.clearcoatRoughness,
            flakeDensity: carFlakeProps.density,
            flakeScale: carFlakeProps.scale,
            flipFlop: carFlakeProps.flipFlop,
            // Pearl/iridescent effect for special cars
            pearlescent: carFlakeProps.pearlescent,
            pearlColor: carFlakeProps.pearlColor,
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        body.name = 'body';
        body.userData = { paint: car.paint, carId: car.id };
        chassisGroup.add(body);

        // Carbon / satin black trim material - enhanced with weave pattern
        const carbonMat = new THREE.MeshPhysicalMaterial({
            color: 0x14161b,
            metalness: 0.55,
            roughness: 0.32,
            clearcoat: 0.5,
            clearcoatRoughness: 0.25,
        });

        // Forged carbon fiber material for high-end parts
        const forgedCarbonMat = new THREE.MeshPhysicalMaterial({
            color: 0x1a1a1a,
            metalness: 0.4,
            roughness: 0.45,
            clearcoat: 0.8,
            clearcoatRoughness: 0.15,
        });

        // Accent livery stripe / Panda two-tone lower rocker or hood detail
        const isPanda = car.id === 'toyota_ae86';
        const accentMat = new THREE.MeshPhysicalMaterial({
            color: isPanda ? 0x111317 : car.secondaryColor,
            metalness: 0.65,
            roughness: 0.25,
            clearcoat: 0.85,
        });
        if (
            isPanda ||
            car.bodyType === 'muscle' ||
            car.id === 'nissan_silvia' ||
            car.id === 'toyota_supra'
        ) {
            const hoodPanelGeo = new THREE.BoxGeometry(dims.width * 0.64, 0.025, halfL * 0.62);
            const hoodPanel = new THREE.Mesh(hoodPanelGeo, isPanda ? carbonMat : accentMat);
            hoodPanel.position.set(0, groundY + dims.hoodH + 0.015, halfL * 0.56);
            hoodPanel.rotation.x = 0.075;
            hoodPanel.castShadow = true;
            chassisGroup.add(hoodPanel);
        }

        // Sculpted tinted glass greenhouse (or sleek open-top raked windscreen for roadsters)
        const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0x080d16,
            metalness: 0.12,
            roughness: 0.05,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            transparent: true,
            opacity: 0.84,
            envMap: this.envMap,
            envMapIntensity: 1.35,
            side: THREE.DoubleSide,
        });
        if (car.bodyType === 'roadster') {
            // Open-top roadster raked windshield + gloss header rail + dark cockpit tonneau
            const wsW = dims.width * 0.72;
            const wsH = Math.max(0.26, (dims.roofH - dims.hoodH) * 0.96);
            const wsPane = new THREE.Mesh(new THREE.BoxGeometry(wsW, wsH, 0.022), glassMat);
            wsPane.position.set(0, groundY + dims.hoodH + wsH * 0.41, 0.26);
            wsPane.rotation.x = -0.58;
            wsPane.name = 'roof';
            const wsFrame = new THREE.Mesh(
                new THREE.BoxGeometry(wsW + 0.04, 0.028, 0.035),
                bodyMat
            );
            wsFrame.position.set(0, groundY + dims.hoodH + wsH * 0.78, 0.14);
            wsFrame.rotation.x = -0.58;
            const cockpitTub = new THREE.Mesh(
                new THREE.BoxGeometry(wsW * 0.96, 0.04, 0.92),
                new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.85 })
            );
            cockpitTub.position.set(0, groundY + dims.hoodH + 0.006, -0.16);
            chassisGroup.add(cockpitTub, wsPane, wsFrame);
        } else {
            const roofGeo = this.createRoofGeometry(car.bodyType, car.id);
            const roof = new THREE.Mesh(roofGeo, glassMat);
            roof.castShadow = true;
            roof.name = 'roof';
            chassisGroup.add(roof);
        }

        // Interior racing bucket seats + diagonal chromoly roll-bar visible through smoked glass
        const seatMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.7 });
        const harnessMat = new THREE.MeshStandardMaterial({
            color: car.brakeColor || 0xff2a2a,
            roughness: 0.4,
        });
        [-0.36, 0.36].forEach(sx => {
            const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.12), seatMat);
            seatBack.position.set(sx, groundY + dims.hoodH + 0.12, -0.18);
            seatBack.rotation.x = -0.18;
            const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.1), harnessMat);
            headrest.position.set(sx, groundY + dims.hoodH + 0.34, -0.22);
            chassisGroup.add(seatBack, headrest);
        });
        const cageBar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.022, 0.022, dims.width * 0.66, 8),
            harnessMat
        );
        cageBar.rotation.z = Math.PI / 4.2;
        cageBar.position.set(0, groundY + dims.hoodH + 0.2, -0.48);
        chassisGroup.add(cageBar);

        // Structural A-Pillars, Gloss B-Pillars & Fastback C-Pillars tucked cleanly underneath the curved roof skin
        const cabinLen =
            car.bodyType === 'roadster'
                ? dims.length * 0.36
                : car.bodyType === 'sedan'
                  ? dims.length * 0.48
                  : dims.length * 0.46;
        const cabinH = Math.max(0.22, dims.roofH - (dims.hoodH + 0.01));
        [-1, 1].forEach(side => {
            const aPillar = new THREE.Mesh(
                new THREE.CylinderGeometry(0.026, 0.032, cabinH * 0.94, 8),
                bodyMat
            );
            aPillar.position.set(
                side * (dims.width * 0.335),
                groundY + dims.hoodH + cabinH * 0.44,
                cabinLen * 0.34 - 0.12
            );
            aPillar.rotation.x = -0.52;
            aPillar.rotation.z = -side * 0.17;
            chassisGroup.add(aPillar);

            if (car.bodyType !== 'roadster') {
                const bPillar = new THREE.Mesh(
                    new THREE.BoxGeometry(0.025, cabinH * 0.8, 0.07),
                    carbonMat
                );
                bPillar.position.set(
                    side * (dims.width * 0.34),
                    groundY + dims.hoodH + cabinH * 0.4,
                    -0.1
                );
                bPillar.rotation.z = -side * 0.16;
                chassisGroup.add(bPillar);

                const cPillar = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.032, 0.044, cabinH * 0.78, 8),
                    bodyMat
                );
                cPillar.position.set(
                    side * (dims.width * 0.325),
                    groundY + dims.hoodH + cabinH * 0.36,
                    -cabinLen * 0.31 - 0.12
                );
                cPillar.rotation.x = car.bodyType === 'sedan' ? 0.44 : 0.56;
                cPillar.rotation.z = -side * 0.17;
                chassisGroup.add(cPillar);
            }
        });

        // Smoothly arched contoured roof skin hugging the fastback greenhouse (zero flat box-slab corners!)
        if (car.bodyType !== 'roadster') {
            const roofSkinGeo = this.createRoofSkinGeometry(car.bodyType, car.id);
            const roofCap = new THREE.Mesh(
                roofSkinGeo,
                car.id === 'nissan_gt_r' || car.id === 'bmw_m3' ? carbonMat : bodyMat
            );
            roofCap.castShadow = true;
            chassisGroup.add(roofCap);

            // Twin recessed hood aero vents for turbo cooling
            [-0.26, 0.26].forEach(vx => {
                const vent = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.018, 0.38), carbonMat);
                vent.position.set(vx, groundY + dims.hoodH - 0.005, halfL * 0.46);
                vent.rotation.x = 0.09;
                chassisGroup.add(vent);
            });
        } else {
            const hoopMat = new THREE.MeshStandardMaterial({
                color: 0xd8dee9,
                metalness: 0.9,
                roughness: 0.18,
            });
            [-0.36, 0.36].forEach(hx => {
                const hoop = new THREE.Mesh(
                    new THREE.TorusGeometry(0.17, 0.028, 10, 20, Math.PI),
                    hoopMat
                );
                hoop.position.set(hx, groundY + dims.hoodH + 0.14, -0.35);
                chassisGroup.add(hoop);
            });
        }

        // Aero side mirrors
        [-1, 1].forEach(side => {
            const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.08), carbonMat);
            mirrorArm.position.set(side * (halfW * 0.89), groundY + dims.hoodH + 0.12, 0.42);
            const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.12), bodyMat);
            mirrorCap.position.set(side * (halfW * 0.96), groundY + dims.hoodH + 0.14, 0.4);
            chassisGroup.add(mirrorArm, mirrorCap);
        });

        // Recessed dark wheel arches + flush widebody overfender flares hugging the 0.35m tires
        const archMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
        const frontAxleZ = dims.wheelbase * 0.5;
        const rearAxleZ = -dims.wheelbase * 0.5;
        const flareArchGeo = new THREE.TorusGeometry(0.356, 0.034, 10, 22, Math.PI);
        [frontAxleZ, rearAxleZ].forEach(az => {
            [-1, 1].forEach(side => {
                const well = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.345, 0.345, 0.32, 20, 1, false, 0, Math.PI),
                    archMat
                );
                well.rotation.z = Math.PI / 2;
                well.rotation.y = side > 0 ? 0 : Math.PI;
                well.position.set(side * (halfW - 0.14), groundY + 0.24, az);
                chassisGroup.add(well);

                const overfender = new THREE.Mesh(flareArchGeo, isPanda ? carbonMat : bodyMat);
                overfender.rotation.y = Math.PI / 2;
                overfender.position.set(side * (halfW - 0.025), groundY + 0.255, az);
                overfender.castShadow = true;
                chassisGroup.add(overfender);
            });
        });

        // Front bumper aero dive-plane canards + red motorsport tow strap
        [-1, 1].forEach(side => {
            const canard = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.24), carbonMat);
            canard.position.set(side * (halfW + 0.02), groundY + 0.23, halfL - 0.18);
            canard.rotation.z = -side * 0.24;
            canard.rotation.y = side * 0.18;
            chassisGroup.add(canard);
        });
        const towStrap = new THREE.Mesh(
            new THREE.BoxGeometry(0.055, 0.11, 0.02),
            new THREE.MeshBasicMaterial({ color: 0xff2a1a })
        );
        towStrap.position.set(halfW * 0.42, groundY + 0.18, halfL + 0.07);
        chassisGroup.add(towStrap);

        // Front bumper mouth + JDM Front-Mount Intercooler (FMIC) + Splitter + Canards
        const grilleMouth = new THREE.Mesh(
            new THREE.BoxGeometry(dims.width * 0.62, 0.22, 0.12),
            archMat
        );
        grilleMouth.position.set(0, groundY + 0.27, halfL - 0.03);
        chassisGroup.add(grilleMouth);

        const fmicMat = new THREE.MeshStandardMaterial({
            color: 0xc8d2e0,
            metalness: 0.92,
            roughness: 0.24,
        });
        const fmic = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.46, 0.17, 0.08), fmicMat);
        fmic.position.set(0, groundY + 0.26, halfL - 0.01);
        chassisGroup.add(fmic);

        const splitterGeo = new THREE.BoxGeometry(dims.width * 1.03, 0.045, 0.34);
        const splitter = new THREE.Mesh(splitterGeo, carbonMat);
        splitter.position.set(0, groundY + 0.125, halfL - 0.04);
        splitter.castShadow = true;
        splitter.name = 'splitter';
        chassisGroup.add(splitter);

        // Side skirts + Widebody rocker extensions
        [-1, 1].forEach(side => {
            const skirt = new THREE.Mesh(
                new THREE.BoxGeometry(0.1, 0.09, dims.wheelbase - 0.55),
                carbonMat
            );
            skirt.position.set(side * (halfW + 0.01), groundY + 0.15, 0);
            skirt.castShadow = true;
            chassisGroup.add(skirt);
        });

        // Rear Diffuser with vertical aero strakes
        const diffuser = new THREE.Mesh(
            new THREE.BoxGeometry(dims.width * 0.82, 0.15, 0.22),
            carbonMat
        );
        diffuser.position.set(0, groundY + 0.19, -halfL + 0.06);
        chassisGroup.add(diffuser);
        for (let s = -1.5; s <= 1.5; s += 1.0) {
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.26), carbonMat);
            fin.position.set(s * 0.28, groundY + 0.18, -halfL + 0.04);
            chassisGroup.add(fin);
        }

        // Car-specific Rear Drift Wing / Ducktail Spoiler
        const useDucktail =
            car.id === 'toyota_ae86' ||
            car.id === 'charger' ||
            car.id === 'mazda_mx5' ||
            car.id === 'toyota_ke70' ||
            car.id === 'bmw_e30';
        if (useDucktail) {
            const duck = new THREE.Mesh(
                new THREE.BoxGeometry(dims.width * 0.86, 0.13, 0.18),
                carbonMat
            );
            duck.position.set(0, groundY + dims.trunkH + 0.06, -halfL + 0.12);
            duck.rotation.x = -0.38;
            duck.castShadow = true;
            duck.name = 'spoiler';
            chassisGroup.add(duck);
        } else {
            const wingY = groundY + dims.trunkH + 0.27;
            const wingZ = -halfL + 0.2;
            const wingBlade = new THREE.Mesh(
                new THREE.BoxGeometry(dims.width * 0.98, 0.045, 0.3),
                carbonMat
            );
            wingBlade.position.set(0, wingY, wingZ);
            wingBlade.rotation.x = 0.11;
            wingBlade.castShadow = true;
            wingBlade.name = 'spoiler';
            chassisGroup.add(wingBlade);

            // Billet swan-neck uprights & endplates
            [-0.44, 0.44].forEach(ux => {
                const upright = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.27, 0.16), carbonMat);
                upright.position.set(ux, wingY - 0.13, wingZ + 0.02);
                upright.rotation.x = -0.18;
                chassisGroup.add(upright);
            });
            [-1, 1].forEach(side => {
                const plate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.19, 0.36), accentMat);
                plate.position.set(side * (dims.width * 0.49), wingY - 0.01, wingZ);
                chassisGroup.add(plate);
            });
        }

        // Headlights (Xenon / LED DRL + Pop-up housings for AE86 / 180SX / RX-7)
        const hlMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xd8eeff,
            emissiveIntensity: 2.6,
            roughness: 0.1,
        });
        const hasPopups =
            car.id === 'toyota_ae86' || car.id === 'nissan_180sx' || car.id === 'mazda_rx7';
        [-1, 1].forEach(side => {
            const hx = side * (halfW * 0.66);
            if (hasPopups) {
                const housing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.22), carbonMat);
                housing.position.set(hx, groundY + dims.frontH + 0.08, halfL - 0.18);
                const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), hlMat);
                lens.position.set(hx, groundY + dims.frontH + 0.08, halfL - 0.065);
                chassisGroup.add(housing, lens);
            } else {
                const lens = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.085, 0.1), hlMat);
                lens.position.set(hx, groundY + dims.frontH - 0.02, halfL - 0.06);
                lens.rotation.y = -side * 0.18;
                chassisGroup.add(lens);
            }
        });

        // Signature Glowing Taillights mounted proud of a recessed smoked JDM rear garnish panel
        const rearGarnish = new THREE.Mesh(
            new THREE.BoxGeometry(dims.width * 0.88, 0.14, 0.04),
            carbonMat
        );
        rearGarnish.position.set(0, groundY + dims.trunkH - 0.08, -halfL + 0.038);
        chassisGroup.add(rearGarnish);

        // Printed JDM rear & offset front license plates (per-car custom plate)
        const plateTex =
            this._plateTextures?.[car.id] ||
            this._sharedPlateTex ||
            this.createLicensePlateTexture(car.id);
        const plateMat = new THREE.MeshStandardMaterial({
            map: plateTex,
            roughness: 0.35,
        });
        const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.018), plateMat);
        plateMesh.position.set(0, groundY + 0.32, -halfL - 0.01);
        const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.018), plateMat);
        frontPlate.position.set(-halfW * 0.46, groundY + 0.24, halfL + 0.015);
        chassisGroup.add(plateMesh, frontPlate);

        const tailBaseMat = new THREE.MeshStandardMaterial({
            color: 0xff1a24,
            emissive: 0xd90416,
            emissiveIntensity: 2.1,
            roughness: 0.14,
        });
        const isQuadRound =
            car.id === 'nissan_gt_r' || car.id === 'nissan_r32' || car.id === 'mazda_rx7';
        if (isQuadRound) {
            [-1, 1].forEach(side => {
                [0.54, 0.74].forEach((offsetRatio, idx) => {
                    const ring = new THREE.Mesh(
                        new THREE.CylinderGeometry(
                            idx === 1 ? 0.085 : 0.07,
                            idx === 1 ? 0.085 : 0.07,
                            0.06,
                            20
                        ),
                        tailBaseMat
                    );
                    ring.rotation.x = Math.PI / 2;
                    ring.position.set(
                        side * (halfW * offsetRatio),
                        groundY + dims.trunkH - 0.08,
                        -halfL - 0.006
                    );
                    chassisGroup.add(ring);
                });
            });
        } else {
            [-1, 1].forEach(side => {
                const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.085, 0.06), tailBaseMat);
                blade.position.set(
                    side * (halfW * 0.62),
                    groundY + dims.trunkH - 0.08,
                    -halfL - 0.006
                );
                chassisGroup.add(blade);
            });
            // Subtle center LED lightbar on modern tuners
            if (car.id === 'audi_s3' || car.id === 'nissan_silvia' || car.id === 'toyota_gr86') {
                const centerBar = new THREE.Mesh(
                    new THREE.BoxGeometry(dims.width * 0.55, 0.035, 0.05),
                    tailBaseMat
                );
                centerBar.position.set(0, groundY + dims.trunkH - 0.075, -halfL - 0.004);
                chassisGroup.add(centerBar);
            }
        }

        // Dual Burnt-Titanium Exhaust Cannons + Dynamic Backfire Flame Cones
        const exhaustMat = new THREE.MeshStandardMaterial({
            color: 0x9aa8b8,
            metalness: 0.96,
            roughness: 0.14,
        });
        const innerPipeMat = new THREE.MeshBasicMaterial({ color: 0x08080a });
        const flameOuterMat = new THREE.MeshBasicMaterial({
            color: 0xff6a00,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const flameCoreMat = new THREE.MeshBasicMaterial({
            color: 0x66ccff,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const exhaustFlames = [];
        const dualExhaustOffsets =
            car.id === 'nissan_silvia' || car.id === 'toyota_supra' || car.id === 'toyota_ae86'
                ? [-0.54] // Iconic single angled JDM cannon on S15 / Supra / AE86
                : [-0.56, 0.56];

        dualExhaustOffsets.forEach(ex => {
            const pipeGroup = new THREE.Group();
            const cannon = new THREE.Mesh(
                new THREE.CylinderGeometry(0.072, 0.078, 0.28, 18),
                exhaustMat
            );
            cannon.rotation.x = Math.PI / 2;
            const bore = new THREE.Mesh(
                new THREE.CylinderGeometry(0.06, 0.06, 0.29, 16),
                innerPipeMat
            );
            bore.rotation.x = Math.PI / 2;

            const flameOuter = new THREE.Mesh(
                new THREE.ConeGeometry(0.11, 0.55, 12),
                flameOuterMat
            );
            flameOuter.rotation.x = -Math.PI / 2;
            flameOuter.position.z = -0.34;
            const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 10), flameCoreMat);
            flameCore.rotation.x = -Math.PI / 2;
            flameCore.position.z = -0.24;

            pipeGroup.add(cannon, bore, flameOuter, flameCore);
            pipeGroup.position.set(ex, groundY + 0.19, -halfL - 0.02);
            if (dualExhaustOffsets.length === 1) {
                pipeGroup.rotation.y = -0.14;
            }
            chassisGroup.add(pipeGroup);
            exhaustFlames.push({ outer: flameOuter, core: flameCore });
        });

        // Exhaust heat shimmer material (for high-temp visual)
        const exhaustHeatMat = new THREE.MeshBasicMaterial({
            color: 0xff8800,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const heatGeo = new THREE.PlaneGeometry(0.3, 0.4);
        const heatMesh = new THREE.Mesh(heatGeo, exhaustHeatMat);
        heatMesh.rotation.x = -Math.PI / 2;
        heatMesh.position.set(0, groundY + 0.25, -halfL - 0.15);
        chassisGroup.add(heatMesh);

        // Active rear spoiler (for cars with active aero)
        let rearSpoiler = null;
        const hasActiveAero = ['nissan_gt_r', 'bmw_m3', 'toyota_supra'].includes(car.id);
        if (hasActiveAero) {
            const spoilerMat = bodyMat.clone();
            const spoilerGeo = new THREE.BoxGeometry(halfW * 1.6, 0.02, 0.35);
            rearSpoiler = new THREE.Mesh(spoilerGeo, spoilerMat);
            rearSpoiler.position.set(0, groundY + dims.roofH + 0.15, -halfL - 0.15);
            rearSpoiler.name = 'rearSpoiler';
            chassisGroup.add(rearSpoiler);

            // Spoiler endplates
            [-1, 1].forEach(side => {
                const endplate = new THREE.Mesh(
                    new THREE.BoxGeometry(0.015, 0.12, 0.35),
                    carbonMat
                );
                endplate.position.set(
                    side * halfW * 0.8,
                    groundY + dims.roofH + 0.06,
                    -halfL - 0.15
                );
                endplate.name = `spoilerEndplate_${side > 0 ? 'r' : 'l'}`;
                chassisGroup.add(endplate);
            });
        }

        // Wastegate actuator (visual on turbo cars)
        let wastegateActuator = null;
        const isTurbo = [
            'nissan_silvia',
            'toyota_supra',
            'nissan_gt_r',
            'nissan_370z',
            'bmw_m3',
            'nissan_r32',
        ].includes(car.id);
        if (isTurbo) {
            const wgMat = new THREE.MeshStandardMaterial({
                color: 0x333333,
                metalness: 0.8,
                roughness: 0.2,
            });
            const wgBody = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 12), wgMat);
            wgBody.rotation.z = Math.PI / 2;
            wgBody.position.set(halfW * 0.6, groundY + dims.hoodH - 0.15, frontAxleZ + 0.5);
            wgBody.name = 'wastegateActuator';
            chassisGroup.add(wgBody);
            wastegateActuator = wgBody;

            // Wastegate pipe
            const wgPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.15, 8), wgMat);
            wgPipe.rotation.z = Math.PI / 2;
            wgPipe.position.set(halfW * 0.6, groundY + dims.hoodH - 0.15, frontAxleZ + 0.35);
            chassisGroup.add(wgPipe);
        }

        // Fuel flap (rear quarter panel)
        const fuelFlapMat = bodyMat.clone();
        const fuelFlapGeo = new THREE.BoxGeometry(0.18, 0.14, 0.012);
        const fuelFlap = new THREE.Mesh(fuelFlapGeo, fuelFlapMat);
        fuelFlap.position.set(halfW + 0.006, groundY + 0.35, -halfL * 0.3);
        fuelFlap.name = 'fuelFlap';
        chassisGroup.add(fuelFlap);

        // Fuel cap detail
        const fuelCapMat = new THREE.MeshStandardMaterial({
            color: 0x888888,
            metalness: 0.8,
            roughness: 0.2,
        });
        const fuelCap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.03, 0.01, 16),
            fuelCapMat
        );
        fuelCap.rotation.x = Math.PI / 2;
        fuelCap.position.set(halfW + 0.02, groundY + 0.35, -halfL * 0.3);
        fuelCap.name = 'fuelCap';
        chassisGroup.add(fuelCap);

        // Antenna (whip or shark fin base for whip)
        let antenna = null;
        const hasWhipAntenna = ![
            'audi_s3',
            'bmw_m3',
            'toyota_gr86',
            'nissan_silvia',
            'toyota_supra',
            'nissan_gt_r',
            'nissan_r32',
            'nissan_370z',
            'honda_s2000',
            'mazda_rx8',
        ].includes(car.id);
        if (hasWhipAntenna && car.bodyType !== 'roadster') {
            const whipMat = new THREE.MeshStandardMaterial({
                color: 0x1a1a2e,
                metalness: 0.3,
                roughness: 0.7,
            });
            const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.001, 0.45, 6), whipMat);
            whip.position.set(-halfW * 0.38, groundY + dims.roofH + 0.25, cabinLen * 0.35);
            whip.name = 'antenna';
            chassisGroup.add(whip);
            antenna = whip;
        }

        // ============================================================
        // CAR-SPECIFIC WHEEL & TIRE SETUPS - Authentic drift fitments
        // ============================================================
        const wheelSetup = this.getWheelSetup(car.id);
        const wheelRadius = wheelSetup.radius;
        const wheelWidth = wheelSetup.width;
        const wheelY = groundY + wheelRadius + 0.03;
        const trackHalfW = halfW - wheelSetup.trackOffset;
        const wheelPositions = [
            [-trackHalfW, wheelY, frontAxleZ], // FL
            [trackHalfW, wheelY, frontAxleZ], // FR
            [-trackHalfW, wheelY, rearAxleZ], // RL
            [trackHalfW, wheelY, rearAxleZ], // RR
        ];

        // True 3D hollow pneumatic tire profile with realistic carcass
        if (!this._hollowTireGeo) {
            const hw = wheelWidth * 0.5;
            const rOuter = wheelRadius;
            const rShoulder = wheelRadius * 0.96;
            const rRim = wheelSetup.rimRadius;
            const profile = [
                new THREE.Vector2(rRim, -hw * 0.95),
                new THREE.Vector2(rShoulder, -hw),
                new THREE.Vector2(rOuter, -hw * 0.85),
                new THREE.Vector2(rOuter, hw * 0.85),
                new THREE.Vector2(rShoulder, hw),
                new THREE.Vector2(rRim, hw * 0.95),
                new THREE.Vector2(rRim, -hw * 0.95),
            ];
            const lathe = new THREE.LatheGeometry(profile, 48);
            lathe.rotateZ(Math.PI / 2);
            lathe.computeVertexNormals();
            this._hollowTireGeo = lathe;
        }
        const tireGeo = this._hollowTireGeo;

        // Tire material with realistic sidewall markings
        const tireMat = carVisuals.createTireMaterialDynamic({
            wear: 0.0,
            temperature: 80.0,
            gripLevel: 1.0,
        });

        // Car-specific rim material
        const rimColor = this.getRimColor(car.id);
        const rimMat = carVisuals.createRimMaterial(rimColor, {
            rimMetallic: 0.88,
            rimRoughness: 0.15,
            spokeMetallic: 0.9,
            spokeRoughness: 0.1,
            boltMetallic: 0.92,
            boltRoughness: 0.05,
        });

        // Deep-dish inner barrel
        const innerBarrelGeo = new THREE.CylinderGeometry(
            wheelSetup.rimRadius,
            wheelSetup.rimRadius,
            wheelWidth * 0.95,
            32,
            1,
            true
        );
        innerBarrelGeo.rotateZ(Math.PI / 2);
        const innerBarrelMat = new THREE.MeshStandardMaterial({
            color: 0x1a1e2a,
            metalness: 0.88,
            roughness: 0.25,
            side: THREE.DoubleSide,
        });

        // Cross-drilled brake rotor with realistic surface
        const discMat = new THREE.MeshStandardMaterial({
            map: this._sharedRotorTex || this.createBrakeRotorTexture(),
            color: 0xc0c8d4,
            metalness: 0.9,
            roughness: 0.2,
        });

        // Brake caliper - car-specific color and size
        const caliperSetup = this.getCaliperSetup(car.id);
        const caliperMat = carVisuals.createCaliperMaterialCustom(caliperSetup.color);

        // Store wheel setup for later reference
        group.userData.wheelSetup = wheelSetup;
        group.userData.caliperSetup = caliperSetup;

        const wheels = [];
        wheelPositions.forEach((pos, i) => {
            const isLeft = i % 2 === 0;
            const isFront = i < 2;
            const outSign = isLeft ? -1 : 1;
            const wheelPivot = new THREE.Group();
            // CRITICAL: 'YXZ' order ensures Y steering rotates the axle cleanly before X wheel spin!
            wheelPivot.rotation.order = 'YXZ';

            // Inner spin group so negative drift camber tilts cleanly
            const spinGroup = new THREE.Group();
            const camberSign = isLeft ? 1 : -1;
            const baseCamber = isFront ? 0.058 : 0.026; // Authentic -3.3° front / -1.5° rear drift stance camber
            spinGroup.rotation.z = camberSign * baseCamber;

            const tire = new THREE.Mesh(tireGeo, tireMat);
            tire.castShadow = true;
            spinGroup.add(tire);

            // Open-ended alloy wheel barrel + polished outer deep-dish lip (car-specific)
            const innerBarrel = new THREE.Mesh(innerBarrelGeo, innerBarrelMat);
            spinGroup.add(innerBarrel);

            const barrelRing = new THREE.Mesh(
                new THREE.TorusGeometry(wheelSetup.rimRadius + 0.013, 0.017, 10, 28),
                rimMat
            );
            barrelRing.rotation.y = Math.PI / 2;
            barrelRing.position.x = outSign * (wheelSetup.rimRadius + 0.008);
            spinGroup.add(barrelRing);

            // Forged center hub + 5-lug cap + 6 sculpted concave Volk TE37 spokes visible outside the rotor
            const hubRadius = wheelSetup.rimRadius * 0.32;
            const hub = new THREE.Mesh(
                new THREE.CylinderGeometry(hubRadius, hubRadius * 1.1, wheelWidth * 0.22, 18),
                rimMat
            );
            hub.rotation.z = Math.PI / 2;
            hub.position.x = outSign * (wheelSetup.rimRadius * 0.48);
            spinGroup.add(hub);

            const centerCap = new THREE.Mesh(
                new THREE.CylinderGeometry(hubRadius * 0.5, hubRadius * 0.5, wheelWidth * 0.25, 14),
                rimMat
            );
            centerCap.rotation.z = Math.PI / 2;
            centerCap.position.x = outSign * (wheelSetup.rimRadius * 0.5);
            spinGroup.add(centerCap);

            // 6-spoke design scaled to wheel size
            const spokeLength = wheelSetup.rimRadius * 0.85;
            const spokeGeo = new THREE.BoxGeometry(
                wheelWidth * 0.1,
                spokeLength,
                wheelWidth * 0.18
            );
            for (let s = 0; s < 6; s++) {
                const spoke = new THREE.Mesh(spokeGeo, rimMat);
                const ang = (s / 6) * Math.PI * 2;
                spoke.rotation.x = ang;
                spoke.position.x = outSign * (wheelSetup.rimRadius * 0.52);
                spoke.position.y = Math.cos(ang) * (spokeLength * 0.5);
                spoke.position.z = Math.sin(ang) * (spokeLength * 0.5);
                spinGroup.add(spoke);
            }

            // Cross-drilled ventilated brake rotor + thermal glow ring (car-specific size)
            const discRadius = isFront ? wheelSetup.rimRadius * 0.85 : wheelSetup.rimRadius * 0.78;
            const discThickness = wheelWidth * 0.11;

            // Main rotor with cross-drilling
            const disc = new THREE.Mesh(
                new THREE.CylinderGeometry(discRadius, discRadius, discThickness, 32),
                discMat
            );
            disc.rotation.z = Math.PI / 2;
            disc.position.x = outSign * (discRadius * 0.36);
            spinGroup.add(disc);

            // Cross-drilled holes in rotor (visual)
            const holeCount = 24;
            const holeRadius = discRadius * 0.08;
            const holeMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
            const holeGeo = new THREE.CylinderGeometry(
                holeRadius,
                holeRadius,
                discThickness * 1.1,
                8
            );
            for (let h = 0; h < holeCount; h++) {
                const angle = (h / holeCount) * Math.PI * 2;
                const radius = discRadius * 0.65;
                const hole = new THREE.Mesh(holeGeo, holeMat);
                hole.rotation.z = Math.PI / 2;
                hole.position.set(
                    outSign * (discRadius * 0.36),
                    Math.cos(angle) * radius,
                    Math.sin(angle) * radius
                );
                spinGroup.add(hole);
            }

            // Rotor outer ring
            const rotorRingGeo = new THREE.TorusGeometry(discRadius, discThickness * 0.05, 8, 32);
            const rotorRingMat = new THREE.MeshStandardMaterial({
                color: 0x888888,
                metalness: 0.9,
                roughness: 0.15,
            });
            const rotorRing = new THREE.Mesh(rotorRingGeo, rotorRingMat);
            rotorRing.rotation.y = Math.PI / 2;
            rotorRing.position.x = outSign * (discRadius * 0.36);
            spinGroup.add(rotorRing);

            // Brake temperature glow - dynamic color based on temperature
            const brakeGlowMat = new THREE.MeshBasicMaterial({
                color: 0xff4400,
                transparent: true,
                opacity: 0,
            });
            const glow = new THREE.Mesh(
                new THREE.CylinderGeometry(
                    discRadius * 1.01,
                    discRadius * 1.01,
                    wheelWidth * 0.12,
                    24
                ),
                brakeGlowMat
            );
            glow.rotation.z = Math.PI / 2;
            glow.position.x = outSign * (discRadius * 0.36);
            glow.name = 'brakeGlow';
            spinGroup.add(glow);

            // Non-spinning brake caliper - car-specific pistons and size with realistic shape
            const caliperSetup = this.getCaliperSetup(car.id);
            const pistonCount = caliperSetup.pistons || 4;
            const caliperWidth = isFront ? wheelWidth * 0.24 : wheelWidth * 0.2;
            const caliperHeight = isFront ? wheelWidth * 0.48 : wheelWidth * 0.4;
            const caliperDepth = wheelWidth * 0.32;

            // Main caliper body
            const caliperBody = new THREE.Mesh(
                new THREE.BoxGeometry(caliperWidth, caliperHeight, caliperDepth),
                caliperMat
            );

            // Caliper pistons (visible on the side)
            const pistonRadius = wheelWidth * 0.025;
            const pistonGeo = new THREE.CylinderGeometry(
                pistonRadius,
                pistonRadius,
                caliperDepth * 0.15,
                12
            );
            const pistonMat = new THREE.MeshStandardMaterial({
                color: 0x333333,
                metalness: 0.9,
                roughness: 0.1,
            });

            const caliperGroup = new THREE.Group();
            caliperGroup.add(caliperBody);

            // Add pistons on both sides of caliper
            const pistonSpacing = caliperHeight / (pistonCount + 1);
            const pistonStartY = -caliperHeight * 0.5 + pistonSpacing;

            for (let p = 0; p < pistonCount; p++) {
                // Outer pistons
                const pistonOuter = new THREE.Mesh(pistonGeo, pistonMat);
                pistonOuter.rotation.x = Math.PI / 2;
                pistonOuter.position.set(
                    outSign * (caliperWidth * 0.5 + 0.002),
                    pistonStartY + p * pistonSpacing,
                    0
                );
                caliperGroup.add(pistonOuter);

                // Inner pistons (smaller)
                const innerPistonGeo = new THREE.CylinderGeometry(
                    pistonRadius * 0.8,
                    pistonRadius * 0.8,
                    caliperDepth * 0.12,
                    10
                );
                const pistonInner = new THREE.Mesh(innerPistonGeo, pistonMat);
                pistonInner.rotation.x = Math.PI / 2;
                pistonInner.position.set(
                    outSign * (-caliperWidth * 0.5 - 0.002),
                    pistonStartY + p * pistonSpacing,
                    0
                );
                caliperGroup.add(pistonInner);
            }

            // Caliper bridge (top)
            const bridgeGeo = new THREE.BoxGeometry(
                caliperWidth * 0.6,
                caliperDepth * 0.1,
                caliperHeight * 0.9
            );
            const bridge = new THREE.Mesh(bridgeGeo, caliperMat);
            bridge.position.set(0, 0, 0);
            caliperGroup.add(bridge);

            const caliperX = outSign * (discRadius * 0.38 + caliperWidth * 0.5);
            const caliperZ = isFront ? -caliperDepth * 0.8 : caliperDepth * 0.8;
            caliperGroup.position.set(caliperX, wheelWidth * 0.12, caliperZ);

            spinGroup.add(caliperGroup);

            // Lug nuts (5-lug pattern) - scaled to wheel
            const lugMat = new THREE.MeshStandardMaterial({
                color: 0xe6edf5,
                metalness: 0.95,
                roughness: 0.08,
                envMap: this.envMap,
                envMapIntensity: 1.5,
            });
            const lugRadius = wheelSetup.rimRadius * 0.42;
            const lugGeo = new THREE.CylinderGeometry(
                wheelWidth * 0.05,
                wheelWidth * 0.05,
                wheelWidth * 0.03,
                12
            );
            for (let l = 0; l < 5; l++) {
                const lang = (l / 5) * Math.PI * 2;
                const lug = new THREE.Mesh(lugGeo, lugMat);
                lug.rotation.z = Math.PI / 2;
                lug.position.set(
                    outSign * (wheelSetup.rimRadius * 0.5),
                    Math.cos(lang) * lugRadius,
                    Math.sin(lang) * lugRadius
                );
                spinGroup.add(lug);
            }

            wheelPivot.add(spinGroup);
            wheelPivot.position.set(pos[0], pos[1], pos[2]);
            wheelPivot.name = `wheel_${i}`;
            wheelPivot._wheelParts = { spinGroup, disc, glow, caliperGroup, isLeft, isFront };
            wheelPivot.userData = { carId: car.id };
            group.add(wheelPivot);
            wheels.push(wheelPivot);
        });

        // Door handles
        const handleMat = new THREE.MeshStandardMaterial({
            color: car.color,
            metalness: paint.metallic,
            roughness: paint.roughness,
            clearcoat: paint.clearcoat,
            clearcoatRoughness: paint.clearcoatRoughness,
            envMap: this.envMap,
            envMapIntensity: 0.82,
        });
        [-1, 1].forEach(side => {
            const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.03), handleMat);
            handle.position.set(
                side * (halfW + 0.015),
                groundY + dims.hoodH - 0.02,
                side > 0 ? -0.15 : 0.15
            );
            handle.rotation.y = side > 0 ? 0 : Math.PI;
            chassisGroup.add(handle);
        });

        // Window trim (chrome)
        const chromeMat = new THREE.MeshStandardMaterial({
            color: 0xcbd5e1,
            metalness: 0.98,
            roughness: 0.02,
            envMap: this.envMap,
            envMapIntensity: 1.5,
        });
        if (car.bodyType !== 'roadster') {
            // Window beltline trim
            [-1, 1].forEach(side => {
                const trim = new THREE.Mesh(
                    new THREE.BoxGeometry(cabinLen * 0.9, 0.012, 0.015),
                    chromeMat
                );
                trim.position.set(
                    side * (dims.width * 0.495),
                    groundY + dims.hoodH + cabinH * 0.72,
                    -0.1
                );
                trim.rotation.z = -side * 0.16;
                chassisGroup.add(trim);
            });
        }

        // Roof antenna (shark fin on modern, whip on classics)
        const hasSharkFin = [
            'audi_s3',
            'bmw_m3',
            'toyota_gr86',
            'nissan_silvia',
            'toyota_supra',
            'nissan_gt_r',
            'nissan_r32',
            'nissan_370z',
            'honda_s2000',
            'mazda_rx8',
        ].includes(car.id);
        if (hasSharkFin) {
            const finGeo = new THREE.BoxGeometry(0.12, 0.05, 0.18);
            const fin = new THREE.Mesh(finGeo, bodyMat);
            fin.position.set(0, groundY + dims.roofH + 0.05, -cabinLen * 0.25);
            fin.rotation.x = 0.35;
            chassisGroup.add(fin);
        } else if (car.bodyType !== 'roadster') {
            const whipMat = new THREE.MeshStandardMaterial({
                color: 0x1a1a2e,
                metalness: 0.3,
                roughness: 0.7,
            });
            const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.001, 0.45, 6), whipMat);
            whip.position.set(-halfW * 0.38, groundY + dims.roofH + 0.25, cabinLen * 0.35);
            chassisGroup.add(whip);
        }

        // Front tow hook
        const towHookMat = new THREE.MeshStandardMaterial({
            color: 0xff2a1a,
            metalness: 0.8,
            roughness: 0.2,
        });
        const frontHook = new THREE.Mesh(
            new THREE.TorusGeometry(0.045, 0.012, 8, 16, Math.PI),
            towHookMat
        );
        frontHook.rotation.x = Math.PI / 2;
        frontHook.rotation.z = Math.PI / 2;
        frontHook.position.set(-halfW * 0.38, groundY + 0.2, halfL + 0.05);
        chassisGroup.add(frontHook);

        // Rear tow hook
        const rearHook = new THREE.Mesh(
            new THREE.TorusGeometry(0.045, 0.012, 8, 16, Math.PI),
            towHookMat
        );
        rearHook.rotation.x = Math.PI / 2;
        rearHook.rotation.z = -Math.PI / 2;
        rearHook.position.set(-halfW * 0.38, groundY + 0.2, -halfL - 0.05);
        chassisGroup.add(rearHook);

        // Interior steering wheel (detailed for cockpit view)
        const steeringMat = new THREE.MeshStandardMaterial({
            color: 0x101218,
            roughness: 0.6,
            metalness: 0.1,
        });
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 16, 32), steeringMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(-0.36, groundY + dims.hoodH + 0.28, -0.05);
        wheel.name = 'steeringWheel';
        chassisGroup.add(wheel);
        const wheelCenter = new THREE.Mesh(
            new THREE.CylinderGeometry(0.035, 0.035, 0.018, 16),
            steeringMat
        );
        wheelCenter.rotation.x = Math.PI / 2;
        wheelCenter.position.set(-0.36, groundY + dims.hoodH + 0.28, -0.05);
        wheelCenter.name = 'steeringHub';
        chassisGroup.add(wheelCenter);

        // Steering wheel spokes
        for (let i = 0; i < 3; i++) {
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.12, 0.012), steeringMat);
            spoke.rotation.x = Math.PI / 2;
            spoke.rotation.z = (i / 3) * Math.PI * 2;
            spoke.position.set(-0.36, groundY + dims.hoodH + 0.28, -0.05);
            spoke.name = `steeringSpoke_${i}`;
            chassisGroup.add(spoke);
        }

        // Steering wheel buttons (modern cars)
        const hasButtons = ['nissan_gt_r', 'bmw_m3', 'toyota_gr86', 'toyota_supra'].includes(
            car.id
        );
        if (hasButtons) {
            const btnMat = new THREE.MeshStandardMaterial({
                color: 0x1a1a2e,
                roughness: 0.4,
                metalness: 0.3,
            });
            [-1, 1].forEach(side => {
                const btn = new THREE.Mesh(
                    new THREE.CylinderGeometry(0.012, 0.012, 0.006, 12),
                    btnMat
                );
                btn.rotation.x = Math.PI / 2;
                btn.position.set(-0.36 + side * 0.09, groundY + dims.hoodH + 0.28, -0.12);
                chassisGroup.add(btn);
            });
        }

        // Driver hands on steering wheel (animated for cockpit view)
        const handMat = new THREE.MeshStandardMaterial({
            color: 0x8b7355,
            roughness: 0.8,
            metalness: 0.05,
        });
        const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), handMat);
        leftHand.position.set(-0.48, groundY + dims.hoodH + 0.28, -0.02);
        leftHand.scale.set(1, 0.7, 1.2);
        leftHand.name = 'leftHand';
        chassisGroup.add(leftHand);
        const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), handMat);
        rightHand.position.set(-0.24, groundY + dims.hoodH + 0.28, -0.02);
        rightHand.scale.set(1, 0.7, 1.2);
        rightHand.name = 'rightHand';
        chassisGroup.add(rightHand);

        // Driver head (for cockpit view)
        const headMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.5,
            metalness: 0.1,
        });
        const driverHead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), headMat);
        driverHead.position.set(-0.36, groundY + dims.hoodH + 0.55, -0.05);
        driverHead.scale.set(0.9, 1.1, 0.9);
        driverHead.name = 'driverHead';
        chassisGroup.add(driverHead);

        // Helmet visor
        const visorMat = new THREE.MeshPhysicalMaterial({
            color: 0x000000,
            metalness: 0.1,
            roughness: 0.05,
            transmission: 0.85,
            thickness: 0.01,
            transparent: true,
            opacity: 0.15,
        });
        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.02), visorMat);
        visor.position.set(-0.36, groundY + dims.hoodH + 0.57, 0.03);
        visor.rotation.x = -0.2;
        visor.name = 'visor';
        chassisGroup.add(visor);

        // Shift knob
        const shiftMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            roughness: 0.3,
            metalness: 0.6,
        });
        const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 10), shiftMat);
        shiftKnob.position.set(-0.15, groundY + dims.hoodH + 0.18, 0.12);
        shiftKnob.name = 'shiftKnob';
        chassisGroup.add(shiftKnob);
        const shiftBoot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.035, 0.028, 0.05, 12),
            handMat
        );
        shiftBoot.position.set(-0.15, groundY + dims.hoodH + 0.14, 0.12);
        shiftBoot.name = 'shiftBoot';
        chassisGroup.add(shiftBoot);

        // Gauge cluster
        const clusterMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.9 });
        const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.08), clusterMat);
        cluster.position.set(-0.36, groundY + dims.hoodH + 0.4, -0.22);
        cluster.name = 'gaugeCluster';
        chassisGroup.add(cluster);
        const clusterGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(0.21, 0.085),
            new THREE.MeshPhysicalMaterial({
                color: 0x001122,
                metalness: 0.05,
                roughness: 0.1,
                transmission: 0.9,
                transparent: true,
                opacity: 0.9,
            })
        );
        clusterGlass.position.set(-0.36, groundY + dims.hoodH + 0.4, -0.18);
        clusterGlass.rotation.x = -0.1;
        chassisGroup.add(clusterGlass);

        // Pedals (visible in cockpit)
        const pedalMat = new THREE.MeshStandardMaterial({
            color: 0x888888,
            metalness: 0.7,
            roughness: 0.3,
        });
        ['brake', 'throttle', 'clutch'].forEach((pedalName, i) => {
            const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.14), pedalMat);
            pedal.rotation.x = -0.15;
            pedal.position.set(-0.32 + i * 0.07, groundY + 0.12, -0.05);
            pedal.name = `pedal_${pedalName}`;
            chassisGroup.add(pedal);
        });

        // Center console
        const consoleMat = new THREE.MeshStandardMaterial({ color: 0x0f0f12, roughness: 0.8 });
        const console = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.28), consoleMat);
        console.position.set(-0.18, groundY + 0.15, 0.05);
        console.name = 'centerConsole';
        chassisGroup.add(console);

        // Handbrake lever
        const hbMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.4,
            metalness: 0.5,
        });
        const hbLever = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.28, 8), hbMat);
        hbLever.position.set(-0.08, groundY + 0.32, 0.18);
        hbLever.name = 'handbrakeLever';
        hbLever.userData = { baseRotation: 0, maxRotation: -0.8 };
        chassisGroup.add(hbLever);
        const hbButton = new THREE.Mesh(
            new THREE.SphereGeometry(0.02, 8, 8),
            new THREE.MeshStandardMaterial({
                color: 0xff3300,
                emissive: 0xff3300,
                emissiveIntensity: 0.5,
            })
        );
        hbButton.position.set(-0.08, groundY + 0.38, 0.18);
        hbButton.name = 'handbrakeButton';
        chassisGroup.add(hbButton);

        // Exhaust tip detail (inner polished ring)
        const exhaustTipMat = new THREE.MeshStandardMaterial({
            color: 0x9aa8b8,
            metalness: 0.98,
            roughness: 0.05,
            envMap: this.envMap,
            envMapIntensity: 1.6,
        });
        exhaustFlames.forEach(flame => {
            const tipRing = new THREE.Mesh(
                new THREE.TorusGeometry(0.078, 0.006, 10, 24),
                exhaustTipMat
            );
            tipRing.rotation.x = Math.PI / 2;
            tipRing.position.copy(flame.outer.position);
            tipRing.position.z += 0.28;
            chassisGroup.add(tipRing);
        });

        // Side marker lights (front amber, rear red)
        const markerMat = new THREE.MeshStandardMaterial({
            emissive: 0xff8800,
            emissiveIntensity: 1.5,
            roughness: 0.3,
        });
        [-1, 1].forEach(side => {
            const frontMarker = new THREE.Mesh(
                new THREE.BoxGeometry(0.06, 0.025, 0.015),
                markerMat
            );
            frontMarker.position.set(
                side * (halfW + 0.02),
                groundY + dims.frontH - 0.05,
                halfL * 0.6
            );
            chassisGroup.add(frontMarker);
        });

        const rearMarkerMat = new THREE.MeshStandardMaterial({
            emissive: 0xff1a1a,
            emissiveIntensity: 1.5,
            roughness: 0.3,
        });
        [-1, 1].forEach(side => {
            const rearMarker = new THREE.Mesh(
                new THREE.BoxGeometry(0.06, 0.025, 0.015),
                rearMarkerMat
            );
            rearMarker.position.set(
                side * (halfW * 0.85),
                groundY + dims.trunkH - 0.08,
                -halfL + 0.1
            );
            chassisGroup.add(rearMarker);
        });

        // ============================================================
        // HIGH-FIDELITY CAR DETAILS (from CarDetails module)
        // ============================================================

        // Exhaust tips (car-specific)
        const exhaustTips = carDetails.createExhaustTips(car, dims, groundY, car.color);
        if (exhaustTips) {
            chassisGroup.add(exhaustTips);
        }

        // Side mirrors (detailed with glass, turn signals)
        const sideMirrors = carDetails.createSideMirrors(car, dims, groundY, bodyMat, carbonMat);
        if (sideMirrors) {
            chassisGroup.add(sideMirrors);
        }

        // Shark fin antenna (for cars with it)
        const sharkFin = carDetails.createSharkFin(car, dims, groundY, bodyMat);
        if (sharkFin) {
            chassisGroup.add(sharkFin);
        }

        // Wipers
        const wipers = carDetails.createWipers(car, dims, groundY);
        if (wipers) {
            chassisGroup.add(wipers);
        }

        // Door handles (flared, paint-matched)
        const doorHandles = carDetails.createDoorHandles(car, dims, groundY, bodyMat);
        if (doorHandles) {
            chassisGroup.add(doorHandles);
        }

        // License plates
        const licensePlates = carDetails.createLicensePlates(car, dims, groundY);
        if (licensePlates) {
            chassisGroup.add(licensePlates);
        }

        // Tow hook
        const towHook = carDetails.createTowHook(car, dims, groundY);
        if (towHook) {
            chassisGroup.add(towHook);
        }

        // Roof rails
        const roofRails = carDetails.createRoofRails(car, dims, groundY);
        if (roofRails) {
            chassisGroup.add(roofRails);
        }

        // Keep userData pure JSON-safe so baseMesh.clone() for AI cars never hits circular Object3D refs!
        group.userData = { carId: car.id, brakeGlowIntensity: 0 };
        group._carParts = {
            wheels,
            chassisGroup,
            underglowMesh,
            taillightMat: tailBaseMat,
            flameOuterMat,
            flameCoreMat,
            exhaustFlames,
            exhaustHeatMat,
            rearSpoiler,
            wastegateActuator,
            fuelFlap,
            antenna,
            rollAngle: 0,
            pitchAngle: 0,
            lastGear: 1,
            prevThrottle: 0, // Initialize to prevent false backfire on first frame
            groundY,
            dims,
        };
        return group;
    }

    getBodyDimensions(type, carId = '') {
        const table = {
            muscle: {
                width: 1.98,
                length: 4.92,
                wheelbase: 2.86,
                frontH: 0.56,
                hoodH: 0.74,
                roofH: 1.24,
                trunkH: 0.78,
            },
            sedan: {
                width: 1.88,
                length: 4.56,
                wheelbase: 2.68,
                frontH: 0.55,
                hoodH: 0.73,
                roofH: 1.28,
                trunkH: 0.8,
            },
            coupe: {
                width: 1.92,
                length: 4.58,
                wheelbase: 2.66,
                frontH: 0.52,
                hoodH: 0.7,
                roofH: 1.22,
                trunkH: 0.76,
            },
            roadster: {
                width: 1.84,
                length: 4.18,
                wheelbase: 2.44,
                frontH: 0.49,
                hoodH: 0.66,
                roofH: 1.06,
                trunkH: 0.7,
            },
        };
        const base = { ...(table[type] || table.coupe) };
        if (carId === 'nissan_gt_r') {
            base.width = 1.96;
            base.length = 4.71;
            base.roofH = 1.26;
        }
        if (carId === 'toyota_ae86' || carId === 'toyota_ke70') {
            base.width = 1.8;
            base.length = 4.28;
            base.wheelbase = 2.46;
        }
        return base;
    }

    // Car-specific paint flake properties for unique visual character
    getCarFlakeProperties(carId) {
        const flakeProps = {
            // Nissan Silvia S15 - Classic metallic with subtle pearl
            nissan_silvia: {
                density: 0.22,
                scale: 55.0,
                flipFlop: 0.3,
                pearlescent: 0.15,
                pearlColor: 0x88ccff,
            },
            // Toyota Supra MK4 - Deep metallic with strong flip-flop
            toyota_supra: {
                density: 0.28,
                scale: 45.0,
                flipFlop: 0.45,
                pearlescent: 0.25,
                pearlColor: 0xffaa00,
            },
            // Mazda RX-7 FD - Light metallic with pearl shift
            mazda_rx7: {
                density: 0.2,
                scale: 60.0,
                flipFlop: 0.35,
                pearlescent: 0.2,
                pearlColor: 0xff88cc,
            },
            // Toyota AE86 - Simple metallic (classic 80s paint)
            toyota_ae86: {
                density: 0.12,
                scale: 70.0,
                flipFlop: 0.15,
                pearlescent: 0.05,
                pearlColor: 0xffffff,
            },
            // Nissan GT-R R35 - High-tech ceramic metallic
            nissan_gt_r: {
                density: 0.35,
                scale: 40.0,
                flipFlop: 0.5,
                pearlescent: 0.3,
                pearlColor: 0x00ffff,
            },
            // BMW M3 E92 - Premium metallic with subtle pearl
            bmw_m3: {
                density: 0.25,
                scale: 50.0,
                flipFlop: 0.4,
                pearlescent: 0.18,
                pearlColor: 0x88aaff,
            },
            // Nissan 370Z - Strong metallic with color shift
            nissan_370z: {
                density: 0.3,
                scale: 48.0,
                flipFlop: 0.42,
                pearlescent: 0.22,
                pearlColor: 0xff66aa,
            },
            // Dodge Charger - Muscle car metallic
            charger: {
                density: 0.2,
                scale: 65.0,
                flipFlop: 0.25,
                pearlescent: 0.12,
                pearlColor: 0xff8844,
            },
            // Mazda MX-5 - Light metallic
            mazda_mx5: {
                density: 0.18,
                scale: 75.0,
                flipFlop: 0.2,
                pearlescent: 0.1,
                pearlColor: 0x88ff88,
            },
            // Toyota GR86 - Modern metallic with subtle pearl
            toyota_gr86: {
                density: 0.22,
                scale: 58.0,
                flipFlop: 0.3,
                pearlescent: 0.15,
                pearlColor: 0xffaa88,
            },
        };
        return (
            flakeProps[carId] || {
                density: 0.2,
                scale: 60.0,
                flipFlop: 0.25,
                pearlescent: 0.1,
                pearlColor: 0xffffff,
            }
        );
    }

    // Car-specific wheel setups for authentic drift fitments
    getWheelSetup(carId) {
        const setups = {
            // Nissan Silvia S15 - 18x9.5 +35 square (Volk TE37 spec)
            nissan_silvia: {
                radius: 0.345,
                width: 0.235,
                rimRadius: 0.22,
                trackOffset: 0.055,
                rimStyle: 'te37',
                rimColor: 0xc0a060,
                caliperColor: 0xff2200,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Toyota Supra MK4 - 18x10 +25 rear staggered (BBS LM spec)
            toyota_supra: {
                radius: 0.35,
                width: 0.25,
                rimRadius: 0.225,
                trackOffset: 0.05,
                rimStyle: 'bbs_lm',
                rimColor: 0x1a1a2e,
                caliperColor: 0xcc0000,
                caliperPistons: 6,
                caliperBrand: 'Brembo',
            },
            // Mazda RX-7 FD - 18x9.5 +38 (Work Meister S1 spec)
            mazda_rx7: {
                radius: 0.34,
                width: 0.23,
                rimRadius: 0.22,
                trackOffset: 0.055,
                rimStyle: 'work_meister',
                rimColor: 0xd4a853,
                caliperColor: 0x0066cc,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Toyota AE86 - 15x8 +0 (Watanabe RS-8 spec)
            toyota_ae86: {
                radius: 0.3,
                width: 0.205,
                rimRadius: 0.19,
                trackOffset: 0.065,
                rimStyle: 'watanabe',
                rimColor: 0xffffff,
                caliperColor: 0xff6600,
                caliperPistons: 4,
                caliperBrand: 'Wilwood',
            },
            // Nissan GT-R R35 - 20x10.5 +30 (RAYS Volk ZE40 spec)
            nissan_gt_r: {
                radius: 0.365,
                width: 0.265,
                rimRadius: 0.25,
                trackOffset: 0.045,
                rimStyle: 'ze40',
                rimColor: 0x1a1a2e,
                caliperColor: 0xff0000,
                caliperPistons: 6,
                caliperBrand: 'Brembo',
            },
            // BMW M3 E92 - 19x9.5 +22 (BBS FI-R spec)
            bmw_m3: {
                radius: 0.355,
                width: 0.24,
                rimRadius: 0.238,
                trackOffset: 0.05,
                rimStyle: 'bbs_fir',
                rimColor: 0x2a2a3e,
                caliperColor: 0x0044aa,
                caliperPistons: 6,
                caliperBrand: 'Brembo',
            },
            // Nissan 370Z - 19x9.5 +20 (Volk TE37SL spec)
            nissan_370z: {
                radius: 0.35,
                width: 0.24,
                rimRadius: 0.235,
                trackOffset: 0.055,
                rimStyle: 'te37sl',
                rimColor: 0x3a3a4e,
                caliperColor: 0xcc2200,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Dodge Charger - 20x10 +15 (Forgeline GA1R spec)
            charger: {
                radius: 0.365,
                width: 0.26,
                rimRadius: 0.25,
                trackOffset: 0.05,
                rimStyle: 'forgeline',
                rimColor: 0x1a1a1a,
                caliperColor: 0xff3300,
                caliperPistons: 6,
                caliperBrand: 'Brembo',
            },
            // Mazda MX-5 - 17x9 +35 (Enkei RPF1 spec)
            mazda_mx5: {
                radius: 0.325,
                width: 0.22,
                rimRadius: 0.215,
                trackOffset: 0.06,
                rimStyle: 'rpf1',
                rimColor: 0xb08d57,
                caliperColor: 0x00aa44,
                caliperPistons: 4,
                caliperBrand: 'Wilwood',
            },
            // Toyota GR86 - 18x9.5 +40 (Enkei NT03+M spec)
            toyota_gr86: {
                radius: 0.34,
                width: 0.235,
                rimRadius: 0.225,
                trackOffset: 0.055,
                rimStyle: 'nt03',
                rimColor: 0x1a1a2e,
                caliperColor: 0xff2200,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Nissan 180SX - 17x9 +30 (Work Equip 03 spec)
            nissan_180sx: {
                radius: 0.335,
                width: 0.225,
                rimRadius: 0.215,
                trackOffset: 0.055,
                rimStyle: 'equip03',
                rimColor: 0xc0a060,
                caliperColor: 0xff2200,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // BMW E30 - 16x9 +15 (BBS RS spec)
            bmw_e30: {
                radius: 0.32,
                width: 0.225,
                rimRadius: 0.2,
                trackOffset: 0.055,
                rimStyle: 'bbs_rs',
                rimColor: 0x444444,
                caliperColor: 0x0044aa,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Mazda RX-8 - 18x9.5 +38 (Enkei RPF1 spec)
            mazda_rx8: {
                radius: 0.34,
                width: 0.235,
                rimRadius: 0.22,
                trackOffset: 0.055,
                rimStyle: 'rpf1',
                rimColor: 0x333333,
                caliperColor: 0x0066cc,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Honda S2000 - 17x9 +45 (Volk TE37 spec)
            honda_s2000: {
                radius: 0.33,
                width: 0.225,
                rimRadius: 0.215,
                trackOffset: 0.06,
                rimStyle: 'te37',
                rimColor: 0x333333,
                caliperColor: 0xffff00,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Nissan R32 - 18x9.5 +30 (Volk TE37 spec)
            nissan_r32: {
                radius: 0.345,
                width: 0.235,
                rimRadius: 0.22,
                trackOffset: 0.055,
                rimStyle: 'te37',
                rimColor: 0x0a0a0a,
                caliperColor: 0x003366,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Toyota KE70 - 14x7 +0 (Panasonic spec)
            toyota_ke70: {
                radius: 0.29,
                width: 0.185,
                rimRadius: 0.178,
                trackOffset: 0.065,
                rimStyle: 'panasonic',
                rimColor: 0x555555,
                caliperColor: 0xff6600,
                caliperPistons: 4,
                caliperBrand: 'Wilwood',
            },
            // Audi S3 - 19x8.5 +35 (Rotiform SPEC-V spec)
            audi_s3: {
                radius: 0.35,
                width: 0.215,
                rimRadius: 0.24,
                trackOffset: 0.055,
                rimStyle: 'rotiform',
                rimColor: 0x333333,
                caliperColor: 0x3399ff,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
            // Default
            default: {
                radius: 0.35,
                width: 0.235,
                rimRadius: 0.232,
                trackOffset: 0.06,
                rimStyle: 'generic',
                rimColor: 0xd4a853,
                caliperColor: 0xff2200,
                caliperPistons: 4,
                caliperBrand: 'Brembo',
            },
        };
        return setups[carId] || setups.default;
    }

    getRimColor(carId) {
        const setup = this.getWheelSetup(carId);
        return setup.rimColor || 0xd4a853;
    }

    getCaliperSetup(carId) {
        const setup = this.getWheelSetup(carId);
        return {
            color: setup.caliperColor || 0xff2200,
            pistons: setup.caliperPistons || 4,
            brand: setup.caliperBrand || 'Brembo',
        };
    }

    // Car-specific body shape profiles for distinct silhouettes
    getCarShapeProfile(carId) {
        return getCarShapeProfile(carId);
    }

    // Car-specific detail configuration for authentic interior/exterior
    getCarDetailConfig(carId) {
        return getCarDetailConfig(carId);
    }

    applyEnvMapToMesh(mesh) {
        mesh.traverse(child => {
            if (child.isMesh && child.material && 'envMap' in child.material) {
                if (child.material.envMap !== this.envMap) {
                    child.material.envMap = this.envMap;
                    child.material.envMapIntensity = child.userData?.paint ? 0.78 : 1.05;
                    child.material.needsUpdate = true;
                }
            }
        });
    }

    createBodyGeometry(type, carId = '') {
        // Seamless continuous superellipse-lofted automotive body shell (zero BoxGeometry edge seams!)
        // Sweeps 38 longitudinal stations x 32 circumferential vertices with welded nose & tail poles.
        const dims = this.getBodyDimensions(type, carId);
        const groundY = -0.5;
        const halfW = dims.width * 0.5;
        const halfL = dims.length * 0.5;
        const frontAxleZ = dims.wheelbase * 0.5;
        const rearAxleZ = -dims.wheelbase * 0.5;

        const lenSegs = 38;
        const ringSegs = 32;
        const verts = [];
        const indices = [];

        // Car-specific shape profiles for distinct silhouettes
        const shapeProfile = this.getCarShapeProfile(carId);

        const evalRingPoint = (s, theta, endPinch = 1.0) => {
            const zBase = s * halfL;
            const c = Math.cos(theta);
            const sn = Math.sin(theta);

            // Superellipse rounded automotive cross-section (power < 1 rounds corners into smooth sheet-metal curves)
            const expX = shapeProfile.expX || 0.42;
            const expY = sn >= 0 ? shapeProfile.expYTop || 0.48 : shapeProfile.expYBottom || 0.36;
            const u = Math.sign(c) * Math.pow(Math.abs(c), expX);
            const vNorm = Math.sign(sn) * Math.pow(Math.abs(sn), expY);
            const v = (vNorm + 1.0) * 0.5;

            // Car-specific roof profile
            const roofPeak = shapeProfile.roofPeak || 0.0;
            const roofWidth = shapeProfile.roofWidth || 0.95;
            const shoulderWidth = shapeProfile.shoulderWidth || 1.05;
            const cabinTaper = shapeProfile.cabinTaper || 0.9;
            const hoodBulge = shapeProfile.hoodBulge || 0.0;
            const fenderFlare = shapeProfile.fenderFlare || 0.03;
            const greenhouseTaper = shapeProfile.greenhouseTaper || 0.85;
            const rearDeckHeight = shapeProfile.rearDeckHeight || 0.08;

            let topDeck = dims.hoodH;
            if (s > 0.28) {
                const t = (s - 0.28) / 0.72;
                // Hood bulge for power dome cars (M3, Supra)
                const bulge = hoodBulge * Math.sin(t * Math.PI) * 0.04;
                topDeck = THREE.MathUtils.lerp(
                    dims.hoodH + 0.025 + roofPeak * 0.05 + bulge,
                    dims.frontH - 0.02,
                    Math.pow(t, 1.38)
                );
            } else if (s < -0.36) {
                const t = (-0.36 - s) / 0.64;
                // Rear deck height variation
                const deckH = dims.trunkH + rearDeckHeight * 0.05;
                topDeck = THREE.MathUtils.lerp(deckH + 0.02, deckH - 0.045, t * t);
            } else {
                // Cabin roof area - apply car-specific roof peak
                const cabinT = (s + 0.36) / 0.64;
                topDeck = THREE.MathUtils.lerp(
                    dims.trunkH + 0.02,
                    dims.hoodH + 0.025 + roofPeak * 0.08,
                    cabinT
                );
            }

            let bottomY = groundY + 0.135;
            if (s < -0.7) {
                bottomY += ((-0.7 - s) / 0.3) * 0.07;
            }
            if (s > 0.8) {
                bottomY += ((s - 0.8) / 0.2) * 0.03;
            }

            // Car-specific width scaling
            let widthScale = 1.0 - 0.03 * Math.exp(-s * s * 6.0);
            if (s > 0.62) {
                const frontOverhang = shapeProfile.frontOverhang || 0.9;
                widthScale -= Math.pow((s - 0.62) / 0.38, 1.65) * 0.13 * frontOverhang;
            }
            if (s < -0.66) {
                const rearOverhang = shapeProfile.rearOverhang || 1.0;
                widthScale -= Math.pow((-0.66 - s) / 0.34, 1.65) * 0.09 * rearOverhang;
            }

            // Shoulder width - car-specific flared arches
            const dFront = (zBase - frontAxleZ) / 0.54;
            const dRear = (zBase - rearAxleZ) / 0.58;
            const archBell = Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.78);
            widthScale +=
                (Math.exp(-dFront * dFront) * 0.08 + Math.exp(-dRear * dRear) * 0.095) *
                archBell *
                shoulderWidth;

            // Fender flare enhancement at wheel arches
            const flareFront = Math.exp(-dFront * dFront) * fenderFlare * archBell;
            const flareRear = Math.exp(-dRear * dRear) * fenderFlare * archBell;
            widthScale += (flareFront + flareRear) * (v > 0.3 && v < 0.7 ? 1.0 : 0.0);

            // Shoulder taper - car-specific cabin width (greenhouse taper)
            const shoulderTaper =
                v > 0.6
                    ? 1.0 - Math.pow((v - 0.6) / 0.4, 1.45) * 0.11 * cabinTaper * greenhouseTaper
                    : v < 0.18
                      ? 0.93 + (v / 0.18) * 0.07
                      : 1.0;

            // Roof width affects upper body
            const roofTaper = v > 0.7 ? roofWidth : 1.0;
            const crown = (1.0 - u * u) * (s > 0.12 ? 0.04 : 0.025) * Math.pow(v, 1.5) * roofTaper;

            const midY = (bottomY + groundY + topDeck) * 0.5;
            const rawX = u * halfW * widthScale * shoulderTaper;
            const rawY = THREE.MathUtils.lerp(bottomY, groundY + topDeck + crown, v);
            const finalX = rawX * endPinch;
            const finalY = THREE.MathUtils.lerp(midY, rawY, endPinch);

            const bumperRound =
                (1.0 - Math.pow(Math.abs(u), 2.1)) *
                0.075 *
                Math.sign(s) *
                Math.pow(Math.abs(s), 4);
            return [finalX, finalY, zBase + bumperRound];
        };

        const stations = [{ s: -0.996, pinch: 0.58 }];
        for (let j = 0; j <= lenSegs; j++) {
            const s = -1.0 + (2.0 * j) / lenSegs;
            const edgeFade = Math.min(1, (1.0 - Math.abs(s)) * 36 + 0.86);
            stations.push({ s, pinch: Math.min(1, edgeFade) });
        }
        stations.push({ s: 0.996, pinch: 0.55 });

        const ringCount = stations.length;
        for (let j = 0; j < ringCount; j++) {
            const { s, pinch } = stations[j];
            for (let k = 0; k < ringSegs; k++) {
                const theta = (k / ringSegs) * Math.PI * 2;
                const [px, py, pz] = evalRingPoint(s, theta, pinch);
                verts.push(px, py, pz);
            }
        }

        for (let j = 0; j < ringCount - 1; j++) {
            const r0 = j * ringSegs;
            const r1 = (j + 1) * ringSegs;
            for (let k = 0; k < ringSegs; k++) {
                const kNext = (k + 1) % ringSegs;
                const v00 = r0 + k;
                const v01 = r0 + kNext;
                const v10 = r1 + k;
                const v11 = r1 + kNext;
                indices.push(v00, v01, v10, v01, v11, v10);
            }
        }

        const rearPoleIdx = verts.length / 3;
        const [, ry0] = evalRingPoint(-1.0, 0, 0.0);
        verts.push(0, ry0, -halfL - 0.02);
        for (let k = 0; k < ringSegs; k++) {
            const kNext = (k + 1) % ringSegs;
            indices.push(rearPoleIdx, kNext, k);
        }

        const frontPoleIdx = verts.length / 3;
        const [, fy0] = evalRingPoint(1.0, 0, 0.0);
        verts.push(0, fy0, halfL + 0.02);
        const lastRing = (ringCount - 1) * ringSegs;
        for (let k = 0; k < ringSegs; k++) {
            const kNext = (k + 1) % ringSegs;
            indices.push(frontPoleIdx, lastRing + k, lastRing + kNext);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    createRoofGeometry(type, carId = '') {
        // Seamless continuous superellipse-lofted fastback glasshouse (zero BoxGeometry corner creases!)
        const dims = this.getBodyDimensions(type, carId);
        const groundY = -0.5;
        const baseH = dims.hoodH + 0.005;
        const cabinH = Math.max(0.22, dims.roofH - baseH);
        const cabinLen =
            type === 'roadster'
                ? dims.length * 0.36
                : type === 'sedan'
                  ? dims.length * 0.48
                  : dims.length * 0.46;
        const shapeProfile = this.getCarShapeProfile(carId);
        const halfW = dims.width * 0.395 * (shapeProfile.greenhouseTaper || 0.85);
        const halfL = cabinLen * 0.5;

        const vSegs = 12;
        const ringSegs = 32;
        const verts = [];
        const indices = [];
        const fastback = type === 'sedan' ? 0.66 : type === 'roadster' ? 0.58 : 0.44;

        const evalCabin = (v, theta) => {
            const c = Math.cos(theta);
            const sn = Math.sin(theta);
            const u = Math.sign(c) * Math.pow(Math.abs(c), 0.48);
            const s = Math.sign(sn) * Math.pow(Math.abs(sn), 0.52);

            const xScale = THREE.MathUtils.lerp(1.0, 0.78, Math.pow(v, 1.12));
            const zScale =
                s > 0
                    ? THREE.MathUtils.lerp(1.0, 0.54, Math.pow(v, 1.05))
                    : THREE.MathUtils.lerp(1.0, fastback, Math.pow(v, 1.05));

            const px = u * halfW * xScale;
            const pz = s * halfL * zScale - 0.12;
            const domeArch = (1.0 - u * u * 0.75) * (1.0 - s * s * 0.35) * 0.048 * v;
            const py = groundY + baseH + v * cabinH + domeArch;
            return [px, py, pz];
        };

        for (let j = 0; j <= vSegs; j++) {
            const v = j / vSegs;
            for (let k = 0; k < ringSegs; k++) {
                const theta = (k / ringSegs) * Math.PI * 2;
                const [px, py, pz] = evalCabin(v, theta);
                verts.push(px, py, pz);
            }
        }

        for (let j = 0; j < vSegs; j++) {
            const r0 = j * ringSegs;
            const r1 = (j + 1) * ringSegs;
            for (let k = 0; k < ringSegs; k++) {
                const kNext = (k + 1) % ringSegs;
                indices.push(r0 + k, r1 + k, r0 + kNext, r0 + kNext, r1 + k, r1 + kNext);
            }
        }

        const topPoleIdx = verts.length / 3;
        verts.push(0, groundY + baseH + cabinH + 0.052, -0.13);
        const topRing = vSegs * ringSegs;
        for (let k = 0; k < ringSegs; k++) {
            const kNext = (k + 1) % ringSegs;
            indices.push(topPoleIdx, topRing + kNext, topRing + k);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    createRoofSkinGeometry(type, carId = '') {
        const dims = this.getBodyDimensions(type, carId);
        const groundY = -0.5;
        const baseH = dims.hoodH + 0.005;
        const cabinH = Math.max(0.22, dims.roofH - baseH);
        const cabinLen = type === 'sedan' ? dims.length * 0.48 : dims.length * 0.46;
        const halfW = dims.width * 0.305;
        const fastback = type === 'sedan' ? 0.66 : 0.44;
        const zFront = cabinLen * 0.5 * 0.53 - 0.12;
        const zRear = -cabinLen * 0.5 * fastback - 0.12;

        const nx = 12,
            nz = 12;
        const verts = [];
        const indices = [];
        for (let iz = 0; iz <= nz; iz++) {
            const tz = iz / nz;
            const s = -1 + 2 * tz;
            const pz = THREE.MathUtils.lerp(zRear, zFront, tz);
            for (let ix = 0; ix <= nx; ix++) {
                const tx = ix / nx;
                const u = -1 + 2 * tx;
                const taper = 1.0 - 0.08 * s * s;
                const px = u * halfW * taper;
                const arch = (1.0 - u * u * 0.82) * (1.0 - s * s * 0.3) * 0.048;
                const py = groundY + baseH + cabinH + arch + 0.009;
                verts.push(px, py, pz);
            }
        }
        const stride = nx + 1;
        for (let iz = 0; iz < nz; iz++) {
            for (let ix = 0; ix < nx; ix++) {
                const a = iz * stride + ix;
                const b = a + 1;
                const c = a + stride;
                const d = c + 1;
                indices.push(a, c, b, b, c, d);
            }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return geo;
    }

    createTireTexture() {
        // Create a simple tire tread texture using CanvasTexture (synchronous, no load race)
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        // Base rubber color
        ctx.fillStyle = '#080808';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // Tread pattern - randomized blocks
        for (let i = 0; i < 100; i++) {
            const x = Math.random() * 200;
            const y = Math.random() * 200;
            const w = Math.random() * 30 + 10;
            const h = Math.random() * 30 + 10;
            ctx.fillStyle = `rgba(${Math.floor(Math.random() * 50)}, ${Math.floor(Math.random() * 50)}, ${Math.floor(Math.random() * 50)}, 0.3)`;
            ctx.fillRect(x, y, w, h);
        }
        // Add some grooves
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 20; i++) {
            const x = Math.random() * 256;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 256);
            ctx.stroke();
        }
        // Use CanvasTexture directly - no async image load needed
        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;
    }

    selectCar(carId) {
        if (!this.cars[carId]) {
            return false;
        }

        Object.entries(this.carMeshes).forEach(([id, m]) => {
            if (id !== carId && m) {
                m.visible = false;
                if (this.scene) {
                    this.scene.remove(m);
                }
            }
        });

        if (this.currentCarId && this.carModelManager) {
            const prevModel = this.carModelManager.getCarModel(this.currentCarId);
            if (prevModel) {
                prevModel.visible = false;
            }
        }

        this.currentCarId = carId;
        this.currentCar = this.cars[carId];

        // Create car mesh on-demand if it doesn't exist yet (lazy loading)
        if (!this.carMeshes[carId]) {
            this.carMeshes[carId] = this.createCarMesh(this.currentCar);
            this.carMeshes[carId].visible = false;
        }

        const mesh = this.carMeshes[carId];
        mesh.visible = true;
        this.scene.add(mesh);

        if (this.carModelManager) {
            const gltfModel = this.carModelManager.getCarModel(carId);
            if (gltfModel) {
                gltfModel.visible = true;
            } else {
                this.carModelManager.loadCarModel(carId).then(model => {
                    if (model && this.currentCarId === carId) {
                        model.visible = true;
                    }
                });
            }
        }

        if (this.physics) {
            this.physics.createVehicle(this.currentCar.specs);
        }

        this.updateCarSelectorUI();
        return true;
    }

    getCurrentCar() {
        return this.currentCar;
    }

    getCurrentCarId() {
        return this.currentCarId;
    }

    getCarMesh() {
        return this.carMeshes[this.currentCarId];
    }

    updateCarMeshTransform(position, quaternion) {
        const mesh = this.carMeshes[this.currentCarId];
        if (!mesh) {
            return;
        }

        mesh.position.copy(position);
        mesh.quaternion.copy(quaternion);

        const vehicle = this.physics?.getVehicle();
        if (vehicle) {
            const ud = mesh._carParts || mesh.userData || {};
            const wheels = ud.wheels || [];
            const wheelKeys = ['fl', 'fr', 'rl', 'rr'];

            wheelKeys.forEach((key, i) => {
                const wheelPivot = wheels[i];
                const wState = vehicle.wheels?.[key];
                if (wheelPivot && wState) {
                    const wp = wheelPivot._wheelParts || wheelPivot.userData || {};
                    // Steer around vertical Y axis (-steering turns front wheels RIGHT toward -X!)
                    wheelPivot.rotation.y = i < 2 ? -(wState.steering || 0) : 0;
                    const spinTarget = wp.spinGroup || wheelPivot;
                    spinTarget.rotation.x = wState.rotation || 0;

                    // Update brake rotor thermal glow - dynamic color based on temperature
                    const glow = wp.glow;
                    if (glow && glow.material) {
                        const brakeTemp = vehicle.brakeTemp ? vehicle.brakeTemp[i] : 40;
                        const glowIntensity = Math.min(1.0, Math.max(0, (brakeTemp - 180) / 480));
                        glow.material.opacity = glowIntensity * 0.85;

                        // Dynamic color based on temperature
                        if (brakeTemp > 600) {
                            glow.material.color.setHex(0xffffff); // White hot
                        } else if (brakeTemp > 500) {
                            glow.material.color.setHex(0xffdd00); // Yellow
                        } else if (brakeTemp > 400) {
                            glow.material.color.setHex(0xff8800); // Orange
                        } else if (brakeTemp > 300) {
                            glow.material.color.setHex(0xff4400); // Red
                        } else {
                            glow.material.color.setHex(0xff4400); // Default red
                        }
                    }

                    // Update caliper temperature glow (subtle)
                    const caliperGroup = wp.caliperGroup;
                    if (caliperGroup) {
                        const brakeTemp = vehicle.brakeTemp ? vehicle.brakeTemp[i] : 40;
                        if (brakeTemp > 200) {
                            const caliperGlowIntensity = Math.min(0.3, (brakeTemp - 200) / 800);
                            caliperGroup.traverse(child => {
                                if (
                                    child.isMesh &&
                                    child.material &&
                                    child.material.metalness > 0.5
                                ) {
                                    child.material.emissiveIntensity = caliperGlowIntensity;
                                    child.material.emissive.setHex(0xff4400);
                                }
                            });
                        }
                    }

                    // Update tire visuals based on physics state
                    const tireMesh =
                        wp.tire ||
                        wp.spinGroup?.children?.find(
                            c => c.geometry && c.geometry.type === 'LatheGeometry'
                        );
                    if (tireMesh && tireMesh.material) {
                        const tire = vehicle.wheels[key];
                        const wear = tire?.wear ?? 0;
                        const temperature = tire?.temperature ?? 80;
                        const gripLevel = tire?.slipRatio
                            ? Math.max(0, 1 - Math.abs(tire.slipRatio) * 2)
                            : 1;
                        carVisuals.updateTireMaterial(
                            tireMesh.material,
                            wear,
                            temperature,
                            gripLevel
                        );
                    }

                    // Dynamic tire deformation visualization - REAL MESH DEFORMATION
                    if (tireMesh && wState) {
                        const tire = vehicle.wheels[key];
                        if (tire) {
                            // Get tire model for detailed contact patch data
                            const tireModel = vehicle.tireModels?.[key];

                            // Sidewall bulge based on lateral load and slip
                            const latLoad = Math.abs(tire.slipAngle) * (tire.load || 1000) * 0.001;
                            const targetBulge = THREE.MathUtils.clamp(latLoad * 0.02, 0, 0.04);
                            tireMesh.scale.y = THREE.MathUtils.lerp(
                                tireMesh.scale.y,
                                1.0 - targetBulge,
                                0.15
                            );

                            // Contact patch flattening (scale Z slightly)
                            const longLoad = Math.abs(tire.slipRatio) * (tire.load || 1000) * 0.001;
                            const targetFlatten = THREE.MathUtils.clamp(longLoad * 0.015, 0, 0.03);
                            tireMesh.scale.z = THREE.MathUtils.lerp(
                                tireMesh.scale.z,
                                1.0 - targetFlatten,
                                0.1
                            );

                            // Tire rotation skew for slip angle visualization
                            if (i < 2) {
                                // Front wheels
                                tireMesh.rotation.z = THREE.MathUtils.lerp(
                                    tireMesh.rotation.z || 0,
                                    tire.slipAngle * 0.3,
                                    0.2
                                );
                            }

                            // REAL MESH DEFORMATION using contact patch pressure data
                            if (tireModel && tireModel.contactPressure && tireMesh.geometry) {
                                this.deformTireMesh(tireMesh, tireModel, tire);
                            }

                            // Flat spot vibration
                            if (tire.hasFlatSpot && tire.flatSpotDepth > 0.1) {
                                const vibeAmp = tire.flatSpotDepth * 0.005;
                                tireMesh.position.y = THREE.MathUtils.lerp(
                                    tireMesh.position.y,
                                    vibeAmp * Math.sin(performance.now() * 0.001 * 50),
                                    0.3
                                );
                            }

                            // Temperature-based color update (handled by material)
                            // Graining/blistering visual indicators
                            if (tire.grainingLevel > 0.3) {
                                tireMesh.material.emissiveIntensity = THREE.MathUtils.lerp(
                                    tireMesh.material.emissiveIntensity || 0,
                                    tire.grainingLevel * 0.1,
                                    0.1
                                );
                                tireMesh.material.emissive.setHex(0xff8800);
                            } else if (tire.blisteringLevel > 0.3) {
                                tireMesh.material.emissiveIntensity = THREE.MathUtils.lerp(
                                    tireMesh.material.emissiveIntensity || 0,
                                    tire.blisteringLevel * 0.15,
                                    0.1
                                );
                                tireMesh.material.emissive.setHex(0xff4400);
                            }
                        }
                    }
                }
            });

            // Dynamic chassis body roll (into lateral G-force) & pitch (accel squat / brake dive)
            if (ud.chassisGroup) {
                const driftRad = THREE.MathUtils.degToRad(vehicle.getDriftAngle?.() || 0);
                const speedNorm = Math.min(1, (vehicle.getSpeedKmh?.() || 0) / 90);
                const targetRoll = THREE.MathUtils.clamp(
                    -driftRad * 0.095 * speedNorm - (vehicle.steeringAngle || 0) * 0.04 * speedNorm,
                    -0.068,
                    0.068
                );
                const targetPitch = THREE.MathUtils.clamp(
                    (vehicle.brake || 0) * 0.032 - (vehicle.throttle || 0) * 0.024,
                    -0.038,
                    0.042
                );

                ud.rollAngle = THREE.MathUtils.lerp(ud.rollAngle || 0, targetRoll, 0.16);
                ud.pitchAngle = THREE.MathUtils.lerp(ud.pitchAngle || 0, targetPitch, 0.16);
                ud.chassisGroup.rotation.z = ud.rollAngle;
                ud.chassisGroup.rotation.x = ud.pitchAngle;
            }

            // Animate driver hands, head, and steering wheel for cockpit view
            const steeringAngle = vehicle.steeringAngle || 0;
            const speedKmh = vehicle.getSpeedKmh?.() || 0;
            const driftAngle = vehicle.getDriftAngle?.() || 0;
            const lateralG = vehicle.forces
                ? Math.abs(vehicle.forces.x) / (vehicle.mass * 9.81)
                : 0;
            const groundY = ud.groundY || -0.5;
            const dims = ud.dims || { hoodH: 0.7, roofH: 1.2 };

            // Steering wheel rotation
            const steeringWheel = ud.chassisGroup?.getObjectByName('steeringWheel');
            const steeringHub = ud.chassisGroup?.getObjectByName('steeringHub');
            const leftHand = ud.chassisGroup?.getObjectByName('leftHand');
            const rightHand = ud.chassisGroup?.getObjectByName('rightHand');
            const driverHead = ud.chassisGroup?.getObjectByName('driverHead');
            const shiftKnob = ud.chassisGroup?.getObjectByName('shiftKnob');

            if (steeringWheel) {
                steeringWheel.rotation.z = -steeringAngle * 1.2; // 1.2x for quick rack
                if (steeringHub) {
                    steeringHub.rotation.z = -steeringAngle * 1.2;
                }

                // Steering wheel spokes
                for (let i = 0; i < 3; i++) {
                    const spoke = ud.chassisGroup?.getObjectByName(`steeringSpoke_${i}`);
                    if (spoke) {
                        spoke.rotation.z = (i / 3) * Math.PI * 2 - steeringAngle * 1.2;
                    }
                }
            }

            // Driver hands follow steering wheel
            const handRadius = 0.14;
            if (leftHand) {
                const handAngle = -steeringAngle * 1.2;
                leftHand.position.x = -0.36 + Math.sin(handAngle) * handRadius;
                leftHand.position.z = -0.05 + Math.cos(handAngle) * handRadius;
                leftHand.rotation.z = handAngle + Math.PI / 2;
            }
            if (rightHand) {
                const handAngle = -steeringAngle * 1.2 + Math.PI;
                rightHand.position.x = -0.36 + Math.sin(handAngle) * handRadius;
                rightHand.position.z = -0.05 + Math.cos(handAngle) * handRadius;
                rightHand.rotation.z = handAngle - Math.PI / 2;
            }

            // Driver head movement - looks into corners, leans with G-forces
            if (driverHead) {
                const lookAhead = THREE.MathUtils.clamp(steeringAngle * 0.3, -0.15, 0.15);
                const lean = THREE.MathUtils.clamp(lateralG * 0.1, -0.08, 0.08);
                const driftLean = THREE.MathUtils.clamp(driftAngle * 0.05, -0.06, 0.06);

                driverHead.position.x = -0.36 + lookAhead + lean + driftLean;
                driverHead.position.y = groundY + dims.hoodH + 0.45 + Math.abs(lean) * 0.5;
                driverHead.rotation.z = lean * 0.5;
                driverHead.rotation.y = lookAhead * 0.5;
            }

            // Shift knob animation
            if (shiftKnob && vehicle.gear !== undefined) {
                const gear = vehicle.gear;
                const gearPositions = {
                    1: { x: -0.12, z: -0.3 },
                    2: { x: -0.12, z: -0.22 },
                    3: { x: -0.04, z: -0.22 },
                    4: { x: -0.04, z: -0.14 },
                    5: { x: 0.04, z: -0.14 },
                    6: { x: 0.04, z: -0.06 },
                };
                const targetPos = gearPositions[gear] || gearPositions[1];
                shiftKnob.position.x = THREE.MathUtils.lerp(shiftKnob.position.x, targetPos.x, 0.3);
                shiftKnob.position.z = THREE.MathUtils.lerp(shiftKnob.position.z, targetPos.z, 0.3);

                // Shift boot stretches with knob
                const shiftBoot = ud.chassisGroup?.getObjectByName('shiftBoot');
                if (shiftBoot) {
                    shiftBoot.position.x = shiftKnob.position.x;
                    shiftBoot.position.z = shiftKnob.position.z;
                    shiftBoot.scale.y = 1.0 + Math.abs(shiftKnob.position.z + 0.14) * 0.5;
                }
            }

            // Pedal animation (throttle, brake, clutch)
            const throttle = vehicle.throttle || 0;
            const brake = vehicle.brake || 0;
            const clutch = vehicle.clutch || 0; // 0 = engaged, 1 = disengaged
            const pedalThrottle = ud.chassisGroup?.getObjectByName('pedal_throttle');
            const pedalBrake = ud.chassisGroup?.getObjectByName('pedal_brake');
            const pedalClutch = ud.chassisGroup?.getObjectByName('pedal_clutch');

            if (pedalThrottle) {
                pedalThrottle.rotation.x = THREE.MathUtils.lerp(
                    pedalThrottle.rotation.x,
                    -0.15 - throttle * 0.5,
                    0.2
                );
            }
            if (pedalBrake) {
                pedalBrake.rotation.x = THREE.MathUtils.lerp(
                    pedalBrake.rotation.x,
                    -0.15 - brake * 0.6,
                    0.2
                );
            }
            if (pedalClutch) {
                pedalClutch.rotation.x = THREE.MathUtils.lerp(
                    pedalClutch.rotation.x,
                    -0.15 - clutch * 0.6,
                    0.2
                );
            }

            // Handbrake lever animation
            const hbLever = ud.chassisGroup?.getObjectByName('handbrakeLever');
            const hbButton = ud.chassisGroup?.getObjectByName('handbrakeButton');
            const handbrake = vehicle.handbrake || 0;
            if (hbLever) {
                const baseRot = hbLever.userData?.baseRotation || 0;
                const maxRot = hbLever.userData?.maxRotation || -0.8;
                const targetRot = baseRot + maxRot * handbrake;
                hbLever.rotation.x = THREE.MathUtils.lerp(hbLever.rotation.x, targetRot, 0.2);
            }
            if (hbButton) {
                hbButton.material.emissiveIntensity = handbrake > 0.5 ? 1.0 : 0.5;
            }

            // Dynamic brake light flare under braking or handbrake initiation
            if (ud.taillightMat) {
                const isBraking = (vehicle.brake || 0) > 0.15 || vehicle.handbrake;
                ud.taillightMat.emissiveIntensity = isBraking ? 4.2 : 1.35;
                ud.taillightMat.color.setHex(isBraking ? 0xff333b : 0xd90416);
            }

            // Anti-lag / high-RPM gearshift & lift-off backfire exhaust flames!
            if (ud.flameOuterMat && ud.flameCoreMat) {
                const rpm = vehicle.getRPM?.() || 800;
                const redline = vehicle.redline || 7200;
                const gear = vehicle.getGear?.() || 1;
                const gearChanged =
                    ud.lastGear !== undefined && gear !== ud.lastGear && rpm > redline * 0.55;
                ud.lastGear = gear;

                const revLimiterPop = rpm > redline * 0.91 && (vehicle.throttle || 0) > 0.6;
                const liftOffPop =
                    rpm > redline * 0.68 &&
                    (vehicle.throttle || 0) < 0.18 &&
                    (ud.prevThrottle || 0) > 0.6;
                ud.prevThrottle = vehicle.throttle || 0;

                const isOverboost =
                    (vehicle.wastegateDuty || 0) > 0.25 && (vehicle.throttle || 0) > 0.5;
                if (gearChanged || liftOffPop) {
                    ud.backfireTimer = 0.16;
                } else if (isOverboost) {
                    ud.backfireTimer = 0.08;
                } else if (revLimiterPop && Math.random() < 0.38) {
                    ud.backfireTimer = 0.08;
                }

                if ((ud.backfireTimer || 0) > 0) {
                    ud.backfireTimer -= 1 / 60;
                    const flicker = 0.7 + Math.random() * 0.3;
                    ud.flameOuterMat.color.setHex(isOverboost ? 0x3b82f6 : 0xff6a00);
                    ud.flameCoreMat.color.setHex(isOverboost ? 0xe0f2fe : 0x66ccff);
                    ud.flameOuterMat.opacity = 0.9 * flicker;
                    ud.flameCoreMat.opacity = 0.96 * flicker;
                    (ud.exhaustFlames || []).forEach(f => {
                        const s = (isOverboost ? 1.25 : 0.85) + Math.random() * 0.55;
                        f.outer.scale.set(1, s, 1);
                        f.core.scale.set(1, s * 0.92, 1);
                    });
                } else {
                    ud.flameOuterMat.opacity = 0;
                    ud.flameCoreMat.opacity = 0;
                }
            }

            // Exhaust heat shimmer (always visible at high temps)
            if (ud.exhaustFlames) {
                const rpm = vehicle.getRPM?.() || 800;
                const throttle = vehicle.throttle || 0;
                const heatLevel = THREE.MathUtils.clamp((rpm / 8000) * throttle * 2, 0, 1);
                if (heatLevel > 0.3 && ud.exhaustHeatMat) {
                    ud.exhaustHeatMat.opacity = heatLevel * 0.15;
                }
            }

            // Dynamic spoiler/active aero (for cars with active aero)
            const hasActiveAero = ['nissan_gt_r', 'bmw_m3', 'toyota_supra'].includes(
                this.currentCarId
            );
            if (hasActiveAero && ud.rearSpoiler) {
                const speedKmh = vehicle.getSpeedKmh?.() || 0;
                const driftAngle = Math.abs(vehicle.getDriftAngle?.() || 0);
                const aeroAngle = THREE.MathUtils.lerp(
                    0,
                    Math.PI / 4,
                    THREE.MathUtils.clamp(speedKmh / 250, 0, 1)
                );
                const driftAeroBoost = THREE.MathUtils.clamp(driftAngle / 0.7, 0, 1) * 0.3;
                ud.rearSpoiler.rotation.x = THREE.MathUtils.lerp(
                    ud.rearSpoiler.rotation.x,
                    -aeroAngle - driftAeroBoost,
                    0.1
                );
            }

            // Turbo flutter visualization (wastegate)
            if (ud.wastegateActuator && vehicle.wastegateDuty) {
                const duty = vehicle.wastegateDuty || 0;
                ud.wastegateActuator.position.x = THREE.MathUtils.lerp(
                    ud.wastegateActuator.position.x,
                    duty * 0.02,
                    0.15
                );
            }

            // Fuel flap animation (opens during pit stops)
            if (ud.fuelFlap && vehicle.pitStopActive) {
                ud.fuelFlap.rotation.y = THREE.MathUtils.lerp(
                    ud.fuelFlap.rotation.y,
                    Math.PI / 2,
                    0.1
                );
            } else if (ud.fuelFlap) {
                ud.fuelFlap.rotation.y = THREE.MathUtils.lerp(ud.fuelFlap.rotation.y, 0, 0.1);
            }

            // Antenna physics (whip antenna bends with speed/G-force)
            if (ud.antenna) {
                const speedKmh = vehicle.getSpeedKmh?.() || 0;
                const latG = lateralG;
                const bend = THREE.MathUtils.clamp(speedKmh / 300 + latG * 0.5, 0, 1);
                ud.antenna.rotation.x = THREE.MathUtils.lerp(
                    ud.antenna.rotation.x,
                    -bend * 0.5,
                    0.1
                );
                ud.antenna.rotation.z = THREE.MathUtils.lerp(
                    ud.antenna.rotation.z,
                    latG * 0.3,
                    0.1
                );
            }
        }
    }

    // Real-time tire mesh deformation using contact patch pressure data
    deformTireMesh(tireMesh, tireModel, tire) {
        if (!tireMesh.geometry || !tireMesh.geometry.attributes.position) {
            return;
        }

        const positions = tireMesh.geometry.attributes.position.array;
        const vertexCount = positions.length / 3;

        // Tire parameters
        const tireRadius = tireModel.config?.radius || 0.35;
        const tireWidth = tireModel.config?.width || 0.27;
        const contactLength = tireModel.state?.contactPatchLength || 0.18;
        const contactWidth = tireModel.state?.contactPatchWidth || 0.22;
        const contactPressure = tireModel.state?.contactPressure;

        if (!contactPressure) {
            return;
        }

        // Deform vertices in contact patch area
        for (let i = 0; i < vertexCount; i++) {
            const x = positions[i * 3];
            const y = positions[i * 3 + 1];
            const z = positions[i * 3 + 2];

            // Check if vertex is in contact patch region (bottom of tire, near center laterally)
            const distFromCenter = Math.sqrt(x * x + z * z);
            const isBottom = y < -tireRadius * 0.6;
            const isInContactWidth = Math.abs(x) < contactWidth * 0.5;
            const isInContactLength = z > -contactLength * 0.5 && z < contactLength * 0.5;

            if (isBottom && isInContactWidth && isInContactLength) {
                // Calculate contact patch coordinates
                const xi = THREE.MathUtils.clamp(z / (contactLength * 0.5), -1, 1);
                const yj = THREE.MathUtils.clamp(x / (contactWidth * 0.5), -1, 1);

                const res = contactPressure.length;
                const patchI = Math.floor(
                    THREE.MathUtils.clamp((xi + 1) * 0.5 * (res - 1), 0, res - 1)
                );
                const patchJ = Math.floor(
                    THREE.MathUtils.clamp((yj + 1) * 0.5 * (res - 1), 0, res - 1)
                );

                const cell = contactPressure[patchI]?.[patchJ];
                if (cell && cell.pressure > 0) {
                    // Depress vertex based on pressure
                    const maxDepression = tireRadius * 0.12; // Max 12% of radius
                    const depression = THREE.MathUtils.clamp(
                        (cell.pressure / 200000) * maxDepression,
                        0,
                        maxDepression
                    );

                    // Apply depression along Y axis (downward)
                    positions[i * 3 + 1] = y - depression;

                    // Also add slight lateral displacement for slip
                    if (tire.slipAngle !== 0 && Math.abs(tire.slipAngle) > 0.1) {
                        const lateralDisp = THREE.MathUtils.clamp(
                            tire.slipAngle * 0.02,
                            -0.01,
                            0.01
                        );
                        positions[i * 3] = x + lateralDisp;
                    }
                }
            }
        }

        tireMesh.geometry.attributes.position.needsUpdate = true;
        tireMesh.geometry.computeVertexNormals();
    }

    updateCarSelectorUI() {
        const container = document.getElementById('car-selector');
        if (!container) {
            return;
        }

        container.innerHTML = '';

        Object.entries(this.cars).forEach(([id, car]) => {
            const btn = document.createElement('button');
            btn.className = 'car-btn' + (id === this.currentCarId ? ' active' : '');
            btn.style.background = `linear-gradient(135deg, ${new THREE.Color(car.color).getHexString()} 0%, ${new THREE.Color(car.secondaryColor).getHexString()} 100%)`;
            btn.style.color = '#fff';
            btn.style.border = '2px solid rgba(255,255,255,0.3)';
            btn.style.borderRadius = '8px';
            btn.style.padding = '12px';
            btn.style.margin = '4px';
            btn.style.cursor = 'pointer';
            btn.style.fontWeight = '600';
            btn.style.textShadow = '0 0 10px rgba(0,0,0,0.8)';
            btn.textContent = car.name;
            btn.addEventListener('click', () => {
                window.driftGame.changeCar(id);
            });
            container.appendChild(btn);
        });
    }

    resetCurrentCar() {
        const vehicle = this.physics?.getVehicle();
        if (vehicle) {
            vehicle.reset();
        }

        const mesh = this.carMeshes[this.currentCarId];
        if (mesh) {
            mesh.position.set(0, 1, 0);
            mesh.quaternion.identity();
        }
    }

    getAllCars() {
        return this.cars;
    }

    getCar(id) {
        return this.cars[id] || null;
    }
}
