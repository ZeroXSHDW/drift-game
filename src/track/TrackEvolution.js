// Dynamic Track Evolution System
// Rubber buildup, marbles, racing line groove, tire wear visualization
import * as THREE from 'three';

export class TrackEvolution {
    constructor(scene, trackMesh, options = {}) {
        this.scene = scene;
        this.trackMesh = trackMesh;
        this.trackWidth = options.trackWidth || 20;
        this.trackLength = options.trackLength || 1000;
        
        // Resolution of track surface grid
        this.gridResolution = options.gridResolution || 512; // 512x512 = 262K cells
        this.cellSize = this.trackWidth / this.gridResolution;
        
        // Track state buffers (stored as textures for GPU access)
        this._createTrackTextures();
        
        // Rubber buildup parameters
        this.rubberDepositionRate = options.rubberDepositionRate || 0.001;
        this.rubberDegradationRate = options.rubberDegradationRate || 0.00001;
        this.maxRubber = options.maxRubber || 1.0;
        
        // Marbles (loose rubber pieces off the racing line)
        this.marbles = [];
        this.maxMarbles = options.maxMarbles || 5000;
        this.marbleLifetime = options.marbleLifetime || 60; // seconds
        this._createMarbleSystem();
        
        // Racing line groove (deeper rubber buildup = more grip)
        this.grooveDepth = 0;
        this.maxGrooveDepth = options.maxGrooveDepth || 0.02; // 2cm
        
        // Tire marks (visual)
        this.tireMarks = [];
        this.maxTireMarks = options.maxTireMarks || 2000;
        
        // Temperature map (track temp affects grip)
        this.trackTemp = options.initialTrackTemp || 25; // Celsius
        this.ambientTemp = options.ambientTemp || 20;
        
        // Grip multiplier from rubber
        this.baseGrip = 1.0;
        this.maxGripBonus = options.maxGripBonus || 0.3; // 30% more grip on rubbered line
        
        // History for replay/ghost
        this.history = [];
        this.maxHistory = 300; // 5 seconds at 60fps
        
        // Compute shader for simulation (if WebGL2 available)
        this.useCompute = options.useCompute !== false && typeof WebGL2RenderingContext !== 'undefined';
        if (this.useCompute) {
            this._initCompute();
        }
    }
    
    _createTrackTextures() {
        const size = this.gridResolution;
        
        // Rubber accumulation texture (R channel = rubber amount)
        this.rubberTexture = new THREE.DataTexture(
            new Float32Array(size * size * 4),
            size, size,
            THREE.RGBAFormat,
            THREE.FloatType
        );
        this.rubberTexture.wrapS = THREE.ClampToEdgeWrapping;
        this.rubberTexture.wrapT = THREE.ClampToEdgeWrapping;
        this.rubberTexture.minFilter = THREE.LinearFilter;
        this.rubberTexture.magFilter = THREE.LinearFilter;
        this.rubberTexture.needsUpdate = true;
        
        // Grip multiplier texture (R = grip multiplier, initialized to 1.0 base grip!)
        const gripArr = new Float32Array(size * size * 4);
        for (let i = 0; i < gripArr.length; i += 4) {
            gripArr[i] = 1.0;
            gripArr[i + 3] = 1.0;
        }
        this.gripTexture = new THREE.DataTexture(
            gripArr,
            size, size,
            THREE.RGBAFormat,
            THREE.FloatType
        );
        this.gripTexture.wrapS = THREE.ClampToEdgeWrapping;
        this.gripTexture.wrapT = THREE.ClampToEdgeWrapping;
        this.gripTexture.minFilter = THREE.LinearFilter;
        this.gripTexture.magFilter = THREE.LinearFilter;
        this.gripTexture.needsUpdate = true;
        
        // Temperature texture
        this.tempTexture = new THREE.DataTexture(
            new Float32Array(size * size * 4),
            size, size,
            THREE.RGBAFormat,
            THREE.FloatType
        );
        this.tempTexture.wrapS = THREE.ClampToEdgeWrapping;
        this.tempTexture.wrapT = THREE.ClampToEdgeWrapping;
        this.tempTexture.minFilter = THREE.LinearFilter;
        this.tempTexture.magFilter = THREE.LinearFilter;
        this.tempTexture.needsUpdate = true;
        
        // Initialize with base values
        const rubberData = this.rubberTexture.image.data;
        const gripData = this.gripTexture.image.data;
        const tempData = this.tempTexture.image.data;
        
        for (let i = 0; i < size * size * 4; i += 4) {
            rubberData[i] = 0; // No rubber initially
            gripData[i] = 1.0; // Base grip
            tempData[i] = this.trackTemp;
        }
        
        this.rubberTexture.needsUpdate = true;
        this.gripTexture.needsUpdate = true;
        this.tempTexture.needsUpdate = true;
    }
    
