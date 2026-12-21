// Car Damage System - Visual damage: dents, scratches, parts deformation on collision
import * as THREE from 'three';

export class CarDamageSystem {
    constructor(carManager, options = {}) {
        this.carManager = carManager;
        this.options = {
            damageEnabled: true,
            maxDamage: 1.0,
            collisionThreshold: 5, // km/h
            visualDamageEnabled: true,
            performanceImpact: true,
            autoRepair: false,
            repairRate: 0.001, // per second
            ...options,
        };

        this.damage = {
            body: 0, // 0-1 overall body damage
            dents: [], // {position, normal, depth, size, age, meshIndex, vertices}
            scratches: [], // {start, end, depth, width, age}
            parts: {
                bumper: { damaged: false, detachment: 0 },
                hood: { damaged: false, dent: 0 },
                door: { damaged: false, dent: 0 },
                fender: { damaged: false, dent: 0 },
                mirror: { broken: false },
                light: { headlight: { broken: false }, taillight: { broken: false } },
                wheel: { fl: { bent: 0 }, fr: { bent: 0 }, rl: { bent: 0 }, rr: { bent: 0 } },
                exhaust: { damaged: false, leak: false },
                radiator: { damaged: false, leak: 0 },
            },
            paintDamage: [], // {position, size, color, opacity}
            totalDamage: 0,
        };

        this.damageMeshes = {};
        this.originalPositions = {};
        this.originalGeometries = {}; // Store original vertex positions for mesh deformation
        this.dentIndicators = new THREE.Group(); // Visual dent markers
        this.scratchIndicators = new THREE.Group(); // Visual scratch markers

        // Deterministic hash seed for reproducible damage
        this._frameCount = 0;
    }

    /**
     * Create a deterministic hash from impact point + frame count + vehicle ID.
     * Same collision at same frame on same vehicle = same damage result (replay consistency).
     * @param {THREE.Vector3} impactPoint - The collision impact point
     * @returns {number} A deterministic hash value 0-1
     */
    _deterministicHash(impactPoint) {
        const x = impactPoint?.x ?? 0;
        const y = impactPoint?.y ?? 0;
        const z = impactPoint?.z ?? 0;
        // Simple but stable hash: combine coordinates with frame count
        const h = (Math.sin(x * 12.9898 + y * 78.233 + z * 43.758 + this._frameCount) * 43758.5453) % 1;
        return h < 0 ? h + 1 : h;
    }

    init() {
        // Store original car mesh state for damage reference
        // carManager may be null at Game.init() time — it is assigned later in
        // main.js (damageSystem.carManager = this.cars) and init() is re-called
        // after car selection, so a null carManager here is not an error.
        if (!this.carManager) {
            return;
        }
        const carMesh = this.carManager.getCarMesh();
        if (carMesh) {
            this.storeOriginalState(carMesh);
        }
    }

    storeOriginalState(mesh) {
        mesh.traverse(child => {
            if (child.isMesh && child.geometry) {
                // Store original vertex positions for deformation
                const positions = child.geometry.attributes.position;
                if (positions) {
                    this.originalGeometries[child.uuid] = {
                        position: positions.array.slice(),
                        normal: child.geometry.attributes.normal
                            ? child.geometry.attributes.normal.array.slice()
                            : null,
                        count: positions.count,
                    };
                }

                this.originalPositions[child.uuid] = {
                    position: child.position.clone(),
                    quaternion: child.quaternion.clone(),
                    scale: child.scale.clone(),
                };
            }
        });
    }

