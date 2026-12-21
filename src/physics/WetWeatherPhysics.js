// Wet Weather Physics System - Advanced hydroplaning, aquaplaning, and wet grip modeling
// Features: Water film depth, dynamic drying line, temperature-dependent grip, spray visualization

import * as THREE from 'three';

export class WetWeatherPhysics {
    constructor(options = {}) {
        this.options = {
            // Water simulation
            maxWaterDepth: 0.008, // 8mm max standing water
            minWaterDepth: 0.0005, // 0.5mm damp surface
            evaporationRate: 0.0001, // m/s base evaporation
            drainageRate: 0.0005, // m/s drainage on slopes

            // Tire-water interaction
            hydroplaneSpeedBase: 70, // km/h at which hydroplaning begins (at max depth)
            hydroplaneSpeedExp: 0.5, // Speed exponent
            tirePressureEffect: 0.3, // How much pressure affects hydroplane resistance
            treadDepthEffect: 0.4, // How much tread depth affects water displacement

            // Grip modifiers (multipliers on dry grip)
            dampGripMult: 0.85, // Lightly wet
            wetGripMult: 0.65, // Wet
            standingWaterGripMult: 0.35, // Standing water
            hydroplaneGripMult: 0.08, // Full hydroplaning

            // Thermal effects
            waterTempEffect: 0.002, // Grip change per °C water temp
            optimalWaterTemp: 15, // °C best wet grip

            // Drying line
            dryingLineWidth: 1.5, // meters
            dryingRate: 0.0003, // m/s water removal by tires
            dryingPersistence: 300, // seconds line stays dry

            // Spray
            sprayEnabled: true,
            sprayIntensityMult: 1.0,
            maxSprayParticles: 2000,

            // Aquaplaning detection
            aquaplaneThreshold: 0.15, // Slip ratio threshold

            ...options,
        };

        // Water depth grid (track-space)
        this.waterGrid = null;
        this.gridResolution = 2.0; // meters per cell
        this.gridWidth = 0;
        this.gridHeight = 0;
        this.gridOrigin = new THREE.Vector3();

        // Drying line tracking
        this.dryingLines = new Map(); // track position -> { depth, lastUpdate, width }

        // Vehicle states
        this.vehicleStates = new Map(); // vehicleId -> { hydroplaning, waterDisplacement, sprayEmitter }

        // Spray system
        this.spraySystem = null;

        this.time = 0;
    }

    // Initialize water grid for a track
    initializeTrack(trackBounds, resolution = 2.0) {
        this.gridResolution = resolution;

        const min = trackBounds.min;
        const max = trackBounds.max;

        this.gridOrigin.set(min.x, 0, min.z);
        this.gridWidth = Math.ceil((max.x - min.x) / resolution);
        this.gridHeight = Math.ceil((max.z - min.z) / resolution);

        this.waterGrid = new Float32Array(this.gridWidth * this.gridHeight);

        // Initialize with base water depth
        const baseDepth = this.options.minWaterDepth;
        this.waterGrid.fill(baseDepth);

        console.log(
            `Wet weather grid initialized: ${this.gridWidth}x${this.gridHeight} cells (${resolution}m resolution)`
        );
    }

    // Set weather intensity (0-1)
    setWeatherIntensity(intensity) {
        const targetDepth = THREE.MathUtils.lerp(
            this.options.minWaterDepth,
            this.options.maxWaterDepth,
            intensity
        );

        // Gradually adjust all cells toward target
        for (let i = 0; i < this.waterGrid.length; i++) {
            this.waterGrid[i] = THREE.MathUtils.lerp(this.waterGrid[i], targetDepth, 0.01);
        }
    }

    // Update water simulation
    update(deltaTime, vehicles, track, weather) {
        this.time += deltaTime;

        if (!this.waterGrid) {
            return;
        }

        // 1. Evaporation
        const evapRate = this.options.evaporationRate * deltaTime;
        const tempMult = weather?.temperature ? Math.max(0.1, weather.temperature / 20) : 1.0;
        const windMult = weather?.windSpeed ? 1 + weather.windSpeed * 0.1 : 1.0;
        const totalEvap = evapRate * tempMult * windMult;

        for (let i = 0; i < this.waterGrid.length; i++) {
            this.waterGrid[i] = Math.max(this.options.minWaterDepth, this.waterGrid[i] - totalEvap);
        }

        // 2. Drainage (water flows downhill)
        if (track && track.heightMap) {
            this.applyDrainage(deltaTime, track);
        }

        // 3. Vehicle water displacement & drying line
        for (const vehicle of vehicles) {
            this.processVehicleWaterInteraction(vehicle, deltaTime);
        }

        // 4. Drying line persistence
        this.updateDryingLines(deltaTime);
    }

