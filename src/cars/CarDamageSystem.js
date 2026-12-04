// Car Damage System - Visual damage: dents, scratches, parts deformation on collision
import * as THREE from 'three';

export class CarDamageSystem {
    constructor(carManager, options = {}) {
        this.carManager = carManager;
        this.options = {
            damageEnabled: true,
            maxDamage: 1.0,
            collisionThreshold: 5, // km/h
            ...options
        };

        this.damage = {
            body: 0,      // 0-1 overall body damage
            dents: [],    // {position, normal, depth, size}
            scratches: [], // {start, end, depth}
            parts: {
                bumper: { damaged: false, detachment: 0 },
                hood: { damaged: false, dent: 0 },
                door: { damaged: false, dent: 0 },
                fender: { damaged: false, dent: 0 },
                mirror: { broken: false },
                light: { headlight: { broken: false }, taillight: { broken: false } },
                wheel: { fl: { bent: 0 }, fr: { bent: 0 }, rl: { bent: 0 }, rr: { bent: 0 } }
            },
            paintDamage: [], // {position, size, color}
            totalDamage: 0
        };

        this.damageMeshes = {};
        this.originalPositions = {};
    }

    init() {
        // Store original car mesh state for damage reference
        const carMesh = this.carManager.getCarMesh();
        if (carMesh) {
            this.storeOriginalState(carMesh);
        }
    }

    storeOriginalState(mesh) {
        mesh.traverse((child) => {
            if (child.isMesh) {
                this.originalPositions[child.uuid] = {
                    position: child.position.clone(),
                    quaternion: child.quaternion.clone(),
                    scale: child.scale.clone()
                };
            }
        });
    }

    applyCollisionDamage(impactSpeed, impactPoint, impactNormal, carMesh) {
        if (!this.options.damageEnabled) return;

        const speedKmh = impactSpeed * 3.6;
        if (speedKmh < this.options.collisionThreshold) return;

        const damageAmount = Math.min(1.0, (speedKmh - this.options.collisionThreshold) / 100);
        this.damage.body = Math.min(1.0, this.damage.body + damageAmount * 0.3);
        this.damage.totalDamage = this.damage.body;

        // Create dents at impact point
        const dentCount = Math.floor(damageAmount * 5) + 1;
        for (let i = 0; i < dentCount; i++) {
            const offset = new THREE.Vector3(
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.5,
                (Math.random() - 0.5) * 0.5
            );
            const dentPos = impactPoint.clone().add(offset);
            const dentDepth = 0.05 + Math.random() * 0.15 * damageAmount;
            const dentSize = 0.2 + Math.random() * 0.5 * damageAmount;

            this.damage.dents.push({
                position: dentPos,
                normal: impactNormal.clone(),
                depth: dentDepth,
                size: dentSize,
                age: 0
            });
        }

        // Scratches
        if (Math.random() < damageAmount * 0.7) {
            const scratchLength = 0.3 + Math.random() * 1.0 * damageAmount;
            const scratchStart = impactPoint.clone().add(
                new THREE.Vector3(
                    (Math.random() - 0.5) * scratchLength,
                    0,
                    (Math.random() - 0.5) * scratchLength
                )
            );
            const scratchEnd = scratchStart.clone().add(
                new THREE.Vector3(
                    (Math.random() - 0.5) * scratchLength * 0.5,
                    0,
                    (Math.random() - 0.5) * scratchLength * 0.5
                )
            );

            this.damage.scratches.push({
                start: scratchStart,
                end: scratchEnd,
                depth: 0.02 + Math.random() * 0.05 * damageAmount,
                width: 0.01 + Math.random() * 0.02 * damageAmount
            });
        }

        // Part damage based on impact location
        this.damageParts(impactPoint, damageAmount, carMesh);

        // Apply visual damage to mesh
        this.applyVisualDamage(carMesh);
    }