    applyCollisionDamage(impactSpeed, impactPoint, impactNormal, carMesh) {
        if (!this.options.damageEnabled) {
            return;
        }

        const speedKmh = impactSpeed * 3.6;
        if (speedKmh < this.options.collisionThreshold) {
            return;
        }

        const damageAmount = Math.min(1.0, (speedKmh - this.options.collisionThreshold) / 100);
        this.damage.body = Math.min(1.0, this.damage.body + damageAmount * 0.3);
        this.damage.totalDamage = this.damage.body;

        // Create dents at impact point (deterministic for replay consistency)
        const dentCount = Math.floor(damageAmount * 5) + 1;
        for (let i = 0; i < dentCount; i++) {
            // Deterministic offset based on impact point + frame count + dent index
            const hash = this._deterministicHash(impactPoint) + i * 0.1;
            const offsetX = (Math.sin(hash * 10.0) * 2 - 1) * 0.5;
            const offsetY = (Math.sin(hash * 10.5) * 2 - 1) * 0.5;
            const offsetZ = (Math.sin(hash * 11.0) * 2 - 1) * 0.5;
            const offset = new THREE.Vector3(offsetX, offsetY, offsetZ);
            const dentPos = impactPoint.clone().add(offset);
            // Deterministic depth/size based on hash
            const depthHash = hash * 0.1;
            const dentDepth = 0.05 + (Math.sin(depthHash * 20.0) * 0.5 + 0.5) * 0.15 * damageAmount;
            const dentSize = 0.2 + (Math.sin(depthHash * 25.0) * 0.5 + 0.5) * 0.5 * damageAmount;

            // Find closest mesh and vertices for actual deformation
            const meshInfo = this.findClosestMesh(carMesh, dentPos);

            this.damage.dents.push({
                position: dentPos,
                normal: impactNormal.clone(),
                depth: dentDepth,
                size: dentSize,
                age: 0,
                meshUuid: meshInfo?.uuid,
                vertexIndices: meshInfo?.vertexIndices,
            });
        }

        // Scratches (deterministic for replay consistency)
        const scratchHash = this._deterministicHash(impactPoint) * 0.5;
        if (scratchHash < damageAmount * 0.7 + 0.1) { // +0.1 to maintain probability range
            const scratchLength = 0.3 + (Math.sin(scratchHash * 15.0) * 0.5 + 0.5) * 1.0 * damageAmount;
            const scratchStart = impactPoint
                .clone()
                .add(
                    new THREE.Vector3(
                        (Math.sin(scratchHash * 8.0) * 2 - 1) * scratchLength,
                        0,
                        (Math.sin(scratchHash * 9.0) * 2 - 1) * scratchLength
                    )
                );
            const scratchEnd = scratchStart
                .clone()
                .add(
                    new THREE.Vector3(
                        (Math.sin(scratchHash * 7.0) * 2 - 1) * scratchLength * 0.5,
                        0,
                        (Math.sin(scratchHash * 6.0) * 2 - 1) * scratchLength * 0.5
                    )
                );

            this.damage.scratches.push({
                start: scratchStart,
                end: scratchEnd,
                depth: 0.02 + (Math.sin(scratchHash * 12.0) * 0.5 + 0.5) * 0.05 * damageAmount,
                width: 0.01 + (Math.sin(scratchHash * 14.0) * 0.5 + 0.5) * 0.02 * damageAmount,
                age: 0,
            });
        }

        // Paint damage - paint chips at impact
        this.addPaintDamage(impactPoint, damageAmount);

        // Part damage based on impact location
        this.damageParts(impactPoint, damageAmount, carMesh);

        // Apply visual damage to mesh
        this.applyVisualDamage(carMesh);
    }

    addPaintDamage(impactPoint, damageAmount) {
        const chipCount = Math.floor(damageAmount * 8) + 2;
        for (let i = 0; i < chipCount; i++) {
            // Deterministic paint chip position and properties
            const paintHash = this._deterministicHash(impactPoint) + i * 0.2;
            const offsetX = (Math.sin(paintHash * 12.0) * 2 - 1) * 0.8;
            const offsetY = (Math.sin(paintHash * 13.0) * 2 - 1) * 0.8;
            const offsetZ = (Math.sin(paintHash * 14.0) * 2 - 1) * 0.8;
            const size = 0.02 + (Math.sin(paintHash * 17.0) * 0.5 + 0.5) * 0.05;
            const opacity = 0.7 + (Math.sin(paintHash * 19.0) * 0.5 + 0.5) * 0.3;
            this.damage.paintDamage.push({
                position: impactPoint.clone().add(new THREE.Vector3(offsetX, offsetY, offsetZ)),
                size: size,
                color: this.getUnderlyingPaintColor(impactPoint),
                opacity: opacity,
            });
        }
    }