    applyDrainage(deltaTime, track) {
        const rate = this.options.drainageRate * deltaTime;

        // Simple drainage: water flows to lower neighbors
        for (let gx = 1; gx < this.gridWidth - 1; gx++) {
            for (let gz = 1; gz < this.gridHeight - 1; gz++) {
                const idx = gz * this.gridWidth + gx;
                const currentHeight = track.heightMap?.[idx] || 0;

                // Check 4 neighbors
                const neighbors = [
                    { x: gx - 1, z: gz },
                    { x: gx + 1, z: gz },
                    { x: gx, z: gz - 1 },
                    { x: gx, z: gz + 1 },
                ];

                let totalFlow = 0;
                for (const n of neighbors) {
                    const nIdx = n.z * this.gridWidth + n.x;
                    const nHeight = track.heightMap?.[nIdx] || 0;
                    const heightDiff = currentHeight - nHeight;

                    if (heightDiff > 0.01) {
                        // 1cm threshold
                        const flow = Math.min(
                            this.waterGrid[idx] * rate * heightDiff * 10,
                            this.waterGrid[idx] * 0.1 // Max 10% per frame
                        );
                        this.waterGrid[idx] -= flow;
                        this.waterGrid[nIdx] += flow;
                        totalFlow += flow;
                    }
                }
            }
        }
    }

    processVehicleWaterInteraction(vehicle, deltaTime) {
        const pos = vehicle.position || vehicle.chassisBody?.position;
        if (!pos) {
            return;
        }

        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
        const vehicleId = vehicle.id || 'player';

        let state = this.vehicleStates.get(vehicleId);
        if (!state) {
            state = {
                hydroplaning: { fl: false, fr: false, rl: false, rr: false },
                waterDisplacement: 0,
                sprayEmitter: null,
                lastPos: new THREE.Vector3(),
            };
            this.vehicleStates.set(vehicleId, state);
        }

        let totalDisplacement = 0;
        let anyHydroplaning = false;

        wheelKeys.forEach((key, i) => {
            const wheel = vehicle.wheels?.[key];
            if (!wheel) {
                return;
            }

            const speedKmh = vehicle.getSpeedKmh?.() || 0;
            const tirePressure = wheel.pressure || 2.2; // bar
            const treadDepth = wheel.treadDepth || 0.008; // meters (8mm new)
            const load = wheel.Fz || 3000; // N

            // Get water depth at tire contact patch
            const waterDepth = this.getWaterDepthAt(pos.x, pos.z, key);

            // Calculate hydroplane speed for this tire
            const hydroplaneSpeed = this.calculateHydroplaneSpeed(
                waterDepth,
                tirePressure,
                treadDepth,
                load
            );

            // Check for hydroplaning
            const isHydroplaning = speedKmh > hydroplaneSpeed && waterDepth > 0.001;
            state.hydroplaning[key] = isHydroplaning;

            if (isHydroplaning) {
                anyHydroplaning = true;
            }

            // Water displacement by tire (creates drying line)
            if (waterDepth > this.options.minWaterDepth && speedKmh > 5) {
                const displacement = this.calculateWaterDisplacement(
                    waterDepth,
                    speedKmh,
                    tirePressure,
                    treadDepth,
                    load
                );
                totalDisplacement += displacement;

                // Apply displacement to grid
                this.displaceWaterAt(pos.x, pos.z, key, displacement);
            }
        });

        state.waterDisplacement = totalDisplacement;
        state.anyHydroplaning = anyHydroplaning;

        // Update spray
        if (
            this.options.sprayEnabled &&
            (totalDisplacement > 0.0001 || anyHydroplaning)
        ) {
            this.updateSpray(vehicle, state, anyHydroplaning, deltaTime);
        }
    }

    calculateHydroplaneSpeed(waterDepth, tirePressure, treadDepth, load) {
        const opts = this.options;

        // Base hydroplane speed (NASA formula approximation)
        // V_hydroplane = 9 * sqrt(tire_pressure_psi) - adjusted for water depth
        const pressurePsi = tirePressure * 14.5;
        let baseSpeed = 9 * Math.sqrt(pressurePsi); // knots
        baseSpeed *= 1.852; // Convert to km/h

        // Adjust for water depth
        const depthRatio = THREE.MathUtils.clamp(waterDepth / opts.maxWaterDepth, 0, 1);
        baseSpeed *= Math.pow(1 - depthRatio * 0.7, opts.hydroplaneSpeedExp);

        // Adjust for tread depth
        const treadRatio = THREE.MathUtils.clamp(treadDepth / 0.008, 0.2, 1.5);
        baseSpeed *= Math.pow(treadRatio, opts.treadDepthEffect);

        // Adjust for load (higher load = more resistance to hydroplaning)
        const loadRatio = THREE.MathUtils.clamp(load / 4000, 0.5, 1.5);
        baseSpeed *= Math.pow(loadRatio, 0.2);

        return baseSpeed;
    }

