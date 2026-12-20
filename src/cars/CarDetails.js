// CarDetails - High-fidelity car details and accessories
// Adds all the small details that make cars feel real

import * as THREE from 'three';

export class CarDetails {
    constructor() {
        this.detailCache = new Map();
    }

    // Create detailed exhaust tips
    createExhaustTips(car, dims, groundY, color) {
        const group = new THREE.Group();

        const exhaustConfigs = this.getExhaustConfig(car.id);

        exhaustConfigs.forEach(config => {
            const tipGroup = new THREE.Group();

            // Main tip body
            const tipGeo = new THREE.CylinderGeometry(
                config.tipRadius * 0.85,
                config.tipRadius,
                config.tipLength,
                24,
                1,
                true
            );
            tipGeo.rotateX(Math.PI / 2);

            const tipMat = new THREE.MeshPhysicalMaterial({
                color: config.tipColor || 0x8a92a0,
                metalness: 0.98,
                roughness: 0.08,
                clearcoat: 0.3,
                clearcoatRoughness: 0.15,
            });

            const tip = new THREE.Mesh(tipGeo, tipMat);
            tip.castShadow = true;
            tipGroup.add(tip);

            // Inner bore
            const boreGeo = new THREE.CylinderGeometry(
                config.tipRadius * 0.55,
                config.tipRadius * 0.6,
                config.tipLength + 0.02,
                16,
                1,
                true
            );
            boreGeo.rotateX(Math.PI / 2);
            const boreMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
            const bore = new THREE.Mesh(boreGeo, boreMat);
            bore.position.x = -0.01;
            tipGroup.add(bore);

            // Perforated inner tube (for some exhausts)
            if (config.perforated) {
                const perfGeo = new THREE.CylinderGeometry(
                    config.tipRadius * 0.62,
                    config.tipRadius * 0.62,
                    config.tipLength,
                    24,
                    1,
                    true
                );
                perfGeo.rotateX(Math.PI / 2);
                const perfMat = new THREE.MeshStandardMaterial({
                    color: 0x1a1a1a,
                    metalness: 0.8,
                    roughness: 0.4,
                });
                // Add hole pattern via displacement or alpha
                const perf = new THREE.Mesh(perfGeo, perfMat);
                perf.position.x = -0.005;
                tipGroup.add(perf);
            }

            // Position and rotate
            tipGroup.position.set(
                config.x * dims.width * 0.5,
                groundY + config.y,
                config.z * dims.length * 0.5
            );

            // Angle: down and slightly out
            tipGroup.rotation.x = config.angleX || 0.15;
            tipGroup.rotation.y = config.angleY || 0;
            tipGroup.rotation.z = config.angleZ || -0.1;

            group.add(tipGroup);
        });

        return group;
    }

