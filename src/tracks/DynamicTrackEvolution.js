// Dynamic Track Evolution System
// Rubber buildup, marbles, track temperature, wet/dry line evolution

import * as THREE from 'three';

export class DynamicTrackEvolution {
    constructor(options = {}) {
        this.options = {
            enabled: true,
            // Grid resolution (meters per cell)
            gridResolution: 5.0,
            // Rubber buildup
            rubberDepositionRate: 0.001, // per second at max slip
            rubberMaxBuildup: 0.4, // max grip multiplier from rubber
            rubberFadeRate: 0.00001, // natural fading per second
            rubberTempSensitivity: 0.002, // rubber effectiveness vs temp
            // Marbles (loose rubber)
            marbleFormationRate: 0.0005, // off racing line
            marbleMaxDepth: 0.15, // grip reduction from marbles
            marbleCleanupRate: 0.00002, // marbles get cleaned by traffic
            // Track temperature
            baseTemp: 25, // °C ambient
            tempSunMultiplier: 15, // max temp increase from sun
            tempShadowMultiplier: -5, // temp decrease in shadow
            tempRubberHeating: 0.5, // °C per rubber deposition
            tempCarHeating: 0.1, // °C per car passing
            tempDissipation: 0.01, // cooling rate per second
            tempConduction: 0.005, // heat spread to neighbors
            // Wet/Dry line
            wetDryRate: 0.001, // drying rate per second
            wetLineWidth: 3.0, // meters
            // Visual
            visualUpdateRate: 1.0, // seconds between visual updates
            showRubber: true,
            showMarbles: true,
            showTemp: true,
            ...options,
        };

        this.trackManager = null;
        this.physicsWorld = null;

        // Track grid data
        this.grid = null;
        this.gridWidth = 0;
        this.gridHeight = 0;
        this.gridOrigin = new THREE.Vector3();
        this.cellSize = this.options.gridResolution;

        // Visual meshes
        this.rubberMesh = null;
        this.marbleMesh = null;
        this.tempMesh = null;
        this.visualGroup = new THREE.Group();
        this.visualGroup.name = 'TrackEvolutionVisuals';

        // State
        this.isInitialized = false;
        this.lastVisualUpdate = 0;
        this.sunDirection = new THREE.Vector3(0.3, -0.8, 0.4).normalize();
        this.sunIntensity = 1.0;
        this.weatherWetness = 0;

        // Performance
        this.dirtyCells = new Set();
        this.updateQueue = [];
    }

    init(trackManager, physicsWorld, scene) {
        this.trackManager = trackManager;
        this.physicsWorld = physicsWorld;

        // Calculate grid bounds from track
        this.calculateGridBounds();

        // Create grid
        this.createGrid();

        // Create visual meshes
        this.createVisualMeshes(scene);

        this.isInitialized = true;
        console.warn(
            'DynamicTrackEvolution initialized:',
            this.gridWidth,
            'x',
            this.gridHeight,
            'cells'
        );
    }

    calculateGridBounds() {
        const track = this.trackManager?.getCurrentTrack();
        if (!track) {
            // Default bounds
            this.gridOrigin.set(-500, 0, -500);
            this.gridWidth = 200;
            this.gridHeight = 200;
            return;
        }

        // Get track bounds from spline or mesh
        let minX = Infinity,
            minZ = Infinity,
            maxX = -Infinity,
            maxZ = -Infinity;

        if (track.spline && track.spline.points) {
            track.spline.points.forEach(p => {
                minX = Math.min(minX, p.x);
                minZ = Math.min(minZ, p.z);
                maxX = Math.max(maxX, p.x);
                maxZ = Math.max(maxZ, p.z);
            });
        } else if (track.mesh) {
            const box = new THREE.Box3().setFromObject(track.mesh);
            minX = box.min.x;
            minZ = box.min.z;
            maxX = box.max.x;
            maxZ = box.max.z;
        } else {
            // Default
            minX = -500;
            minZ = -500;
            maxX = 500;
            maxZ = 500;
        }

        // Add padding
        const padding = 50;
        minX -= padding;
        minZ -= padding;
        maxX += padding;
        maxZ += padding;

        // Align to grid
        this.gridOrigin.set(
            Math.floor(minX / this.cellSize) * this.cellSize,
            0,
            Math.floor(minZ / this.cellSize) * this.cellSize
        );

        this.gridWidth = Math.ceil((maxX - this.gridOrigin.x) / this.cellSize);
        this.gridHeight = Math.ceil((maxZ - this.gridOrigin.z) / this.cellSize);
    }

