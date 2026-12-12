// Car Manager - Hyper-Realistic Car Visuals with PBR, Reflections, and Dynamic Effects
import * as THREE from 'three';
import { ModelLoader, CarModelManager } from '../core/ModelLoader.js';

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
        Object.values(this.carMeshes).forEach(mesh => {
            this.applyEnvMapToMesh(mesh);
        });
    }

    defineCars() {
        this.cars = {
            charger: {
                id: 'charger', name: '1969 Dodge Charger R/T',
                category: 'Muscle Car', drivetrain: 'RWD',
                specs: { mass: 1760, power: 375, torque: 480, maxPowerRPM: 6000, maxTorqueRPM: 4500, redline: 6500, dragCoefficient: 0.32, downforceCoefficient: 0.08, frontalArea: 2.3, tireGrip: 1.15, tireStiffness: 28, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 0.92, torsionalRigidity: 19500 },
                color: 0x000000, secondaryColor: 0x660000, wheelColor: 0x222222, brakeColor: 0xff0000,
                bodyType: 'muscle',
                paint: { metallic: 0.92, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.08 },
                description: 'Iconic American muscle. Big V8, rear-wheel drive, and a legendary drift silhouette.',
                engineSound: { type: 'v8', cylinders: 8, idleRpm: 650, redline: 6500, character: 'deep_rumble', exhaustNote: 'loud', turboWhistle: false, gearWhine: 0.15 }
            },
            nissan_370z: {
                id: 'nissan_370z', name: 'Nissan 370Z Nismo',
                category: 'Sports Coupe', drivetrain: 'RWD',
                specs: { mass: 1520, power: 257, torque: 374, maxPowerRPM: 7000, maxTorqueRPM: 5200, redline: 7500, dragCoefficient: 0.30, downforceCoefficient: 0.15, frontalArea: 2.1, tireGrip: 1.2, tireStiffness: 26, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 0.95, torsionalRigidity: 17000 },
                color: 0xff6600, secondaryColor: 0x000000, wheelColor: 0x222222, brakeColor: 0xff6600,
                bodyType: 'coupe',
                paint: { metallic: 0.88, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.14 },
                description: 'Classic Z-car. High-revving NA V6, legendary drift pedigree.',
                engineSound: { type: 'v6', cylinders: 6, idleRpm: 750, redline: 7500, character: 'raspy', exhaustNote: 'sport', turboWhistle: false, gearWhine: 0.1 }
            },
            toyota_gr86: {
                id: 'toyota_gr86', name: 'Toyota GR86',
                category: 'Sports Coupe', drivetrain: 'RWD',
                specs: { mass: 1270, power: 171, torque: 250, maxPowerRPM: 7000, maxTorqueRPM: 3700, redline: 7500, dragCoefficient: 0.29, downforceCoefficient: 0.10, frontalArea: 2.0, tireGrip: 1.15, tireStiffness: 24, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 0.96, torsionalRigidity: 15000 },
                color: 0xff3366, secondaryColor: 0x111111, wheelColor: 0x333333, brakeColor: 0xff3366,
                bodyType: 'coupe',
                paint: { metallic: 0.85, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.16 },
                description: 'Lightweight, balanced, affordable. The modern drift king.',
                engineSound: { type: 'boxer4', cylinders: 4, idleRpm: 800, redline: 7500, character: 'boxer_rumble', exhaustNote: 'sport', turboWhistle: false, gearWhine: 0.08 }
            },
            mazda_mx5: {
                id: 'mazda_mx5', name: 'Mazda MX-5 Miata ND2',
                category: 'Roadster', drivetrain: 'RWD',
                specs: { mass: 1060, power: 135, torque: 205, maxPowerRPM: 7000, maxTorqueRPM: 4000, redline: 7500, dragCoefficient: 0.32, downforceCoefficient: 0.05, frontalArea: 1.9, tireGrip: 1.1, tireStiffness: 22, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 0.98, torsionalRigidity: 12000 },
                color: 0xcc0000, secondaryColor: 0x000000, wheelColor: 0x444444, brakeColor: 0xcc0000,
                bodyType: 'roadster',
                paint: { metallic: 0.87, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.13 },
                description: 'Ultra-light, perfect balance. Momentum drifting at its finest.',
                engineSound: { type: 'inline4', cylinders: 4, idleRpm: 800, redline: 7500, character: 'high_revving', exhaustNote: 'crisp', turboWhistle: false, gearWhine: 0.05 }
            },
            nissan_gt_r: {
                id: 'nissan_gt_r', name: 'Nissan GT-R R35',
                category: 'Supercar', drivetrain: 'AWD',
                specs: { mass: 1745, power: 419, torque: 633, maxPowerRPM: 6400, maxTorqueRPM: 3200, redline: 7000, dragCoefficient: 0.26, downforceCoefficient: 0.28, frontalArea: 2.0, tireGrip: 1.45, tireStiffness: 32, diffType: 'awd', hasTurbo: true, maxBoost: 1.4, chassisFlex: 0.95, torsionalRigidity: 28000 },
                color: 0xb70000, secondaryColor: 0x1a1a1a, wheelColor: 0x0a0a0a, brakeColor: 0xb70000,
                bodyType: 'coupe',
                paint: { metallic: 0.96, roughness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.06 },
                description: 'Godzilla. AWD launch control, telemetry-driven precision, ultimate grip.',
                engineSound: { type: 'v6_turbo', cylinders: 6, idleRpm: 700, redline: 7000, character: 'mechanical_growl', exhaustNote: 'aggressive', turboWhistle: true, gearWhine: 0.25 }
            },
            toyota_supra: {
                id: 'toyota_supra', name: 'Toyota Supra Mk4',
                category: 'JDM Icon', drivetrain: 'RWD',
                specs: { mass: 1470, power: 235, torque: 427, maxPowerRPM: 5600, maxTorqueRPM: 4000, redline: 7000, dragCoefficient: 0.31, downforceCoefficient: 0.18, frontalArea: 2.0, tireGrip: 1.25, tireStiffness: 28, diffType: 'lsd', hasTurbo: true, maxBoost: 1.0, chassisFlex: 0.9, torsionalRigidity: 20000 },
                color: 0xffcc00, secondaryColor: 0x111111, wheelColor: 0x222222, brakeColor: 0xffcc00,
                bodyType: 'coupe',
                paint: { metallic: 0.9, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.11 },
                description: 'Legendary 2JZ inline-6. Tuner favorite with endless aftermarket potential.',
                engineSound: { type: 'inline6_turbo', cylinders: 6, idleRpm: 750, redline: 7000, character: 'smooth_growl', exhaustNote: 'legendary', turboWhistle: true, gearWhine: 0.15 }
            },
            mazda_rx7: {
                id: 'mazda_rx7', name: 'Mazda RX-7 FD',
                category: 'JDM Icon', drivetrain: 'RWD',
                specs: { mass: 1280, power: 182, torque: 213, maxPowerRPM: 6500, maxTorqueRPM: 5000, redline: 8000, dragCoefficient: 0.30, downforceCoefficient: 0.15, frontalArea: 1.8, tireGrip: 1.2, tireStiffness: 26, diffType: 'lsd', hasTurbo: true, maxBoost: 0.8, chassisFlex: 0.92, torsionalRigidity: 16000 },
                color: 0xff0000, secondaryColor: 0x000000, wheelColor: 0x444444, brakeColor: 0xff0000,
                bodyType: 'coupe',
                paint: { metallic: 0.87, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.13 },
                description: 'Rotary engine wail. Lightweight, balanced, perfect drift machine.',
                engineSound: { type: 'rotary', cylinders: 2, idleRpm: 900, redline: 8000, character: 'rotary_scream', exhaustNote: 'unique', turboWhistle: true, gearWhine: 0.1 }
            },
            toyota_ae86: {
                id: 'toyota_ae86', name: 'Toyota AE86 Sprinter Trueno',
                category: 'JDM Icon', drivetrain: 'RWD',
                specs: { mass: 940, power: 128, torque: 152, maxPowerRPM: 6600, maxTorqueRPM: 5200, redline: 7800, dragCoefficient: 0.36, downforceCoefficient: 0.02, frontalArea: 1.8, tireGrip: 1.0, tireStiffness: 18, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 1.0, torsionalRigidity: 9000 },
                color: 0xf5f5f0, secondaryColor: 0x111111, wheelColor: 0x555555, brakeColor: 0xf5f5f0,
                bodyType: 'coupe',
                paint: { metallic: 0.82, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.18 },
                description: 'The tofu-delivery legend. Featherweight, low-grip, pure momentum drifting. Tsuchiya-approved.',
                engineSound: { type: 'inline4', cylinders: 4, idleRpm: 850, redline: 7800, character: 'high_revving', exhaustNote: 'crisp', turboWhistle: false, gearWhine: 0.05 }
            },
            nissan_silvia: {
                id: 'nissan_silvia', name: 'Nissan Silvia S15 Spec-R',
                category: 'JDM Icon', drivetrain: 'RWD',
                specs: { mass: 1200, power: 247, torque: 275, maxPowerRPM: 6400, maxTorqueRPM: 4800, redline: 7500, dragCoefficient: 0.32, downforceCoefficient: 0.08, frontalArea: 1.9, tireGrip: 1.18, tireStiffness: 25, diffType: 'lsd', hasTurbo: true, maxBoost: 0.9, chassisFlex: 0.94, torsionalRigidity: 14500 },
                color: 0x2244cc, secondaryColor: 0x0a0a0a, wheelColor: 0x333333, brakeColor: 0x2244cc,
                bodyType: 'coupe',
                paint: { metallic: 0.89, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.13 },
                description: 'The drift silhouette. SR20DET turbo, short wheelbase, instant angle. Pro drift staple.',
                engineSound: { type: 'inline4_turbo', cylinders: 4, idleRpm: 800, redline: 7500, character: 'turbo_whistle', exhaustNote: 'aggressive', turboWhistle: true, gearWhine: 0.12 }
            },
            bmw_m3: {
                id: 'bmw_m3', name: 'BMW M3 E92',
                category: 'German Tuner', drivetrain: 'RWD',
                specs: { mass: 1480, power: 414, torque: 440, maxPowerRPM: 8300, maxTorqueRPM: 3700, redline: 8200, dragCoefficient: 0.28, downforceCoefficient: 0.12, frontalArea: 2.1, tireGrip: 1.22, tireStiffness: 27, diffType: 'lsd', hasTurbo: true, maxBoost: 0.7, chassisFlex: 0.97, torsionalRigidity: 25000 },
                color: 0x0066cc, secondaryColor: 0x1a1a1a, wheelColor: 0x444444, brakeColor: 0x0066cc,
                bodyType: 'coupe',
                paint: { metallic: 0.93, roughness: 0.11, clearcoat: 1.0, clearcoatRoughness: 0.09 },
                description: 'German perfection. High-revving NA inline-6, precise steering, track-capable suspension. Timeless M aesthetic.',
                engineSound: { type: 'v8', cylinders: 8, idleRpm: 700, redline: 8200, character: 'high_rev_v8', exhaustNote: 'race', turboWhistle: false, gearWhine: 0.2 }
            },
            audi_s3: {
                id: 'audi_s3', name: 'Audi S3 Sportback',
                category: 'German Tuner', drivetrain: 'RWD',
                specs: { mass: 1460, power: 300, torque: 380, maxPowerRPM: 5200, maxTorqueRPM: 4000, redline: 6800, dragCoefficient: 0.29, downforceCoefficient: 0.10, frontalArea: 2.05, tireGrip: 1.18, tireStiffness: 26, diffType: 'lsd', hasTurbo: true, maxBoost: 0.8, chassisFlex: 0.96, torsionalRigidity: 18500 },
                color: 0x3399ff, secondaryColor: 0x1a1a1a, wheelColor: 0x333333, brakeColor: 0x3399ff,
                bodyType: 'coupe',
                paint: { metallic: 0.91, roughness: 0.13, clearcoat: 1.0, clearcoatRoughness: 0.1 },
                description: 'German tuner profile. Turbo inline-5, precise handling, rally-inspired AWD heritage that shines on Tarmac.',
                engineSound: { type: 'inline5_turbo', cylinders: 5, idleRpm: 750, redline: 6800, character: 'five_cylinder_growl', exhaustNote: 'rally', turboWhistle: true, gearWhine: 0.15 }
            },
            nissan_180sx: {
                id: 'nissan_180sx', name: 'Nissan 180SX Type X',
                category: 'JDM Icon', drivetrain: 'RWD',
                specs: { mass: 1150, power: 202, torque: 275, maxPowerRPM: 6400, maxTorqueRPM: 4800, redline: 7200, dragCoefficient: 0.33, downforceCoefficient: 0.08, frontalArea: 1.9, tireGrip: 1.15, tireStiffness: 24, diffType: 'lsd', hasTurbo: true, maxBoost: 0.9, chassisFlex: 0.93, torsionalRigidity: 13500 },
                color: 0x66aaff, secondaryColor: 0x111111, wheelColor: 0x333333, brakeColor: 0x66aaff,
                bodyType: 'coupe',
                paint: { metallic: 0.88, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.14 },
                description: 'S13 hatchback sibling to the Silvia. CA18DET/SR20DET turbo, pop-up headlights, drift culture icon.',
                engineSound: { type: 'inline4_turbo', cylinders: 4, idleRpm: 850, redline: 7200, character: 'turbo_whistle', exhaustNote: 'aggressive', turboWhistle: true, gearWhine: 0.12 }
            },
            bmw_e30: {
                id: 'bmw_e30', name: 'BMW M3 E30',
                category: 'German Tuner', drivetrain: 'RWD',
                specs: { mass: 1200, power: 192, torque: 240, maxPowerRPM: 6750, maxTorqueRPM: 4750, redline: 7200, dragCoefficient: 0.34, downforceCoefficient: 0.05, frontalArea: 1.95, tireGrip: 1.15, tireStiffness: 23, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 0.98, torsionalRigidity: 14000 },
                color: 0x990000, secondaryColor: 0x000000, wheelColor: 0x444444, brakeColor: 0x990000,
                bodyType: 'sedan',
                paint: { metallic: 0.85, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.16 },
                description: 'The original M3. S14 inline-4, boxy perfection, touring car legend. Raw analog driving.',
                engineSound: { type: 'inline4', cylinders: 4, idleRpm: 850, redline: 7200, character: 'motorsport', exhaustNote: 'race', turboWhistle: false, gearWhine: 0.1 }
            },
            mazda_rx8: {
                id: 'mazda_rx8', name: 'Mazda RX-8 Spirit R',
                category: 'JDM Icon', drivetrain: 'RWD',
                specs: { mass: 1320, power: 228, torque: 216, maxPowerRPM: 8250, maxTorqueRPM: 5500, redline: 9000, dragCoefficient: 0.31, downforceCoefficient: 0.12, frontalArea: 1.9, tireGrip: 1.18, tireStiffness: 25, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 0.95, torsionalRigidity: 16500 },
                color: 0xff3300, secondaryColor: 0x000000, wheelColor: 0x333333, brakeColor: 0xff3300,
                bodyType: 'coupe',
                paint: { metallic: 0.87, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.13 },
                description: 'Last rotary production car. 13B-MSP Renesis, 9000 RPM redline, 50:50 weight balance. Unique wail.',
                engineSound: { type: 'rotary', cylinders: 2, idleRpm: 900, redline: 9000, character: 'rotary_scream', exhaustNote: 'unique', turboWhistle: false, gearWhine: 0.08 }
            },
            honda_s2000: {
                id: 'honda_s2000', name: 'Honda S2000 CR',
                category: 'JDM Icon', drivetrain: 'RWD',
                specs: { mass: 1265, power: 247, torque: 218, maxPowerRPM: 8300, maxTorqueRPM: 7500, redline: 9000, dragCoefficient: 0.30, downforceCoefficient: 0.15, frontalArea: 1.8, tireGrip: 1.2, tireStiffness: 26, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 0.97, torsionalRigidity: 18000 },
                color: 0xffff00, secondaryColor: 0x000000, wheelColor: 0x333333, brakeColor: 0xffff00,
                bodyType: 'roadster',
                paint: { metallic: 0.9, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.11 },
                description: 'F20C inline-4, highest specific output NA engine. 9000 RPM, digital precision, roadster perfection.',
                engineSound: { type: 'inline4_highrev', cylinders: 4, idleRpm: 900, redline: 9000, character: 'vtec_scream', exhaustNote: 'high_rev', turboWhistle: false, gearWhine: 0.05 }
            },
            nissan_r32: {
                id: 'nissan_r32', name: 'Nissan Skyline GT-R R32',
                category: 'JDM Icon', drivetrain: 'AWD',
                specs: { mass: 1430, power: 276, torque: 353, maxPowerRPM: 6800, maxTorqueRPM: 4400, redline: 7600, dragCoefficient: 0.33, downforceCoefficient: 0.20, frontalArea: 2.1, tireGrip: 1.35, tireStiffness: 30, diffType: 'awd', hasTurbo: true, maxBoost: 1.0, chassisFlex: 0.94, torsionalRigidity: 22000 },
                color: 0x003366, secondaryColor: 0x1a1a1a, wheelColor: 0x0a0a0a, brakeColor: 0x003366,
                bodyType: 'coupe',
                paint: { metallic: 0.94, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.08 },
                description: 'Godzilla\'s birth. RB26DETT, ATTESA E-TS AWD, Super-HICAS. Group A dominator.',
                engineSound: { type: 'rb26', cylinders: 6, idleRpm: 800, redline: 7600, character: 'rb26_growl', exhaustNote: 'legendary', turboWhistle: true, gearWhine: 0.2 }
            },
            toyota_ke70: {
                id: 'toyota_ke70', name: 'Toyota Corolla KE70',
                category: 'JDM Icon', drivetrain: 'RWD',
                specs: { mass: 880, power: 75, torque: 124, maxPowerRPM: 5600, maxTorqueRPM: 3600, redline: 6200, dragCoefficient: 0.38, downforceCoefficient: 0.01, frontalArea: 1.8, tireGrip: 0.9, tireStiffness: 16, diffType: 'lsd', hasTurbo: false, maxBoost: 0, chassisFlex: 1.05, torsionalRigidity: 7500 },
                color: 0xffcc00, secondaryColor: 0x111111, wheelColor: 0x555555, brakeColor: 0xffcc00,
                bodyType: 'coupe',
                paint: { metallic: 0.75, roughness: 0.25, clearcoat: 1.0, clearcoatRoughness: 0.22 },
                description: 'Ultra-lightweight budget drift missile. 3K/4K/5K/7K engines, live axle, infinite angle potential.',
                engineSound: { type: 'classic_inline4', cylinders: 4, idleRpm: 850, redline: 6200, character: 'classic', exhaustNote: 'retro', turboWhistle: false, gearWhine: 0.03 }
            }
        };
    }

    async createCarMeshes() {
        // Shared procedural textures & materials so 17 cars build instantaneously with zero GPU bloat
        this._sharedTireTex = this.createTireTexture();
        this._sharedShadowTex = this.createContactShadowTexture();
        this._sharedUnderglowTex = this.createUnderglowTexture();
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

    toggleUnderglow(forceState = null) {
        if (forceState !== null) {
            this.underglowEnabled = Boolean(forceState);
        } else if (!this.underglowEnabled) {
            this.underglowEnabled = true;
        } else {
            this.underglowColorIndex = (this.underglowColorIndex + 1) % (this.underglowPalette.length + 1);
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
        const groundY = -0.50;

        // Soft ambient-occlusion contact shadow anchored right above tarmac (never rolls with body)
        const shadowGeo = new THREE.PlaneGeometry(2.45, 5.15);
        shadowGeo.rotateX(-Math.PI / 2);
        const shadowMat = new THREE.MeshBasicMaterial({
            map: this._sharedShadowTex || this.createContactShadowTexture(),
            transparent: true,
            depthWrite: false,
            opacity: 0.88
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
            blending: THREE.AdditiveBlending
        });
        const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 4.75).rotateX(-Math.PI / 2), underglowMat);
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

        // Primary glossy automotive basecoat-clearcoat body shell (vivid true-to-life pigment + crisp sky reflection)
        const bodyGeo = this.createBodyGeometry(car.bodyType, car.id);
        const bodyMat = new THREE.MeshPhysicalMaterial({
            color: car.color,
            metalness: 0.34,
            roughness: 0.22,
            clearcoat: 0.88,
            clearcoatRoughness: 0.08,
            envMap: this.envMap,
            envMapIntensity: 0.82
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        body.name = 'body';
        body.userData = { paint: car.paint, carId: car.id };
        chassisGroup.add(body);

        // Carbon / satin black trim material
        const carbonMat = new THREE.MeshPhysicalMaterial({
            color: 0x14161b,
            metalness: 0.55,
            roughness: 0.32,
            clearcoat: 0.5,
            clearcoatRoughness: 0.25
        });

        // Accent livery stripe / Panda two-tone lower rocker or hood detail
        const isPanda = car.id === 'toyota_ae86';
        const accentMat = new THREE.MeshPhysicalMaterial({
            color: isPanda ? 0x111317 : car.secondaryColor,
            metalness: 0.65,
            roughness: 0.25,
            clearcoat: 0.85
        });
        if (isPanda || car.bodyType === 'muscle' || car.id === 'nissan_silvia' || car.id === 'toyota_supra') {
            const hoodPanelGeo = new THREE.BoxGeometry(dims.width * 0.64, 0.025, halfL * 0.62);
            const hoodPanel = new THREE.Mesh(hoodPanelGeo, isPanda ? carbonMat : accentMat);
            hoodPanel.position.set(0, groundY + dims.hoodH + 0.015, halfL * 0.56);
            hoodPanel.rotation.x = 0.075;
            hoodPanel.castShadow = true;
            chassisGroup.add(hoodPanel);
        }

        // Sculpted tinted glass greenhouse (raked 32° windshield + arched roofline + fastback rear glass)
        const roofGeo = this.createRoofGeometry(car.bodyType, car.id);
        const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0x080d16,
            metalness: 0.12,
            roughness: 0.05,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            transparent: true,
            opacity: 0.82,
            envMap: this.envMap,
            envMapIntensity: 1.35
        });
        const roof = new THREE.Mesh(roofGeo, glassMat);
        roof.castShadow = true;
        roof.name = 'roof';
        chassisGroup.add(roof);

        // Interior racing bucket seats + diagonal chromoly roll-bar visible through smoked glass
        const seatMat = new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.7 });
        const harnessMat = new THREE.MeshStandardMaterial({ color: car.brakeColor || 0xff2a2a, roughness: 0.4 });
        [-0.36, 0.36].forEach(sx => {
            const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.12), seatMat);
            seatBack.position.set(sx, groundY + dims.hoodH + 0.12, -0.18);
            seatBack.rotation.x = -0.18;
            const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.10), harnessMat);
            headrest.position.set(sx, groundY + dims.hoodH + 0.34, -0.22);
            chassisGroup.add(seatBack, headrest);
        });
        const cageBar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, dims.width * 0.66, 8), harnessMat);
        cageBar.rotation.z = Math.PI / 4.2;
        cageBar.position.set(0, groundY + dims.hoodH + 0.20, -0.48);
        chassisGroup.add(cageBar);

        // Structural A-Pillars & Fastback C-Pillars tucked cleanly underneath the roof panel
        const cabinLen = car.bodyType === 'roadster' ? dims.length * 0.36 : (car.bodyType === 'sedan' ? dims.length * 0.48 : dims.length * 0.46);
        const cabinH = Math.max(0.22, dims.roofH - (dims.hoodH + 0.01));
        [-1, 1].forEach(side => {
            const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, cabinH * 0.90, 0.06), bodyMat);
            aPillar.position.set(side * (dims.width * 0.345), groundY + dims.hoodH + cabinH * 0.44, cabinLen * 0.35 - 0.12);
            aPillar.rotation.x = -0.52;
            aPillar.rotation.z = -side * 0.17;
            chassisGroup.add(aPillar);

            if (car.bodyType !== 'roadster') {
                const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, cabinH * 0.92, 0.095), bodyMat);
                cPillar.position.set(side * (dims.width * 0.345), groundY + dims.hoodH + cabinH * 0.43, -cabinLen * 0.34 - 0.12);
                cPillar.rotation.x = car.bodyType === 'sedan' ? 0.46 : 0.62;
                cPillar.rotation.z = -side * 0.17;
                chassisGroup.add(cPillar);
            }
        });

        // Painted contoured roof panel on top of greenhouse (except open roadsters)
        if (car.bodyType !== 'roadster') {
            const roofCapGeo = new THREE.BoxGeometry(dims.width * 0.65, 0.038, cabinLen * 0.52);
            const roofCap = new THREE.Mesh(roofCapGeo, car.id === 'nissan_gt_r' || car.id === 'bmw_m3' ? carbonMat : bodyMat);
            roofCap.position.set(0, groundY + dims.roofH + 0.015, -0.13);
            roofCap.castShadow = true;
            chassisGroup.add(roofCap);
        } else {
            const hoopMat = new THREE.MeshStandardMaterial({ color: 0xd8dee9, metalness: 0.9, roughness: 0.18 });
            [-0.36, 0.36].forEach(hx => {
                const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 10, 20, Math.PI), hoopMat);
                hoop.position.set(hx, groundY + dims.hoodH + 0.14, -0.35);
                chassisGroup.add(hoop);
            });
        }

        // Aero side mirrors
        [-1, 1].forEach(side => {
            const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.08), carbonMat);
            mirrorArm.position.set(side * (halfW * 0.89), groundY + dims.hoodH + 0.12, 0.42);
            const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.12), bodyMat);
            mirrorCap.position.set(side * (halfW * 0.96), groundY + dims.hoodH + 0.14, 0.40);
            chassisGroup.add(mirrorArm, mirrorCap);
        });

        // Recessed dark wheel arches + bolt-on widebody overfender flares
        const archMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
        const frontAxleZ = dims.wheelbase * 0.5;
        const rearAxleZ = -dims.wheelbase * 0.5;
        const flareArchGeo = new THREE.TorusGeometry(0.395, 0.042, 8, 20, Math.PI);
        [frontAxleZ, rearAxleZ].forEach(az => {
            [-1, 1].forEach(side => {
                const well = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.36, 20, 1, false, 0, Math.PI), archMat);
                well.rotation.z = Math.PI / 2;
                well.rotation.y = side > 0 ? 0 : Math.PI;
                well.position.set(side * (halfW - 0.14), groundY + 0.37, az);
                chassisGroup.add(well);

                const overfender = new THREE.Mesh(flareArchGeo, isPanda ? carbonMat : bodyMat);
                overfender.rotation.y = Math.PI / 2;
                overfender.position.set(side * (halfW - 0.015), groundY + 0.38, az);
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
        const grilleMouth = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.62, 0.22, 0.12), archMat);
        grilleMouth.position.set(0, groundY + 0.27, halfL - 0.03);
        chassisGroup.add(grilleMouth);

        const fmicMat = new THREE.MeshStandardMaterial({ color: 0xc8d2e0, metalness: 0.92, roughness: 0.24 });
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
            const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, dims.wheelbase - 0.55), carbonMat);
            skirt.position.set(side * (halfW + 0.01), groundY + 0.15, 0);
            skirt.castShadow = true;
            chassisGroup.add(skirt);
        });

        // Rear Diffuser with vertical aero strakes
        const diffuser = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.82, 0.15, 0.22), carbonMat);
        diffuser.position.set(0, groundY + 0.19, -halfL + 0.06);
        chassisGroup.add(diffuser);
        for (let s = -1.5; s <= 1.5; s += 1.0) {
            const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.26), carbonMat);
            fin.position.set(s * 0.28, groundY + 0.18, -halfL + 0.04);
            chassisGroup.add(fin);
        }

        // Car-specific Rear Drift Wing / Ducktail Spoiler
        const useDucktail = car.id === 'toyota_ae86' || car.id === 'charger' || car.id === 'mazda_mx5' || car.id === 'toyota_ke70' || car.id === 'bmw_e30';
        if (useDucktail) {
            const duck = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.86, 0.13, 0.18), carbonMat);
            duck.position.set(0, groundY + dims.trunkH + 0.06, -halfL + 0.12);
            duck.rotation.x = -0.38;
            duck.castShadow = true;
            duck.name = 'spoiler';
            chassisGroup.add(duck);
        } else {
            const wingY = groundY + dims.trunkH + 0.27;
            const wingZ = -halfL + 0.20;
            const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.98, 0.045, 0.30), carbonMat);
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
            roughness: 0.1
        });
        const hasPopups = car.id === 'toyota_ae86' || car.id === 'nissan_180sx' || car.id === 'mazda_rx7';
        [-1, 1].forEach(side => {
            const hx = side * (halfW * 0.66);
            if (hasPopups) {
                const housing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.22), carbonMat);
                housing.position.set(hx, groundY + dims.frontH + 0.08, halfL - 0.18);
                const lens = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.04), hlMat);
                lens.position.set(hx, groundY + dims.frontH + 0.08, halfL - 0.065);
                chassisGroup.add(housing, lens);
            } else {
                const lens = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.085, 0.10), hlMat);
                lens.position.set(hx, groundY + dims.frontH - 0.02, halfL - 0.06);
                lens.rotation.y = -side * 0.18;
                chassisGroup.add(lens);
            }
        });

        // Signature Glowing Taillights mounted proud of a recessed smoked JDM rear garnish panel
        const rearGarnish = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.88, 0.14, 0.04), carbonMat);
        rearGarnish.position.set(0, groundY + dims.trunkH - 0.08, -halfL + 0.038);
        chassisGroup.add(rearGarnish);

        // Rear JDM license plate
        const plateMesh = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.14, 0.02),
            new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
        );
        plateMesh.position.set(0, groundY + 0.32, -halfL - 0.005);
        chassisGroup.add(plateMesh);

        const tailBaseMat = new THREE.MeshStandardMaterial({
            color: 0xff1a24,
            emissive: 0xd90416,
            emissiveIntensity: 2.1,
            roughness: 0.14
        });
        const isQuadRound = car.id === 'nissan_gt_r' || car.id === 'nissan_r32' || car.id === 'mazda_rx7';
        if (isQuadRound) {
            [-1, 1].forEach(side => {
                [0.54, 0.74].forEach((offsetRatio, idx) => {
                    const ring = new THREE.Mesh(
                        new THREE.CylinderGeometry(idx === 1 ? 0.085 : 0.07, idx === 1 ? 0.085 : 0.07, 0.06, 20),
                        tailBaseMat
                    );
                    ring.rotation.x = Math.PI / 2;
                    ring.position.set(side * (halfW * offsetRatio), groundY + dims.trunkH - 0.08, -halfL - 0.006);
                    chassisGroup.add(ring);
                });
            });
        } else {
            [-1, 1].forEach(side => {
                const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.085, 0.06), tailBaseMat);
                blade.position.set(side * (halfW * 0.62), groundY + dims.trunkH - 0.08, -halfL - 0.006);
                chassisGroup.add(blade);
            });
            // Subtle center LED lightbar on modern tuners
            if (car.id === 'audi_s3' || car.id === 'nissan_silvia' || car.id === 'toyota_gr86') {
                const centerBar = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.55, 0.035, 0.05), tailBaseMat);
                centerBar.position.set(0, groundY + dims.trunkH - 0.075, -halfL - 0.004);
                chassisGroup.add(centerBar);
            }
        }

        // Dual Burnt-Titanium Exhaust Cannons + Dynamic Backfire Flame Cones
        const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x9aa8b8, metalness: 0.96, roughness: 0.14 });
        const innerPipeMat = new THREE.MeshBasicMaterial({ color: 0x08080a });
        const flameOuterMat = new THREE.MeshBasicMaterial({
            color: 0xff6a00,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const flameCoreMat = new THREE.MeshBasicMaterial({
            color: 0x66ccff,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const exhaustFlames = [];
        const dualExhaustOffsets = car.id === 'nissan_silvia' || car.id === 'toyota_supra' || car.id === 'toyota_ae86'
            ? [-0.54] // Iconic single angled JDM cannon on S15 / Supra / AE86
            : [-0.56, 0.56];

        dualExhaustOffsets.forEach(ex => {
            const pipeGroup = new THREE.Group();
            const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.28, 18), exhaustMat);
            cannon.rotation.x = Math.PI / 2;
            const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.29, 16), innerPipeMat);
            bore.rotation.x = Math.PI / 2;

            const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 12), flameOuterMat);
            flameOuter.rotation.x = -Math.PI / 2;
            flameOuter.position.z = -0.34;
            const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 10), flameCoreMat);
            flameCore.rotation.x = -Math.PI / 2;
            flameCore.position.z = -0.24;

            pipeGroup.add(cannon, bore, flameOuter, flameCore);
            pipeGroup.position.set(ex, groundY + 0.19, -halfL - 0.02);
            if (dualExhaustOffsets.length === 1) pipeGroup.rotation.y = -0.14;
            chassisGroup.add(pipeGroup);
            exhaustFlames.push({ outer: flameOuter, core: flameCore });
        });

        // Deep-Dish 6-Spoke Drift Wheels (Volk TE37 / Work Meister style) planted right on the tarmac
        const wheelRadius = 0.35;
        const wheelY = groundY + wheelRadius + 0.03; // -0.12 local => world y = 0.38, tire bottom at y = 0.03
        const trackHalfW = halfW - 0.06;
        const wheelPositions = [
            [-trackHalfW, wheelY, frontAxleZ],   // FL
            [trackHalfW, wheelY, frontAxleZ],    // FR
            [-trackHalfW, wheelY, rearAxleZ],    // RL
            [trackHalfW, wheelY, rearAxleZ]      // RR
        ];

        const tireGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 28);
        tireGeo.rotateZ(Math.PI / 2);
        const tireMat = new THREE.MeshStandardMaterial({
            map: this._sharedTireTex || this.createTireTexture(),
            color: 0x1c1e22,
            roughness: 0.86,
            metalness: 0.05
        });

        const lipMat = new THREE.MeshStandardMaterial({
            color: 0xdce3ec,
            metalness: 0.96,
            roughness: 0.10,
            envMap: this.envMap,
            envMapIntensity: 1.5
        });
        const spokeColorHex = car.wheelColor <= 0x252525 ? 0xc59b48 : car.wheelColor; // Bronze/gold JDM accent vs custom wheelColor
        const spokeMat = new THREE.MeshStandardMaterial({
            color: car.id === 'audi_s3' || car.id === 'bmw_m3' ? 0xb8c2d0 : spokeColorHex,
            metalness: 0.9,
            roughness: 0.18
        });
        const discMat = new THREE.MeshStandardMaterial({ color: 0x666d78, metalness: 0.88, roughness: 0.28 });
        const caliperMat = new THREE.MeshStandardMaterial({ color: car.brakeColor || 0xff2200, metalness: 0.6, roughness: 0.28 });

        const wheels = [];
        wheelPositions.forEach((pos, i) => {
            const isLeft = i % 2 === 0;
            const isFront = i < 2;
            const wheelPivot = new THREE.Group();
            // CRITICAL: 'YXZ' order ensures Y steering rotates the axle cleanly before X wheel spin!
            wheelPivot.rotation.order = 'YXZ';

            // Inner spin group so negative drift camber tilts cleanly
            const spinGroup = new THREE.Group();
            const camberSign = isLeft ? 1 : -1;
            const baseCamber = isFront ? 0.06 : 0.028; // Authentic -3.4° front / -1.6° rear drift stance camber
            spinGroup.rotation.z = camberSign * baseCamber;

            const tire = new THREE.Mesh(tireGeo, tireMat);
            tire.castShadow = true;
            spinGroup.add(tire);

            // Polished deep-dish outer barrel ring
            const barrelRing = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.024, 10, 24), lipMat);
            barrelRing.rotation.y = Math.PI / 2;
            barrelRing.position.x = isLeft ? -0.132 : 0.132;
            spinGroup.add(barrelRing);

            // Recessed inner wheel hub + 6 sculpted TE37 spokes
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.24, 16), spokeMat);
            hub.rotation.z = Math.PI / 2;
            spinGroup.add(hub);

            const spokeGeo = new THREE.BoxGeometry(0.035, 0.21, 0.042);
            for (let s = 0; s < 6; s++) {
                const spoke = new THREE.Mesh(spokeGeo, spokeMat);
                const ang = (s / 6) * Math.PI * 2;
                spoke.rotation.x = ang;
                spoke.position.x = isLeft ? -0.105 : 0.105;
                spoke.position.y = Math.cos(ang) * 0.115;
                spoke.position.z = Math.sin(ang) * 0.115;
                spinGroup.add(spoke);
            }

            // Ventilated brake rotor + thermal glow ring
            const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 22), discMat);
            disc.rotation.z = Math.PI / 2;
            disc.position.x = isLeft ? -0.05 : 0.05;
            spinGroup.add(disc);

            const brakeGlowMat = new THREE.MeshBasicMaterial({
                color: 0xff4400,
                transparent: true,
                opacity: 0
            });
            const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.034, 20), brakeGlowMat);
            glow.rotation.z = Math.PI / 2;
            glow.position.x = isLeft ? -0.05 : 0.05;
            glow.name = 'brakeGlow';
            spinGroup.add(glow);

            // Non-spinning brake caliper mounted to steering knuckle
            const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.09), caliperMat);
            caliper.position.set(isLeft ? -0.065 : 0.065, 0.04, isFront ? -0.14 : 0.14);
            wheelPivot.add(caliper);

            wheelPivot.add(spinGroup);
            wheelPivot.position.set(pos[0], pos[1], pos[2]);
            wheelPivot.name = `wheel_${i}`;
            wheelPivot._wheelParts = { spinGroup, disc, glow, caliper, isLeft, isFront };
            wheelPivot.userData = { carId: car.id };
            group.add(wheelPivot);
            wheels.push(wheelPivot);
        });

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
            rollAngle: 0,
            pitchAngle: 0,
            lastGear: 1
        };
        return group;
    }

    getBodyDimensions(type, carId = '') {
        const table = {
            muscle:   { width: 1.98, length: 4.92, wheelbase: 2.86, frontH: 0.56, hoodH: 0.74, roofH: 1.24, trunkH: 0.78 },
            sedan:    { width: 1.88, length: 4.56, wheelbase: 2.68, frontH: 0.55, hoodH: 0.73, roofH: 1.28, trunkH: 0.80 },
            coupe:    { width: 1.92, length: 4.58, wheelbase: 2.66, frontH: 0.52, hoodH: 0.70, roofH: 1.22, trunkH: 0.76 },
            roadster: { width: 1.84, length: 4.18, wheelbase: 2.44, frontH: 0.49, hoodH: 0.66, roofH: 1.06, trunkH: 0.70 }
        };
        const base = { ...(table[type] || table.coupe) };
        if (carId === 'nissan_gt_r') { base.width = 1.96; base.length = 4.71; base.roofH = 1.26; }
        if (carId === 'toyota_ae86' || carId === 'toyota_ke70') { base.width = 1.80; base.length = 4.28; base.wheelbase = 2.46; }
        return base;
    }

    applyEnvMapToMesh(mesh) {
        mesh.traverse((child) => {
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
        // Sculpted aerodynamic drift chassis shell with low nose, flared widebody wheel arches,
        // pinched waist, and sleek fastback/coupe rear haunches (ground = local y -0.50).
        const dims = this.getBodyDimensions(type, carId);
        const groundY = -0.50;
        const bodyH = dims.trunkH - 0.13;
        const geo = new THREE.BoxGeometry(dims.width, bodyH, dims.length, 20, 10, 36);
        const positions = geo.attributes.position;

        const halfW = dims.width * 0.5;
        const halfH = bodyH * 0.5;
        const halfL = dims.length * 0.5;
        const frontAxleZ = dims.wheelbase * 0.5;
        const rearAxleZ = -dims.wheelbase * 0.5;

        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            const z = positions.getZ(i);

            // Normalized coordinates: u in [-1..1] across width, v in [0..1] bottom-to-top, s in [-1..1] rear-to-front
            const u = x / halfW;
            const v = (y + halfH) / bodyH;
            const s = z / halfL;

            // Longitudinal deck profile height above ground
            let topDeck = dims.hoodH;
            if (s > 0.30) {
                // Sleek downward hood slope toward front bumper nose
                const t = (s - 0.30) / 0.70;
                topDeck = THREE.MathUtils.lerp(dims.hoodH + 0.03, dims.frontH, Math.pow(t, 1.35));
            } else if (s < -0.35) {
                // Rear trunk deck with subtle kick toward tail
                const t = (-0.35 - s) / 0.65;
                topDeck = THREE.MathUtils.lerp(dims.trunkH + 0.02, dims.trunkH - 0.04, t * t);
            } else {
                // Mid-chassis beltline swell
                topDeck = THREE.MathUtils.lerp(dims.trunkH + 0.02, dims.hoodH + 0.03, (s + 0.35) / 0.65);
            }

            // Bottom rocker clearance (slight diffuser upsweep at rear & splitter rake at front)
            let bottomY = groundY + 0.135;
            if (s < -0.72) bottomY += ((-0.72 - s) / 0.28) * 0.065;
            if (s > 0.82) bottomY += ((s - 0.82) / 0.18) * 0.025;

            // Planform width taper at nose and tail + widebody fender flares at front & rear axles
            let widthScale = 1.0;
            if (s > 0.65) widthScale -= Math.pow((s - 0.65) / 0.35, 1.6) * 0.11;
            if (s < -0.68) widthScale -= Math.pow((-0.68 - s) / 0.32, 1.6) * 0.08;

            const dFront = (z - frontAxleZ) / 0.56;
            const dRear = (z - rearAxleZ) / 0.60;
            const flare = (Math.exp(-dFront * dFront) * 0.075 + Math.exp(-dRear * dRear) * 0.09) * Math.sin(Math.min(1, v * 1.3) * Math.PI * 0.75);
            widthScale += flare;

            // Tumblehome shoulder rounding on upper beltline + subtle hood power-dome
            const shoulderTaper = v > 0.62 ? (1.0 - Math.pow((v - 0.62) / 0.38, 1.5) * 0.11) : 1.0;
            const crown = (1.0 - u * u) * (s > 0.15 ? 0.035 : 0.02) * v;

            const finalX = x * widthScale * shoulderTaper;
            const finalY = THREE.MathUtils.lerp(bottomY, groundY + topDeck + crown, v);

            // Slight nose & rear bumper roundness in Z
            const bumperRound = (1.0 - Math.pow(Math.abs(u), 2.2)) * 0.07 * Math.sign(s) * Math.pow(Math.abs(s), 4);

            positions.setXYZ(i, finalX, finalY, z + bumperRound);
        }

        geo.computeVertexNormals();
        return geo;
    }

    createRoofGeometry(type, carId = '') {
        // Sleek raked windshield + tapered greenhouse cabin sitting cleanly on the beltline
        const dims = this.getBodyDimensions(type, carId);
        const groundY = -0.50;
        const baseH = dims.hoodH + 0.01;
        const peakH = dims.roofH;
        const cabinH = Math.max(0.22, peakH - baseH);
        const cabinLen = type === 'roadster' ? dims.length * 0.36 : (type === 'sedan' ? dims.length * 0.48 : dims.length * 0.46);
        const cabinW = dims.width * 0.80;

        const geo = new THREE.BoxGeometry(cabinW, cabinH, cabinLen, 12, 6, 16);
        const pos = geo.attributes.position;
        const halfH = cabinH * 0.5;
        const halfL = cabinLen * 0.5;

        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const z = pos.getZ(i);
            const v = (y + halfH) / cabinH; // 0 at beltline, 1 at roof
            const s = z / halfL;            // -1 rear glass, +1 windshield

            // Raked windshield in front and fastback slope in rear
            let zShift = z;
            if (s > 0) {
                zShift = THREE.MathUtils.lerp(z, z * 0.56, v);
            } else {
                const fastback = type === 'sedan' ? 0.68 : (type === 'roadster' ? 0.60 : 0.46);
                zShift = THREE.MathUtils.lerp(z, z * fastback, v);
            }

            // Tumblehome inward slope toward roof + gentle roof arch
            const xScale = THREE.MathUtils.lerp(1.0, 0.82, Math.pow(v, 1.1));
            const arch = (1 - Math.pow(x / (cabinW * 0.5), 2)) * 0.035 * v;
            const finalY = groundY + baseH + v * cabinH + arch;

            pos.setXYZ(i, x * xScale, finalY, zShift - 0.12);
        }

        geo.computeVertexNormals();
        return geo;
    }

    createTireTexture() {
        // Create a simple tire tread texture as a data URI for a realistic rubber appearance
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
            const y = Math.random() * 256;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 256);
            ctx.stroke();
        }
        const dataURL = canvas.toDataURL('image/png');
        const texture = new THREE.Texture(document.createElement('img'));
        texture.image.src = dataURL;
        texture.needsUpdate = true;
        return texture;
    }

    selectCar(carId) {
        if (!this.cars[carId]) return false;

        Object.entries(this.carMeshes).forEach(([id, m]) => {
            if (id !== carId && m) {
                m.visible = false;
                if (this.scene) this.scene.remove(m);
            }
        });

        if (this.currentCarId && this.carModelManager) {
            const prevModel = this.carModelManager.getCarModel(this.currentCarId);
            if (prevModel) prevModel.visible = false;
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
                this.carModelManager.loadCarModel(carId).then((model) => {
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
        if (!mesh) return;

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

                    // Update brake rotor thermal glow
                    const glow = wp.glow;
                    if (glow && glow.material) {
                        const brakeTemp = vehicle.brakeTemp ? vehicle.brakeTemp[i] : 40;
                        const glowIntensity = Math.min(1.0, Math.max(0, (brakeTemp - 180) / 480));
                        glow.material.opacity = glowIntensity * 0.85;
                    }
                }
            });

            // Dynamic chassis body roll (into lateral G-force) & pitch (accel squat / brake dive)
            if (ud.chassisGroup) {
                const driftRad = THREE.MathUtils.degToRad(vehicle.getDriftAngle?.() || 0);
                const speedNorm = Math.min(1, (vehicle.getSpeedKmh?.() || 0) / 90);
                const targetRoll = THREE.MathUtils.clamp(-driftRad * 0.095 * speedNorm - (vehicle.steeringAngle || 0) * 0.04 * speedNorm, -0.068, 0.068);
                const targetPitch = THREE.MathUtils.clamp(((vehicle.brake || 0) * 0.032) - ((vehicle.throttle || 0) * 0.024), -0.038, 0.042);

                ud.rollAngle = THREE.MathUtils.lerp(ud.rollAngle || 0, targetRoll, 0.16);
                ud.pitchAngle = THREE.MathUtils.lerp(ud.pitchAngle || 0, targetPitch, 0.16);
                ud.chassisGroup.rotation.z = ud.rollAngle;
                ud.chassisGroup.rotation.x = ud.pitchAngle;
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
                const gearChanged = ud.lastGear !== undefined && gear !== ud.lastGear && rpm > redline * 0.55;
                ud.lastGear = gear;

                const revLimiterPop = rpm > redline * 0.91 && (vehicle.throttle || 0) > 0.6;
                const liftOffPop = rpm > redline * 0.68 && (vehicle.throttle || 0) < 0.18 && (ud.prevThrottle || 0) > 0.6;
                ud.prevThrottle = vehicle.throttle || 0;

                const isOverboost = (vehicle.wastegateDuty || 0) > 0.25 && (vehicle.throttle || 0) > 0.5;
                if (gearChanged || liftOffPop) {
                    ud.backfireTimer = 0.16;
                } else if (isOverboost) {
                    ud.backfireTimer = 0.08;
                } else if (revLimiterPop && Math.random() < 0.38) {
                    ud.backfireTimer = 0.08;
                }

                if ((ud.backfireTimer || 0) > 0) {
                    ud.backfireTimer -= 1 / 60;
                    const flicker = 0.70 + Math.random() * 0.30;
                    ud.flameOuterMat.color.setHex(isOverboost ? 0x3b82f6 : 0xff6a00);
                    ud.flameCoreMat.color.setHex(isOverboost ? 0xe0f2fe : 0x66ccff);
                    ud.flameOuterMat.opacity = 0.90 * flicker;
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
        }
    }

    updateCarSelectorUI() {
        const container = document.getElementById('car-selector');
        if (!container) return;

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