    getExhaustConfig(carId) {
        const configs = {
            nissan_silvia: [
                {
                    x: -0.52,
                    y: 0.18,
                    z: -0.55,
                    tipRadius: 0.048,
                    tipLength: 0.22,
                    angleX: 0.18,
                    angleZ: -0.14,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
            ],
            toyota_supra: [
                {
                    x: -0.48,
                    y: 0.16,
                    z: -0.52,
                    tipRadius: 0.052,
                    tipLength: 0.25,
                    angleX: 0.12,
                    angleZ: -0.08,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
                {
                    x: 0.48,
                    y: 0.16,
                    z: -0.52,
                    tipRadius: 0.052,
                    tipLength: 0.25,
                    angleX: 0.12,
                    angleZ: 0.08,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
            ],
            mazda_rx7: [
                {
                    x: -0.44,
                    y: 0.17,
                    z: -0.5,
                    tipRadius: 0.045,
                    tipLength: 0.2,
                    angleX: 0.15,
                    angleZ: -0.12,
                    tipColor: 0x9aa8b8,
                    perforated: true,
                },
                {
                    x: 0.44,
                    y: 0.17,
                    z: -0.5,
                    tipRadius: 0.045,
                    tipLength: 0.2,
                    angleX: 0.15,
                    angleZ: 0.12,
                    tipColor: 0x9aa8b8,
                    perforated: true,
                },
            ],
            toyota_ae86: [
                {
                    x: -0.55,
                    y: 0.15,
                    z: -0.5,
                    tipRadius: 0.042,
                    tipLength: 0.18,
                    angleX: 0.2,
                    angleZ: -0.18,
                    tipColor: 0x7a7a7a,
                    perforated: false,
                },
            ],
            nissan_gt_r: [
                {
                    x: -0.45,
                    y: 0.14,
                    z: -0.58,
                    tipRadius: 0.055,
                    tipLength: 0.28,
                    angleX: 0.1,
                    angleZ: -0.05,
                    tipColor: 0x8a92a0,
                    perforated: true,
                },
                {
                    x: 0.45,
                    y: 0.14,
                    z: -0.58,
                    tipRadius: 0.055,
                    tipLength: 0.28,
                    angleX: 0.1,
                    angleZ: 0.05,
                    tipColor: 0x8a92a0,
                    perforated: true,
                },
                {
                    x: -0.3,
                    y: 0.12,
                    z: -0.58,
                    tipRadius: 0.038,
                    tipLength: 0.22,
                    angleX: 0.12,
                    angleZ: -0.03,
                    tipColor: 0x8a92a0,
                    perforated: true,
                },
                {
                    x: 0.3,
                    y: 0.12,
                    z: -0.58,
                    tipRadius: 0.038,
                    tipLength: 0.22,
                    angleX: 0.12,
                    angleZ: 0.03,
                    tipColor: 0x8a92a0,
                    perforated: true,
                },
            ],
            bmw_m3: [
                {
                    x: -0.42,
                    y: 0.15,
                    z: -0.52,
                    tipRadius: 0.05,
                    tipLength: 0.24,
                    angleX: 0.12,
                    angleZ: -0.08,
                    tipColor: 0x888888,
                    perforated: false,
                },
                {
                    x: 0.42,
                    y: 0.15,
                    z: -0.52,
                    tipRadius: 0.05,
                    tipLength: 0.24,
                    angleX: 0.12,
                    angleZ: 0.08,
                    tipColor: 0x888888,
                    perforated: false,
                },
                {
                    x: -0.28,
                    y: 0.14,
                    z: -0.52,
                    tipRadius: 0.042,
                    tipLength: 0.2,
                    angleX: 0.14,
                    angleZ: -0.04,
                    tipColor: 0x888888,
                    perforated: false,
                },
                {
                    x: 0.28,
                    y: 0.14,
                    z: -0.52,
                    tipRadius: 0.042,
                    tipLength: 0.2,
                    angleX: 0.14,
                    angleZ: 0.04,
                    tipColor: 0x888888,
                    perforated: false,
                },
            ],
            nissan_370z: [
                {
                    x: -0.4,
                    y: 0.16,
                    z: -0.5,
                    tipRadius: 0.05,
                    tipLength: 0.22,
                    angleX: 0.15,
                    angleZ: -0.1,
                    tipColor: 0x7a7a7a,
                    perforated: true,
                },
                {
                    x: 0.4,
                    y: 0.16,
                    z: -0.5,
                    tipRadius: 0.05,
                    tipLength: 0.22,
                    angleX: 0.15,
                    angleZ: 0.1,
                    tipColor: 0x7a7a7a,
                    perforated: true,
                },
            ],
            charger: [
                {
                    x: -0.58,
                    y: 0.18,
                    z: -0.52,
                    tipRadius: 0.06,
                    tipLength: 0.3,
                    angleX: 0.25,
                    angleZ: -0.15,
                    tipColor: 0x6a6a6a,
                    perforated: false,
                },
                {
                    x: 0.58,
                    y: 0.18,
                    z: -0.52,
                    tipRadius: 0.06,
                    tipLength: 0.3,
                    angleX: 0.25,
                    angleZ: 0.15,
                    tipColor: 0x6a6a6a,
                    perforated: false,
                },
            ],
            mazda_mx5: [
                {
                    x: 0,
                    y: 0.17,
                    z: -0.48,
                    tipRadius: 0.04,
                    tipLength: 0.18,
                    angleX: 0.18,
                    angleZ: 0,
                    tipColor: 0x8a92a0,
                    perforated: false,
                },
            ],
            toyota_gr86: [
                {
                    x: -0.42,
                    y: 0.15,
                    z: -0.5,
                    tipRadius: 0.048,
                    tipLength: 0.2,
                    angleX: 0.15,
                    angleZ: -0.1,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
                {
                    x: 0.42,
                    y: 0.15,
                    z: -0.5,
                    tipRadius: 0.048,
                    tipLength: 0.2,
                    angleX: 0.15,
                    angleZ: 0.1,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
            ],
            nissan_180sx: [
                {
                    x: -0.5,
                    y: 0.17,
                    z: -0.52,
                    tipRadius: 0.045,
                    tipLength: 0.2,
                    angleX: 0.18,
                    angleZ: -0.15,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
            ],
            bmw_e30: [
                {
                    x: -0.48,
                    y: 0.16,
                    z: -0.5,
                    tipRadius: 0.045,
                    tipLength: 0.22,
                    angleX: 0.15,
                    angleZ: -0.1,
                    tipColor: 0x8a92a0,
                    perforated: false,
                },
                {
                    x: 0.48,
                    y: 0.16,
                    z: -0.5,
                    tipRadius: 0.045,
                    tipLength: 0.22,
                    angleX: 0.15,
                    angleZ: 0.1,
                    tipColor: 0x8a92a0,
                    perforated: false,
                },
            ],
            mazda_rx8: [
                {
                    x: -0.4,
                    y: 0.15,
                    z: -0.5,
                    tipRadius: 0.045,
                    tipLength: 0.2,
                    angleX: 0.12,
                    angleZ: -0.08,
                    tipColor: 0x8a92a0,
                    perforated: false,
                },
                {
                    x: 0.4,
                    y: 0.15,
                    z: -0.5,
                    tipRadius: 0.045,
                    tipLength: 0.2,
                    angleX: 0.12,
                    angleZ: 0.08,
                    tipColor: 0x8a92a0,
                    perforated: false,
                },
            ],
            honda_s2000: [
                {
                    x: -0.42,
                    y: 0.16,
                    z: -0.5,
                    tipRadius: 0.048,
                    tipLength: 0.22,
                    angleX: 0.12,
                    angleZ: -0.08,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
                {
                    x: 0.42,
                    y: 0.16,
                    z: -0.5,
                    tipRadius: 0.048,
                    tipLength: 0.22,
                    angleX: 0.12,
                    angleZ: 0.08,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
            ],
            nissan_r32: [
                {
                    x: -0.5,
                    y: 0.16,
                    z: -0.52,
                    tipRadius: 0.05,
                    tipLength: 0.24,
                    angleX: 0.12,
                    angleZ: -0.08,
                    tipColor: 0x8a92a0,
                    perforated: true,
                },
                {
                    x: 0.5,
                    y: 0.16,
                    z: -0.52,
                    tipRadius: 0.05,
                    tipLength: 0.24,
                    angleX: 0.12,
                    angleZ: 0.08,
                    tipColor: 0x8a92a0,
                    perforated: true,
                },
            ],
            toyota_ke70: [
                {
                    x: -0.52,
                    y: 0.15,
                    z: -0.5,
                    tipRadius: 0.038,
                    tipLength: 0.18,
                    angleX: 0.22,
                    angleZ: -0.18,
                    tipColor: 0xaaaaaa,
                    perforated: false,
                },
            ],
            audi_s3: [
                {
                    x: -0.38,
                    y: 0.14,
                    z: -0.5,
                    tipRadius: 0.05,
                    tipLength: 0.2,
                    angleX: 0.1,
                    angleZ: -0.05,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
                {
                    x: 0.38,
                    y: 0.14,
                    z: -0.5,
                    tipRadius: 0.05,
                    tipLength: 0.2,
                    angleX: 0.1,
                    angleZ: 0.05,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
                {
                    x: -0.25,
                    y: 0.12,
                    z: -0.5,
                    tipRadius: 0.035,
                    tipLength: 0.16,
                    angleX: 0.12,
                    angleZ: -0.03,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
                {
                    x: 0.25,
                    y: 0.12,
                    z: -0.5,
                    tipRadius: 0.035,
                    tipLength: 0.16,
                    angleX: 0.12,
                    angleZ: 0.03,
                    tipColor: 0x9aa8b8,
                    perforated: false,
                },
            ],
        };

        return configs[carId] || configs.nissan_silvia;
    }

    // Create side mirrors
    createSideMirrors(car, dims, groundY, bodyMat, carbonMat) {
        const group = new THREE.Group();
        const halfW = dims.width * 0.5;

        [-1, 1].forEach(side => {
            const mirrorGroup = new THREE.Group();

            // Mirror arm
            const armGeo = new THREE.BoxGeometry(0.13, 0.035, 0.07);
            const arm = new THREE.Mesh(armGeo, carbonMat);
            arm.position.set(side * halfW * 0.92, groundY + dims.hoodH + 0.13, dims.length * 0.15);
            mirrorGroup.add(arm);

            // Mirror housing
            const housingGeo = new THREE.BoxGeometry(0.16, 0.085, 0.09);
            const housing = new THREE.Mesh(housingGeo, bodyMat);
            housing.position.set(
                side * halfW * 1.02,
                groundY + dims.hoodH + 0.16,
                dims.length * 0.14
            );
            housing.rotation.y = side * -0.18;
            mirrorGroup.add(housing);

            // Mirror glass (slightly convex)
            const glassGeo = new THREE.SphereGeometry(
                0.07,
                16,
                16,
                0,
                Math.PI * 2,
                0,
                Math.PI * 0.6
            );
            glassGeo.scale(1.2, 1, 0.15);
            const glassMat = new THREE.MeshPhysicalMaterial({
                color: 0x080d16,
                metalness: 0.1,
                roughness: 0.02,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                transparent: true,
                opacity: 0.35,
                envMapIntensity: 2.0,
                side: THREE.DoubleSide,
            });
            const glass = new THREE.Mesh(glassGeo, glassMat);
            glass.position.set(
                side * halfW * 1.09,
                groundY + dims.hoodH + 0.165,
                dims.length * 0.14
            );
            glass.rotation.y = side * -0.18;
            mirrorGroup.add(glass);

            // Turn signal indicator (small LED strip)
            const signalGeo = new THREE.BoxGeometry(0.14, 0.012, 0.008);
            const signalMat = new THREE.MeshBasicMaterial({
                color: 0xff8800,
                emissive: 0xff8800,
                emissiveIntensity: 0.5,
            });
            const signal = new THREE.Mesh(signalGeo, signalMat);
            signal.position.set(
                side * halfW * 1.02,
                groundY + dims.hoodH + 0.13,
                dims.length * 0.19
            );
            mirrorGroup.add(signal);

            group.add(mirrorGroup);
        });

        return group;
    }

    // Create antenna
    createAntenna(car, dims, groundY) {
        const hasAntenna = ![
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
        if (!hasAntenna) {
            return null;
        }

        const group = new THREE.Group();

        // Base
        const baseGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.025, 8);
        const baseMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            metalness: 0.3,
            roughness: 0.7,
        });
        const base = new THREE.Mesh(baseGeo, baseMat);
        base.position.set(-dims.width * 0.38, groundY + dims.roofH + 0.015, dims.length * 0.28);
        group.add(base);

        // Whip
        const whipGeo = new THREE.CylinderGeometry(0.004, 0.001, 0.55, 6);
        whipGeo.translate(0, 0.275, 0);
        const whipMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            metalness: 0.3,
            roughness: 0.7,
        });
        const whip = new THREE.Mesh(whipGeo, whipMat);
        whip.position.copy(base.position);
        whip.position.y += 0.0125;
        group.add(whip);

        // Store for animation
        group.userData.whip = whip;

        return group;
    }

    // Create fuel cap
    createFuelCap(car, dims, groundY, bodyMat) {
        const group = new THREE.Group();
        const halfW = dims.width * 0.5;

        // Fuel flap
        const flapGeo = new THREE.BoxGeometry(0.16, 0.12, 0.01);
        const flap = new THREE.Mesh(flapGeo, bodyMat);
        flap.position.set(halfW + 0.005, groundY + 0.34, -dims.length * 0.28);
        flap.name = 'fuelFlap';
        group.add(flap);

        // Fuel cap
        const capGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.008, 16);
        const capMat = new THREE.MeshStandardMaterial({
            color: 0x888888,
            metalness: 0.85,
            roughness: 0.18,
        });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(halfW + 0.018, groundY + 0.34, -dims.length * 0.28);
        cap.name = 'fuelCap';
        group.add(cap);

        // Lock cylinder
        const lockGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.012, 8);
        const lockMat = new THREE.MeshStandardMaterial({
            color: 0x555555,
            metalness: 0.9,
            roughness: 0.2,
        });
        const lock = new THREE.Mesh(lockGeo, lockMat);
        lock.rotation.x = Math.PI / 2;
        lock.position.set(halfW + 0.018, groundY + 0.34, -dims.length * 0.284);
        group.add(lock);

        return group;
    }

    // Create wipers
    createWipers(car, dims, groundY) {
        const group = new THREE.Group();
        const halfW = dims.width * 0.5;

        // Wiper arms (parked position)
        const armGeo = new THREE.BoxGeometry(0.012, 0.006, 0.45);
        const armMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            metalness: 0.4,
            roughness: 0.6,
        });

        // Left wiper (driver side)
        const leftArm = new THREE.Mesh(armGeo, armMat);
        leftArm.position.set(-halfW * 0.25, groundY + dims.hoodH + 0.03, 0.15);
        leftArm.rotation.z = 0.1;
        group.add(leftArm);

        // Right wiper
        const rightArm = new THREE.Mesh(armGeo, armMat);
        rightArm.position.set(halfW * 0.15, groundY + dims.hoodH + 0.03, 0.1);
        rightArm.rotation.z = -0.08;
        group.add(rightArm);

        // Blades
        const bladeGeo = new THREE.BoxGeometry(0.008, 0.003, 0.38);
        const bladeMat = new THREE.MeshStandardMaterial({
            color: 0x0a0a0a,
            metalness: 0.2,
            roughness: 0.8,
        });

        const leftBlade = new THREE.Mesh(bladeGeo, bladeMat);
        leftBlade.position.set(-halfW * 0.25, groundY + dims.hoodH + 0.01, 0.15);
        leftBlade.rotation.z = 0.1;
        group.add(leftBlade);

        const rightBlade = new THREE.Mesh(bladeGeo, bladeMat);
        rightBlade.position.set(halfW * 0.15, groundY + dims.hoodH + 0.01, 0.1);
        rightBlade.rotation.z = -0.08;
        group.add(rightBlade);

        return group;
    }

    // Create door handles
    createDoorHandles(car, dims, groundY, bodyMat) {
        const group = new THREE.Group();
        const halfW = dims.width * 0.5;

        const handleGeo = new THREE.BoxGeometry(0.11, 0.022, 0.018);
        const handleMat = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            metalness: 0.9,
            roughness: 0.15,
        });

        // Front doors
        [-1, 1].forEach(side => {
            const handle = new THREE.Mesh(handleGeo, handleMat);
            handle.position.set(side * (halfW + 0.006), groundY + dims.hoodH + 0.06, 0.12);
            group.add(handle);

            // Rear door handle (for 4-door cars)
            if (['mazda_rx8', 'audi_s3'].includes(car.id)) {
                const rearHandle = new THREE.Mesh(handleGeo, handleMat);
                rearHandle.position.set(
                    side * (halfW + 0.006),
                    groundY + dims.hoodH + 0.06,
                    -dims.length * 0.2
                );
                group.add(rearHandle);
            }
        });

        return group;
    }

    // Create license plates
    createLicensePlates(car, dims, groundY) {
        const group = new THREE.Group();
        const halfW = dims.width * 0.5;
        const halfL = dims.length * 0.5;

        // Rear plate
        const plateGeo = new THREE.BoxGeometry(0.33, 0.16, 0.004);
        const plateMat = new THREE.MeshStandardMaterial({
            color: 0xf5f5f0,
            metalness: 0.05,
            roughness: 0.9,
        });

        const rearPlate = new THREE.Mesh(plateGeo, plateMat);
        rearPlate.position.set(0, groundY + 0.32, -halfL - 0.015);
        rearPlate.name = 'rearPlate';
        group.add(rearPlate);

        // Front plate (offset)
        const frontPlate = new THREE.Mesh(plateGeo, plateMat);
        frontPlate.position.set(-halfW * 0.48, groundY + 0.24, halfL + 0.015);
        frontPlate.name = 'frontPlate';
        group.add(frontPlate);

        return group;
    }

    // Create tow hook
    createTowHook(car, dims, groundY) {
        const group = new THREE.Group();
        const halfW = dims.width * 0.5;
        const halfL = dims.length * 0.5;

        const hookGeo = new THREE.TorusGeometry(0.035, 0.01, 8, 16, Math.PI * 1.5);
        const hookMat = new THREE.MeshStandardMaterial({
            color: car.towHookColor || 0xff2a1a,
            metalness: 0.8,
            roughness: 0.25,
            emissive: car.towHookColor || 0xff2a1a,
            emissiveIntensity: 0.3,
        });

        const hook = new THREE.Mesh(hookGeo, hookMat);
        hook.position.set(halfW * 0.42, groundY + 0.18, halfL + 0.07);
        hook.rotation.y = -0.14;
        hook.name = 'towHook';
        group.add(hook);

        return group;
    }

    // Create roof rails
    createRoofRails(car, dims, groundY) {
        if (!['audi_s3', 'nissan_r32', 'nissan_gt_r'].includes(car.id)) {
            return null;
        }

        const group = new THREE.Group();
        const halfW = dims.width * 0.5;
        const cabinLen = dims.length * 0.4;

        const railGeo = new THREE.CylinderGeometry(0.018, 0.018, cabinLen, 12);
        const railMat = new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            metalness: 0.7,
            roughness: 0.3,
        });