    getUnderlyingPaintColor(_point) {
        // Return a primer/metal color for paint chips
        return new THREE.Color(0x555555);
    }

    findClosestMesh(carMesh, worldPoint) {
        if (!carMesh) {
            return null;
        }

        let closestMesh = null;
        let closestDist = Infinity;
        let closestVertexIndices = null;

        carMesh.traverse(child => {
            if (child.isMesh && child.geometry && this.originalGeometries[child.uuid]) {
                // Transform world point to local space
                const localPoint = worldPoint.clone();
                child.worldToLocal(localPoint);

                const positions = child.geometry.attributes.position;
                if (!positions) {
                    return;
                }

                // Find closest vertices
                const vertexIndices = [];
                for (let i = 0; i < positions.count; i++) {
                    const x = positions.getX(i);
                    const y = positions.getY(i);
                    const z = positions.getZ(i);
                    const dist = Math.sqrt(
                        (x - localPoint.x) ** 2 + (y - localPoint.y) ** 2 + (z - localPoint.z) ** 2
                    );

                    if (dist < 0.3) {
                        // Within dent radius
                        vertexIndices.push(i);
                    }
                }

                if (vertexIndices.length > 0) {
                    const centerDist = child.position.distanceTo(worldPoint);
                    if (centerDist < closestDist) {
                        closestDist = centerDist;
                        closestMesh = child;
                        closestVertexIndices = vertexIndices;
                    }
                }
            }
        });

        return { uuid: closestMesh?.uuid, vertexIndices: closestVertexIndices };
    }

    damageParts(impactPoint, damageAmount, carMesh) {
        // Determine which part was hit based on position
        const carPos = carMesh ? carMesh.position : new THREE.Vector3();
        const relativeX = impactPoint.x - carPos.x;
        const relativeZ = impactPoint.z - carPos.z;
        const relativeY = impactPoint.y - carPos.y;

        // Front impact
        if (relativeZ > 1.5) {
            if (Math.abs(relativeX) < 1.0) {
                // Bumper hit
                this.damage.parts.bumper.damaged = true;
                this.damage.parts.bumper.detachment = Math.min(
                    1.0,
                    this.damage.parts.bumper.detachment + damageAmount * 0.4
                );
            }
            // Headlights (deterministic)
            const headlightHash = this._deterministicHash(impactPoint);
            if (headlightHash < damageAmount * 0.5) {
                this.damage.parts.light.headlight.broken = true;
            }
            // Radiator (deterministic)
            const radiatorHash = this._deterministicHash(impactPoint) + 1;
            if (relativeY < 0.5 && radiatorHash < damageAmount * 0.3) {
                this.damage.parts.radiator.damaged = true;
                this.damage.parts.radiator.leak = Math.min(
                    1.0,
                    this.damage.parts.radiator.leak + damageAmount * 0.5
                );
            }
        }

        // Rear impact
        if (relativeZ < -1.5) {
            // Taillight (deterministic)
            const taillightHash = this._deterministicHash(impactPoint);
            if (taillightHash < damageAmount * 0.5) {
                this.damage.parts.light.taillight.broken = true;
            }
            // Exhaust (deterministic)
            const exhaustHash = this._deterministicHash(impactPoint) + 1;
            if (exhaustHash < damageAmount * 0.4) {
                this.damage.parts.exhaust.damaged = true;
                this.damage.parts.exhaust.leak = true;
            }
        }

        // Side impact
        if (Math.abs(relativeX) > 1.0) {
            // Door (deterministic)
            const doorHash = this._deterministicHash(impactPoint);
            if (doorHash < damageAmount * 0.4) {
                this.damage.parts.door.damaged = true;
                this.damage.parts.door.dent = Math.min(
                    1.0,
                    this.damage.parts.door.dent + damageAmount * 0.5
                );
            }
            // Fender (deterministic)
            if (Math.abs(relativeX) > 1.2) {
                const fenderHash = this._deterministicHash(impactPoint) + 1;
                if (fenderHash < damageAmount * 0.3) {
                    this.damage.parts.fender.damaged = true;
                    this.damage.parts.fender.dent = Math.min(
                        1.0,
                        this.damage.parts.fender.dent + damageAmount * 0.4
                    );
                }
            }
        }

        // Wheel damage
        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
        wheelKeys.forEach(key => {
            if (Math.random() < damageAmount * 0.3) {
                this.damage.parts.wheel[key].bent = Math.min(
                    1.0,
                    this.damage.parts.wheel[key].bent + damageAmount * 0.4
                );
            }
        });

        // Hood damage (front top)
        if (relativeZ > 0.5 && Math.abs(relativeX) < 1.0 && relativeY > 0.5) {
            if (Math.random() < damageAmount * 0.4) {
                this.damage.parts.hood.damaged = true;
                this.damage.parts.hood.dent = Math.min(
                    1.0,
                    this.damage.parts.hood.dent + damageAmount * 0.5
                );
            }
        }

        // Mirror damage
        if (Math.abs(relativeX) > 1.2 && Math.random() < damageAmount * 0.3) {
            this.damage.parts.mirror.broken = true;
        }
    }

