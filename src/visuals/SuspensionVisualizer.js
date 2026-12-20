// Suspension Travel Visualizer - Real-time suspension compression/extension visualization
// Features: Spring/damper visualization, travel indicators, bump stop contact, dynamic geometry

import * as THREE from 'three';

export class SuspensionVisualizer {
    constructor(options = {}) {
        this.options = {
            // Visual settings
            showSprings: true,
            showDampers: true,
            showTravelIndicators: true,
            showBumpStops: true,

            // Spring visualization
            springCoilCount: 8,
            springWireRadius: 0.006,
            springRadius: 0.025,
            springColor: 0xcccccc,
            springColorCompressed: 0xffaa00,
            springColorExtended: 0x88ccff,

            // Damper visualization
            damperBodyRadius: 0.018,
            damperShaftRadius: 0.008,
            damperColor: 0x333333,
            damperShaftColor: 0xcccccc,

            // Travel indicator
            indicatorHeight: 0.004,
            indicatorWidth: 0.05,

            // Physics reference
            maxTravel: 0.15, // meters
            staticSag: 0.04, // meters at rest

            // Animation
            smoothRate: 15,

            ...options,
        };

        this.suspensions = new Map(); // wheelId -> suspension visual data
        this.time = 0;
    }

    // Register suspension for a wheel
    registerSuspension(wheelId, suspensionPivot, wheelPivot, isFront = true, vehicle) {
        if (!suspensionPivot || !wheelPivot) {
            return;
        }

        const group = new THREE.Group();
        group.name = 'suspensionVisuals';
        suspensionPivot.add(group);

        // Get suspension specs from vehicle
        const suspensionSpecs = this._getSuspensionSpecs(vehicle, wheelId, isFront);

        // Create spring visual
        let springMesh = null;
        if (this.options.showSprings) {
            springMesh = this.createSpringMesh(suspensionSpecs);
            group.add(springMesh);
        }

        // Create damper visual
        let damperMesh = null;
        if (this.options.showDampers) {
            damperMesh = this.createDamperMesh(suspensionSpecs);
            group.add(damperMesh);
        }

        // Create travel indicator (static reference)
        let travelIndicator = null;
        if (this.options.showTravelIndicators) {
            travelIndicator = this.createTravelIndicator(suspensionSpecs);
            group.add(travelIndicator);
        }

        // Create bump stop visual
        let bumpStopMesh = null;
        if (this.options.showBumpStops) {
            bumpStopMesh = this.createBumpStopMesh(suspensionSpecs);
            group.add(bumpStopMesh);
        }

        this.suspensions.set(wheelId, {
            group,
            suspensionPivot,
            wheelPivot,
            springMesh,
            damperMesh,
            travelIndicator,
            bumpStopMesh,
            suspensionSpecs,
            isFront,
            currentTravel: suspensionSpecs.staticSag,
            targetTravel: suspensionSpecs.staticSag,
            lastWheelPos: new THREE.Vector3(),
            compressionVelocity: 0,
            bumpStopContact: false,
            bumpStopIntensity: 0,
        });

        console.log(`Registered suspension visualizer for ${wheelId}`);
    }

    _getSuspensionSpecs(vehicle, wheelId, isFront) {
        // Default specs - will be overridden by vehicle data if available
        const defaults = {
            maxTravel: 0.15,
            staticSag: 0.04,
            springRate: isFront ? 45000 : 55000, // N/m
            damperRate: isFront ? 3500 : 4200, // Ns/m
            bumpStopRate: 200000, // N/m
            bumpStopStart: 0.12, // m from full extension
            rideHeight: 0.13,
            wheelRadius: 0.33,
        };

        if (vehicle && vehicle.suspensionSpecs) {
            const specs = vehicle.suspensionSpecs[wheelId];
            if (specs) {
                return { ...defaults, ...specs };
            }
        }

        return defaults;
    }