        [-1, 1].forEach(side => {
            const rail = new THREE.Mesh(railGeo, railMat);
            rail.rotation.z = Math.PI / 2;
            rail.position.set(side * halfW * 0.72, groundY + dims.roofH + 0.01, 0);
            group.add(rail);
        });

        // Cross bars
        const crossGeo = new THREE.CylinderGeometry(0.015, 0.015, dims.width * 0.48, 10);
        for (let i = 0; i < 2; i++) {
            const cross = new THREE.Mesh(crossGeo, railMat);
            cross.position.set(
                0,
                groundY + dims.roofH + 0.028,
                -cabinLen * 0.35 + i * cabinLen * 0.7
            );
            group.add(cross);
        }

        return group;
    }

    // Create shark fin antenna
    createSharkFin(car, dims, groundY, bodyMat) {
        if (
            ![
                'bmw_m3',
                'toyota_gr86',
                'nissan_silvia',
                'toyota_supra',
                'nissan_gt_r',
                'nissan_r32',
                'nissan_370z',
                'honda_s2000',
                'mazda_rx8',
                'audi_s3',
            ].includes(car.id)
        ) {
            return null;
        }

        const group = new THREE.Group();
        const cabinLen = car.bodyType === 'sedan' ? dims.length * 0.48 : dims.length * 0.46;

        const finGeo = new THREE.ConeGeometry(0.045, 0.12, 8);
        finGeo.rotateX(-Math.PI / 2);
        const fin = new THREE.Mesh(finGeo, bodyMat);
        fin.position.set(0, groundY + dims.roofH + 0.06, -cabinLen * 0.25);
        fin.name = 'sharkFin';
        group.add(fin);

        // Base
        const baseGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.015, 12);
        const base = new THREE.Mesh(baseGeo, bodyMat);
        base.position.set(0, groundY + dims.roofH, -cabinLen * 0.25);
        group.add(base);

        return group;
    }
}

export const carDetails = new CarDetails();