    createGrid() {
        const cells = this.gridWidth * this.gridHeight;
        this.grid = new Array(cells);

        for (let i = 0; i < cells; i++) {
            this.grid[i] = {
                rubber: 0, // 0-1 rubber buildup
                marbles: 0, // 0-1 marble coverage
                temperature: this.options.baseTemp, // °C
                wetness: 0, // 0-1 surface wetness
                gripMult: 1.0, // calculated grip multiplier
                lastUpdated: 0, // timestamp
                // Visual
                rubberColor: 0,
                marbleColor: 0,
                tempColor: 0,
            };
        }
    }

    getCellIndex(x, z) {
        const gx = Math.floor((x - this.gridOrigin.x) / this.cellSize);
        const gz = Math.floor((z - this.gridOrigin.z) / this.cellSize);
        if (gx < 0 || gx >= this.gridWidth || gz < 0 || gz >= this.gridHeight) {
            return -1;
        }
        return gz * this.gridWidth + gx;
    }

    getCell(x, z) {
        const idx = this.getCellIndex(x, z);
        return idx >= 0 ? this.grid[idx] : null;
    }

    getCellCoords(index) {
        const gz = Math.floor(index / this.gridWidth);
        const gx = index % this.gridWidth;
        return {
            x: this.gridOrigin.x + gx * this.cellSize + this.cellSize / 2,
            z: this.gridOrigin.z + gz * this.cellSize + this.cellSize / 2,
        };
    }

