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
        for (const [id, car] of Object.entries(this.cars)) {
            this.carMeshes[id] = this.createCarMesh(car);
            this.carMeshes[id].visible = false;
        }
    }

    createCarMesh(car) {
        const group = new THREE.Group();

        // Body with hyper-realistic PBR physical material
        const bodyGeo = this.createBodyGeometry(car.bodyType);
        const bodyMat = new THREE.MeshPhysicalMaterial({
            color: car.color,
            metalness: car.paint.metallic,
            roughness: car.paint.roughness,
            clearcoat: car.paint.clearcoat,
            clearcoatRoughness: car.paint.clearcoatRoughness,
            envMap: this.envMap,
            envMapIntensity: 1.4,
            anisotropy: 1.0
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        body.name = 'body';
        body.userData = { paint: car.paint, carId: car.id };
        group.add(body);

        // Physical clearcoat layer for extra gloss depth (replaces clearcoat overlay mesh)
        // Integrated into bodyMat as clearcoat/roughness parameters instead of a separate mesh

        // Roof/Windows with tinted glass (MeshPhysicalMaterial for PBR)
        const roofGeo = this.createRoofGeometry(car.bodyType);
        const roofMat = new THREE.MeshPhysicalMaterial({
            color: 0x080812,
            metalness: 0.03,
            roughness: 0.02,
            transmission: 0.88,
            thickness: 0.025,
            ior: 1.52,
            clearcoat: 1.0,
            clearcoatRoughness: 0.03,
            transparent: true,
            opacity: 0.22,
            envMap: this.envMap,
            envMapIntensity: 1.1
        });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.castShadow = true;
        roof.receiveShadow = true;
        roof.name = 'roof';
        group.add(roof);

        // Rear spoiler / drift wing (MeshPhysicalMaterial for PBR)
        const wingGeo = new THREE.BoxGeometry(2.1, 0.14, 0.5);
        wingGeo.translate(0, 0.62, -1.75);
        const wingMat = new THREE.MeshPhysicalMaterial({
            color: 0x111111,
            metalness: 0.85,
            roughness: 0.2,
            clearcoat: 0.4,
            clearcoatRoughness: 0.3
        });
        const wing = new THREE.Mesh(wingGeo, wingMat);
        wing.castShadow = true;
        wing.receiveShadow = true;
        wing.name = 'spoiler';
        group.add(wing);

        // Wing endplates (MeshPhysicalMaterial for PBR)
        const plateGeo = new THREE.BoxGeometry(0.12, 0.18, 0.5);
        const plateMat = new THREE.MeshPhysicalMaterial({ color: 0x111111, metalness: 0.8, roughness: 0.25, clearcoat: 0.3, clearcoatRoughness: 0.35 });
        const plateL = new THREE.Mesh(plateGeo, plateMat);
        plateL.position.set(-1.02, 0.62, -1.75);
        plateL.castShadow = true;
        group.add(plateL);
        const plateR = plateL.clone();
        plateR.position.set(1.02, 0.62, -1.75);
        plateR.castShadow = true;
        group.add(plateR);

        // Front splitter / lip
        const splitterGeo = new THREE.BoxGeometry(2.0, 0.12, 0.45);
        splitterGeo.translate(0, -0.42, 2.0);
        const splitter = new THREE.Mesh(splitterGeo, wingMat);
        splitter.castShadow = true;
        splitter.receiveShadow = true;
        splitter.name = 'splitter';
        group.add(splitter);

        // Side skirts
        const skirtGeo = new THREE.BoxGeometry(0.08, 0.22, 3.6);
        skirtGeo.translate(0, 0.2, 0);
        const skirtMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.7, roughness: 0.3 });
        const skirtL = new THREE.Mesh(skirtGeo, skirtMat);
        skirtL.position.set(-1.08, 0.2, 0);
        skirtL.castShadow = true;
        skirtL.name = 'skirtL';
        group.add(skirtL);
        const skirtR = skirtL.clone();
        skirtR.position.set(1.08, 0.2, 0);
        skirtR.castShadow = true;
        skirtR.name = 'skirtR';
        group.add(skirtR);

        // Wheels with brake glow effect
        const wheelPositions = [
            [-1.42, 0.42, 2.05],   // FL
            [1.42, 0.42, 2.05],    // FR
            [-1.42, 0.42, -2.05],  // RL
            [1.42, 0.42, -2.05]    // RR
        ];

        const wheelGeo = new THREE.CylinderGeometry(0.47, 0.47, 0.34, 32);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({
            color: car.wheelColor,
            metalness: 0.95,
            roughness: 0.12
        });
        const tireMat = new THREE.MeshPhysicalMaterial({
            map: this.createTireTexture(),
            color: 0xffffff,
            roughness: 0.98,
            metalness: 0,
            clearcoat: 0.05
        });

        const brakeGlowMat = new THREE.MeshBasicMaterial({
            color: car.brakeColor,
            transparent: true,
            opacity: 0
        });

        const wheels = [];
        wheelPositions.forEach((pos, i) => {
            const wheelGroup = new THREE.Group();

            // Rim
            const rimGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.28, 32);
            rimGeo.rotateZ(Math.PI / 2);
            const rim = new THREE.Mesh(rimGeo, wheelMat);
            rim.castShadow = true;
            wheelGroup.add(rim);

            // Tire
            const tire = new THREE.Mesh(wheelGeo, tireMat);
            tire.castShadow = true;
            wheelGroup.add(tire);

            // Brake caliper
            const caliperGeo = new THREE.BoxGeometry(0.2, 0.16, 0.12);
            const caliperMat = new THREE.MeshStandardMaterial({
                color: car.brakeColor,
                metalness: 0.75,
                roughness: 0.25
            });
            const caliper = new THREE.Mesh(caliperGeo, caliperMat);
            caliper.position.set(0, 0, 0.21);
            caliper.castShadow = true;
            wheelGroup.add(caliper);

            // Brake disc
            const discGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.05, 32);
            discGeo.rotateZ(Math.PI / 2);
            const discMat = new THREE.MeshStandardMaterial({
                color: 0x222222,
                metalness: 0.9,
                roughness: 0.2
            });
            const disc = new THREE.Mesh(discGeo, discMat);
            disc.position.set(0, 0, 0.04);
            disc.castShadow = true;
            wheelGroup.add(disc);

            // Brake glow (emissive, increases with heat)
            const glowGeo = new THREE.CylinderGeometry(0.385, 0.385, 0.055, 32);
            glowGeo.rotateZ(Math.PI / 2);
            const glow = new THREE.Mesh(glowGeo, brakeGlowMat);
            glow.position.set(0, 0, 0.065);
            glow.name = 'brakeGlow';
            wheelGroup.add(glow);

            wheelGroup.position.set(pos[0], pos[1], pos[2]);
            wheelGroup.name = `wheel_${i}`;
            wheelGroup.userData = { disc, glow, caliper, carId: car.id };
            group.add(wheelGroup);
            wheels.push(wheelGroup);
        });

        // Exhaust tips
        const exhaustGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.35, 24);
        const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.95, roughness: 0.15 });
        const exhaustL = new THREE.Mesh(exhaustGeo, exhaustMat);
        exhaustL.rotation.x = Math.PI / 2;
        exhaustL.position.set(-1.15, 0.28, -2.3);
        exhaustL.castShadow = true;
        group.add(exhaustL);

        const exhaustR = exhaustL.clone();
        exhaustR.position.set(1.15, 0.28, -2.3);
        group.add(exhaustR);

        group.userData = { wheels, carSpec: car, brakeGlowIntensity: 0 };
        return group;
    }

    applyEnvMapToMesh(mesh) {
        mesh.traverse((child) => {
            if (child.isMesh && child.material) {
                if (child.material.envMap !== this.envMap) {
                    child.material.envMap = this.envMap;
                    child.material.envMapIntensity = child.userData?.paint ? 1.4 : 0.9;
                    child.material.needsUpdate = true;
                }
            }
        });
    }

    createBodyGeometry(type) {
        // Build a low, wide drift-car silhouette: hood + cabin + trunk.
        // Returns a single BoxGeometry deformed into car proportions.
        const presets = {
            // [width, height, length, hoodTaper, cabinHeight, cabinRoofHeight, trunkTaper]
            muscle:   [2.20, 1.18, 5.15, 0.55, 0.72, 0.62, 0.45],
            sedan:    [2.05, 1.12, 4.90, 0.50, 0.70, 0.60, 0.42],
            coupe:    [2.00, 1.05, 4.70, 0.48, 0.66, 0.56, 0.40],
            roadster: [1.90, 1.00, 4.40, 0.45, 0.62, 0.52, 0.38],
        };
        const p = presets[type] || presets.coupe;
        const width = p[0], height = p[1], length = p[2];
        const hoodTaper = p[3];
        const cabinHeight = p[4];
        const cabinRoof = p[5];
        const trunkTaper = p[6];

        const geo = new THREE.BoxGeometry(width, height, length, 16, 8, 24);
        const positions = geo.attributes.position;

        const halfW = width / 2;
        const halfH = height / 2;
        const halfL = length / 2;
        const cabinStart = halfL - 1.6;   // where cabin roof begins (front)
        const trunkStart = -halfL + 1.2;  // where trunk taper begins (rear)

        for (let i = 0; i < positions.count; i++) {
            const x = positions.getX(i);
            const y = positions.getY(i);
            const z = positions.getZ(i);

            // Hood (front): slope down toward the nose
            if (z > cabinStart) {
                const t = (z - cabinStart) / (halfL - cabinStart);
                const hoodH = cabinRoof + (height - cabinRoof) * t;
                positions.setY(i, y * (hoodH / height));
                positions.setX(i, x * (0.92 + 0.08 * t));
            }

            // Cabin (middle): lower roof, full width
            if (z >= trunkStart && z <= cabinStart) {
                const roofY = halfH - (height - cabinRoof) / 2;
                if (y > cabinRoof) {
                    positions.setY(i, cabinRoof);
                }
                // Keep cabin width full
                positions.setX(i, x);
            }

            // Trunk (rear): slope down toward the back
            if (z < trunkStart) {
                const t = (trunkStart - z) / (trunkStart + halfL);
                const trunkH = cabinRoof + (height - cabinRoof) * t;
                positions.setY(i, y * (trunkH / height));
                positions.setX(i, x * (0.92 + 0.08 * t));
            }

            // Flare wheel arches slightly
            if (Math.abs(y) < height * 0.45 && Math.abs(x) > halfW * 0.55) {
                positions.setX(i, x * 1.06);
            }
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

    createRoofGeometry(type) {
        const roofPresets = {
            muscle:   [1.75, 0.42, 2.9],
            sedan:    [1.65, 0.40, 2.7],
            coupe:    [1.60, 0.38, 2.5],
            roadster: [1.50, 0.35, 2.2],
        };
        const p = roofPresets[type] || roofPresets.coupe;
        const geo = new THREE.BoxGeometry(p[0], p[1], p[2]);
        // Position roof on top of cabin, slightly toward rear for drift look
        geo.translate(0, 0.62, -0.15);
        return geo;
    }

    selectCar(carId) {
        if (!this.cars[carId]) return false;

        if (this.currentCar && this.carMeshes[this.currentCarId]) {
            this.scene.remove(this.carMeshes[this.currentCarId]);
        }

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
            const wheels = mesh.userData.wheels;
            const wheelKeys = ['fl', 'fr', 'rl', 'rr'];

            wheelKeys.forEach((key, i) => {
                if (wheels[i] && vehicle.wheels[key]) {
                    wheels[i].rotation.x = vehicle.wheels[key].rotation || 0;
                    wheels[i].rotation.z = vehicle.wheels[key].steering || 0;

                    // Update brake glow based on brake temperature
                    const wheelGroup = wheels[i];
                    const glow = wheelGroup.userData?.glow;
                    const disc = wheelGroup.userData?.disc;
                    if (glow && disc) {
                        const brakeHeat = vehicle.wheels[key].brakeHeat || 0;
                        const glowIntensity = Math.min(1.0, brakeHeat / 800);
                        glow.material.opacity = glowIntensity * 0.7;
                        glow.material.color.setHSL(0.6 - glowIntensity * 0.4, 1.0, 0.5 + glowIntensity * 0.5);

                        // Disc gets darker with heat
                        disc.material.color.setHex(0x111111 + Math.floor(glowIntensity * 0x555555));
                    }
                }
            });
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
