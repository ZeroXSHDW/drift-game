// Car Manager - Handles car selection, specs, and visual models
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
    
    defineCars() {
        this.cars = {
            charger: {
                id: 'charger',
                name: 'Dodge Charger SRT Hellcat',
                category: 'Muscle',
                drivetrain: 'RWD',
                specs: {
                    mass: 2080,
                    power: 527, // kW (717 hp)
                    torque: 881, // Nm (650 lb-ft)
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
                wheelColor: 0x222222,
                bodyType: 'muscle',
                description: 'Raw American muscle. Heavy but powerful, perfect for high-speed drifting.'
            },
            charger_rt: {
                id: 'charger_rt',
                name: 'Dodge Charger R/T Scat Pack',
                category: 'Muscle',
                drivetrain: 'RWD',
                specs: {
                    mass: 1950,
                    power: 358, // kW (485 hp)
                    torque: 644, // Nm (475 lb-ft)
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
                wheelColor: 0x333333,
                bodyType: 'muscle',
                description: 'Balanced muscle car with great drift potential.'
            },
            audi_s3: {
                id: 'audi_s3',
                name: 'Audi S3 Sedan',
                category: 'Sport Compact',
                drivetrain: 'AWD',
                specs: {
                    mass: 1550,
                    power: 228, // kW (310 hp)
                    torque: 400, // Nm (295 lb-ft)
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
                wheelColor: 0x444444,
                bodyType: 'sedan',
                description: 'Turbo AWD precision. Quick transitions, great for technical courses.'
            },
            audi_rs3: {
                id: 'audi_rs3',
                name: 'Audi RS3',
                category: 'Sport Compact',
                drivetrain: 'AWD',
                specs: {
                    mass: 1575,
                    power: 294, // kW (400 hp)
                    torque: 500, // Nm (369 lb-ft)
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
                wheelColor: 0x222222,
                bodyType: 'sedan',
                description: 'Ultimate compact weapon. Turbo 5-cylinder fury with AWD grip.'
            },
            bmw_m3: {
                id: 'bmw_m3',
                name: 'BMW M3 Competition (G80)',
                category: 'Sports Sedan',
                drivetrain: 'RWD',
                specs: {
                    mass: 1730,
                    power: 375, // kW (510 hp)
                    torque: 650, // Nm (479 lb-ft)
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
                bodyType: 'sedan',
                description: 'Track-bred RWD sedan. Perfect 50/50 balance for drifting.'
            },
            nissan_370z: {
                id: 'nissan_370z',
                name: 'Nissan 370Z Nismo',
                category: 'Sports Coupe',
                drivetrain: 'RWD',
                specs: {
                    mass: 1520,
                    power: 257, // kW (350 hp)
                    torque: 374, // Nm (276 lb-ft)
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
                bodyType: 'coupe',
                description: 'Classic Z-car. High-revving NA V6, legendary drift pedigree.'
            },
            toyota_gr86: {
                id: 'toyota_gr86',
                name: 'Toyota GR86',
                category: 'Sports Coupe',
                drivetrain: 'RWD',
                specs: {
                    mass: 1270,
                    power: 171, // kW (228 hp)
                    torque: 250, // Nm (184 lb-ft)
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
                bodyType: 'coupe',
                description: 'Lightweight, balanced, affordable. The modern drift king.'
            },
            mazda_mx5: {
                id: 'mazda_mx5',
                name: 'Mazda MX-5 Miata ND2',
                category: 'Roadster',
                drivetrain: 'RWD',
                specs: {
                    mass: 1060,
                    power: 135, // kW (181 hp)
                    torque: 205, // Nm (151 lb-ft)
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
                bodyType: 'roadster',
                description: 'Ultra-light, perfect balance. Momentum drifting at its finest.'
            },
            nissan_gt_r: {
                id: 'nissan_gt_r',
                name: 'Nissan GT-R R35',
                category: 'Supercar',
                drivetrain: 'AWD',
                specs: {
                    mass: 1745,
                    power: 419, // kW (565 hp)
                    torque: 633, // Nm (467 lb-ft)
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
                bodyType: 'coupe',
                description: 'Godzilla. AWD launch control, telemetry-driven precision, ultimate grip.'
            },
            porsche_911_gt3: {
                id: 'porsche_911_gt3',
                name: 'Porsche 911 GT3 (992)',
                category: 'Sports Coupe',
                drivetrain: 'RWD',
                specs: {
                    mass: 1415,
                    power: 375, // kW (510 hp)
                    torque: 470, // Nm (347 lb-ft)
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
                bodyType: 'coupe',
                description: 'Naturally aspirated flat-6 screaming to 9000 RPM. Rear-engine dynamics.'
            },
            toyota_supra: {
                id: 'toyota_supra',
                name: 'Toyota Supra Mk4',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 1470,
                    power: 235, // kW (320 hp)
                    torque: 427, // Nm (315 lb-ft)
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
                bodyType: 'coupe',
                description: 'Legendary 2JZ inline-6. Tuner favorite with endless aftermarket potential.'
            },
            mazda_rx7: {
                id: 'mazda_rx7',
                name: 'Mazda RX-7 FD',
                category: 'JDM Icon',
                drivetrain: 'RWD',
                specs: {
                    mass: 1280,
                    power: 182, // kW (247 hp)
                    torque: 213, // Nm (157 lb-ft)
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
                bodyType: 'coupe',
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
        
        // Body
        const bodyGeo = this.createBodyGeometry(car.bodyType);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: car.color,
            metalness: 0.8,
            roughness: 0.2,
            clearcoat: 1,
            clearcoatRoughness: 0.1
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        body.name = 'body';
        group.add(body);
        
        // Roof/Windows
        const roofGeo = this.createRoofGeometry(car.bodyType);
        const roofMat = new THREE.MeshStandardMaterial({
            color: 0x111133,
            metalness: 0.1,
            roughness: 0.1,
            transmission: 0.8,
            thickness: 0.01,
            ior: 1.5,
            transparent: true,
            opacity: 0.3
        });
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.castShadow = true;
        roof.name = 'roof';
        group.add(roof);
        
        // Wheels
        const wheelPositions = [
            [-1.2, 0.35, 1.5],   // FL
            [1.2, 0.35, 1.5],    // FR
            [-1.2, 0.35, -1.5],  // RL
            [1.2, 0.35, -1.5]    // RR
        ];
        
        const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.22, 16);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({
            color: car.wheelColor,
            metalness: 0.9,
            roughness: 0.2
        });
        const tireMat = new THREE.MeshStandardMaterial({
            color: 0x111111,
            roughness: 0.9
        });
        
        const wheels = [];
        wheelPositions.forEach((pos, i) => {
            const wheelGroup = new THREE.Group();
            
            // Rim
            const rimGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 16);
            rimGeo.rotateZ(Math.PI / 2);
            const rim = new THREE.Mesh(rimGeo, wheelMat);
            rim.castShadow = true;
            wheelGroup.add(rim);
            
            // Tire
            const tire = new THREE.Mesh(wheelGeo, tireMat);
            tire.castShadow = true;
            wheelGroup.add(tire);
            
            // Brake caliper
            const caliperGeo = new THREE.BoxGeometry(0.15, 0.12, 0.08);
            const caliperMat = new THREE.MeshStandardMaterial({
                color: car.color,
                metalness: 0.7,
                roughness: 0.3
            });
            const caliper = new THREE.Mesh(caliperGeo, caliperMat);
            caliper.position.set(0, 0, 0.16);
            wheelGroup.add(caliper);
            
            wheelGroup.position.set(pos[0], pos[1], pos[2]);
            wheelGroup.name = `wheel_${i}`;
            group.add(wheelGroup);
            wheels.push(wheelGroup);
        });
        
        group.userData = { wheels, carSpec: car };
        return group;
    }
    
    createBodyGeometry(type) {
        const geometries = {
            muscle: () => {
                const geo = new THREE.BoxGeometry(2.0, 1.2, 4.8);
                // Shape the muscle car
                const positions = geo.attributes.position;
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    
                    // Taper front and rear
                    if (z > 1.5) {
                        positions.setX(i, x * (1 - (z - 1.5) / 2.5 * 0.3));
                        positions.setY(i, y * (1 - (z - 1.5) / 2.5 * 0.2));
                    }
                    if (z < -1.5) {
                        positions.setX(i, x * (1 - (-1.5 - z) / 2.5 * 0.25));
                        positions.setY(i, y * (1 - (-1.5 - z) / 2.5 * 0.15));
                    }
                    // Roofline
                    if (y > 0.2 && Math.abs(z) < 1.5) {
                        positions.setY(i, 0.2 + (y - 0.2) * 0.8);
                    }
                }
                geo.computeVertexNormals();
                return geo;
            },
            sedan: () => {
                const geo = new THREE.BoxGeometry(1.85, 1.1, 4.6);
                const positions = geo.attributes.position;
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    
                    if (z > 1.4) {
                        positions.setX(i, x * (1 - (z - 1.4) / 2.3 * 0.35));
                        positions.setY(i, y * (1 - (z - 1.4) / 2.3 * 0.3));
                    }
                    if (z < -1.4) {
                        positions.setX(i, x * (1 - (-1.4 - z) / 2.3 * 0.3));
                        positions.setY(i, y * (1 - (-1.4 - z) / 2.3 * 0.2));
                    }
                    if (y > 0.15 && Math.abs(z) < 1.4) {
                        positions.setY(i, 0.15 + (y - 0.15) * 0.7);
                    }
                }
                geo.computeVertexNormals();
                return geo;
            },
            coupe: () => {
                const geo = new THREE.BoxGeometry(1.8, 1.0, 4.3);
                const positions = geo.attributes.position;
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    
                    if (z > 1.2) {
                        positions.setX(i, x * (1 - (z - 1.2) / 2.1 * 0.4));
                        positions.setY(i, y * (1 - (z - 1.2) / 2.1 * 0.4));
                    }
                    if (z < -1.2) {
                        positions.setX(i, x * (1 - (-1.2 - z) / 2.1 * 0.35));
                        positions.setY(i, y * (1 - (-1.2 - z) / 2.1 * 0.3));
                    }
                    if (y > 0.1 && Math.abs(z) < 1.2) {
                        positions.setY(i, 0.1 + (y - 0.1) * 0.6);
                    }
                }
                geo.computeVertexNormals();
                return geo;
            },
            roadster: () => {
                const geo = new THREE.BoxGeometry(1.7, 0.95, 4.0);
                const positions = geo.attributes.position;
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    
                    if (z > 1.0) {
                        positions.setX(i, x * (1 - (z - 1.0) / 2.0 * 0.4));
                        positions.setY(i, y * (1 - (z - 1.0) / 2.0 * 0.5));
                    }
                    if (z < -1.0) {
                        positions.setX(i, x * (1 - (-1.0 - z) / 2.0 * 0.35));
                        positions.setY(i, y * (1 - (-1.0 - z) / 2.0 * 0.4));
                    }
                    if (y > 0.05 && Math.abs(z) < 1.0) {
                        positions.setY(i, 0.05 + (y - 0.05) * 0.4);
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
            muscle: () => new THREE.BoxGeometry(1.6, 0.4, 2.8),
            sedan: () => new THREE.BoxGeometry(1.5, 0.35, 2.6),
            coupe: () => new THREE.BoxGeometry(1.4, 0.3, 2.2),
            roadster: () => new THREE.BoxGeometry(1.3, 0.25, 1.8)
        };
        
        const geo = geometries[type] ? geometries[type]() : geometries.muscle();
        geo.translate(0, 0.5, -0.2);
        return geo;
    }
    
    selectCar(carId) {
        if (!this.cars[carId]) return false;

        // Hide current car mesh
        if (this.currentCar && this.carMeshes[this.currentCarId]) {
            this.scene.remove(this.carMeshes[this.currentCarId]);
        }

        // Remove GLTF model if active
        if (this.currentCarId && this.carModelManager) {
            const prevModel = this.carModelManager.getCarModel(this.currentCarId);
            if (prevModel) prevModel.visible = false;
        }

        this.currentCarId = carId;
        this.currentCar = this.cars[carId];

        // Show procedural mesh
        const mesh = this.carMeshes[carId];
        mesh.visible = true;
        this.scene.add(mesh);

        // Show GLTF model if available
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

        // Create physics vehicle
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
        
        // Update wheel rotation
        const vehicle = this.physics?.getVehicle();
        if (vehicle) {
            const wheels = mesh.userData.wheels;
            const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
            
            wheelKeys.forEach((key, i) => {
                if (wheels[i] && vehicle.wheels[key]) {
                    wheels[i].rotation.x = vehicle.wheels[key].rotation;
                    wheels[i].rotation.z = vehicle.wheels[key].steering;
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