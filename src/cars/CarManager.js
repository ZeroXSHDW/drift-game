// Car Manager - Hyper-Realistic Car Visuals with PBR, Reflections, and Dynamic Effects
import * as THREE from 'three';
import { ModelLoader, CarModelManager } from '../core/ModelLoader.js';

export class CarManager {
    constructor() {
        this.cars = {};
        this.currentCar = null;
        this.currentCarId = 'charger';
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
        this.useGLTF = options.useGLTF !== false;

        this.defineCars();

        if (this.useGLTF) {
            this.modelLoader = new ModelLoader({ modelsPath: '/assets/models/' });
            this.carModelManager = new CarModelManager(scene, this.modelLoader);
        }

        await this.createCarMeshes();
        this.selectCar(this.currentCarId);
    }

    setEnvironmentMap(envMap) {
        this.envMap = envMap;
        // Update all car materials with env map
        Object.values(this.carMeshes).forEach(mesh => {
            this.applyEnvMapToMesh(mesh);
        });
    }

    defineCars() {
        this.cars = {
            charger: {
                id: 'charger',
                name: 'Dodge Charger SRT Hellcat',
                category: 'Muscle',
                drivetrain: 'RWD',
                specs: {
                    mass: 2080,
                    power: 527,
                    torque: 881,
                    maxPowerRPM: 6000,
                    maxTorqueRPM: 4000,
                    redline: 6200,
                    dragCoefficient: 0.35,
                    downforceCoefficient: 0.05,
                    frontalArea: 2.6,
                    tireGrip: 1.15,
                    tireStiffness: 22,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.85,
                    torsionalRigidity: 18000
                },
                color: 0xff3300,
                secondaryColor: 0x1a1a1a,
                wheelColor: 0x1a1a1a,
                brakeColor: 0xff0000,
                bodyType: 'muscle',
                paint: { metallic: 0.9, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.1 },
                description: 'Raw American muscle. Heavy but powerful, perfect for high-speed drifting.'
            },
            charger_rt: {
                id: 'charger_rt',
                name: 'Dodge Charger R/T Scat Pack',
                category: 'Muscle',
                drivetrain: 'RWD',
                specs: {
                    mass: 1950,
                    power: 358,
                    torque: 644,
                    maxPowerRPM: 6100,
                    maxTorqueRPM: 4100,
                    redline: 6200,
                    dragCoefficient: 0.35,
                    downforceCoefficient: 0.05,
                    frontalArea: 2.6,
                    tireGrip: 1.1,
                    tireStiffness: 20,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.88,
                    torsionalRigidity: 19000
                },
                color: 0x0066ff,
                secondaryColor: 0xffffff,
                wheelColor: 0x2a2a2a,
                brakeColor: 0x0066ff,
                bodyType: 'sedan',
                paint: { metallic: 0.85, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.15 },
                description: 'Balanced muscle car with great drift potential.'
            },
            audi_s3: {
                id: 'audi_s3',
                name: 'Audi S3 Sedan',
                category: 'Sport Compact',
                drivetrain: 'AWD',
                specs: {
                    mass: 1550,
                    power: 228,
                    torque: 400,
                    maxPowerRPM: 5500,
                    maxTorqueRPM: 2000,
                    redline: 6800,
                    dragCoefficient: 0.30,
                    downforceCoefficient: 0.12,
                    frontalArea: 2.2,
                    tireGrip: 1.3,
                    tireStiffness: 28,
                    diffType: 'awd',
                    hasTurbo: true,
                    maxBoost: 1.8,
                    chassisFlex: 0.92,
                    torsionalRigidity: 22000
                },
                color: 0x0099ff,
                secondaryColor: 0x111111,
                wheelColor: 0x333333,
                brakeColor: 0x0099ff,
                bodyType: 'sedan',
                paint: { metallic: 0.9, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.1 },
                description: 'Turbo AWD precision. Quick transitions, great for technical courses.'
            },
            audi_rs3: {
                id: 'audi_rs3',
                name: 'Audi RS3',
                category: 'Sport Compact',
                drivetrain: 'AWD',
                specs: {
                    mass: 1575,
                    power: 294,
                    torque: 500,
                    maxPowerRPM: 5800,
                    maxTorqueRPM: 2250,
                    redline: 7000,
                    dragCoefficient: 0.31,
                    downforceCoefficient: 0.15,
                    frontalArea: 2.2,
                    tireGrip: 1.35,
                    tireStiffness: 30,
                    diffType: 'awd',
                    hasTurbo: true,
                    maxBoost: 2.2,
                    chassisFlex: 0.94,
                    torsionalRigidity: 24000
                },
                color: 0xffcc00,
                secondaryColor: 0x111111,
                wheelColor: 0x1a1a1a,
                brakeColor: 0xffcc00,
                bodyType: 'sedan',
                paint: { metallic: 0.92, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.08 },
                description: 'Ultimate compact weapon. Turbo 5-cylinder fury with AWD grip.'
            },
            bmw_m3: {
                id: 'bmw_m3',
                name: 'BMW M3 Competition (G80)',
                category: 'Sports Sedan',
                drivetrain: 'RWD',
                specs: {
                    mass: 1730,
                    power: 375,
                    torque: 650,
                    maxPowerRPM: 6250,
                    maxTorqueRPM: 2750,
                    redline: 7200,
                    dragCoefficient: 0.31,
                    downforceCoefficient: 0.18,
                    frontalArea: 2.3,
                    tireGrip: 1.25,
                    tireStiffness: 27,
                    diffType: 'lsd',
                    hasTurbo: true,
                    maxBoost: 1.7,
                    chassisFlex: 0.9,
                    torsionalRigidity: 23000
                },
                color: 0x00cc44,
                secondaryColor: 0x0a0a0a,
                wheelColor: 0x1a1a1a,
                brakeColor: 0x00cc44,
                bodyType: 'sedan',
                paint: { metallic: 0.88, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.12 },
                description: 'Track-bred RWD sedan. Perfect 50/50 balance for drifting.'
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
                    dragCoefficient: 0.30,
                    downforceCoefficient: 0.15,
                    frontalArea: 2.1,
                    tireGrip: 1.2,
                    tireStiffness: 26,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.95,
                    torsionalRigidity: 17000
                },
                color: 0xff6600,
                secondaryColor: 0x000000,
                wheelColor: 0x222222,
                brakeColor: 0xff6600,
                bodyType: 'coupe',
                paint: { metallic: 0.85, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.15 },
                description: 'Classic Z-car. High-revving NA V6, legendary drift pedigree.'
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
                    downforceCoefficient: 0.10,
                    frontalArea: 2.0,
                    tireGrip: 1.15,
                    tireStiffness: 24,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.96,
                    torsionalRigidity: 15000
                },
                color: 0xff3366,
                secondaryColor: 0x111111,
                wheelColor: 0x333333,
                brakeColor: 0xff3366,
                bodyType: 'coupe',
                paint: { metallic: 0.82, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.18 },
                description: 'Lightweight, balanced, affordable. The modern drift king.'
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
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.98,
                    torsionalRigidity: 12000
                },
                color: 0xcc0000,
                secondaryColor: 0x000000,
                wheelColor: 0x444444,
                brakeColor: 0xcc0000,
                bodyType: 'roadster',
                paint: { metallic: 0.85, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.15 },
                description: 'Ultra-light, perfect balance. Momentum drifting at its finest.'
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
                    torsionalRigidity: 28000
                },
                color: 0xb70000,
                secondaryColor: 0x1a1a1a,
                wheelColor: 0x0a0a0a,
                brakeColor: 0xb70000,
                bodyType: 'coupe',
                paint: { metallic: 0.95, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.05 },
                description: 'Godzilla. AWD launch control, telemetry-driven precision, ultimate grip.'
            },
            porsche_911_gt3: {
                id: 'porsche_911_gt3',
                name: 'Porsche 911 GT3 (992)',
                category: 'Sports Coupe',
                drivetrain: 'RWD',
                specs: {
                    mass: 1415,
                    power: 375,
                    torque: 470,
                    maxPowerRPM: 8400,
                    maxTorqueRPM: 6100,
                    redline: 9000,
                    dragCoefficient: 0.33,
                    downforceCoefficient: 0.42,
                    frontalArea: 1.9,
                    tireGrip: 1.4,
                    tireStiffness: 34,
                    diffType: 'lsd',
                    hasTurbo: false,
                    maxBoost: 0,
                    chassisFlex: 0.96,
                    torsionalRigidity: 30000
                },
                color: 0xf0c000,
                secondaryColor: 0x0a0a0a,
                wheelColor: 0x1a1a1a,
                brakeColor: 0xf0c000,
                bodyType: 'coupe',
                paint: { metallic: 0.9, roughness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.1 },
                description: 'Naturally aspirated flat-6 screaming to 9000 RPM. Rear-engine dynamics.'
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
                    torsionalRigidity: 20000
                },
                color: 0xffcc00,
                secondaryColor: 0x111111,
                wheelColor: 0x222222,
                brakeColor: 0xffcc00,
                bodyType: 'coupe',
                paint: { metallic: 0.88, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.12 },
                description: 'Legendary 2JZ inline-6. Tuner favorite with endless aftermarket potential.'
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
                    dragCoefficient: 0.30,
                    downforceCoefficient: 0.15,
                    frontalArea: 1.8,
                    tireGrip: 1.2,
                    tireStiffness: 26,
                    diffType: 'lsd',
                    hasTurbo: true,
                    maxBoost: 0.8,
                    chassisFlex: 0.92,
                    torsionalRigidity: 16000
                },
                color: 0xff0000,
                secondaryColor: 0x000000,
                wheelColor: 0x444444,
                brakeColor: 0xff0000,
                bodyType: 'coupe',
                paint: { metallic: 0.85, roughness: 0.2, clearcoat: 1.0, clearcoatRoughness: 0.15 },
                description: 'Rotary engine wail. Lightweight, balanced, perfect drift machine.'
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

        // Body with PBR material
        const bodyGeo = this.createBodyGeometry(car.bodyType);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: car.color,
            metalness: car.paint.metallic,
            roughness: car.paint.roughness,
            clearcoat: car.paint.clearcoat,
            clearcoatRoughness: car.paint.clearcoatRoughness,
            envMap: this.envMap,
            envMapIntensity: 1.2
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        body.name = 'body';
        body.userData = { paint: car.paint };
        group.add(body);

        // Clearcoat layer for extra gloss
        const clearcoatGeo = this.createBodyGeometry(car.bodyType);
        const clearcoatMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            metalness: 0,
            roughness: 0.05,
            transparent: true,
            opacity: 0.15,
            envMap: this.envMap,
            envMapIntensity: 0.8
        });
        const clearcoat = new THREE.Mesh(clearcoatGeo, clearcoatMat);
        clearcoat.name = 'clearcoat';
        group.add(clearcoat);

        // Roof/Windows with tinted glass
        const roofGeo = this.createRoofGeometry(car.bodyType);
        const roofMat = new THREE.MeshStandardMaterial({
            color: 0x0a0a1a,
            metalness: 0.05,
            roughness: 0.02,
            transmission: 0.85,
            thickness: 0.02,
            ior: 1.52,
            transparent: true,
            opacity: 0.25,
            envMap: this.envMap,
            envMapIntensity: 1.0
        });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.castShadow = true;
        roof.receiveShadow = true;
        roof.name = 'roof';
        group.add(roof);

        // Wheels with brake glow effect
        const wheelPositions = [
            [-1.25, 0.38, 1.55],   // FL
            [1.25, 0.38, 1.55],    // FR
            [-1.25, 0.38, -1.55],  // RL
            [1.25, 0.38, -1.55]    // RR
        ];

        const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 32);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({
            color: car.wheelColor,
            metalness: 0.95,
            roughness: 0.15
        });
        const tireMat = new THREE.MeshStandardMaterial({
            color: 0x0a0a0a,
            roughness: 0.95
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
            const rimGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 32);
            rimGeo.rotateZ(Math.PI / 2);
            const rim = new THREE.Mesh(rimGeo, wheelMat);
            rim.castShadow = true;
            wheelGroup.add(rim);

            // Tire
            const tire = new THREE.Mesh(wheelGeo, tireMat);
            tire.castShadow = true;
            wheelGroup.add(tire);

            // Brake caliper
            const caliperGeo = new THREE.BoxGeometry(0.18, 0.14, 0.1);
            const caliperMat = new THREE.MeshStandardMaterial({
                color: car.brakeColor,
                metalness: 0.7,
                roughness: 0.3
            });
            const caliper = new THREE.Mesh(caliperGeo, caliperMat);
            caliper.position.set(0, 0, 0.19);
            caliper.castShadow = true;
            wheelGroup.add(caliper);

            // Brake disc (glows when hot)
            const discGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.04, 32);
            discGeo.rotateZ(Math.PI / 2);
            const discMat = new THREE.MeshStandardMaterial({
                color: 0x222222,
                metalness: 0.9,
                roughness: 0.2
            });
            const disc = new THREE.Mesh(discGeo, discMat);
            disc.position.set(0, 0, 0.03);
            disc.castShadow = true;
            wheelGroup.add(disc);

            // Brake glow (emissive, increases with heat)
            const glowGeo = new THREE.CylinderGeometry(0.365, 0.365, 0.045, 32);
            glowGeo.rotateZ(Math.PI / 2);
            const glow = new THREE.Mesh(glowGeo, brakeGlowMat);
            glow.position.set(0, 0, 0.055);
            glow.name = 'brakeGlow';
            wheelGroup.add(glow);

            wheelGroup.position.set(pos[0], pos[1], pos[2]);
            wheelGroup.name = `wheel_${i}`;
            wheelGroup.userData = { disc, glow, caliper };
            group.add(wheelGroup);
            wheels.push(wheelGroup);
        });

        // Exhaust tips
        const exhaustGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.3, 16);
        const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9, roughness: 0.2 });
        const exhaustL = new THREE.Mesh(exhaustGeo, exhaustMat);
        exhaustL.rotation.x = Math.PI / 2;
        exhaustL.position.set(-1.1, 0.25, -2.2);
        exhaustL.castShadow = true;
        group.add(exhaustL);

        const exhaustR = exhaustL.clone();
        exhaustR.position.set(1.1, 0.25, -2.2);
        group.add(exhaustR);

        group.userData = { wheels, carSpec: car, brakeGlowIntensity: 0 };
        return group;
    }

    applyEnvMapToMesh(mesh) {
        mesh.traverse((child) => {
            if (child.isMesh && child.material) {
                if (child.material.envMap !== this.envMap) {
                    child.material.envMap = this.envMap;
                    child.material.envMapIntensity = child.userData?.paint ? 1.2 : 0.8;
                    child.material.needsUpdate = true;
                }
            }
        });
    }

    createBodyGeometry(type) {
        const geometries = {
            muscle: () => {
                const geo = new THREE.BoxGeometry(2.1, 1.25, 5.0);
                const positions = geo.attributes.position;
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    if (z > 1.8) {
                        positions.setX(i, x * (1 - (z - 1.8) / 2.4 * 0.35));
                        positions.setY(i, y * (1 - (z - 1.8) / 2.4 * 0.25));
                    }
                    if (z < -1.8) {
                        positions.setX(i, x * (1 - (-1.8 - z) / 2.4 * 0.3));
                        positions.setY(i, y * (1 - (-1.8 - z) / 2.4 * 0.2));
                    }
                    if (y > 0.3 && Math.abs(z) < 1.8) {
                        positions.setY(i, 0.3 + (y - 0.3) * 0.85);
                    }
                }
                geo.computeVertexNormals();
                return geo;
            },
            sedan: () => {
                const geo = new THREE.BoxGeometry(1.95, 1.15, 4.8);
                const positions = geo.attributes.position;
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    if (z > 1.6) {
                        positions.setX(i, x * (1 - (z - 1.6) / 2.4 * 0.4));
                        positions.setY(i, y * (1 - (z - 1.6) / 2.4 * 0.35));
                    }
                    if (z < -1.6) {
                        positions.setX(i, x * (1 - (-1.6 - z) / 2.4 * 0.35));
                        positions.setY(i, y * (1 - (-1.6 - z) / 2.4 * 0.25));
                    }
                    if (y > 0.2 && Math.abs(z) < 1.6) {
                        positions.setY(i, 0.2 + (y - 0.2) * 0.75);
                    }
                }
                geo.computeVertexNormals();
                return geo;
            },
            coupe: () => {
                const geo = new THREE.BoxGeometry(1.9, 1.05, 4.5);
                const positions = geo.attributes.position;
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    if (z > 1.4) {
                        positions.setX(i, x * (1 - (z - 1.4) / 2.2 * 0.45));
                        positions.setY(i, y * (1 - (z - 1.4) / 2.2 * 0.45));
                    }
                    if (z < -1.4) {
                        positions.setX(i, x * (1 - (-1.4 - z) / 2.2 * 0.4));
                        positions.setY(i, y * (1 - (-1.4 - z) / 2.2 * 0.35));
                    }
                    if (y > 0.15 && Math.abs(z) < 1.4) {
                        positions.setY(i, 0.15 + (y - 0.15) * 0.65);
                    }
                }
                geo.computeVertexNormals();
                return geo;
            },
            roadster: () => {
                const geo = new THREE.BoxGeometry(1.8, 1.0, 4.2);
                const positions = geo.attributes.position;
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    if (z > 1.2) {
                        positions.setX(i, x * (1 - (z - 1.2) / 2.0 * 0.45));
                        positions.setY(i, y * (1 - (z - 1.2) / 2.0 * 0.5));
                    }
                    if (z < -1.2) {
                        positions.setX(i, x * (1 - (-1.2 - z) / 2.0 * 0.4));
                        positions.setY(i, y * (1 - (-1.2 - z) / 2.0 * 0.45));
                    }
                    if (y > 0.1 && Math.abs(z) < 1.2) {
                        positions.setY(i, 0.1 + (y - 0.1) * 0.45);
                    }
                }
                geo.computeVertexNormals();
                return geo;
            }
        };
        return geometries[type] ? geometries[type]() : geometries.muscle();
    }

    createRoofGeometry(type) {
        const geometries = {
            muscle: () => new THREE.BoxGeometry(1.7, 0.45, 3.0),
            sedan: () => new THREE.BoxGeometry(1.6, 0.4, 2.8),
            coupe: () => new THREE.BoxGeometry(1.5, 0.35, 2.4),
            roadster: () => new THREE.BoxGeometry(1.4, 0.3, 2.0)
        };
        const geo = geometries[type] ? geometries[type]() : geometries.muscle();
        geo.translate(0, 0.55, -0.2);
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
                        glow.material.opacity = glowIntensity * 0.6;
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
}
