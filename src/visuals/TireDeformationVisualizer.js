// Tire Deformation Visualizer - Real-time tire sidewall bulge, contact patch, and deformation on car model
import * as THREE from 'three';

export class TireDeformationVisualizer {
    constructor(options = {}) {
        this.options = {
            enableSidewallBulge: true,
            enableContactPatch: true,
            enableFlatSpot: true,
            enableGraining: true,
            updateRate: 60,
            maxDeformation: 0.05, // max meters of deformation
            ...options,
        };

        this.tireMeshes = new Map(); // wheelId -> { mesh, originalGeometry, deformationData }
        this.lastUpdate = 0;
    }

    // Register a tire for deformation visualization
    registerTire(wheelId, tireMesh, tireModel) {
        if (!tireMesh || !tireMesh.geometry) {
            console.warn(`Cannot register tire ${wheelId}: no mesh or geometry`);
            return;
        }

        // Store original geometry for reset
        const originalGeometry = tireMesh.geometry.clone();
        originalGeometry.computeVertexNormals();

        this.tireMeshes.set(wheelId, {
            mesh: tireMesh,
            originalGeometry: originalGeometry,
            tireModel: tireModel,
            originalPositions: originalGeometry.attributes.position.array.slice(),
            lastSlipAngle: 0,
            lastSlipRatio: 0,
            flatSpotAngle: 0,
            flatSpotDepth: 0,
        });

        console.log(`Registered tire deformation for ${wheelId}`);
    }

    // Main update - call each frame
    update(deltaTime, time) {
        this.lastUpdate += deltaTime;
        const updateInterval = 1.0 / this.options.updateRate;

        if (this.lastUpdate < updateInterval) {
            return;
        }
        this.lastUpdate = 0;

        for (const [wheelId, data] of this.tireMeshes) {
            this.updateTireDeformation(wheelId, data, deltaTime);
        }
    }

