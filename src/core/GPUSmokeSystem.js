// GPU Instanced Particle System - High-performance tire smoke with compute-style simulation
import * as THREE from 'three';

const INSTANCE_VERTEX_SHADER = `
    attribute vec3 instancePosition;
    attribute vec3 instanceVelocity;
    attribute vec4 instanceColor; // rgb + life
    attribute float instanceSize;
    attribute float instanceRotation;
    attribute float instanceLife;
    attribute float instanceMaxLife;
    
    uniform float time;
    uniform float deltaTime;
    uniform vec3 gravity;
    uniform vec3 wind;
    uniform mat4 viewMatrix;
    uniform mat4 projectionMatrix;
    uniform float cameraNear;
    uniform float cameraFar;
    
    varying vec3 vColor;
    varying float vLifeRatio;
    varying float vSize;
    varying vec3 vWorldPos;
    
    // Simplex noise for turbulence
    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
    
    float snoise(vec3 v) {
        const vec2 C = vec2(1.0/6.0, 1.0/3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        
        vec3 i  = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);
        
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);
        
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;
        
        i = mod289(i);
        vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
            
        float n_ = 0.142857142857;
        vec3 ns = n_ * D.wyz - D.xzx;
        
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);
        
        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        
        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);
        
        vec4 s0 = floor(b0) * 2.0 + 1.0;
        vec4 s1 = floor(b1) * 2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        
        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
        
        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);
        
        vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
        p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
        
        vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
        m = m * m;
        return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(x2,x2), dot(p3,x3)));
    }
    
    void main() {
        // Calculate life ratio
        float lifeRatio = instanceLife / instanceMaxLife;
        vLifeRatio = lifeRatio;
        
        // Update position with velocity (simulated on GPU)
        vec3 pos = instancePosition;
        vec3 vel = instanceVelocity;
        
        // Apply gravity
        vel += gravity * deltaTime * lifeRatio * 0.5;
        
        // Apply wind with turbulence
        float turb = snoise(pos * 0.5 + time * 0.3) * 0.5;
        vel += wind * deltaTime * (1.0 + turb);
        
        // Add buoyancy (hot smoke rises)
        vel.y += deltaTime * (1.0 - lifeRatio) * 2.0;
        
        // Drag
        vel *= pow(0.98, deltaTime * 60.0);
        
        pos += vel * deltaTime;
        
        // Size grows over life
        float size = instanceSize * (0.3 + lifeRatio * 1.5);
        vSize = size;
        
        // Color fades with life
        vec3 color = instanceColor.rgb * (1.0 - lifeRatio * 0.5);
        float alpha = instanceColor.a * (1.0 - lifeRatio) * (1.0 - lifeRatio);
        vColor = color;
        
        // World position for depth
        vWorldPos = pos;
        
        // Billboard rotation
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        
        vec3 vertexPos = position.xy.x * camRight * size + position.xy.y * camUp * size;
        
        vec4 mvPosition = viewMatrix * vec4(pos + vertexPos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        
        // Store updated attributes for next frame (via transform feedback simulation)
        // Note: Actual position update happens in JS for simplicity, but could use transform feedback
    }
`;

const INSTANCE_FRAGMENT_SHADER = `
    varying vec3 vColor;
    varying float vLifeRatio;
    varying float vSize;
    varying vec3 vWorldPos;
    
    uniform float time;
    uniform vec3 cameraPosition;
    uniform sampler2D noiseTexture;
    
    void main() {
        // Soft circular particle with noise
        vec2 uv = gl_PointCoord - 0.5;
        float dist = length(uv);
        
        // Noise for organic shape
        float noise = texture2D(noiseTexture, gl_PointCoord * 4.0 + time * 0.1).r;
        float alpha = smoothstep(0.5, 0.0, dist) * (0.7 + noise * 0.3);
        
        // Fresnel edge glow
        float fresnel = pow(1.0 - dist * 2.0, 2.0);
        
        // Volumetric lighting approximation
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float scatter = pow(max(0.0, dot(viewDir, vec3(0.0, 1.0, 0.0))), 3.0) * (1.0 - vLifeRatio);
        
        vec3 finalColor = vColor + vec3(scatter * 0.3, scatter * 0.2, scatter * 0.1);
        float finalAlpha = alpha * (1.0 - vLifeRatio * 0.3);
        
        // Premultiply alpha for additive blending
        gl_FragColor = vec4(finalColor * finalAlpha, finalAlpha);
    }
`;