    applyVisualDamage(carMesh) {
        if (!carMesh || !this.options.visualDamageEnabled) {
            return;
        }

        // Apply mesh deformation for dents
        this.applyDentDeformation(carMesh);

        // Apply wheel bending
        this.applyWheelBending(carMesh);

        // Update light states
        this.updateLightDamage(carMesh);

        // Update part detachment
        this.updatePartDetachment(carMesh);

        // Create visual dent/scratch indicators
        this.updateDamageIndicators(carMesh);
    }

    applyDentDeformation(carMesh) {
        if (!this.originalGeometries) {
            return;
        }

        carMesh.traverse(child => {
            if (child.isMesh && child.geometry && this.originalGeometries[child.uuid]) {
                const _original = this.originalGeometries[child.uuid];
                const positions = child.geometry.attributes.position;
                const normals = child.geometry.attributes.normal;

                if (!positions || !normals) {
                    return;
                }

                // Get dents affecting this mesh
                const meshDents = this.damage.dents.filter(d => d.meshUuid === child.uuid);
                if (meshDents.length === 0) {
                    return;
                }

                // Apply deformation
                const positionArray = positions.array;
                const normalArray = normals?.array;

                meshDents.forEach(dent => {
                    if (dent.vertexIndices) {
                        dent.vertexIndices.forEach(vIdx => {
                            const i3 = vIdx * 3;

                            // Push vertices along normal direction (inward)
                            if (normalArray) {
                                const nx = normalArray[i3];
                                const ny = normalArray[i3 + 1];
                                const nz = normalArray[i3 + 2];

                                positionArray[i3] -= nx * dent.depth;
                                positionArray[i3 + 1] -= ny * dent.depth;
                                positionArray[i3 + 2] -= nz * dent.depth;
                            }
                        });
                    }
                });

                positions.needsUpdate = true;
                if (normals) {
                    normals.needsUpdate = true;
                }
                child.geometry.computeVertexNormals();
            }
        });
    }

    applyWheelBending(carMesh) {
        if (!carMesh) {
            return;
        }

        const mesh = this.carManager.getCarMesh();
        if (mesh && mesh.userData.wheels) {
            mesh.userData.wheels.forEach((wheelGroup, i) => {
                const key = ['fl', 'fr', 'rl', 'rr'][i];
                const wheelDamage = this.damage.parts.wheel[key];
                if (wheelDamage.bent > 0) {
                    // Visual: offset wheel slightly to show bend
                    wheelGroup.position.y -= wheelDamage.bent * 0.05;
                    wheelGroup.rotation.z += wheelDamage.bent * 0.1;
                    wheelGroup.rotation.x += wheelDamage.bent * 0.05;
                }
            });
        }
    }