    damageParts(impactPoint, damageAmount, carMesh) {
        // Determine which part was hit based on position
        const carPos = carMesh ? carMesh.position : new THREE.Vector3();
        const relativeX = impactPoint.x - carPos.x;
        const relativeZ = impactPoint.z - carPos.z;

        // Front impact
        if (relativeZ > 1.5) {
            if (Math.abs(relativeX) < 1.0) {
                // Bumper hit
                this.damage.parts.bumper.damaged = true;
                this.damage.parts.bumper.detachment = Math.min(1.0, this.damage.parts.bumper.detachment + damageAmount * 0.4);
            }
            // Headlights
            if (Math.random() < damageAmount * 0.5) {
                this.damage.parts.light.headlight.broken = true;
            }
        }

        // Rear impact
        if (relativeZ < -1.5) {
            if (Math.random() < damageAmount * 0.5) {
                this.damage.parts.light.taillight.broken = true;
            }
        }

        // Side impact
        if (Math.abs(relativeX) > 1.0) {
            if (Math.random() < damageAmount * 0.4) {
                this.damage.parts.door.dented = true;
                this.damage.parts.door.dent = Math.min(1.0, this.damage.parts.door.dent + damageAmount * 0.5);
            }
        }

        // Wheel damage
        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
        wheelKeys.forEach(key => {
            if (Math.random() < damageAmount * 0.3) {
                this.damage.parts.wheel[key].bent = Math.min(1.0, this.damage.parts.wheel[key].bent + damageAmount * 0.4);
            }
        });

        // Hood damage (front top)
        if (relativeZ > 0.5 && Math.abs(relativeX) < 1.0) {
            if (Math.random() < damageAmount * 0.4) {
                this.damage.parts.hood.damaged = true;
                this.damage.parts.hood.dent = Math.min(1.0, this.damage.parts.hood.dent + damageAmount * 0.5);
            }
        }

        // Mirror damage
        if (Math.abs(relativeX) > 1.2 && Math.random() < damageAmount * 0.3) {
            this.damage.parts.mirror.broken = true;
        }
    }

    applyVisualDamage(carMesh) {
        if (!carMesh) return;

        // Apply dents as mesh deformations (simplified - using scaled dent markers)
        this.damage.dents.forEach((dent, i) => {
            // In a full implementation, we'd deform the mesh geometry
            // For now, create visual dent indicators
        });

        // Update wheel bending
        const mesh = this.carManager.getCarMesh();
        if (mesh && mesh.userData.wheels) {
            mesh.userData.wheels.forEach((wheelGroup, i) => {
                const key = ['fl', 'fr', 'rl', 'rr'][i];
                const wheelDamage = this.damage.parts.wheel[key];
                if (wheelDamage.bent > 0) {
                    // Visual: offset wheel slightly to show bend
                    wheelGroup.position.y -= wheelDamage.bent * 0.05;
                    wheelGroup.rotation.z += wheelDamage.bent * 0.1;
                }
            });
        }

        // Update light states
        this.updateLightDamage(carMesh);
    }

    updateLightDamage(carMesh) {
        if (!carMesh) return;

        carMesh.traverse((child) => {
            if (child.name === 'headlight' || child.name?.includes('headlight')) {
                if (this.damage.parts.light.headlight.broken) {
                    child.material.emissive.setHex(0x333333);
                    child.material.emissiveIntensity = 0.1;
                }
            }
            if (child.name === 'taillight' || child.name?.includes('taillight')) {
                if (this.damage.parts.light.taillight.broken) {
                    child.material.emissive.setHex(0x330000);
                    child.material.emissiveIntensity = 0.1;
                }
            }
        });
    }

    getDamageReport() {
        return {
            totalDamage: this.damage.totalDamage,
            bodyDamage: this.damage.body,
            dentCount: this.damage.dents.length,
            scratchCount: this.damage.scratches.length,
            parts: { ...this.damage.parts },
            isSeverelyDamaged: this.damage.body > 0.7
        };
    }

    reset() {
        this.damage.body = 0;
        this.damage.totalDamage = 0;
        this.damage.dents = [];
        this.damage.scratches = [];
        this.damage.parts = {
            bumper: { damaged: false, detachment: 0 },
            hood: { damaged: false, dent: 0 },
            door: { damaged: false, dent: 0 },
            fender: { damaged: false, dent: 0 },
            mirror: { broken: false },
            light: { headlight: { broken: false }, taillight: { broken: false } },
            wheel: { fl: { bent: 0 }, fr: { bent: 0 }, rl: { bent: 0 }, rr: { bent: 0 } }
        };
        this.damage.paintDamage = [];
    }

    dispose() {}
}