    // Update individual tire deformation
    updateTireDeformation(wheelId, data, deltaTime) {
        const mesh = data.mesh;
        const tireModel = data.tireModel;
        const originalGeo = data.originalGeometry;
        const originalPositions = data.originalPositions;

        if (!mesh || !mesh.geometry || !tireModel) {
            return;
        }

        // Get tire state from physics model
        const outputs = tireModel.getOutputs ? tireModel.getOutputs() : tireModel.state;
        if (!outputs) {
            return;
        }

        const {
            slipAngle = 0,
            slipRatio = 0,
            Fz = 0,
            speed = 0,
            deflection = 0,
            sidewallBulge = 0,
            hasFlatSpot = false,
            flatSpotDepth = 0,
            flatSpotAngle = 0,
            grainingLevel = 0,
            blisteringLevel = 0,
            contactPatchLength = 0,
            contactPatchWidth = 0,
            contactPressure = [],
        } = outputs;

        const positions = mesh.geometry.attributes.position.array;
        const normals = mesh.geometry.attributes.normal?.array;
        const vertexCount = positions.length / 3;

        // Find tire center and radius from geometry
        let minY = Infinity,
            maxY = -Infinity;
        let minR = Infinity,
            maxR = -Infinity;

        for (let i = 0; i < vertexCount; i++) {
            const y = originalPositions[i * 3 + 1];
            const x = originalPositions[i * 3];
            const z = originalPositions[i * 3 + 2];
            const r = Math.sqrt(x * x + z * z);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
            minR = Math.min(minR, r);
            maxR = Math.max(maxR, r);
        }

        const tireRadius = maxR;
        const tireWidth = maxY - minY;
        const tireCenterY = (minY + maxY) * 0.5;

        // Temperature factor - hotter tires deform more
        const tireTemp = outputs.temperature || outputs.temp || 80;
        const tempFactor = THREE.MathUtils.clamp((tireTemp - 60) / 80, 0.5, 1.5);

        // Process each vertex
        for (let i = 0; i < vertexCount; i++) {
            const origX = originalPositions[i * 3];
            const origY = originalPositions[i * 3 + 1];
            const origZ = originalPositions[i * 3 + 2];

            let newX = origX;
            let newY = origY;
            let newZ = origZ;

            const radius = Math.sqrt(origX * origX + origZ * origZ);
            const angle = Math.atan2(origZ, origX); // 0 = +X, PI/2 = +Z
            const normalizedY = (origY - minY) / tireWidth; // 0 = bottom, 1 = top
            const isSidewall = normalizedY < 0.2 || normalizedY > 0.8;
            const isTread = !isSidewall;

            // === 1. SIDEWALL BULGE ===
            if (this.options.enableSidewallBulge && isSidewall && data.sidewallBulge > 0) {
                // Bulge is strongest at the tread-shoulder junction
                const bulgeFactor = Math.max(0, 1.0 - Math.abs(normalizedY - 0.5) * 2.0);
                const bulge = data.sidewallBulge * bulgeFactor * 0.5 * tempFactor;

                // Apply bulge outward along normal
                const nx = origX / (radius + 0.001);
                const nz = origZ / (radius + 0.001);
                newX += nx * bulge;
                newZ += nz * bulge;
            }

            // === 2. CONTACT PATCH FLATTENING (Enhanced with pressure distribution) ===
            if (this.options.enableContactPatch && Fz > 500) {
                // Flatten bottom portion of tire with realistic pressure distribution
                const contactAngle = Math.PI * 0.35; // ~63 degrees of contact (wider for high loads)
                const angleFromBottom = angle + Math.PI / 2; // 0 at bottom
                const normalizedAngle = Math.abs(Math.sin(angleFromBottom));

                // Contact patch region
                const inContactPatch =
                    normalizedY < 0.18 && normalizedAngle < Math.sin(contactAngle / 2);

                if (inContactPatch) {
                    // Pressure distribution: elliptical, max at center
                    const angleFactor = 1.0 - normalizedAngle / Math.sin(contactAngle / 2);
                    const yFactor = 1.0 - normalizedY / 0.18;
                    const pressureFactor = angleFactor * yFactor;

                    const flattenDepth = deflection * 0.7 * pressureFactor * tempFactor;
                    const targetY = minY + flattenDepth;
                    newY = THREE.MathUtils.lerp(origY, targetY, 0.85);

                    // Widen contact patch based on slip ratio and load
                    if (isTread) {
                        const slipWiden = 1.0 + Math.abs(slipRatio) * 0.1;
                        const loadWiden = 1.0 + (Fz / 5000) * 0.05;
                        const widenFactor = slipWiden * loadWiden;
                        newX *= widenFactor;
                        newZ *= widenFactor;
                    }
                }

                // Tread squirm - tread blocks deform laterally under slip
                if (isTread && Math.abs(slipAngle) > 0.03) {
                    const squirmFactor = Math.min(1.0, Math.abs(slipAngle) * 8.0) * tempFactor;
                    const squirmDirection = Math.sign(slipAngle);
                    // Only affect tread surface vertices
                    if (normalizedY > 0.15 && normalizedY < 0.35) {
                        const squirmAmount =
                            squirmFactor * 0.003 * (1.0 - (normalizedY - 0.15) / 0.2);
                        newX += squirmDirection * squirmAmount;
                    }
                }
            }

            // === 3. FLAT SPOT (Enhanced with vibration) ===
            if (this.options.enableFlatSpot && hasFlatSpot && flatSpotDepth > 0.015) {
                // Flat spot is a flattened section around the tire circumference
                const flatAngle = flatSpotAngle;
                const angleDiff = Math.abs(this.angleDifference(angle, flatAngle));
                const flatWidth = 0.45; // radians (~26 degrees)

                if (angleDiff < flatWidth / 2) {
                    // This vertex is in the flat spot zone
                    const flatFactor = 1.0 - angleDiff / (flatWidth / 2);
                    const flatDepth = flatSpotDepth * flatFactor * 0.025 * tempFactor;

                    if (normalizedY < 0.18) {
                        newY = Math.max(newY, minY + flatDepth);
                    }

                    // Flat spot vibration - subtle vertical oscillation
                    const vibrationPhase = (outputs.flatSpotPhase || 0) + angle * 2;
                    const vibration = Math.sin(vibrationPhase) * flatDepth * 0.1;
                    newY += vibration;
                }
            }

            // === 3.5. GRAINING / BLISTERING TEXTURE DISPLACEMENT (Enhanced) ===
            if (this.options.enableGraining && (grainingLevel > 0.05 || blisteringLevel > 0.05)) {
                if (isTread && normalizedY < 0.35) {
                    // Add micro-displacement for graining/blistering with wave patterns
                    const grainScale = 25.0;
                    const grainNoise =
                        Math.sin(origX * grainScale) * Math.cos(origZ * grainScale) * 0.5 +
                        Math.sin(origX * grainScale * 2.3) *
                            Math.cos(origZ * grainScale * 1.7) *
                            0.3 +
                        Math.sin(origX * grainScale * 0.7) *
                            Math.cos(origZ * grainScale * 3.1) *
                            0.2;

                    const grainingDisp = grainingLevel * 0.0015 * grainNoise * tempFactor;
                    const blisterDisp =
                        blisteringLevel *
                        0.003 *
                        Math.sin(origX * 18.0) *
                        Math.cos(origZ * 18.0) *
                        tempFactor;

                    newY += grainingDisp + blisterDisp;
                }
            }

            // === 4. LATERAL DEFLECTION (sideways slide) - Enhanced ===
            if (Math.abs(slipAngle) > 0.03) {
                // Tire leans in direction of slide with progressive lean
                const leanFactor = THREE.MathUtils.clamp(Math.abs(slipAngle) * 4.0, 0, 1.2);
                const leanDirection = Math.sign(slipAngle);

                // Progressive lean: more at shoulder, less at center
                const shoulderFactor = Math.max(0, 1.0 - Math.abs(normalizedY - 0.5) * 1.5);
                const leanAmount =
                    leanFactor * 0.006 * shoulderFactor * tempFactor * (1.0 - normalizedY * 0.3);

                newX += leanDirection * leanAmount;

                // Also rotate tire slightly around vertical axis (yaw deformation)
                if (isTread && normalizedY < 0.25) {
                    const yawFactor = leanFactor * 0.002;
                    const cos = Math.cos(yawFactor);
                    const sin = Math.sin(yawFactor) * leanDirection;
                    const rx = newX * cos - newZ * sin;
                    const rz = newX * sin + newZ * cos;
                    newX = rx;
                    newZ = rz;
                }
            }

            // === 5. CENTRIFUGAL EXPANSION (high speed) ===
            const speedKmh = (outputs.speed || 0) * 3.6;
            if (speedKmh > 100 && isTread) {
                const centrifugalFactor = THREE.MathUtils.clamp((speedKmh - 100) / 200, 0, 0.3);
                const expansion = centrifugalFactor * 0.002 * tempFactor;
                const nx = origX / (radius + 0.001);
                const nz = origZ / (radius + 0.001);
                newX += nx * expansion;
                newZ += nz * expansion;
            }

            // Write back
            positions[i * 3] = newX;
            positions[i * 3 + 1] = newY;
            positions[i * 3 + 2] = newZ;
        }

        mesh.geometry.attributes.position.needsUpdate = true;
        mesh.geometry.computeVertexNormals();

        // Store current state for next frame
        data.lastSlipAngle = slipAngle;
        data.lastSlipRatio = slipRatio;
    }