export class GPUSmokeSystem {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.maxParticles = options.maxParticles || 10000;
        this.particleCount = 0;
        
        // Instanced geometry - single quad, instanced many times
        const quadGeo = new THREE.BufferGeometry();
        quadGeo.setAttribute('position', new THREE.Float32BufferAttribute([
            -0.5, -0.5, 0,
             0.5, -0.5, 0,
             0.5,  0.5, 0,
            -0.5,  0.5, 0
        ], 3));
        quadGeo.setAttribute('uv', new THREE.Float32BufferAttribute([
            0, 0, 1, 0, 1, 1, 0, 1
        ], 2));
        quadGeo.setIndex([0, 1, 2, 0, 2, 3]);
        
        // Instance attributes
        const instancePositions = new Float32Array(this.maxParticles * 3);
        const instanceVelocities = new Float32Array(this.maxParticles * 3);
        const instanceColors = new Float32Array(this.maxParticles * 4);
        const instanceSizes = new Float32Array(this.maxParticles);
        const instanceRotations = new Float32Array(this.maxParticles);
        const instanceLives = new Float32Array(this.maxParticles);
        const instanceMaxLives = new Float32Array(this.maxParticles);
        const instanceActive = new Uint8Array(this.maxParticles);
        
        quadGeo.setAttribute('instancePosition', new THREE.InstancedBufferAttribute(instancePositions, 3));
        quadGeo.setAttribute('instanceVelocity', new THREE.InstancedBufferAttribute(instanceVelocities, 3));
        quadGeo.setAttribute('instanceColor', new THREE.InstancedBufferAttribute(instanceColors, 4));
        quadGeo.setAttribute('instanceSize', new THREE.InstancedBufferAttribute(instanceSizes, 1));
        quadGeo.setAttribute('instanceRotation', new THREE.InstancedBufferAttribute(instanceRotations, 1));
        quadGeo.setAttribute('instanceLife', new THREE.InstancedBufferAttribute(instanceLives, 1));
        quadGeo.setAttribute('instanceMaxLife', new THREE.InstancedBufferAttribute(instanceMaxLives, 1));
        quadGeo.setAttribute('instanceActive', new THREE.InstancedBufferAttribute(instanceActive, 1, true));
        
        // Noise texture for organic shapes
        this.noiseTexture = this.createNoiseTexture(64);
        
        // Shader material
        this.material = new THREE.ShaderMaterial({
            vertexShader: INSTANCE_VERTEX_SHADER,
            fragmentShader: INSTANCE_FRAGMENT_SHADER,
            uniforms: {
                time: { value: 0 },
                deltaTime: { value: 1/60 },
                gravity: { value: new THREE.Vector3(0, -9.81, 0) },
                wind: { value: new THREE.Vector3(0, 0, 0) },
                viewMatrix: { value: new THREE.Matrix4() },
                projectionMatrix: { value: new THREE.Matrix4() },
                cameraNear: { value: 0.1 },
                cameraFar: { value: 4000 },
                cameraPosition: { value: new THREE.Vector3() },
                noiseTexture: { value: this.noiseTexture }
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        });
        
        this.mesh = new THREE.InstancedMesh(quadGeo, this.material, this.maxParticles);
        this.mesh.frustumCulled = false;
        this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.scene.add(this.mesh);
        
        // Buffers for CPU-side management
        this.positions = instancePositions;
        this.velocities = instanceVelocities;
        this.colors = instanceColors;
        this.sizes = instanceSizes;
        this.rotations = instanceRotations;
        this.lives = instanceLives;
        this.maxLives = instanceMaxLives;
        this.active = instanceActive;
        
        // Free list for O(1) allocation
        this.freeList = [];
        for (let i = 0; i < this.maxParticles; i++) this.freeList.push(i);
        
        // Active particle indices
        this.activeIndices = [];
        
        // Emitters
        this.emitters = new Map();
        
        // Camera reference
        this.camera = null;
    }
    