    calculateWaterDisplacement(waterDepth, speedKmh, tirePressure, treadDepth, load) {
        // Volume of water displaced per second (m³/s)
        const contactPatchArea = 0.015 * (load / 3000); // m² approx
        const tireSpeed = speedKmh / 3.6; // m/s
        const displacementRate = contactPatchArea * tireSpeed * 0.3; // 30% efficiency

        // Tread pumps water
        const treadPump = treadDepth * contactPatchArea * tireSpeed * 0.5;

        return (displacementRate + treadPump) * 0.001; // Scale down for grid
    }

    displaceWaterAt(worldX, worldZ, wheelKey, amount) {
        if (!this.waterGrid) {
            return;
        }

        // Convert world to grid
        const gx = Math.floor((worldX - this.gridOrigin.x) / this.gridResolution);
        const gz = Math.floor((worldZ - this.gridOrigin.z) / this.gridResolution);

        // Wheel offset from vehicle center
        const offsets = {
            fl: { x: -0.8, z: 1.2 },
            fr: { x: 0.8, z: 1.2 },
            rl: { x: -0.8, z: -1.2 },
            rr: { x: 0.8, z: -1.2 },
        };

        const offset = offsets[wheelKey] || { x: 0, z: 0 };
        const cellX = gx + Math.round(offset.x / this.gridResolution);
        const cellZ = gz + Math.round(offset.z / this.gridResolution);

        if (cellX >= 0 && cellX < this.gridWidth && cellZ >= 0 && cellZ < this.gridHeight) {
            const idx = cellZ * this.gridWidth + cellX;
            this.waterGrid[idx] = Math.max(
                this.options.minWaterDepth,
                this.waterGrid[idx] - amount
            );

            // Track drying line
            const key = `${cellX},${cellZ}`;
            if (!this.dryingLines.has(key)) {
                this.dryingLines.set(key, {
                    depth: this.waterGrid[idx],
                    lastUpdate: this.time,
                    width: this.options.dryingLineWidth,
                });
            } else {
                const line = this.dryingLines.get(key);
                line.lastUpdate = this.time;
                line.depth = this.waterGrid[idx];
            }
        }
    }

    updateDryingLines(deltaTime) {
        const now = this.time;
        const persistence = this.options.dryingPersistence;

        for (const [key, line] of this.dryingLines) {
            if (now - line.lastUpdate > persistence) {
                this.dryingLines.delete(key);
            }
        }
    }

    getWaterDepthAt(worldX, worldZ, wheelKey) {
        if (!this.waterGrid) {
            return 0;
        }

        const gx = Math.floor((worldX - this.gridOrigin.x) / this.gridResolution);
        const gz = Math.floor((worldZ - this.gridOrigin.z) / this.gridResolution);

        // Wheel offset
        const offsets = {
            fl: { x: -0.8, z: 1.2 },
            fr: { x: 0.8, z: 1.2 },
            rl: { x: -0.8, z: -1.2 },
            rr: { x: 0.8, z: -1.2 },
        };

        const offset = offsets[wheelKey] || { x: 0, z: 0 };
        const cellX = gx + Math.round(offset.x / this.gridResolution);
        const cellZ = gz + Math.round(offset.z / this.gridResolution);

        if (cellX >= 0 && cellX < this.gridWidth && cellZ >= 0 && cellZ < this.gridHeight) {
            const idx = cellZ * this.gridWidth + cellX;
            return this.waterGrid[idx];
        }

        return this.options.minWaterDepth;
    }

    // Get grip multiplier for a wheel based on water conditions
    getWetGripMultiplier(vehicle, wheelKey) {
        const wheel = vehicle.wheels?.[wheelKey];
        if (!wheel) {
            return 1.0;
        }

        const speedKmh = vehicle.getSpeedKmh?.() || 0;
        const waterDepth = this.getWaterDepthAt(
            vehicle.position?.x || 0,
            vehicle.position?.z || 0,
            wheelKey
        );

        const state = this.vehicleStates.get(vehicle.id || 'player');
        const isHydroplaning = state?.hydroplaning?.[wheelKey] || false;

        // Temperature effect
        const waterTemp = 15; // Could be from weather
        const tempEffect =
            1.0 + (waterTemp - this.options.optimalWaterTemp) * this.options.waterTempEffect;

        if (isHydroplaning) {
            return this.options.hydroplaneGripMult * tempEffect;
        }

        if (waterDepth > 0.003) {
            // Standing water > 3mm
            return this.options.standingWaterGripMult * tempEffect;
        }

        if (waterDepth > 0.001) {
            // Wet
            return this.options.wetGripMult * tempEffect;
        }

        if (waterDepth > this.options.minWaterDepth) {
            // Damp
            return this.options.dampGripMult * tempEffect;
        }

        return 1.0 * tempEffect; // Dry
    }