    createSpringMesh(specs) {
        const { springCoilCount, springWireRadius, springRadius, springColor } = this.options;
        const height = specs.maxTravel - specs.staticSag; // Extended length

        // Create spring geometry using a tube along a helix
        const points = [];
        const coils = springCoilCount;
        const turns = coils;

        for (let i = 0; i <= coils * 20; i++) {
            const t = i / (coils * 20);
            const angle = t * turns * Math.PI * 2;
            const y = t * height;
            points.push(
                new THREE.Vector3(Math.cos(angle) * springRadius, y, Math.sin(angle) * springRadius)
            );
        }

        const curve = new THREE.CatmullRomCurve3(points);
        const geometry = new THREE.TubeGeometry(curve, coils * 20, springWireRadius, 8, false);

        const material = new THREE.MeshStandardMaterial({
            color: springColor,
            metalness: 0.8,
            roughness: 0.3,
            emissive: 0x000000,
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'springVisual';
        mesh.position.y = specs.staticSag;
        mesh.rotation.x = Math.PI / 2; // Point upward

        return mesh;
    }

    createDamperMesh(specs) {
        const { damperBodyRadius, damperShaftRadius, damperColor, damperShaftColor } = this.options;
        const height = specs.maxTravel - specs.staticSag;

        const group = new THREE.Group();
        group.name = 'damperVisual';

        // Damper body (outer tube)
        const bodyGeo = new THREE.CylinderGeometry(
            damperBodyRadius,
            damperBodyRadius,
            height * 0.7,
            12
        );
        const bodyMat = new THREE.MeshStandardMaterial({
            color: damperColor,
            metalness: 0.9,
            roughness: 0.2,
        });
        const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
        bodyMesh.position.y = height * 0.35;
        group.add(bodyMesh);

        // Damper shaft (inner rod)
        const shaftGeo = new THREE.CylinderGeometry(
            damperShaftRadius,
            damperShaftRadius,
            height,
            8
        );
        const shaftMat = new THREE.MeshStandardMaterial({
            color: damperShaftColor,
            metalness: 1.0,
            roughness: 0.05,
        });
        const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
        shaftMesh.position.y = height * 0.5;
        shaftMesh.name = 'damperShaft';
        group.add(shaftMesh);

        // Reservoir (piggyback)
        const resGeo = new THREE.CylinderGeometry(
            damperBodyRadius * 0.7,
            damperBodyRadius * 0.7,
            height * 0.25,
            8
        );
        const resMesh = new THREE.Mesh(resGeo, bodyMat);
        resMesh.position.set(damperBodyRadius * 1.3, height * 0.7, 0);
        group.add(resMesh);

        group.rotation.x = Math.PI / 2;
        group.position.y = specs.staticSag;

        return group;
    }

    createTravelIndicator(specs) {
        const { indicatorHeight, indicatorWidth } = this.options;
        const group = new THREE.Group();
        group.name = 'travelIndicator';

        // Full travel line
        const lineGeo = new THREE.BufferGeometry();
        const linePositions = new Float32Array([0, 0, 0, 0, specs.maxTravel, 0]);
        lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));

        const lineMat = new THREE.LineBasicMaterial({
            color: 0x444444,
            transparent: true,
            opacity: 0.3,
        });
        const line = new THREE.Line(lineGeo, lineMat);
        group.add(line);

        // Static sag marker
        const sagGeo = new THREE.BoxGeometry(indicatorWidth, indicatorHeight, indicatorWidth);
        const sagMat = new THREE.MeshBasicMaterial({
            color: 0x00ff00,
            transparent: true,
            opacity: 0.6,
        });
        const sagMarker = new THREE.Mesh(sagGeo, sagMat);
        sagMarker.position.y = specs.staticSag;
        group.add(sagMarker);

        // Bump stop marker
        const bumpGeo = new THREE.BoxGeometry(
            indicatorWidth * 1.2,
            indicatorHeight,
            indicatorWidth * 1.2
        );
        const bumpMat = new THREE.MeshBasicMaterial({
            color: 0xff0000,
            transparent: true,
            opacity: 0.6,
        });
        const bumpMarker = new THREE.Mesh(bumpGeo, bumpMat);
        bumpMarker.position.y = specs.maxTravel - specs.bumpStopStart;
        group.add(bumpMarker);

        group.rotation.x = Math.PI / 2;
        group.position.y = specs.staticSag;

        return group;
    }

