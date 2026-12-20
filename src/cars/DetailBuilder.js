// CarDetailBuilder - Reference-grade car visual details
import * as THREE from 'three';

export class CarDetailBuilder {
    constructor() {
        this.detailCache = new Map();
    }

    addPanelGaps(carGroup, bodyType, dimensions) {
        const { width, length, height } = dimensions;
        const gapWidth = 0.003;
        const gapDepth = 0.005;
        const material = new THREE.MeshStandardMaterial({
            color: 0x0a0a0a,
            roughness: 0.9,
            metalness: 0.1,
        });

        const gaps = [];
        const positions = [
            { x: 0, y: height * 0.3, z: length * 0.45, rot: 0 }, // Hood front
            { x: 0, y: height * 0.3, z: -length * 0.45, rot: 0 }, // Trunk rear
            { x: width * 0.5, y: height * 0.25, z: 0, rot: Math.PI / 2 }, // Door right
            { x: -width * 0.5, y: height * 0.25, z: 0, rot: Math.PI / 2 }, // Door left
        ];

        positions.forEach(pos => {
            const geo = new THREE.BoxGeometry(gapWidth, height * 0.4, length * 0.1);
            const mesh = new THREE.Mesh(geo, material);
            mesh.position.set(pos.x, pos.y, pos.z);
            mesh.rotation.y = pos.rot;
            carGroup.add(mesh);
            gaps.push(mesh);
        });

        return gaps;
    }