    // Helper: angle difference normalized to -PI..PI
    angleDifference(a, b) {
        let diff = a - b;
        while (diff > Math.PI) {
            diff -= Math.PI * 2;
        }
        while (diff < -Math.PI) {
            diff += Math.PI * 2;
        }
        return diff;
    }

    // Reset all tires to original geometry
    resetAll() {
        for (const [wheelId, data] of this.tireMeshes) {
            const mesh = data.mesh;
            const originalGeo = data.originalGeometry;

            if (mesh && mesh.geometry && originalGeo) {
                mesh.geometry.attributes.position.array.set(originalGeo.attributes.position.array);
                mesh.geometry.attributes.position.needsUpdate = true;
                mesh.geometry.computeVertexNormals();
            }
        }
    }

    // Dispose
    dispose() {
        this.resetAll();
        for (const [wheelId, data] of this.tireMeshes) {
            data.originalGeometry.dispose();
        }
        this.tireMeshes.clear();
    }
}

// Factory function for easy integration
export function createTireDeformationVisualizer(carMesh, tireModels) {
    const visualizer = new TireDeformationVisualizer();

    // Find wheel meshes in car hierarchy
    const wheelNames = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];

    wheelNames.forEach((wheelName, i) => {
        const wheelMesh = carMesh.getObjectByName(wheelName);
        if (wheelMesh) {
            // Find the actual tire mesh (child of wheel)
            let tireMesh = null;
            wheelMesh.traverse(child => {
                if (child.isMesh && (child.name.includes('tire') || child.name.includes('Tire'))) {
                    tireMesh = child;
                }
            });

            // If no specific tire mesh, use the wheel mesh itself if it has tire-like geometry
            if (!tireMesh && wheelMesh.isMesh) {
                tireMesh = wheelMesh;
            }

            if (tireMesh) {
                const tireModel =
                    tireModels[`${i === 0 ? 'fl' : i === 1 ? 'fr' : i === 2 ? 'rl' : 'rr'}`];
                if (tireModel) {
                    visualizer.registerTire(wheelName, tireMesh, tireModel);
                }
            }
        }
    });

    return visualizer;
}