    createBumpStopMesh(specs) {
        const bumpHeight = specs.maxTravel - specs.bumpStopStart;
        const geo = new THREE.CylinderGeometry(0.035, 0.04, bumpHeight, 12);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x222222,
            metalness: 0.3,
            roughness: 0.8,
            transparent: true,
            opacity: 0,
        });

        const mesh = new THREE.Mesh(geo, mat);
        mesh.name = 'bumpStopVisual';
        mesh.position.y = specs.maxTravel - bumpHeight / 2;
        mesh.rotation.x = Math.PI / 2;

        return mesh;
    }

    // Main update
    update(deltaTime, vehicle, time) {
        this.time = time;

        if (!vehicle || !vehicle.wheels) {
            return;
        }

        for (const [wheelId, susp] of this.suspensions) {
            this.updateSuspension(susp, vehicle, wheelId, deltaTime);
        }
    }

    updateSuspension(susp, vehicle, wheelId, deltaTime) {
        const wheel = vehicle.wheels[wheelId];
        if (!wheel) {
            return;
        }

        const {
            springMesh,
            damperMesh,
            travelIndicator,
            bumpStopMesh,
            suspensionSpecs,
            currentTravel,
            targetTravel,
            compressionVelocity,
            bumpStopContact,
            bumpStopIntensity,
        } = susp;

        // Calculate current suspension travel from wheel position relative to chassis
        // This is approximate - in a real implementation you'd get this from physics
        const chassisHeight = vehicle.chassisBody?.position?.y || 0.3;
        const wheelPos = wheel.position || new THREE.Vector3();
        const wheelRadius = suspensionSpecs.wheelRadius;

        // Estimate travel from wheel load and vehicle dynamics
        const estimatedTravel = this.estimateTravel(wheel, vehicle, suspensionSpecs);
        susp.targetTravel = estimatedTravel;

        // Smooth travel
        const newTravel = THREE.MathUtils.lerp(
            currentTravel,
            estimatedTravel,
            Math.min(1, deltaTime * this.options.smoothRate)
        );
        susp.currentTravel = newTravel;
        susp.compressionVelocity = (newTravel - currentTravel) / deltaTime;

        // Update spring visual
        if (springMesh) {
            this.updateSpringVisual(springMesh, newTravel, suspensionSpecs, compressionVelocity);
        }

        // Update damper visual
        if (damperMesh) {
            this.updateDamperVisual(damperMesh, newTravel, suspensionSpecs);
        }

        // Update bump stop
        if (bumpStopMesh) {
            this.updateBumpStopVisual(
                bumpStopMesh,
                newTravel,
                suspensionSpecs,
                compressionVelocity
            );
            susp.bumpStopContact = newTravel > suspensionSpecs.bumpStopStart;
        }

        // Update travel indicator
        if (travelIndicator) {
            this.updateTravelIndicator(
                travelIndicator,
                newTravel,
                suspensionSpecs,
                compressionVelocity
            );
        }
    }

    estimateTravel(wheel, vehicle, specs) {
        // Estimate suspension travel from wheel load and vehicle state
        // This is a simplified model - real implementation would use physics engine data

        const Fz = wheel.Fz || (vehicle.mass * 9.81) / 4; // Load on this wheel
        const staticLoad = (vehicle.mass * 9.81) / 4;
        const loadRatio = Fz / staticLoad;

        // Base travel from static sag + load deflection
        let travel = specs.staticSag + specs.staticSag * (loadRatio - 1) * 0.5;

        // Add aerodynamic load at speed
        if (vehicle.aeroDownforce) {
            travel += vehicle.aeroDownforce / 4 / specs.springRate;
        }

        // Add lateral load transfer during cornering
        if (vehicle.lateralAccel) {
            const latTransfer =
                (Math.abs(vehicle.lateralAccel) * vehicle.mass * 0.5) / 2 / specs.springRate;
            travel += latTransfer;
        }

        // Add longitudinal load transfer (brake dive / accel squat)
        if (vehicle.longitudinalAccel) {
            const longTransfer =
                (vehicle.longitudinalAccel * vehicle.mass * 0.5) / 2 / specs.springRate;
            travel += longTransfer;
        }

        // Clamp to physical limits
        return THREE.MathUtils.clamp(travel, 0, specs.maxTravel);
    }

    updateSpringVisual(springMesh, travel, specs, compressionVelocity) {
        // Spring compresses as travel increases
        const compressionRatio = travel / specs.maxTravel;
        const extendedLength = specs.maxTravel - specs.staticSag;
        const compressedLength = extendedLength * (1 - compressionRatio * 0.85);

        // Scale spring vertically
        springMesh.scale.y = compressedLength / extendedLength;

        // Move spring base
        springMesh.position.y = specs.staticSag + (extendedLength - compressedLength);

        // Color based on compression
        const mat = springMesh.material;
        if (mat) {
            if (compressionRatio > 0.8) {
                // Near bump stop - hot color
                const t = (compressionRatio - 0.8) / 0.2;
                mat.color.lerp(
                    new THREE.Color(this.options.springColorCompressed),
                    Math.min(1, t * 2)
                );
                mat.emissive.setHex(0xff6600);
                mat.emissiveIntensity = t * 0.5;
            } else if (compressionRatio < 0.2) {
                // Extended - cool color
                const t = (0.2 - compressionRatio) / 0.2;
                mat.color.lerp(new THREE.Color(this.options.springColorExtended), Math.min(1, t));
                mat.emissiveIntensity = 0;
            } else {
                // Normal - neutral
                mat.color.lerp(new THREE.Color(this.options.springColor), 0.1);
                mat.emissiveIntensity = 0;
            }
        }

        // Add subtle vibration on high compression velocity
        if (Math.abs(compressionVelocity) > 0.5) {
            const vibe = Math.sin(this.time * 80) * Math.abs(compressionVelocity) * 0.001;
            springMesh.rotation.z = vibe;
        }
    }

    updateDamperVisual(damperMesh, travel, specs) {
        const shaft = damperMesh.getObjectByName('damperShaft');
        if (!shaft) {
            return;
        }

        const compressionRatio = travel / specs.maxTravel;
        const extendedLength = specs.maxTravel - specs.staticSag;
        const compressedLength = extendedLength * (1 - compressionRatio * 0.85);

        // Damper shaft extends/retracts
        shaft.scale.y = compressedLength / extendedLength;
        shaft.position.y = compressedLength * 0.5;

        // Damper body moves with spring
        damperMesh.position.y = specs.staticSag + (extendedLength - compressedLength) * 0.5;
    }

    updateBumpStopVisual(bumpStopMesh, travel, specs, compressionVelocity) {
        const mat = bumpStopMesh.material;
        if (!mat) {
            return;
        }

        if (travel > specs.bumpStopStart) {
            // Bump stop engaged
            const penetration = travel - specs.bumpStopStart;
            const maxPenetration = specs.maxTravel - specs.bumpStopStart;
            const intensity = THREE.MathUtils.clamp(penetration / maxPenetration, 0, 1);

            mat.opacity = THREE.MathUtils.lerp(mat.opacity, 0.6 + intensity * 0.4, 0.2);

            // Color shifts from rubber black to glowing red under extreme load
            if (intensity > 0.5) {
                mat.color.lerp(new THREE.Color(0xff3300), (intensity - 0.5) * 2);
                mat.emissive.setHex(0xff3300);
                mat.emissiveIntensity = (intensity - 0.5) * 2;
            } else {
                mat.color.setHex(0x222222);
                mat.emissiveIntensity = 0;
            }

            // Flash on hard impact
            if (compressionVelocity > 2.0) {
                mat.opacity = 1.0;
                mat.emissiveIntensity = 1.0;
            }
        } else {
            // Not engaged - fade out
            mat.opacity = THREE.MathUtils.lerp(mat.opacity, 0, 0.1);
            mat.emissiveIntensity = 0;
        }
    }

    updateTravelIndicator(indicator, travel, specs, compressionVelocity) {
        // Could animate a marker along the travel line
        // For now, just update opacity based on activity
        const active = Math.abs(compressionVelocity) > 0.05;
        indicator.traverse(child => {
            if (child.material) {
                child.material.opacity = active ? 0.8 : 0.3;
            }
        });
    }

    // Get suspension data for telemetry
    getSuspensionData() {
        const data = {};
        for (const [wheelId, susp] of this.suspensions) {
            data[wheelId] = {
                travel: susp.currentTravel,
                maxTravel: susp.suspensionSpecs.maxTravel,
                compressionRatio: susp.currentTravel / susp.suspensionSpecs.maxTravel,
                compressionVelocity: susp.compressionVelocity,
                bumpStopContact: susp.bumpStopContact,
            };
        }
        return data;
    }

    dispose() {
        for (const [wheelId, susp] of this.suspensions) {
            if (susp.group) {
                susp.group.traverse(child => {
                    if (child.isMesh) {
                        child.geometry?.dispose();
                        child.material?.dispose();
                    }
                });
            }
        }
        this.suspensions.clear();
    }
}

// Factory function
export function createSuspensionVisualizer(carMesh, vehicle, options = {}) {
    const system = new SuspensionVisualizer(options);

    const wheelNames = ['fl', 'fr', 'rl', 'rr'];
    wheelNames.forEach((wheelName, i) => {
        const wheelPivot = carMesh.getObjectByName(`wheel_${wheelName}`);
        const suspensionPivot = wheelPivot?.getObjectByName('suspensionPivot') || wheelPivot;

        if (suspensionPivot && wheelPivot) {
            const isFront = i < 2;
            system.registerSuspension(wheelName, suspensionPivot, wheelPivot, isFront, vehicle);
        }
    });

    return system;
}