    // Spray particle system
    updateSpray(vehicle, state, hydroplaning, deltaTime) {
        if (!this.spraySystem) {
            this.spraySystem = this.createSpraySystem();
        }

        // Emit spray from all wheels
        const wheelKeys = ['fl', 'fr', 'rl', 'rr'];
        const speedKmh = vehicle.getSpeedKmh?.() || 0;

        wheelKeys.forEach(key => {
            const wheel = vehicle.wheels?.[key];
            if (!wheel) {
                return;
            }

            const waterDepth = this.getWaterDepthAt(
                vehicle.position?.x || 0,
                vehicle.position?.z || 0,
                key
            );

            if (waterDepth > 0.0005 && speedKmh > 10) {
                this.emitWheelSpray(vehicle, key, waterDepth, speedKmh, hydroplaning, deltaTime);
            }
        });
    }

    createSpraySystem() {
        const maxParticles = this.options.maxSprayParticles;

        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(maxParticles * 3);
        const velocities = new Float32Array(maxParticles * 3);
        const lifetimes = new Float32Array(maxParticles);
        const sizes = new Float32Array(maxParticles);
        const colors = new Float32Array(maxParticles * 3);
        const opacities = new Float32Array(maxParticles);

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        geometry.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));

        const material = new THREE.PointsMaterial({
            size: 0.02,
            transparent: true,
            opacity: 1,
            vertexColors: true,
            blending: THREE.NormalBlending,
            depthWrite: false,
            sizeAttenuation: true,
        });

        const points = new THREE.Points(geometry, material);
        points.name = 'tireSpray';

        return {
            points,
            geometry,
            positions,
            velocities,
            lifetimes,
            sizes,
            colors,
            opacities,
            maxParticles,
            activeCount: 0,
        };
    }

    emitWheelSpray(vehicle, wheelKey, waterDepth, speedKmh, hydroplaning, deltaTime) {
        if (!this.spraySystem) {
            return;
        }

        const {
            positions,
            velocities,
            lifetimes,
            sizes,
            colors,
            opacities,
            maxParticles,
            activeCount,
        } = this.spraySystem;

        // Wheel position relative to vehicle
        const offsets = {
            fl: { x: -0.8, y: -0.3, z: 1.2 },
            fr: { x: 0.8, y: -0.3, z: 1.2 },
            rl: { x: -0.8, y: -0.3, z: -1.2 },
            rr: { x: 0.8, y: -0.3, z: -1.2 },
        };

        const offset = offsets[wheelKey];
        const pos = vehicle.position || new THREE.Vector3();
        const quat = vehicle.quaternion || new THREE.Quaternion();

        const wheelPos = new THREE.Vector3(offset.x, offset.y, offset.z)
            .applyQuaternion(quat)
            .add(pos);

        // Emission rate based on water depth and speed
        const baseRate = waterDepth * speedKmh * 0.5;
        const hydroMult = hydroplaning ? 3.0 : 1.0;
        const emitCount = Math.floor(
            baseRate * hydroMult * this.options.sprayIntensityMult * deltaTime * 100
        );

        for (let i = 0; i < Math.min(emitCount, 20); i++) {
            const idx = (activeCount + i) % maxParticles;

            // Spawn at tire contact patch
            positions[idx * 3] = wheelPos.x + (Math.random() - 0.5) * 0.1;
            positions[idx * 3 + 1] = wheelPos.y + Math.random() * 0.05;
            positions[idx * 3 + 2] = wheelPos.z + (Math.random() - 0.5) * 0.1;

            // Velocity - spray goes backward and outward
            const backward = new THREE.Vector3(0, 0, -1).applyQuaternion(quat);
            const outward = new THREE.Vector3(
                wheelKey.includes('l') ? -1 : 1,
                0,
                0
            ).applyQuaternion(quat);
            const up = new THREE.Vector3(0, 1, 0);

            const speed = (speedKmh / 3.6) * (0.3 + Math.random() * 0.5);
            const vel = backward
                .clone()
                .multiplyScalar(speed * 0.7)
                .add(outward.clone().multiplyScalar(speed * 0.3))
                .add(up.clone().multiplyScalar(speed * 0.2))
                .add(
                    new THREE.Vector3(
                        (Math.random() - 0.5) * speed * 0.2,
                        Math.random() * speed * 0.3,
                        (Math.random() - 0.5) * speed * 0.2
                    )
                );

            velocities[idx * 3] = vel.x;
            velocities[idx * 3 + 1] = vel.y;
            velocities[idx * 3 + 2] = vel.z;

            lifetimes[idx] = 0;
            sizes[idx] = 0.01 + Math.random() * 0.03;

            // Spray color - slightly blue tint for water
            colors[idx * 3] = 0.8 + Math.random() * 0.2;
            colors[idx * 3 + 1] = 0.85 + Math.random() * 0.15;
            colors[idx * 3 + 2] = 0.95 + Math.random() * 0.05;

            opacities[idx] = 0.6 + Math.random() * 0.4;
        }

        this.spraySystem.activeCount = Math.min(maxParticles, activeCount + emitCount);
    }

    updateSprayParticles(deltaTime) {
        if (!this.spraySystem) {
            return;
        }

        const {
            positions,
            velocities,
            lifetimes,
            sizes,
            colors,
            opacities,
            activeCount,
            geometry,
        } = this.spraySystem;
        let stillActive = 0;

        for (let i = 0; i < activeCount; i++) {
            if (lifetimes[i] < 0) {
                continue;
            }

            lifetimes[i] += deltaTime;
            if (lifetimes[i] > 1.5) {
                lifetimes[i] = -1;
                continue;
            }

            // Physics
            positions[i * 3] += velocities[i * 3] * deltaTime;
            positions[i * 3 + 1] += velocities[i * 3 + 1] * deltaTime;
            positions[i * 3 + 2] += velocities[i * 3 + 2] * deltaTime;

            // Gravity
            velocities[i * 3 + 1] -= 9.81 * deltaTime;

            // Air drag + turbulence
            velocities[i * 3] *= 0.95;
            velocities[i * 3 + 1] *= 0.95;
            velocities[i * 3 + 2] *= 0.95;

            // Turbulence
            velocities[i * 3] += (Math.random() - 0.5) * 0.5;
            velocities[i * 3 + 2] += (Math.random() - 0.5) * 0.5;

            // Fade and shrink
            const lifeRatio = lifetimes[i] / 1.5;
            opacities[i] *= 1 - lifeRatio * 0.5;
            sizes[i] *= 1 - lifeRatio * 0.3;
            colors[i * 3] *= 1 - lifeRatio * 0.2;
            colors[i * 3 + 1] *= 1 - lifeRatio * 0.2;
            colors[i * 3 + 2] *= 1 - lifeRatio * 0.1;

            if (opacities[i] > 0.02) {
                stillActive++;
            }
        }

        this.spraySystem.activeCount = stillActive;

        // Update geometry
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.lifetime.needsUpdate = true;
        geometry.attributes.size.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
        geometry.attributes.opacity.needsUpdate = true;
    }

    // Get spray mesh for scene
    getSprayMesh() {
        return this.spraySystem?.points || null;
    }

    // Get hydroplaning state for UI/telemetry
    getHydroplaningState(vehicleId = 'player') {
        const state = this.vehicleStates.get(vehicleId);
        return state?.hydroplaning || { fl: false, fr: false, rl: false, rr: false };
    }

    // Get water depth for telemetry
    getWaterDepthData(vehicle) {
        if (!vehicle) {
            return { fl: 0, fr: 0, rl: 0, rr: 0 };
        }

        const pos = vehicle.position || vehicle.chassisBody?.position;
        if (!pos) {
            return { fl: 0, fr: 0, rl: 0, rr: 0 };
        }

        return {
            fl: this.getWaterDepthAt(pos.x, pos.z, 'fl'),
            fr: this.getWaterDepthAt(pos.x, pos.z, 'fr'),
            rl: this.getWaterDepthAt(pos.x, pos.z, 'rl'),
            rr: this.getWaterDepthAt(pos.x, pos.z, 'rr'),
        };
    }

    // Set ambient temperature for thermal calculations
    setAmbientTemp(temp) {
        this.ambientTemp = temp;
    }

    dispose() {
        if (this.spraySystem) {
            this.spraySystem.geometry?.dispose();
            this.spraySystem.points?.material?.dispose();
        }
        this.waterGrid = null;
        this.dryingLines.clear();
        this.vehicleStates.clear();
    }
}
