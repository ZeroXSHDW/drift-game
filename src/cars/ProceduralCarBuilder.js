// Procedural Car Builder - High-quality car geometry from silhouettes
import * as THREE from 'three';

export class ProceduralCarBuilder {
    constructor() {
        this.geometries = new Map();
        this.textures = new Map();
    }

    // Superellipse-based car body silhouette
    createCarBody(profile, color, paint, groundY) {
        const group = new THREE.Group();

        // Main body using superellipse (Lamé curve)
        const bodyGeo = this.createSuperellipseBody(
            profile.expX,
            profile.expYTop,
            profile.expYBottom,
            profile.length,
            profile.width,
            profile.hoodH,
            profile.trunkH,
            profile.roofPeak,
            profile.roofWidth
        );

        const bodyMat = this.createPaintMaterial(color, paint);
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        body.position.y = groundY + profile.hoodH + 0.015;
        group.add(body);

        // Create detailed components
        this.createDetailedParts(group, profile, color, paint, groundY);

        return group;
    }

    createSuperellipseBody(
        expX,
        expYTop,
        expYBottom,
        length,
        width,
        hoodH,
        trunkH,
        roofPeak,
        roofWidth
    ) {
        const halfLength = length * 0.5;
        const halfWidth = width * 0.5;
        const totalHeight = hoodH + trunkH + 0.3;

        // Generate points for superellipse
        const points = [];
        const segments = 64;

        // Front half (hood to front)
        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const yNorm = t < 0.5 ? t * 2 : 1 - (t - 0.5) * 2;
            const y = yNorm * totalHeight * 0.7;
            const x =
                halfWidth *
                Math.pow(Math.abs(Math.cos(Math.PI * t)), 1 / expX) *
                Math.sign(Math.cos(Math.PI * t));
            const z = -halfLength + t * length;
            points.push(new THREE.Vector3(x, y, z));
        }

        // Create shape from points
        const shape = new THREE.Shape(points);
        const extrudeSettings = {
            steps: 1,
            depth: 0.1,
            bevelEnabled: false,
        };