    _createMarbleSystem() {
        // Instanced mesh for marbles (loose rubber pieces)
        const marbleGeo = new THREE.SphereGeometry(0.02, 6, 6);
        const marbleMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.9,
            metalness: 0.0
        });
        
        this.marbleMesh = new THREE.InstancedMesh(marbleGeo, marbleMat, this.maxMarbles);
        this.marbleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.marbleMesh.frustumCulled = true;
        this.scene.add(this.marbleMesh);
        
        // Marble data arrays
        this.marblePositions = new Float32Array(this.maxMarbles * 3);
        this.marbleVelocities = new Float32Array(this.maxMarbles * 3);
        this.marbleLifetimes = new Float32Array(this.maxMarbles);
        this.marbleActive = new Uint8Array(this.maxMarbles);
        this.marbleCount = 0;
        
        // Free list for O(1) allocation
        this.marbleFreeList = [];
        for (let i = 0; i < this.maxMarbles; i++) this.marbleFreeList.push(i);
    }
    
    _initCompute() {
        // WebGL 2 compute-like simulation using transform feedback
        // For now, we'll use CPU simulation with texture updates
        // Full compute shader would require WebGPU or WebGL 2 with transform feedback
    }
    
    // Convert world position to track texture coordinates
    worldToTrackUV(worldPos) {
        // Assumes track is centered at origin, aligned with X/Z axes
        // Track goes along Z axis (length), X axis is width
        const u = (worldPos.x + this.trackWidth / 2) / this.trackWidth;
        const v = (worldPos.z + this.trackLength / 2) / this.trackLength;
        return new THREE.Vector2(u, v);
    }
    
    // Convert track UV to texture pixel coordinates
    uvToTexel(uv) {
        const x = Math.floor(uv.x * this.gridResolution);
        const y = Math.floor(uv.y * this.gridResolution);
        return new THREE.Vector2(
            THREE.MathUtils.clamp(x, 0, this.gridResolution - 1),
            THREE.MathUtils.clamp(y, 0, this.gridResolution - 1)
        );
    }
    
    // Deposit rubber from a tire
    depositRubber(worldPos, slipAmount, load, tireTemp, compound) {
        const uv = this.worldToTrackUV(worldPos);
        const texel = this.uvToTexel(uv);
        
        const idx = (texel.y * this.gridResolution + texel.x) * 4;
        
        // Compound-specific deposition rates
        const compoundRates = {
            soft: 1.5,
            medium: 1.0,
            hard: 0.6,
            wet: 0.3,
            drift: 1.2,
            semiSlick: 0.8
        };
        const compoundMult = compoundRates[compound] || 1.0;
        
        // More slip = more rubber deposited (up to a point)
        const slipFactor = Math.min(1.0, slipAmount * 2);
        
        // Higher load = more rubber
        const loadFactor = Math.min(1.5, load * 2);
        
        // Temperature factor - optimal temp deposits most rubber
        const tempFactor = 1.0 - Math.abs(tireTemp - 90) / 100;
        
        const depositAmount = this.rubberDepositionRate * compoundMult * slipFactor * loadFactor * Math.max(0.1, tempFactor);
        
        // Update rubber texture (CPU side - would be GPU in compute shader)
        const rubberData = this.rubberTexture.image.data;
        const newRubber = Math.min(this.maxRubber, rubberData[idx] + depositAmount);
        rubberData[idx] = newRubber;
        
        // Update grip based on rubber amount
        const gripData = this.gripTexture.image.data;
        gripData[idx] = this.baseGrip + (newRubber / this.maxRubber) * this.maxGripBonus;
        
        // Generate marbles if high slip (rubber chunks coming off)
        if (slipAmount > 0.3 && Math.random() < slipAmount * 0.1) {
            this._spawnMarble(worldPos, slipAmount);
        }
        
        // Mark texture for update
        this.rubberTexture.needsUpdate = true;
        this.gripTexture.needsUpdate = true;
    }
    
    _spawnMarble(position, slipAmount) {
        if (this.marbleFreeList.length === 0) return;
        
        const index = this.marbleFreeList.pop();
        const i3 = index * 3;
        
        // Spawn slightly off the racing line
        const offsetX = (Math.random() - 0.5) * 2.0;
        const offsetZ = (Math.random() - 0.5) * 0.5;
        
        this.marblePositions[i3] = position.x + offsetX;
        this.marblePositions[i3 + 1] = position.y + 0.02;
        this.marblePositions[i3 + 2] = position.z + offsetZ;
        
        // Initial velocity (thrown off tire)
        this.marbleVelocities[i3] = (Math.random() - 0.5) * 5;
        this.marbleVelocities[i3 + 1] = Math.random() * 2 + 1;
        this.marbleVelocities[i3 + 2] = (Math.random() - 0.5) * 3;
        
        this.marbleLifetimes[index] = this.marbleLifetime * (0.5 + Math.random() * 0.5);
        this.marbleActive[index] = 1;
        this.marbleCount++;
        
        // Update instance matrix
        this._updateMarbleMatrix(index);
    }
    
    _updateMarbleMatrix(index) {
        const matrix = new THREE.Matrix4();
        const i3 = index * 3;
        matrix.makeTranslation(
            this.marblePositions[i3],
            this.marblePositions[i3 + 1],
            this.marblePositions[i3 + 2]
        );
        this.marbleMesh.setMatrixAt(index, matrix);
        this.marbleMesh.instanceMatrix.needsUpdate = true;
    }
    
    // Get grip multiplier at world position
    getGripMultiplier(worldPos) {
        if (!worldPos || !this.gripTexture?.image?.data) return 1.0;
        const uv = this.worldToTrackUV(worldPos);
        const texel = this.uvToTexel(uv);
        const idx = (texel.y * this.gridResolution + texel.x) * 4;
        const val = this.gripTexture.image.data[idx];
        return (Number.isFinite(val) && val > 0.2) ? val : 1.0;
    }
    
    // Get rubber amount at world position
    getRubberAmount(worldPos) {
        const uv = this.worldToTrackUV(worldPos);
        const texel = this.uvToTexel(uv);
        const idx = (texel.y * this.gridResolution + texel.x) * 4;
        return this.rubberTexture.image.data[idx];
    }
    
    // Get track temperature at world position
    getTrackTemp(worldPos) {
        const uv = this.worldToTrackUV(worldPos);
        const texel = this.uvToTexel(uv);
        const idx = (texel.y * this.gridResolution + texel.x) * 4;
        return this.tempTexture.image.data[idx];
    }
    
    // Simulate track evolution over time
    update(delta, vehicles = []) {
        // Deposit rubber from all vehicles
        vehicles.forEach(vehicle => {
            if (!vehicle.wheels) return;
            
            Object.keys(vehicle.wheels).forEach(key => {
                const wheel = vehicle.wheels[key];
                if (!wheel || !wheel.contact) return;
                
                if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) return;
                
                const wheelPos = vehicle.wheelPositions[key].clone()
                    .applyQuaternion(vehicle.quaternion)
                    .add(vehicle.position);
                
                const slipAmount = Math.max(Math.abs(wheel.slipRatio), Math.abs(wheel.slipAngle));
                const load = wheel.load || 1000;
                const tireTemp = vehicle.getTireTemperatures?.()[key] || 80;
                const compound = vehicle.tireCompound || 'medium';
                
                this.depositRubber(wheelPos, slipAmount, load / 5000, tireTemp, compound);
            });
        });
        
        // Natural rubber degradation (weathering, traffic)
        this._degradeRubber(delta);
        
        // Update marbles physics
        this._updateMarbles(delta);
        
        // Track temperature simulation
        this._updateTrackTemp(delta, vehicles);
        
        // Update groove depth (racing line)
        this._updateGroove(delta);
        
        // Record history for replay
        this._recordHistory(vehicles, delta);
    }
    
    _degradeRubber(delta) {
        this._degradeAccum = (this._degradeAccum || 0) + delta;
        if (this._degradeAccum < 2.0) return;
        const dt = this._degradeAccum;
        this._degradeAccum = 0;

        const data = this.rubberTexture.image.data;
        const gripData = this.gripTexture.image.data;
        let changed = false;

        for (let i = 0; i < data.length; i += 4) {
            if (data[i] > 0) {
                data[i] = Math.max(0, data[i] - this.rubberDegradationRate * dt * 60);
                gripData[i] = this.baseGrip + (data[i] / this.maxRubber) * this.maxGripBonus;
                changed = true;
            }
        }

        if (changed) {
            this.rubberTexture.needsUpdate = true;
            this.gripTexture.needsUpdate = true;
        }
    }
    
    _updateMarbles(delta) {
        const gravity = -9.81;
        const drag = 0.98;
        
        for (let i = 0; i < this.maxMarbles; i++) {
            if (!this.marbleActive[i]) continue;
            
            const i3 = i * 3;
            
            // Physics
            this.marbleVelocities[i3 + 1] += gravity * delta;
            this.marbleVelocities[i3] *= drag;
            this.marbleVelocities[i3 + 1] *= drag;
            this.marbleVelocities[i3 + 2] *= drag;
            
            this.marblePositions[i3] += this.marbleVelocities[i3] * delta;
            this.marblePositions[i3 + 1] += this.marbleVelocities[i3 + 1] * delta;
            this.marblePositions[i3 + 2] += this.marbleVelocities[i3 + 2] * delta;
            
            // Ground collision
            if (this.marblePositions[i3 + 1] <= 0.02) {
                this.marblePositions[i3 + 1] = 0.02;
                this.marbleVelocities[i3 + 1] *= -0.3;
                this.marbleVelocities[i3] *= 0.7;
                this.marbleVelocities[i3 + 2] *= 0.7;
            }
            
            // Lifetime
            this.marbleLifetimes[i] -= delta;
            if (this.marbleLifetimes[i] <= 0) {
                this.marbleActive[i] = 0;
                this.marbleFreeList.push(i);
                this.marbleCount--;
                continue;
            }
            
            this._updateMarbleMatrix(i);
        }
    }
    
    _updateTrackTemp(delta, vehicles) {
        const data = this.tempTexture.image.data;
        const size = this.gridResolution;
        
        // Heat from tires
        vehicles.forEach(vehicle => {
            if (!vehicle.wheels) return;
            
            Object.keys(vehicle.wheels).forEach(key => {
                const wheel = vehicle.wheels[key];
                if (!wheel || !wheel.contact) return;
                
                if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) return;
                
                const wheelPos = vehicle.wheelPositions[key].clone()
                    .applyQuaternion(vehicle.quaternion)
                    .add(vehicle.position);
                
                const uv = this.worldToTrackUV(wheelPos);
                const texel = this.uvToTexel(uv);
                const idx = (texel.y * size + texel.x) * 4;
                
                // Tire heat transfers to track
                const tireTemp = vehicle.getTireTemperatures?.()[key] || 80;
                const heatTransfer = (tireTemp - data[idx]) * 0.01 * delta * 60;
                data[idx] += heatTransfer;
            });
        });
        
        // Ambient cooling and diffusion
        const ambientCooling = (this.ambientTemp - this.trackTemp) * 0.001 * delta * 60;
        this.trackTemp += ambientCooling;
        
        // Simple diffusion (blur)
        // In a real implementation, this would be a compute shader
        // For now, just slowly equalize towards ambient
        for (let i = 0; i < data.length; i += 4) {
            data[i] += (this.ambientTemp - data[i]) * 0.0001 * delta * 60;
        }
        
        this.tempTexture.needsUpdate = true;
    }
    
    _updateGroove(delta) {
        // Racing line groove deepens with rubber buildup
        // Find the average racing line from history
        if (this.history.length > 100) {
            let totalRubber = 0;
            let count = 0;
            
            // Sample center of track (racing line)
            const centerU = 0.5;
            for (let v = 0.1; v < 0.9; v += 0.05) {
                const x = Math.floor(centerU * this.gridResolution);
                const y = Math.floor(v * this.gridResolution);
                const idx = (y * this.gridResolution + x) * 4;
                totalRubber += this.rubberTexture.image.data[idx];
                count++;
            }
            
            const avgRubber = count > 0 ? totalRubber / count : 0;
            this.grooveDepth = Math.min(this.maxGrooveDepth, avgRubber * 0.02);
        }
    }
    
    _recordHistory(vehicles, delta) {
        vehicles.forEach(vehicle => {
            if (vehicle.isPlayer) {
                if (!vehicle.position || !vehicle.quaternion) return;
                
                this.history.push({
                    time: performance.now(),
                    position: vehicle.position.clone(),
                    rotation: vehicle.quaternion.clone(),
                    rpm: vehicle.engineRPM,
                    gear: vehicle.getGear(),
                    speed: vehicle.getSpeedKmh()
                });
            }
        });
        
        // Limit history
        if (this.history.length > this.maxHistory) {
            this.history.shift();
        }
    }
    
    // Get racing line for AI/ghost
    getRacingLine() {
        // Analyze rubber buildup to find optimal line
        const line = [];
        const samples = 100;
        
        for (let i = 0; i < samples; i++) {
            const v = i / (samples - 1);
            let bestU = 0.5;
            let bestGrip = 0;
            
            // Sample across track width
            for (let u = 0.1; u < 0.9; u += 0.02) {
                const x = Math.floor(u * this.gridResolution);
                const y = Math.floor(v * this.gridResolution);
                const idx = (y * this.gridResolution + x) * 4;
                const grip = this.gripTexture.image.data[idx];
                
                if (grip > bestGrip) {
                    bestGrip = grip;
                    bestU = u;
                }
            }
            
            const worldX = (bestU - 0.5) * this.trackWidth;
            const worldZ = (v - 0.5) * this.trackLength;
            line.push(new THREE.Vector3(worldX, 0.05, worldZ));
        }
        
        return line;
    }
    
    // Get textures for shader use
    getTextures() {
        return {
            rubber: this.rubberTexture,
            grip: this.gripTexture,
            temp: this.tempTexture
        };
    }
    
    // Visual debug: show racing line
    createRacingLineVisual() {
        const line = this.getRacingLine();
        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(line.length * 3);
        const colors = new Float32Array(line.length * 3);
        
        line.forEach((point, i) => {
            positions[i * 3] = point.x;
            positions[i * 3 + 1] = point.y;
            positions[i * 3 + 2] = point.z;
            
            // Color by grip level
            const grip = this.getGripMultiplier(point);
            const intensity = (grip - 1.0) / this.maxGripBonus;
            colors[i * 3] = intensity;
            colors[i * 3 + 1] = 1 - intensity;
            colors[i * 3 + 2] = 0;
        });
        
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const material = new THREE.LineBasicMaterial({
            vertexColors: true,
            linewidth: 3
        });
        
        return new THREE.Line(geometry, material);
    }
    
    // Serialize for save/replay
    serialize() {
        return {
            rubberData: Array.from(this.rubberTexture.image.data),
            gripData: Array.from(this.gripTexture.image.data),
            tempData: Array.from(this.tempTexture.image.data),
            marbleCount: this.marbleCount,
            grooveDepth: this.grooveDepth,
            trackTemp: this.trackTemp,
            history: this.history
        };
    }
    
    // Deserialize from save
    deserialize(data) {
        this.rubberTexture.image.data.set(data.rubberData);
        this.gripTexture.image.data.set(data.gripData);
        this.tempTexture.image.data.set(data.tempData);
        this.grooveDepth = data.grooveDepth;
        this.trackTemp = data.trackTemp;
        this.history = data.history || [];
        
        this.rubberTexture.needsUpdate = true;
        this.gripTexture.needsUpdate = true;
        this.tempTexture.needsUpdate = true;
    }
    
    dispose() {
        this.scene.remove(this.marbleMesh);
        this.marbleMesh.geometry.dispose();
        this.marbleMesh.material.dispose();
        
        this.rubberTexture.dispose();
        this.gripTexture.dispose();
        this.tempTexture.dispose();
    }
}

export default TrackEvolution;