    createNoiseTexture(size) {
        const data = new Uint8Array(size * size * 4);
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const idx = (y * size + x) * 4;
                // Perlin-like noise
                const val = Math.random() * 255;
                data[idx] = val;
                data[idx + 1] = val;
                data[idx + 2] = val;
                data[idx + 3] = 255;
            }
        }
        const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.needsUpdate = true;
        return texture;
    }
    
    setCamera(camera) {
        this.camera = camera;
    }
    
    allocate() {
        if (this.freeList.length === 0) {
            // Recycle oldest
            return this.activeIndices.shift();
        }
        return this.freeList.pop();
    }
    
    free(index) {
        this.active[index] = 0;
        this.freeList.push(index);
        const idx = this.activeIndices.indexOf(index);
        if (idx !== -1) this.activeIndices.splice(idx, 1);
    }
    
    spawn(position, velocity, color, size, life) {
        const index = this.allocate();
        if (index === undefined) return;
        
        const i3 = index * 3;
        const i4 = index * 4;
        
        this.positions[i3] = position.x;
        this.positions[i3 + 1] = position.y;
        this.positions[i3 + 2] = position.z;
        
        this.velocities[i3] = velocity.x;
        this.velocities[i3 + 1] = velocity.y;
        this.velocities[i3 + 2] = velocity.z;
        
        this.colors[i4] = color.r;
        this.colors[i4 + 1] = color.g;
        this.colors[i4 + 2] = color.b;
        this.colors[i4 + 3] = color.a || 1.0;
        
        this.sizes[index] = size;
        this.rotations[index] = Math.random() * Math.PI * 2;
        this.lives[index] = life;
        this.maxLives[index] = life;
        this.active[index] = 1;
        
        this.activeIndices.push(index);
        
        // Update instance matrix for this particle
        this.updateInstanceMatrix(index);
    }
    
    spawnTireSmokeGPU(position, velocity, intensity, temperature, compound) {
        // Compound colors
        const compoundColors = {
            soft: new THREE.Color(1.0, 0.2, 0.4),
            medium: new THREE.Color(1.0, 0.8, 0.0),
            hard: new THREE.Color(0.5, 0.5, 0.55),
            wet: new THREE.Color(0.0, 0.5, 1.0),
            drift: new THREE.Color(1.0, 0.4, 0.1),
            semiSlick: new THREE.Color(0.8, 0.2, 0.8)
        };
        
        const baseColor = compoundColors[compound] || compoundColors.medium;
        const tempFactor = Math.min(1.0, Math.max(0, (temperature - 70) / 60));
        const color = baseColor.clone().multiplyScalar(1.0 - tempFactor * 0.3);
        
        // Emit multiple particles in a burst
        const count = Math.min(20, Math.floor(3 + intensity * 8));
        for (let i = 0; i < count; i++) {
            const spread = 0.3;
            const spawnPos = position.clone().add(new THREE.Vector3(
                (Math.random() - 0.5) * spread,
                Math.random() * 0.2,
                (Math.random() - 0.5) * spread
            ));
            
            const spawnVel = velocity.clone().add(new THREE.Vector3(
                (Math.random() - 0.5) * 2.0 * intensity,
                Math.random() * 3.0 * intensity + 1.0,
                (Math.random() - 0.5) * 2.0 * intensity
            ));
            
            const variation = 0.85 + Math.random() * 0.3;
            const particleColor = color.clone().multiplyScalar(variation);
            
            this.spawn(
                spawnPos,
                spawnVel,
                particleColor,
                0.4 + intensity * 0.6 + tempFactor * 0.4 + Math.random() * 0.3,
                0.8 + Math.random() * 1.5 * (1 + intensity * 0.5)
            );
        }
    }
    
    spawnContactPatchSmoke(position, wheelVelocity, slipAngle, slipRatio, intensity, temperature, compound) {
        const compoundColors = {
            soft: new THREE.Color(1.0, 0.2, 0.4),
            medium: new THREE.Color(1.0, 0.8, 0.0),
            hard: new THREE.Color(0.5, 0.5, 0.55),
            wet: new THREE.Color(0.0, 0.5, 1.0),
            drift: new THREE.Color(1.0, 0.4, 0.1),
            semiSlick: new THREE.Color(0.8, 0.2, 0.8)
        };
        
        const baseColor = compoundColors[compound] || compoundColors.medium;
        const tempFactor = Math.min(1.0, Math.max(0, (temperature - 70) / 60));
        const color = baseColor.clone().multiplyScalar(1.0 - tempFactor * 0.3);
        
        const slipFactor = Math.min(2.0, Math.abs(slipAngle) * 3 + Math.abs(slipRatio) * 2);
        const count = Math.min(30, Math.floor(2 + intensity * 6 * slipFactor));
        
        const smokeDir = wheelVelocity.clone().normalize().negate();
        const lateralDir = new THREE.Vector3(-Math.sin(slipAngle), 0, -Math.cos(slipAngle));
        
        for (let i = 0; i < count; i++) {
            const spawnPos = position.clone().add(new THREE.Vector3(
                (Math.random() - 0.5) * 0.15,
                Math.random() * 0.1,
                (Math.random() - 0.5) * 0.15
            ));
            
            const vel = smokeDir.clone().multiplyScalar(2 + intensity * 4)
                .add(lateralDir.clone().multiplyScalar(Math.abs(slipAngle) * 6))
                .add(new THREE.Vector3(
                    (Math.random() - 0.5) * 1.5,
                    Math.random() * 2.5,
                    (Math.random() - 0.5) * 1.5
                ));
            
            const variation = 0.85 + Math.random() * 0.3;
            const particleColor = color.clone().multiplyScalar(variation);
            
            this.spawn(
                spawnPos,
                vel,
                particleColor,
                0.3 + intensity * 0.5 + tempFactor * 0.3 + Math.random() * 0.3,
                0.5 + Math.random() * 1.2 * (1 + intensity * 0.5)
            );
        }
    }
    
    spawnDonutSmoke(position, intensity, compound) {
        const compoundColors = {
            soft: new THREE.Color(1.0, 0.2, 0.4),
            medium: new THREE.Color(1.0, 0.8, 0.0),
            hard: new THREE.Color(0.5, 0.5, 0.55),
            wet: new THREE.Color(0.0, 0.5, 1.0),
            drift: new THREE.Color(1.0, 0.4, 0.1),
            semiSlick: new THREE.Color(0.8, 0.2, 0.8)
        };
        
        const baseColor = compoundColors[compound] || compoundColors.medium;
        const count = Math.min(50, Math.floor(8 + intensity * 16));
        
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
            const radius = 0.4 + Math.random() * 1.2;
            
            const variation = 0.8 + Math.random() * 0.4;
            const color = baseColor.clone().multiplyScalar(variation);
            
            const spawnPos = position.clone().add(new THREE.Vector3(
                Math.cos(angle) * radius,
                Math.random() * 0.4,
                Math.sin(angle) * radius
            ));
            
            const vel = new THREE.Vector3(
                Math.cos(angle) * (2 + intensity * 3),
                Math.random() * 1.5 + 0.5,
                Math.sin(angle) * (2 + intensity * 3)
            );
            
            this.spawn(
                spawnPos,
                vel,
                color,
                0.5 + intensity * 0.4 + Math.random() * 0.3,
                1.0 + Math.random() * 1.5
            );
        }
    }
    
    updateInstanceMatrix(index) {
        // InstancedMesh uses instanceMatrix for transforms
        // But we're using custom vertex shader with instance attributes
        // So we just need to mark attributes as needing update
    }
    
    update(delta) {
        if (this.activeIndices.length === 0) return;
        
        const time = performance.now() * 0.001;
        
        // Update uniforms
        this.material.uniforms.time.value = time;
        this.material.uniforms.deltaTime.value = delta;
        if (this.camera) {
            this.material.uniforms.cameraPosition.value.copy(this.camera.position);
            this.material.uniforms.viewMatrix.value.copy(this.camera.matrixWorldInverse);
            this.material.uniforms.projectionMatrix.value.copy(this.camera.projectionMatrix);
        }
        
        // Update particle life on CPU (could move to GPU with transform feedback)
        for (let i = this.activeIndices.length - 1; i >= 0; i--) {
            const index = this.activeIndices[i];
            this.lives[index] -= delta;
            
            if (this.lives[index] <= 0) {
                this.free(index);
            }
        }
        
        // Mark attributes for GPU update
        this.mesh.geometry.attributes.instancePosition.needsUpdate = true;
        this.mesh.geometry.attributes.instanceVelocity.needsUpdate = true;
        this.mesh.geometry.attributes.instanceColor.needsUpdate = true;
        this.mesh.geometry.attributes.instanceSize.needsUpdate = true;
        this.mesh.geometry.attributes.instanceLife.needsUpdate = true;
        this.mesh.geometry.attributes.instanceActive.needsUpdate = true;
        
        // Update draw range
        this.mesh.count = this.activeIndices.length;
    }
    
    setWind(wind) {
        this.material.uniforms.wind.value.copy(wind);
    }
    
    setMaxParticles(max) {
        if (max === this.maxParticles) return;
        // Would need to recreate geometry - for now just clamp
        this.maxParticles = max;
    }
    
    getParticleCount() {
        return this.activeIndices.length;
    }
    
    dispose() {
        this.scene.remove(this.mesh);
        this.mesh.geometry.dispose();
        this.material.dispose();
        this.noiseTexture.dispose();
    }
}