        return new THREE.ExtrudeGeometry(shape, extrudeSettings);
    }

    createDetailedParts(group, profile, color, paint, groundY) {
        // Add fender flares
        this.addFenderFlares(group, profile, color, groundY);

        // Add side skirts
        this.addSideSkirts(group, profile, color, groundY);

        // Add diffuser
        this.addDiffuser(group, profile, color, groundY);

        // Add spoiler/wing
        this.addSpoiler(group, profile, color, paint, groundY);

        // Add headlights and taillights
        this.addLighting(group, profile, color, groundY);

        // Add interior details
        this.addInterior(group, profile, color, groundY);
    }

    addFenderFlares(group, profile, color, groundY) {
        const flareColor =
            profile.fenderFlare > 0.03
                ? new THREE.MeshStandardMaterial({
                      color: color,
                      metalness: paint.metallic * 0.9,
                      roughness: paint.roughness * 1.2,
                  })
                : new THREE.MeshStandardMaterial({ color: 0x1a1a1a });

        // Front and rear fender flares
        const flareGeo = new THREE.BoxGeometry(0.08, 0.15, 0.25);
        const halfW = profile.trackFront * 0.5;

        [-1, 1].forEach(side => {
            // Front
            const frontFlare = new THREE.Mesh(flareGeo, flareColor);
            frontFlare.position.set(
                side * (halfW + 0.03),
                groundY + profile.hoodH * 0.6,
                -profile.length * 0.45
            );
            group.add(frontFlare);

            // Rear
            const rearFlare = new THREE.Mesh(flareGeo, flareColor);
            rearFlare.position.set(
                side * (halfW + 0.03),
                groundY + profile.trunkH * 0.6,
                profile.length * 0.45
            );
            group.add(rearFlare);
        });
    }

    addSpoiler(group, profile, color, paint, groundY) {
        if (!profile.hasSpoiler || profile.spoilerType === 'none') {
            return;
        }

        const spoilerMat = new THREE.MeshStandardMaterial({
            color: 0x141a2e,
            metalness: 0.95,
            roughness: 0.15,
        });

        let spoiler;
        switch (profile.spoilerType) {
            case 'ducktail':
                spoiler = new THREE.BoxGeometry(profile.width * 0.88, 0.13, 0.18);
                spoiler.position.set(0, groundY + profile.trunkH + 0.08, profile.length * 0.48);
                break;
            case 'integrated_lip':
                spoiler = new THREE.BoxGeometry(profile.width * 0.95, 0.04, 0.3);
                spoiler.position.set(0, groundY + profile.trunkH + 0.07, profile.length * 0.49);
                break;
            case 'swan_neck':
                spoiler = new THREE.BoxGeometry(profile.width * 0.92, 0.045, 0.35);
                spoiler.position.set(0, groundY + profile.trunkH + 0.18, profile.length * 0.48);
                // Add uprights
                [-1, 1].forEach(side => {
                    const upright = new THREE.Mesh(
                        new THREE.BoxGeometry(0.035, 0.3, 0.16),
                        new THREE.MeshStandardMaterial({ color: 0x141a2e, metalness: 0.92 })
                    );
                    upright.position.set(
                        side * profile.width * 0.42,
                        spoiler.position.y + 0.12,
                        spoiler.position.z
                    );
                    group.add(upright);
                });
                break;
            default:
                spoiler = new THREE.BoxGeometry(profile.width * 0.85, 0.04, 0.28);
                spoiler.position.set(0, groundY + profile.trunkH + 0.08, profile.length * 0.48);
        }

        const spoilerMesh = new THREE.Mesh(spoiler, spoilerMat);
        spoilerMesh.castShadow = true;
        group.add(spoilerMesh);
    }

    addLighting(group, profile, color, groundY) {
        const headlightMat = new THREE.MeshStandardMaterial({
            color: 0xf5f5f5,
            emissive: 0xffffff,
            emissiveIntensity: 0.8,
            roughness: 0.1,
        });

        // LED headlights - modern look
        const halfW = profile.width * 0.5;

        [-1, 1].forEach(side => {
            const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 16), headlightMat);
            headlight.position.set(
                side * (halfW * 0.68),
                groundY + profile.hoodH * 0.65,
                -profile.length * 0.47
            );
            headlight.name = 'headlight';
            group.add(headlight);
        });

        // Taillights
        const taillightMat = new THREE.MeshStandardMaterial({
            color: 0xff1a24,
            emissive: 0xff0000,
            emissiveIntensity: 1.5,
            roughness: 0.1,
        });

        const taillightRadius = profile.width * 0.12;
        const taillightHeight = profile.hoodH * 0.6;

        [-1, 1].forEach(side => {
            const taillight = new THREE.Mesh(
                new THREE.CylinderGeometry(taillightRadius, taillightRadius, 0.03, 16),
                taillightMat
            );
            taillight.rotation.x = Math.PI / 2;
            taillight.position.set(
                side * (halfW * 0.75),
                groundY + taillightHeight,
                profile.length * 0.42
            );
            taillight.name = 'taillight';
            group.add(taillight);
        });
    }

    addInterior(group, profile, color, groundY) {
        // Simplified interior tubes for visual effect
        const seatMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            metalness: 0.3,
            roughness: 0.7,
        });

        const cabinH = profile.roofPeak < 0 ? profile.trunkH + profile.hoodH : profile.trunkH * 0.8;

        // Seats
        [-0.36, 0.36].forEach(sx => {
            const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.42), seatMat);
            seat.position.set(sx, groundY + profile.hoodH + 0.12, -profile.length * 0.18);
            seat.name = 'seat';
            group.add(seat);
        });

        // Roll cage (visible through windshield)
        const cageMat = new THREE.MeshStandardMaterial({
            color: 0x888888,
            metalness: 0.8,
            roughness: 0.2,
        });

        const cageBars = [
            {
                from: [0, groundY + profile.hoodH + 0.15, -profile.length * 0.3],
                to: [0, groundY + profile.hoodH + 0.5, -profile.length * 0.1],
            },
            {
                from: [-halfWidth * 0.4, groundY + profile.hoodH + 0.5, -profile.length * 0.3],
                to: [halfWidth * 0.4, groundY + profile.hoodH + 0.5, -profile.length * 0.3],
            },
        ];

        cageBars.forEach(bar => {
            const geometry = new THREE.CylinderGeometry(0.015, 0.015, 1);
            geometry.rotateZ(Math.PI / 2);
            const mesh = new THREE.Mesh(geometry, cageMat);
            mesh.position.set(
                (bar.from[0] + bar.to[0]) / 2,
                (bar.from[1] + bar.to[1]) / 2,
                (bar.from[2] + bar.to[2]) / 2
            );
            mesh.scale.set(1, 1, bar.from.distanceTo(new THREE.Vector3(...bar.to)));
            mesh.name = 'cage';
            group.add(mesh);
        });
    }

    createPaintMaterial(color, paint) {
        return new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(color),
            metalness: paint.metallic ?? 0.85,
            roughness: paint.roughness ?? 0.15,
            clearcoat: paint.clearcoat ?? 1.0,
            clearcoatRoughness: paint.clearcoatRoughness ?? 0.1,
            sheen: 0.15,
            sheenRoughness: 0.3,
            sheenColor: new THREE.Color(color).multiplyScalar(1.3),
            envMapIntensity: 1.2,
        });
    }
}

export const proceduralCarBuilder = new ProceduralCarBuilder();