    createVisualMeshes(scene) {
        // Create instanced meshes for efficient rendering
        const cellCount = this.gridWidth * this.gridHeight;
        const geometry = new THREE.PlaneGeometry(this.cellSize * 0.95, this.cellSize * 0.95);
        geometry.rotateX(-Math.PI / 2);
        geometry.translate(0, 0.02, 0); // Slightly above ground

        // Rubber mesh (dark streaks)
        const rubberMaterial = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            transparent: true,
            opacity: 0.6,
            depthWrite: false,
            roughness: 0.9,
            metalness: 0.1,
        });
        this.rubberMesh = new THREE.InstancedMesh(geometry, rubberMaterial, cellCount);
        this.rubberMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.rubberMesh.instanceColor = new THREE.InstancedBufferAttribute(
            new Float32Array(cellCount * 3),
            3
        );
        this.rubberMesh.frustumCulled = false;
        this.visualGroup.add(this.rubberMesh);

        // Marble mesh (light colored loose rubber)
        const marbleMaterial = new THREE.MeshStandardMaterial({
            color: 0x444444,
            transparent: true,
            opacity: 0.4,
            depthWrite: false,
            roughness: 0.8,
            metalness: 0.0,
        });
        this.marbleMesh = new THREE.InstancedMesh(geometry, marbleMaterial, cellCount);
        this.marbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.marbleMesh.instanceColor = new THREE.InstancedBufferAttribute(
            new Float32Array(cellCount * 3),
            3
        );
        this.marbleMesh.frustumCulled = false;
        this.visualGroup.add(this.marbleMesh);

        // Temperature mesh (color gradient)
        const tempMaterial = new THREE.MeshStandardMaterial({
            transparent: true,
            opacity: 0.3,
            depthWrite: false,
            vertexColors: true,
            side: THREE.DoubleSide,
        });
        this.tempMesh = new THREE.InstancedMesh(geometry, tempMaterial, cellCount);
        this.tempMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        // InstancedMesh only creates instanceColor lazily inside setColorAt();
        // updateVisuals() writes this array directly, so allocate it up front.
        this.tempMesh.instanceColor = new THREE.InstancedBufferAttribute(
            new Float32Array(cellCount * 3),
            3
        );
        this.tempMesh.frustumCulled = false;
        this.visualGroup.add(this.tempMesh);

        // Set initial transforms
        const dummy = new THREE.Object3D();
        for (let i = 0; i < cellCount; i++) {
            const coords = this.getCellCoords(i);
            dummy.position.set(coords.x, 0.02, coords.z);
            dummy.updateMatrix();
            this.rubberMesh.setMatrixAt(i, dummy.matrix);
            this.marbleMesh.setMatrixAt(i, dummy.matrix);
            this.tempMesh.setMatrixAt(i, dummy.matrix);
        }
        this.rubberMesh.instanceMatrix.needsUpdate = true;
        this.marbleMesh.instanceMatrix.needsUpdate = true;
        this.tempMesh.instanceMatrix.needsUpdate = true;

        scene.add(this.visualGroup);
    }

    update(delta, vehicles = []) {
        if (!this.options.enabled || !this.isInitialized) {
            return;
        }

        // Update from vehicles (rubber deposition, heating)
        vehicles.forEach(v => this.processVehicle(v, delta));

        // Natural evolution
        this.evolveTrack(delta);

        // Heat conduction between cells
        this.conductHeat(delta);

        // Update visuals periodically
        this.lastVisualUpdate += delta;
        if (this.lastVisualUpdate >= this.options.visualUpdateRate) {
            this.updateVisuals();
            this.lastVisualUpdate = 0;
        }
    }

    processVehicle(vehicle, delta) {
        if (!vehicle.wheels) {
            return;
        }

        ['fl', 'fr', 'rl', 'rr'].forEach(key => {
            const wheel = vehicle.wheels[key];
            if (!wheel.contact) {
                return;
            }

            if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) {
                return;
            }

            const wheelPos = vehicle.wheelPositions[key]
                .clone()
                .applyQuaternion(vehicle.quaternion)
                .add(vehicle.position);

            const idx = this.getCellIndex(wheelPos.x, wheelPos.z);
            if (idx < 0) {
                return;
            }

            const cell = this.grid[idx];
            const speed = vehicle.velocity.length();
            const speedKmh = speed * 3.6;

            // Only deposit at speed
            if (speedKmh < 30) {
                return;
            }

            // Calculate slip
            const slipAngle = Math.abs(wheel.slipAngle || 0);
            const slipRatio = Math.abs(wheel.slipRatio || 0);
            const combinedSlip = Math.max(slipAngle / 0.5, slipRatio / 0.3); // Normalized 0-1+

            // Rubber deposition (mainly rear wheels when drifting)
            const isRear = key.startsWith('r');
            const driftFactor = isRear ? 1.5 : 0.3;
            const rubberAmount =
                combinedSlip * driftFactor * this.options.rubberDepositionRate * delta;

            if (rubberAmount > 0) {
                cell.rubber = Math.min(this.options.rubberMaxBuildup, cell.rubber + rubberAmount);
                this.dirtyCells.add(idx);

                // Heating from rubber deposition
                cell.temperature += rubberAmount * this.options.tempRubberHeating * 100;
            }

            // Marble formation (off racing line, high slip)
            const surfaceProps = this.physicsWorld?.getSurfaceProperties?.(wheelPos.x, wheelPos.z);
            const onRacingLine = surfaceProps?.isRacingLine || false;

            if (!onRacingLine && combinedSlip > 0.5) {
                const marbleAmount =
                    (combinedSlip - 0.5) * this.options.marbleFormationRate * delta;
                cell.marbles = Math.min(this.options.marbleMaxDepth, cell.marbles + marbleAmount);
                this.dirtyCells.add(idx);
            }

            // Car heating
            cell.temperature += this.options.tempCarHeating * delta;
        });
    }

    evolveTrack(delta) {
        this.grid.forEach(cell => {
            // Rubber fading
            if (cell.rubber > 0) {
                cell.rubber = Math.max(0, cell.rubber - this.options.rubberFadeRate * delta);
            }

            // Marble cleanup (traffic cleans marbles)
            if (cell.marbles > 0) {
                cell.marbles = Math.max(0, cell.marbles - this.options.marbleCleanupRate * delta);
            }

            // Temperature dissipation
            if (cell.temperature !== this.options.baseTemp) {
                const diff = cell.temperature - this.options.baseTemp;
                cell.temperature -= diff * this.options.tempDissipation * delta;
            }

            // Wet/dry evolution
            if (this.weatherWetness > 0) {
                cell.wetness = Math.min(1.0, cell.wetness + this.weatherWetness * delta * 0.1);
            } else if (cell.wetness > 0) {
                cell.wetness = Math.max(0, cell.wetness - this.options.wetDryRate * delta);
            }

            // Calculate grip multiplier
            this.calculateGripMultiplier(cell);
        });
    }

    calculateGripMultiplier(cell) {
        // Base grip
        let grip = 1.0;

        // Rubber adds grip (up to max)
        grip += cell.rubber * 0.5; // Up to +50% grip

        // Marbles reduce grip
        grip -= cell.marbles * 0.8; // Up to -80% grip

        // Temperature effect (optimal ~35-45°C)
        const tempDiff = Math.abs(cell.temperature - 40);
        const tempFactor = 1.0 - Math.min(0.3, tempDiff * 0.01); // -30% at extreme temps
        grip *= tempFactor;

        // Wetness reduces grip
        grip *= 1.0 - cell.wetness * 0.7; // -70% when fully wet

        cell.gripMult = THREE.MathUtils.clamp(grip, 0.1, 2.0);
    }

    conductHeat(delta) {
        // Simple heat diffusion to neighbors
        const newTemps = new Float32Array(this.grid.length);

        for (let gz = 0; gz < this.gridHeight; gz++) {
            for (let gx = 0; gx < this.gridWidth; gx++) {
                const idx = gz * this.gridWidth + gx;
                const cell = this.grid[idx];
                let sum = cell.temperature;
                let count = 1;

                // 4-connected neighbors
                const neighbors = [
                    [gx - 1, gz],
                    [gx + 1, gz],
                    [gx, gz - 1],
                    [gx, gz + 1],
                ];

                neighbors.forEach(([nx, nz]) => {
                    if (nx >= 0 && nx < this.gridWidth && nz >= 0 && nz < this.gridHeight) {
                        const nIdx = nz * this.gridWidth + nx;
                        sum += this.grid[nIdx].temperature;
                        count++;
                    }
                });

                newTemps[idx] = sum / count;
            }
        }

        // Apply with conduction factor
        for (let i = 0; i < this.grid.length; i++) {
            const cell = this.grid[i];
            cell.temperature +=
                (newTemps[i] - cell.temperature) * this.options.tempConduction * delta;
        }
    }

    updateVisuals() {
        if (!this.rubberMesh || !this.marbleMesh || !this.tempMesh) {
            return;
        }
        if (
            !this.rubberMesh.instanceColor ||
            !this.marbleMesh.instanceColor ||
            !this.tempMesh.instanceColor
        ) {
            return;
        }

        const rubberColor = new THREE.Color();
        const marbleColor = new THREE.Color();
        const tempColor = new THREE.Color();

        // Track max rubber for normalization
        let maxRubber = 0.01;
        this.grid.forEach(cell => {
            if (cell.rubber > maxRubber) {
                maxRubber = cell.rubber;
            }
        });

        this.grid.forEach((cell, i) => {
            // Rubber color - ENHANCED: More visible racing line
            if (this.options.showRubber && cell.rubber > 0.005) {
                const intensity = THREE.MathUtils.clamp(cell.rubber / maxRubber, 0, 1);

                // Racing line: dark black rubber streak
                if (cell.rubber > maxRubber * 0.3) {
                    // Racing line - very dark, high contrast
                    rubberColor.setHSL(0, 0, 0.05 + intensity * 0.1);
                    rubberColor.toArray(this.rubberMesh.instanceColor.array, i * 3);
                    this.rubberMesh.setColorAt(i, rubberColor);

                    // Add subtle gloss to racing line (increase opacity)
                    if (this.rubberMesh.material.opacity < 0.8) {
                        this.rubberMesh.material.opacity = THREE.MathUtils.lerp(
                            this.rubberMesh.material.opacity,
                            0.8,
                            0.1
                        );
                    }
                } else {
                    // Light rubber dust
                    rubberColor.setHSL(0, 0, 0.15 + intensity * 0.15);
                    rubberColor.toArray(this.rubberMesh.instanceColor.array, i * 3);
                    this.rubberMesh.setColorAt(i, rubberColor);
                }
            } else {
                rubberColor.setRGB(0, 0, 0);
                rubberColor.toArray(this.rubberMesh.instanceColor.array, i * 3);
            }

            // Marble color - ENHANCED: More visible off-line
            if (this.options.showMarbles && cell.marbles > 0.01) {
                const intensity = THREE.MathUtils.clamp(
                    cell.marbles / this.options.marbleMaxDepth,
                    0,
                    1
                );
                // Marbles are light gray/white rubber chunks
                marbleColor.setHSL(0, 0, 0.25 + intensity * 0.35); // Light to medium gray
                marbleColor.toArray(this.marbleMesh.instanceColor.array, i * 3);
                this.marbleMesh.setColorAt(i, marbleColor);

                // Increase marble opacity for visibility
                if (this.marbleMesh.material.opacity < 0.5) {
                    this.marbleMesh.material.opacity = THREE.MathUtils.lerp(
                        this.marbleMesh.material.opacity,
                        0.5,
                        0.1
                    );
                }
            } else {
                marbleColor.setRGB(0, 0, 0);
                marbleColor.toArray(this.marbleMesh.instanceColor.array, i * 3);
            }

            // Temperature color - ENHANCED: More vivid for drifting feedback
            if (this.options.showTemp) {
                const tempNorm = THREE.MathUtils.clamp((cell.temperature - 10) / 60, 0, 1); // 10-70°C
                // Blue(0) -> Cyan(0.25) -> Green(0.33) -> Yellow(0.5) -> Red(1)
                let hue;
                if (tempNorm < 0.25) {
                    hue = 0.55 + tempNorm * 0.2;
                } // Blue to cyan
                else if (tempNorm < 0.5) {
                    hue = 0.33 - (tempNorm - 0.25) * 0.52;
                } // Cyan to green
                else if (tempNorm < 0.75) {
                    hue = 0.17 - (tempNorm - 0.5) * 0.34;
                } // Green to yellow
                else {
                    hue = 0 - (tempNorm - 0.75) * 0.67;
                } // Yellow to red (hue 0)
                tempColor.setHSL(hue, 0.9, 0.55); // More saturated, brighter
                tempColor.toArray(this.tempMesh.instanceColor.array, i * 3);
                this.tempMesh.setColorAt(i, tempColor);

                // Increase temp mesh opacity for visibility
                if (this.tempMesh.material.opacity < 0.4) {
                    this.tempMesh.material.opacity = THREE.MathUtils.lerp(
                        this.tempMesh.material.opacity,
                        0.4,
                        0.1
                    );
                }
            }
        });

        this.rubberMesh.instanceColor.needsUpdate = true;
        this.marbleMesh.instanceColor.needsUpdate = true;
        this.tempMesh.instanceColor.needsUpdate = true;
    }

    // Public API for physics integration
    getGripMultiplier(x, z) {
        const cell = this.getCell(x, z);
        return cell ? cell.gripMult : 1.0;
    }

    getSurfaceProperties(x, z) {
        const cell = this.getCell(x, z);
        if (!cell) {
            return {
                grip: 1.0,
                rubber: 0,
                marbles: 0,
                temperature: this.options.baseTemp,
                wetness: 0,
            };
        }

        return {
            grip: cell.gripMult,
            rubber: cell.rubber,
            marbles: cell.marbles,
            temperature: cell.temperature,
            wetness: cell.wetness,
            isRacingLine: cell.rubber > 0.1, // Heavily rubbered = racing line
        };
    }

    setWeatherWetness(wetness) {
        this.weatherWetness = THREE.MathUtils.clamp(wetness, 0, 1);
    }

    setSunDirection(dir, intensity = 1.0) {
        this.sunDirection.copy(dir).normalize();
        this.sunIntensity = intensity;
    }

    // Reset track evolution
    reset() {
        this.grid.forEach(cell => {
            cell.rubber = 0;
            cell.marbles = 0;
            cell.temperature = this.options.baseTemp;
            cell.wetness = 0;
            cell.gripMult = 1.0;
        });
        this.dirtyCells.clear();
        this.updateVisuals();
    }

    // Save/load state
    serialize() {
        const data = {
            gridWidth: this.gridWidth,
            gridHeight: this.gridHeight,
            gridOrigin: { x: this.gridOrigin.x, y: this.gridOrigin.y, z: this.gridOrigin.z },
            cellSize: this.cellSize,
            cells: this.grid.map(c => ({
                r: c.rubber,
                m: c.marbles,
                t: c.temperature,
                w: c.wetness,
            })),
        };
        return JSON.stringify(data);
    }

    deserialize(json) {
        const data = JSON.parse(json);
        if (data.gridWidth !== this.gridWidth || data.gridHeight !== this.gridHeight) {
            console.warn('Track evolution grid size mismatch, cannot load');
            return;
        }
        data.cells.forEach((c, i) => {
            if (this.grid[i]) {
                this.grid[i].rubber = c.r;
                this.grid[i].marbles = c.m;
                this.grid[i].temperature = c.t;
                this.grid[i].wetness = c.w;
                this.calculateGripMultiplier(this.grid[i]);
            }
        });
        this.updateVisuals();
    }

    dispose() {
        if (this.visualGroup.parent) {
            this.visualGroup.parent.remove(this.visualGroup);
        }
        [this.rubberMesh, this.marbleMesh, this.tempMesh].forEach(m => {
            if (m) {
                m.geometry.dispose();
                m.material.dispose();
            }
        });
        this.grid = null;
    }
}