    addLightingUnits(carGroup, bodyType, dimensions) {
        const lights = [];
        const { width, length, height } = dimensions;

        // Headlights
        const headlightGeo = new THREE.BoxGeometry(0.25, 0.08, 0.12);
        const headlightMat = new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            transmission: 0.9,
            thickness: 0.05,
            roughness: 0.05,
            metalness: 0.0,
            clearcoat: 1.0,
            clearcoatRoughness: 0.05,
        });

        const headlightInnerMat = new THREE.MeshStandardMaterial({
            color: 0xffcc00,
            emissive: 0xffcc00,
            emissiveIntensity: 2.0,
        });

        [-1, 1].forEach(side => {
            const housing = new THREE.Mesh(headlightGeo, headlightMat);
            housing.position.set(side * width * 0.52, height * 0.15, length * 0.48);
            carGroup.add(housing);

            const inner = new THREE.Mesh(
                new THREE.BoxGeometry(0.22, 0.06, 0.08),
                headlightInnerMat
            );
            inner.position.set(side * width * 0.52, height * 0.15, length * 0.51);
            carGroup.add(inner);
            lights.push({ housing, inner, type: 'headlight', side });
        });

        // Taillights
        const taillightGeo = new THREE.BoxGeometry(0.35, 0.1, 0.06);
        const taillightMat = new THREE.MeshPhysicalMaterial({
            color: 0xff0000,
            transmission: 0.8,
            thickness: 0.04,
            roughness: 0.1,
        });

        [-1, 1].forEach(side => {
            const housing = new THREE.Mesh(taillightGeo, taillightMat);
            housing.position.set(side * width * 0.48, height * 0.15, -length * 0.48);
            carGroup.add(housing);
            lights.push({ housing, type: 'taillight', side });
        });

        // Third brake light
        const thirdBrake = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.3, 0.02, 0.03),
            new THREE.MeshStandardMaterial({
                color: 0xff0000,
                emissive: 0xff0000,
                emissiveIntensity: 3.0,
            })
        );
        thirdBrake.position.set(0, height * 0.5, -length * 0.45);
        carGroup.add(thirdBrake);
        lights.push({ housing: thirdBrake, type: 'third_brake' });

        return lights;
    }

    addBadges(carGroup, carId, bodyType, dimensions) {
        const badges = [];
        const { width, length, height } = dimensions;

        const badgeData = {
            nissan_silvia: { text: 'SILVIA', logo: 'S' },
            toyota_gr86: { text: 'GR86', logo: '86' },
            mazda_rx7: { text: 'RX-7', logo: 'RX7' },
            toyota_ae86: { text: 'AE86', logo: '86' },
            nissan_370z: { text: '370Z', logo: 'Z' },
            bmw_m3: { text: 'M3', logo: 'M' },
            charger: { text: 'CHARGER', logo: 'R/T' },
        };

        const data = badgeData[carId] || {
            text: carId.toUpperCase(),
            logo: carId[0].toUpperCase(),
        };

        // Rear badge
        const rearBadge = this.createBadgeMesh(data.text, 0xcccccc);
        rearBadge.position.set(0, height * 0.2, -length * 0.49);
        rearBadge.rotation.y = Math.PI;
        carGroup.add(rearBadge);
        badges.push(rearBadge);

        // Front badge
        const frontBadge = this.createBadgeMesh(data.logo, 0xcccccc);
        frontBadge.position.set(0, height * 0.15, length * 0.49);
        carGroup.add(frontBadge);
        badges.push(frontBadge);

        // Side badges
        [-1, 1].forEach(side => {
            const sideBadge = this.createBadgeMesh(data.text, 0xcccccc, true);
            sideBadge.position.set(side * width * 0.52, height * 0.25, -length * 0.1);
            sideBadge.rotation.y = side === 1 ? -Math.PI / 2 : Math.PI / 2;
            carGroup.add(sideBadge);
            badges.push(sideBadge);
        });

        return badges;
    }

    createBadgeMesh(text, color, small = false) {
        const canvas = document.createElement('canvas');
        canvas.width = small ? 128 : 256;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'transparent';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.font = `bold ${small ? 32 : 48}px Arial`;
        ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
        ctx.textAlign = 'center';
        ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 16);

        const tex = new THREE.CanvasTexture(canvas);
        const geo = new THREE.PlaneGeometry(small ? 0.15 : 0.25, small ? 0.04 : 0.06);
        const mat = new THREE.MeshStandardMaterial({
            map: tex,
            transparent: true,
            metalness: 0.8,
            roughness: 0.2,
        });
        return new THREE.Mesh(geo, mat);
    }

    addExhaustTips(carGroup, carId, bodyType, dimensions) {
        const tips = [];
        const { width, height, length } = dimensions;

        const exhaustPositions = {
            nissan_silvia: [
                { x: 0.15, y: -0.05 },
                { x: -0.15, y: -0.05 },
            ],
            toyota_gr86: [
                { x: 0.18, y: -0.05 },
                { x: -0.18, y: -0.05 },
            ],
            mazda_rx7: [
                { x: 0.2, y: -0.05 },
                { x: -0.2, y: -0.05 },
            ],
            toyota_ae86: [{ x: 0.1, y: -0.05 }],
            nissan_370z: [
                { x: 0.15, y: -0.05 },
                { x: -0.15, y: -0.05 },
            ],
            bmw_m3: [
                { x: 0.18, y: -0.05 },
                { x: -0.18, y: -0.05 },
            ],
            charger: [
                { x: 0.25, y: -0.05 },
                { x: -0.25, y: -0.05 },
            ],
        };

        const positions = exhaustPositions[carId] || [
            { x: 0.15, y: -0.05 },
            { x: -0.15, y: -0.05 },
        ];

        const tipGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.08, 16);
        const tipMat = new THREE.MeshPhysicalMaterial({
            color: 0x333333,
            metalness: 0.95,
            roughness: 0.15,
            clearcoat: 0.5,
            clearcoatRoughness: 0.1,
        });

        positions.forEach(pos => {
            const tip = new THREE.Mesh(tipGeo, tipMat);
            tip.rotation.x = Math.PI / 2;
            tip.position.set(pos.x, height + pos.y, -length * 0.48);
            carGroup.add(tip);

            // Inner pipe
            const innerGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.1, 12);
            const innerMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a });
            const inner = new THREE.Mesh(innerGeo, innerMat);
            inner.rotation.x = Math.PI / 2;
            inner.position.set(pos.x, height + pos.y, -length * 0.46);
            carGroup.add(inner);

            tips.push({ tip, inner });
        });

        return tips;
    }

    addVisibleSuspension(carGroup, wheelPositions, bodyType) {
        const suspension = [];

        wheelPositions.forEach((pos, i) => {
            const isFront = i < 2;
            const isLeft = i % 2 === 0;
            const side = isLeft ? -1 : 1;

            // Control arms
            const armGeo = new THREE.BoxGeometry(0.02, 0.25, 0.03);
            const armMat = new THREE.MeshStandardMaterial({
                color: 0x4a4a4a,
                metalness: 0.7,
                roughness: 0.4,
            });

            // Lower control arm
            const lowerArm = new THREE.Mesh(armGeo, armMat);
            lowerArm.position.set(pos.x + side * 0.15, pos.y - 0.1, pos.z);
            lowerArm.rotation.z = side * 0.1;
            carGroup.add(lowerArm);
            suspension.push(lowerArm);

            // Upper control arm (shorter)
            const upperArmGeo = new THREE.BoxGeometry(0.018, 0.18, 0.025);
            const upperArm = new THREE.Mesh(upperArmGeo, armMat);
            upperArm.position.set(pos.x + side * 0.1, pos.y + 0.05, pos.z);
            upperArm.rotation.z = side * -0.05;
            carGroup.add(upperArm);
            suspension.push(upperArm);

            // Shock absorber
            const shockGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.35, 8);
            const shockMat = new THREE.MeshPhysicalMaterial({
                color: 0x1a1a2e,
                metalness: 0.8,
                roughness: 0.2,
                clearcoat: 0.3,
            });
            const shock = new THREE.Mesh(shockGeo, shockMat);
            shock.position.set(pos.x + side * 0.12, pos.y - 0.05, pos.z + (isFront ? 0.05 : -0.05));
            carGroup.add(shock);
            suspension.push(shock);

            // Spring
            const springGeo = new THREE.TorusGeometry(0.045, 0.008, 8, 20);
            const springMat = new THREE.MeshStandardMaterial({
                color: 0x88cc00,
                metalness: 0.6,
                roughness: 0.3,
            });
            const spring = new THREE.Mesh(springGeo, springMat);
            spring.rotation.x = Math.PI / 2;
            spring.position.copy(shock.position);
            spring.position.y += 0.05;
            carGroup.add(spring);
            suspension.push(spring);
        });

        return suspension;
    }

    addInteriorDetail(carGroup, bodyType, dimensions) {
        const interior = [];
        const { width, length, height } = dimensions;

        // Dashboard
        const dashGeo = new THREE.BoxGeometry(width * 0.85, 0.15, 0.4);
        const dashMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.8,
            metalness: 0.1,
        });
        const dashboard = new THREE.Mesh(dashGeo, dashMat);
        dashboard.position.set(0, height * 0.35, length * 0.15);
        carGroup.add(dashboard);
        interior.push(dashboard);

        // Steering wheel
        const wheelGeo = new THREE.TorusGeometry(0.15, 0.015, 8, 32);
        const wheelMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.7,
            metalness: 0.2,
        });
        const steeringWheel = new THREE.Mesh(wheelGeo, wheelMat);
        steeringWheel.rotation.x = Math.PI / 2;
        steeringWheel.position.set(-width * 0.25, height * 0.3, length * 0.05);
        carGroup.add(steeringWheel);
        interior.push(steeringWheel);

        // Seats
        const seatGeo = new THREE.BoxGeometry(0.45, 0.5, 0.4);
        const seatMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.9,
            metalness: 0.0,
        });
        [-1, 1].forEach(side => {
            if (side === 1 && bodyType !== 'coupe' && bodyType !== 'sedan') {
                return;
            }
            const seat = new THREE.Mesh(seatGeo, seatMat);
            seat.position.set(side * width * 0.3, height * 0.05, -length * 0.05);
            carGroup.add(seat);
            interior.push(seat);
        });

        // Roll cage (for drift cars)
        if (bodyType === 'coupe' || bodyType === 'sedan') {
            const cageMat = new THREE.MeshStandardMaterial({
                color: 0x333333,
                metalness: 0.8,
                roughness: 0.3,
            });

            // Main hoop
            const hoopGeo = new THREE.TorusGeometry(0.4, 0.02, 8, 32, Math.PI);
            const hoop = new THREE.Mesh(hoopGeo, cageMat);
            hoop.rotation.x = Math.PI / 2;
            hoop.position.set(0, height * 0.4, -length * 0.1);
            carGroup.add(hoop);
            interior.push(hoop);

            // Rear stays
            const stayGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8);
            [-1, 1].forEach(side => {
                const stay = new THREE.Mesh(stayGeo, cageMat);
                stay.position.set(side * 0.35, height * 0.2, -length * 0.25);
                carGroup.add(stay);
                interior.push(stay);
            });
        }

        return interior;
    }

    addEngineBay(carGroup, carId, bodyType, dimensions) {
        const engine = [];
        const { width, length, height } = dimensions;

        // Engine block
        const blockGeo = new THREE.BoxGeometry(0.5, 0.35, 0.45);
        const blockMat = new THREE.MeshStandardMaterial({
            color: 0x2a2a2a,
            metalness: 0.6,
            roughness: 0.4,
        });
        const block = new THREE.Mesh(blockGeo, blockMat);
        block.position.set(0, height * 0.05, length * 0.3);
        carGroup.add(block);
        engine.push(block);

        // Valve covers
        const coverMat = new THREE.MeshPhysicalMaterial({
            color: 0x888888,
            metalness: 0.8,
            roughness: 0.2,
            clearcoat: 0.5,
        });
        const coverGeo = new THREE.BoxGeometry(0.4, 0.08, 0.35);
        const cover = new THREE.Mesh(coverGeo, coverMat);
        cover.position.set(0, height * 0.25, length * 0.3);
        carGroup.add(cover);
        engine.push(cover);

        // Intake manifold
        const intakeGeo = new THREE.BoxGeometry(0.3, 0.15, 0.2);
        const intakeMat = new THREE.MeshStandardMaterial({
            color: 0x333333,
            metalness: 0.5,
            roughness: 0.5,
        });
        const intake = new THREE.Mesh(intakeGeo, intakeMat);
        intake.position.set(0, height * 0.3, length * 0.35);
        carGroup.add(intake);
        engine.push(intake);

        // Turbo (if applicable)
        const turboCars = ['nissan_silvia', 'nissan_370z', 'bmw_m3'];
        if (turboCars.includes(carId)) {
            const turboGeo = new THREE.CylinderGeometry(0.08, 0.12, 0.15, 12);
            const turboMat = new THREE.MeshPhysicalMaterial({
                color: 0x444444,
                metalness: 0.9,
                roughness: 0.2,
            });
            const turbo = new THREE.Mesh(turboGeo, turboMat);
            turbo.rotation.x = Math.PI / 2;
            turbo.position.set(0.3, height * 0.15, length * 0.4);
            carGroup.add(turbo);
            engine.push(turbo);
        }

        return engine;
    }

    addUnderbody(carGroup, bodyType, dimensions) {
        const underbody = [];
        const { width, length, height } = dimensions;

        // Underbody panel
        const panelGeo = new THREE.BoxGeometry(width * 0.9, 0.02, length * 0.8);
        const panelMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.7,
            metalness: 0.3,
        });
        const panel = new THREE.Mesh(panelGeo, panelMat);
        panel.position.set(0, -height * 0.45, 0);
        carGroup.add(panel);
        underbody.push(panel);

        // Diffuser
        const diffuserGeo = new THREE.BoxGeometry(width * 0.7, 0.08, length * 0.25);
        const diffuserMat = new THREE.MeshStandardMaterial({
            color: 0x141414,
            roughness: 0.8,
            metalness: 0.2,
        });
        const diffuser = new THREE.Mesh(diffuserGeo, diffuserMat);
        diffuser.position.set(0, -height * 0.48, -length * 0.45);
        carGroup.add(diffuser);
        underbody.push(diffuser);

        // Exhaust pipes
        const pipeGeo = new THREE.CylinderGeometry(0.04, 0.04, length * 0.6, 12);
        const pipeMat = new THREE.MeshStandardMaterial({
            color: 0x333333,
            metalness: 0.8,
            roughness: 0.4,
        });
        const pipe = new THREE.Mesh(pipeGeo, pipeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(0, -height * 0.35, 0);
        carGroup.add(pipe);
        underbody.push(pipe);

        return underbody;
    }

    addAero(carGroup, carId, bodyType, dimensions) {
        const aero = [];
        const { width, length, height } = dimensions;

        // Front splitter
        const splitterGeo = new THREE.BoxGeometry(width * 0.95, 0.015, length * 0.15);
        const splitterMat = new THREE.MeshStandardMaterial({
            color: 0x141414,
            roughness: 0.9,
            metalness: 0.1,
        });
        const splitter = new THREE.Mesh(splitterGeo, splitterMat);
        splitter.position.set(0, -height * 0.5, length * 0.45);
        carGroup.add(splitter);
        aero.push(splitter);

        // Side skirts
        const skirtGeo = new THREE.BoxGeometry(0.03, 0.12, length * 0.7);
        const skirtMat = new THREE.MeshStandardMaterial({
            color: 0x141414,
            roughness: 0.9,
            metalness: 0.1,
        });
        [-1, 1].forEach(side => {
            const skirt = new THREE.Mesh(skirtGeo, skirtMat);
            skirt.position.set(side * width * 0.5, -height * 0.4, 0);
            carGroup.add(skirt);
            aero.push(skirt);
        });

        // Rear wing (for drift cars)
        const wingCars = ['nissan_silvia', 'toyota_gr86', 'mazda_rx7', 'nissan_370z', 'bmw_m3'];
        if (wingCars.includes(carId)) {
            const wingGeo = new THREE.BoxGeometry(width * 0.8, 0.012, 0.25);
            const wingMat = new THREE.MeshPhysicalMaterial({
                color: 0x1a1a1a,
                metalness: 0.3,
                roughness: 0.4,
                clearcoat: 0.5,
            });
            const wing = new THREE.Mesh(wingGeo, wingMat);
            wing.position.set(0, height * 0.45, -length * 0.42);
            carGroup.add(wing);
            aero.push(wing);

            // Wing stands
            const standGeo = new THREE.BoxGeometry(0.02, 0.25, 0.02);
            const standMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
            [-1, 1].forEach(side => {
                const stand = new THREE.Mesh(standGeo, standMat);
                stand.position.set(side * width * 0.35, height * 0.3, -length * 0.42);
                carGroup.add(stand);
                aero.push(stand);
            });
        }

        return aero;
    }

    buildAllDetails(carGroup, carId, bodyType, dimensions, wheelPositions) {
        const details = {
            panelGaps: this.addPanelGaps(carGroup, bodyType, dimensions),
            lighting: this.addLightingUnits(carGroup, bodyType, dimensions),
            badges: this.addBadges(carGroup, carId, bodyType, dimensions),
            exhaust: this.addExhaustTips(carGroup, carId, bodyType, dimensions),
            suspension: this.addVisibleSuspension(carGroup, wheelPositions, bodyType),
            interior: this.addInteriorDetail(carGroup, bodyType, dimensions),
            engine: this.addEngineBay(carGroup, carId, bodyType, dimensions),
            underbody: this.addUnderbody(carGroup, bodyType, dimensions),
            aero: this.addAero(carGroup, carId, bodyType, dimensions),
        };

        return details;
    }

    dispose() {
        this.detailCache.clear();
    }
}

export const carDetailBuilder = new CarDetailBuilder();