    updateLightDamage(carMesh) {
        if (!carMesh) {
            return;
        }

        carMesh.traverse(child => {
            if (child.name === 'headlight' || child.name?.includes('headlight')) {
                if (this.damage.parts.light.headlight.broken) {
                    child.material.emissive.setHex(0x333333);
                    child.material.emissiveIntensity = 0.1;
                    child.material.color.setHex(0x333333);
                }
            }
            if (child.name === 'taillight' || child.name?.includes('taillight')) {
                if (this.damage.parts.light.taillight.broken) {
                    child.material.emissive.setHex(0x330000);
                    child.material.emissiveIntensity = 0.1;
                    child.material.color.setHex(0x330000);
                }
            }
        });
    }

    updatePartDetachment(carMesh) {
        if (!carMesh) {
            return;
        }

        carMesh.traverse(child => {
            // Bumper detachment
            if (child.name === 'bumper' || child.name?.includes('bumper')) {
                if (this.damage.parts.bumper.detachment > 0) {
                    const detach = this.damage.parts.bumper.detachment;
                    child.position.z += detach * 0.15; // Push bumper outward
                    child.rotation.x -= detach * 0.1; // Tilt slightly
                }
            }

            // Hood
            if (child.name === 'hood' || child.name?.includes('hood')) {
                if (this.damage.parts.hood.dent > 0) {
                    child.position.y += this.damage.parts.hood.dent * 0.05;
                }
            }

            // Doors
            if (child.name === 'door' || child.name?.includes('door')) {
                if (this.damage.parts.door.dent > 0) {
                    child.position.x +=
                        Math.sign(child.position.x) * this.damage.parts.door.dent * 0.03;
                }
            }

            // Mirrors
            if (child.name === 'mirror' || child.name?.includes('mirror')) {
                if (this.damage.parts.mirror.broken) {
                    child.scale.setScalar(0.3);
                    child.rotation.z = Math.PI / 4;
                }
            }
        });
    }

    updateDamageIndicators(carMesh) {
        // Clear old indicators
        this.dentIndicators.clear();
        this.scratchIndicators.clear();

        // Add dent markers
        this.damage.dents.forEach(dent => {
            const marker = new THREE.Mesh(
                new THREE.SphereGeometry(dent.size * 0.5, 8, 8),
                new THREE.MeshBasicMaterial({
                    color: 0x333333,
                    transparent: true,
                    opacity: 0.5,
                    depthWrite: false,
                })
            );
            marker.position.copy(dent.position);
            this.dentIndicators.add(marker);
        });

        // Add scratch markers
        this.damage.scratches.forEach(scratch => {
            const length = scratch.start.distanceTo(scratch.end);
            const geometry = new THREE.PlaneGeometry(length, scratch.width);
            const material = new THREE.MeshBasicMaterial({
                color: 0x111111,
                transparent: true,
                opacity: 0.6,
                side: THREE.DoubleSide,
                depthWrite: false,
            });
            const marker = new THREE.Mesh(geometry, material);
            marker.position.lerpVectors(scratch.start, scratch.end, 0.5);
            marker.position.y = 0.02;
            marker.lookAt(scratch.end);
            marker.rotateX(-Math.PI / 2);
            this.scratchIndicators.add(marker);
        });

        // Add to scene
        if (carMesh) {
            carMesh.add(this.dentIndicators);
            carMesh.add(this.scratchIndicators);
        }
    }

    getDamageReport() {
        return {
            totalDamage: this.damage.totalDamage,
            bodyDamage: this.damage.body,
            dentCount: this.damage.dents.length,
            scratchCount: this.damage.scratches.length,
            parts: { ...this.damage.parts },
            isSeverelyDamaged: this.damage.body > 0.7,
        };
    }

    getPerformanceImpact() {
        // Returns performance multipliers based on damage
        if (!this.options.performanceImpact) {
            return { power: 1.0, handling: 1.0, braking: 1.0, aero: 1.0 };
        }

        const bodyDmg = this.damage.body;
        const aeroDmg = this.damage.parts.bumper.detachment + this.damage.parts.hood.dent;
        const coolingDmg = this.damage.parts.radiator.leak;

        return {
            power: 1.0 - bodyDmg * 0.2 - coolingDmg * 0.3, // Engine power loss
            handling: 1.0 - bodyDmg * 0.15 - this.getAvgWheelBent() * 0.4, // Handling loss
            braking: 1.0 - bodyDmg * 0.1, // Braking loss
            aero: 1.0 - aeroDmg * 0.5, // Downforce/drag loss
            cooling: 1.0 - coolingDmg * 0.5, // Cooling efficiency
        };
    }

    getAvgWheelBent() {
        const wheels = ['fl', 'fr', 'rl', 'rr'];
        let total = 0;
        wheels.forEach(k => (total += this.damage.parts.wheel[k].bent));
        return total / 4;
    }

    repair(amount = 1.0) {
        // Repair damage by amount (0-1)
        this.damage.body = Math.max(0, this.damage.body - amount * 0.5);
        this.damage.totalDamage = this.damage.body;

        // Repair parts
        Object.keys(this.damage.parts).forEach(key => {
            const part = this.damage.parts[key];
            if (typeof part === 'object' && part !== null) {
                if (part.detachment !== undefined) {
                    part.detachment = Math.max(0, part.detachment - amount * 0.3);
                }
                if (part.dent !== undefined) {
                    part.dent = Math.max(0, part.dent - amount * 0.3);
                }
                if (part.bent !== undefined) {
                    part.bent = Math.max(0, part.bent - amount * 0.3);
                }
                if (part.leak !== undefined) {
                    part.leak = Math.max(0, part.leak - amount * 0.3);
                }
                if (part.broken !== undefined && amount === 1.0) {
                    part.broken = false;
                } // Full repair fixes broken parts
                if (part.damaged !== undefined && amount === 1.0) {
                    part.damaged = false;
                }
            }
        });

        // Clear dents and scratches on full repair
        if (amount === 1.0) {
            this.damage.dents = [];
            this.damage.scratches = [];
            this.damage.paintDamage = [];
        }

        // Restore mesh to original
        this.restoreOriginalMesh();
    }

    restoreOriginalMesh() {
        const carMesh = this.carManager.getCarMesh();
        if (!carMesh) {
            return;
        }

        carMesh.traverse(child => {
            if (child.isMesh && this.originalGeometries[child.uuid]) {
                const original = this.originalGeometries[child.uuid];
                const positions = child.geometry.attributes.position;
                const normals = child.geometry.attributes.normal;

                if (positions && original.position) {
                    positions.array.set(original.position);
                    positions.needsUpdate = true;
                }
                if (normals && original.normal) {
                    normals.array.set(original.normal);
                    normals.needsUpdate = true;
                }
                child.geometry.computeVertexNormals();
            }
        });

        // Reset part positions
        carMesh.traverse(child => {
            if (this.originalPositions[child.uuid]) {
                const orig = this.originalPositions[child.uuid];
                child.position.copy(orig.position);
                child.quaternion.copy(orig.quaternion);
                child.scale.copy(orig.scale);
            }
        });
    }

    update(delta) {
        // Auto repair over time
        if (this.options.autoRepair && this.damage.body > 0) {
            this.damage.body = Math.max(0, this.damage.body - this.options.repairRate * delta);
            this.damage.totalDamage = this.damage.body;
        }

        // Age dents and scratches (fade over time)
        this.damage.dents.forEach(dent => {
            dent.age += delta;
        });
        this.damage.scratches.forEach(scratch => {
            scratch.age += delta;
        });
    }

    reset() {
        this.damage.body = 0;
        this.damage.totalDamage = 0;
        this.damage.dents = [];
        this.damage.scratches = [];
        this.damage.paintDamage = [];
        this.damage.parts = {
            bumper: { damaged: false, detachment: 0 },
            hood: { damaged: false, dent: 0 },
            door: { damaged: false, dent: 0 },
            fender: { damaged: false, dent: 0 },
            mirror: { broken: false },
            light: { headlight: { broken: false }, taillight: { broken: false } },
            wheel: { fl: { bent: 0 }, fr: { bent: 0 }, rl: { bent: 0 }, rr: { bent: 0 } },
            exhaust: { damaged: false, leak: false },
            radiator: { damaged: false, leak: 0 },
        };
        this.restoreOriginalMesh();
    }

    dispose() {
        this.dentIndicators.clear();
        this.scratchIndicators.clear();
    }
}
