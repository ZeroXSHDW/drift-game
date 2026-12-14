// GPU Instanced Particle System - High-performance tire smoke with compute-style simulation
import * as THREE from 'three';

const INSTANCE_VERTEX_SHADER = `
    attribute vec3 instancePosition;
    attribute vec3 instanceVelocity;
    attribute vec4 instanceColor; // rgb + alpha
    attribute float instanceSize;
    attribute float instanceRotation;
    attribute float instanceLife;
    attribute float instanceMaxLife;
    attribute float instanceTempFactor;
    attribute float instanceTurbulence;
    
    uniform float time;
    uniform float deltaTime;
    uniform vec3 gravity;
    uniform vec3 wind;
    uniform float cameraNear;
    uniform float cameraFar;
    
    varying vec3 vColor;
    varying float vLifeRatio;
    varying float vSize;
    varying vec3 vWorldPos;
    varying float vTempFactor;
    varying vec2 vUv;
    varying float vAlpha;
    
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
        if (instanceLife <= 0.0 || instanceMaxLife <= 0.0) {
            gl_Position = vec4(0.0, 0.0, -2000.0, 1.0);
            return;
        }
        
        // Progress 0.0 at birth -> 1.0 at end of life
        float ageRatio = clamp(1.0 - (instanceLife / instanceMaxLife), 0.0, 1.0);
        vLifeRatio = ageRatio;
        vTempFactor = instanceTempFactor;
        vUv = uv;
        
        vec3 pos = instancePosition;
        
        // Smooth organic expansion as the smoke plume billows outward behind the rear tires
        float size = instanceSize * (0.64 + ageRatio * 2.45 + instanceTurbulence * 0.38);
        vSize = size;
        
        vColor = instanceColor.rgb;
        // Quick seamless contact-patch blend, creamy volumetric fade-out as plume dissipates
        float fadeIn = smoothstep(0.0, 0.045, ageRatio);
        float fadeOut = pow(1.0 - ageRatio, 1.40);
        vAlpha = instanceColor.a * fadeIn * fadeOut;
        
        vWorldPos = pos;
        
        // Camera-facing billboard quad
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        
        float rot = instanceRotation + ageRatio * (instanceTurbulence - 0.5) * 2.2;
        vec3 rotatedRight = cos(rot) * camRight + sin(rot) * camUp;
        vec3 rotatedUp = -sin(rot) * camRight + cos(rot) * camUp;
        
        vec3 vertexPos = position.x * rotatedRight * size + position.y * rotatedUp * size;
        
        vec4 mvPosition = modelViewMatrix * vec4(pos + vertexPos, 1.0);
        // AAA near-camera soft fade so trailing drift smoke never blinds the chase cam or hides your car
        float camDistFade = smoothstep(3.2, 8.2, -mvPosition.z);
        vAlpha *= camDistFade;
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const INSTANCE_FRAGMENT_SHADER = `
    varying vec3 vColor;
    varying float vLifeRatio;
    varying float vSize;
    varying vec3 vWorldPos;
    varying float vTempFactor;
    varying vec2 vUv;
    varying float vAlpha;
    
    uniform float time;
    uniform sampler2D noiseTexture;
    uniform float density;
    
    void main() {
        vec2 centered = vUv - 0.5;
        float dist = length(centered);
        if (dist > 0.5) discard;
        
        // Organic turbulent cumulus cloud edges from 3-octave FBM noise texture
        float n1 = texture2D(noiseTexture, vUv * 1.6 + vec2(time * 0.035, -time * 0.025)).r;
        float n2 = texture2D(noiseTexture, vUv * 3.2 - vec2(time * 0.05, time * 0.04)).r;
        float cloudNoise = n1 * 0.68 + n2 * 0.32;
        
        float radialMask = smoothstep(0.50, 0.08, dist + (cloudNoise - 0.5) * 0.24);
        float outAlpha = clamp(radialMask * vAlpha * density * 0.21, 0.0, 0.26);
        if (outAlpha < 0.008) discard;
        
        // Sunlit top hemisphere, cool blue-grey self-shadowed underside for 3D volume
        float topShade = smoothstep(-0.45, 0.45, centered.y);
        vec3 litSmoke = mix(vColor * vec3(0.76, 0.80, 0.86), min(vec3(1.0), vColor * 1.06), topShade);
        
        gl_FragColor = vec4(litSmoke, outAlpha);
    }
`;

export class GPUSmokeSystem {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.maxParticles = options.maxParticles || 10000;
        this.particleCount = 0;

        // Instanced geometry - single quad, instanced many times
        const quadGeo = new THREE.BufferGeometry();
        quadGeo.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(
                [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
                3
            )
        );
        quadGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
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
        const instanceTurbulence = new Float32Array(this.maxParticles);
        const instanceTempFactor = new Float32Array(this.maxParticles);

        quadGeo.setAttribute(
            'instancePosition',
            new THREE.InstancedBufferAttribute(instancePositions, 3)
        );
        quadGeo.setAttribute(
            'instanceVelocity',
            new THREE.InstancedBufferAttribute(instanceVelocities, 3)
        );
        quadGeo.setAttribute(
            'instanceColor',
            new THREE.InstancedBufferAttribute(instanceColors, 4)
        );
        quadGeo.setAttribute('instanceSize', new THREE.InstancedBufferAttribute(instanceSizes, 1));
        quadGeo.setAttribute(
            'instanceRotation',
            new THREE.InstancedBufferAttribute(instanceRotations, 1)
        );
        quadGeo.setAttribute('instanceLife', new THREE.InstancedBufferAttribute(instanceLives, 1));
        quadGeo.setAttribute(
            'instanceMaxLife',
            new THREE.InstancedBufferAttribute(instanceMaxLives, 1)
        );
        quadGeo.setAttribute(
            'instanceTurbulence',
            new THREE.InstancedBufferAttribute(instanceTurbulence, 1)
        );
        quadGeo.setAttribute(
            'instanceTempFactor',
            new THREE.InstancedBufferAttribute(instanceTempFactor, 1)
        );

        // Smooth 3-octave FBM noise texture for organic cumulus smoke plumes
        this.noiseTexture = this.createNoiseTexture(128);

        // Shader material
        this.material = new THREE.ShaderMaterial({
            vertexShader: INSTANCE_VERTEX_SHADER,
            fragmentShader: INSTANCE_FRAGMENT_SHADER,
            uniforms: {
                time: { value: 0 },
                deltaTime: { value: 1 / 60 },
                gravity: { value: new THREE.Vector3(0, -9.81, 0) },
                wind: { value: new THREE.Vector3(0, 0, 0) },
                cameraNear: { value: 0.1 },
                cameraFar: { value: 4000 },
                noiseTexture: { value: this.noiseTexture },
                density: { value: 1.0 },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending,
            side: THREE.DoubleSide,
        });

        this.mesh = new THREE.InstancedMesh(quadGeo, this.material, this.maxParticles);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 5;
        this.mesh.count = 0;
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
        this.turbulence = instanceTurbulence;
        this.tempFactors = instanceTempFactor;

        // Free list pushed descending so index 0 is popped first
        this.freeList = [];
        for (let i = this.maxParticles - 1; i >= 0; i--) {
            this.freeList.push(i);
        }

        // Active particle indices
        this.activeIndices = [];

        // Emitters
        this.emitters = new Map();

        // Camera reference
        this.camera = null;
    }

    createNoiseTexture(size) {
        const hash2D = (gx, gy, period) => {
            const wx = ((gx % period) + period) % period;
            const wy = ((gy % period) + period) % period;
            const n = Math.sin(wx * 127.1 + wy * 311.7) * 43758.5453123;
            return n - Math.floor(n);
        };
        const valueNoise = (u, v, period) => {
            const x = u * period;
            const y = v * period;
            const x0 = Math.floor(x);
            const y0 = Math.floor(y);
            const fx = x - x0;
            const fy = y - y0;
            const sx = fx * fx * (3 - 2 * fx);
            const sy = fy * fy * (3 - 2 * fy);
            const n00 = hash2D(x0, y0, period);
            const n10 = hash2D(x0 + 1, y0, period);
            const n01 = hash2D(x0, y0 + 1, period);
            const n11 = hash2D(x0 + 1, y0 + 1, period);
            const nx0 = n00 + (n10 - n00) * sx;
            const nx1 = n01 + (n11 - n01) * sx;
            return nx0 + (nx1 - nx0) * sy;
        };

        const data = new Uint8Array(size * size * 4);
        for (let y = 0; y < size; y++) {
            const v = y / size;
            for (let x = 0; x < size; x++) {
                const u = x / size;
                const idx = (y * size + x) * 4;
                // 3-octave periodic fractional Brownian motion for soft billowing smoke lobes
                const fbm =
                    valueNoise(u, v, 6) * 0.55 +
                    valueNoise(u, v, 12) * 0.3 +
                    valueNoise(u, v, 24) * 0.15;
                const val = Math.max(0, Math.min(255, Math.round(fbm * 255)));
                data[idx] = val;
                data[idx + 1] = val;
                data[idx + 2] = val;
                data[idx + 3] = 255;
            }
        }
        const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.magFilter = THREE.LinearFilter;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.generateMipmaps = true;
        texture.needsUpdate = true;
        return texture;
    }

    setCamera(camera) {
        this.camera = camera;
        // Three.js auto-injects and manages viewMatrix/projectionMatrix/cameraPosition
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
        this.lives[index] = 0;
        this.freeList.push(index);
        const idx = this.activeIndices.indexOf(index);
        if (idx !== -1) {
            this.activeIndices.splice(idx, 1);
        }
    }

    spawn(position, velocity, color, size, life, turbulence = Math.random(), tempFactor = 0) {
        const index = this.allocate();
        if (index === undefined) {
            return;
        }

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
        this.turbulence[index] = turbulence;
        this.tempFactors[index] = tempFactor;

        this.activeIndices.push(index);

        // Update instance matrix for this particle
        this.updateInstanceMatrix(index);
    }

    spawnTireSmokeGPU(position, velocity, intensity, temperature, compound) {
        // Realistic billowing white/silver tire smoke
        const compoundColors = {
            soft: new THREE.Color(0.95, 0.95, 0.98),
            medium: new THREE.Color(0.92, 0.94, 0.97),
            hard: new THREE.Color(0.86, 0.88, 0.92),
            wet: new THREE.Color(0.8, 0.88, 0.96),
            drift: new THREE.Color(0.96, 0.97, 1.0),
            semiSlick: new THREE.Color(0.91, 0.93, 0.96),
        };

        const baseColor = compoundColors[compound] || compoundColors.medium;
        const tempFactor = Math.min(1.0, Math.max(0, (temperature - 70) / 60));
        const color = baseColor.clone().multiplyScalar(1.0 - tempFactor * 0.3);

        // Emit multiple particles in a burst
        const count = Math.min(20, Math.floor(3 + intensity * 8));
        for (let i = 0; i < count; i++) {
            const spread = 0.3;
            const spawnPos = position
                .clone()
                .add(
                    new THREE.Vector3(
                        (Math.random() - 0.5) * spread,
                        Math.random() * 0.2,
                        (Math.random() - 0.5) * spread
                    )
                );

            const spawnVel = velocity
                .clone()
                .add(
                    new THREE.Vector3(
                        (Math.random() - 0.5) * 2.0 * intensity,
                        Math.random() * 3.0 * intensity + 1.0,
                        (Math.random() - 0.5) * 2.0 * intensity
                    )
                );

            const variation = 0.85 + Math.random() * 0.3;
            const particleColor = color.clone().multiplyScalar(variation);
            const turbulence = Math.random();

            this.spawn(
                spawnPos,
                spawnVel,
                particleColor,
                0.4 + intensity * 0.6 + tempFactor * 0.4 + Math.random() * 0.3,
                0.8 + Math.random() * 1.5 * (1 + intensity * 0.5),
                turbulence,
                tempFactor
            );
        }
    }

    spawnContactPatchSmoke(
        position,
        wheelVelocity,
        slipAngle,
        slipRatio,
        intensity,
        temperature,
        compound
    ) {
        const compoundColors = {
            soft: new THREE.Color(0.95, 0.95, 0.98),
            medium: new THREE.Color(0.92, 0.94, 0.97),
            hard: new THREE.Color(0.86, 0.88, 0.92),
            wet: new THREE.Color(0.8, 0.88, 0.96),
            drift: new THREE.Color(0.96, 0.97, 1.0),
            semiSlick: new THREE.Color(0.91, 0.93, 0.96),
        };

        const baseColor = compoundColors[compound] || compoundColors.medium;
        const tempFactor = Math.min(1.0, Math.max(0, (temperature - 70) / 65));

        const slipFactor = Math.min(2.2, Math.abs(slipAngle) * 2.2 + Math.abs(slipRatio) * 1.4);
        const count = Math.min(6, Math.max(2, Math.floor(1.8 + intensity * 1.8 * slipFactor)));

        const smokeDir =
            wheelVelocity.lengthSq() > 0.01
                ? wheelVelocity.clone().normalize().multiplyScalar(-0.35)
                : new THREE.Vector3(0, 0, -0.35);

        // Sub-frame trajectory vector so high-speed 150+ km/h drifts stitch into a continuous curtain
        const frameBackVec = wheelVelocity.clone().multiplyScalar(-0.02);
        if (frameBackVec.lengthSq() > 1.96) {
            frameBackVec.normalize().multiplyScalar(1.4);
        }

        for (let i = 0; i < count; i++) {
            const subFrameFrac = count > 1 ? i / count : 0;
            const spawnPos = position
                .clone()
                .addScaledVector(frameBackVec, subFrameFrac)
                .add(
                    new THREE.Vector3(
                        (Math.random() - 0.5) * 0.24,
                        0.05 + Math.random() * 0.14,
                        (Math.random() - 0.5) * 0.24
                    )
                );

            // Smoke lingers in world space behind the sliding tire with gentle upward thermal curl
            const vel = smokeDir
                .clone()
                .multiplyScalar(1.25 + intensity * 1.6)
                .add(
                    new THREE.Vector3(
                        (Math.random() - 0.5) * 1.55,
                        0.5 + Math.random() * 1.15,
                        (Math.random() - 0.5) * 1.55
                    )
                );

            const shade = 0.91 + Math.random() * 0.11;
            const particleColor = baseColor.clone().multiplyScalar(shade);
            particleColor.a = Math.min(0.86, 0.38 + intensity * 0.22);
            const turbulence = Math.random();

            this.spawn(
                spawnPos,
                vel,
                particleColor,
                0.68 + Math.min(0.95, intensity * 0.38) + Math.random() * 0.26,
                1.0 + Math.random() * 1.1,
                turbulence,
                tempFactor
            );
        }
    }

    spawnDonutSmoke(position, intensity, compound) {
        const compoundColors = {
            soft: new THREE.Color(0.95, 0.95, 0.98),
            medium: new THREE.Color(0.92, 0.94, 0.97),
            hard: new THREE.Color(0.86, 0.88, 0.92),
            wet: new THREE.Color(0.8, 0.88, 0.96),
            drift: new THREE.Color(0.96, 0.97, 1.0),
            semiSlick: new THREE.Color(0.91, 0.93, 0.96),
        };

        const baseColor = compoundColors[compound] || compoundColors.medium;
        const count = Math.min(50, Math.floor(8 + intensity * 16));

        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
            const radius = 0.4 + Math.random() * 1.2;

            const variation = 0.8 + Math.random() * 0.4;
            const color = baseColor.clone().multiplyScalar(variation);
            const turbulence = Math.random();
            const tempFactor = 0.3; // Donut smoke is typically hot

            const spawnPos = position
                .clone()
                .add(
                    new THREE.Vector3(
                        Math.cos(angle) * radius,
                        Math.random() * 0.4,
                        Math.sin(angle) * radius
                    )
                );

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
                1.0 + Math.random() * 1.5,
                turbulence,
                tempFactor
            );
        }
    }

    updateInstanceMatrix(_index) {
        // InstancedMesh uses instanceMatrix for transforms
        // But we're using custom vertex shader with instance attributes
        // So we just need to mark attributes as needing update
    }

    update(delta) {
        if (this.activeIndices.length === 0) {
            if (this.mesh.count !== 0) {
                this.mesh.count = 0;
            }
            return;
        }

        const time = performance.now() * 0.001;

        // Update uniforms
        // Note: cameraPosition is auto-injected by THREE.js, do NOT set it explicitly
        this.material.uniforms.time.value = time;
        this.material.uniforms.deltaTime.value = delta;

        // Integrate world-space plume advection, aerodynamic drag, buoyancy, and curl on CPU
        const dt = Math.min(delta, 0.05);
        const drag = Math.exp(-1.9 * dt);
        let maxActiveIdx = -1;
        for (let i = this.activeIndices.length - 1; i >= 0; i--) {
            const index = this.activeIndices[i];
            this.lives[index] -= dt;

            if (this.lives[index] <= 0) {
                this.free(index);
                continue;
            }
            if (index > maxActiveIdx) {
                maxActiveIdx = index;
            }

            const i3 = index * 3;
            const turb = this.turbulence[index];
            const swirl = Math.sin(time * 2.2 + turb * 12.57) * 0.65;
            this.velocities[i3] = this.velocities[i3] * drag + swirl * dt;
            this.velocities[i3 + 1] = this.velocities[i3 + 1] * drag + 0.85 * dt;
            this.velocities[i3 + 2] =
                this.velocities[i3 + 2] * drag + Math.cos(time * 2.0 + turb * 9.4) * 0.65 * dt;

            this.positions[i3] += this.velocities[i3] * dt;
            this.positions[i3 + 1] += this.velocities[i3 + 1] * dt;
            this.positions[i3 + 2] += this.velocities[i3 + 2] * dt;
        }

        this.mesh.count = maxActiveIdx + 1;
        if (this.mesh.count === 0) {
            return;
        }

        // Mark attributes for GPU update
        this.mesh.geometry.attributes.instancePosition.needsUpdate = true;
        this.mesh.geometry.attributes.instanceVelocity.needsUpdate = true;
        this.mesh.geometry.attributes.instanceColor.needsUpdate = true;
        this.mesh.geometry.attributes.instanceSize.needsUpdate = true;
        this.mesh.geometry.attributes.instanceRotation.needsUpdate = true;
        this.mesh.geometry.attributes.instanceLife.needsUpdate = true;
        this.mesh.geometry.attributes.instanceMaxLife.needsUpdate = true;
        this.mesh.geometry.attributes.instanceTurbulence.needsUpdate = true;
        this.mesh.geometry.attributes.instanceTempFactor.needsUpdate = true;
    }

    setWind(wind) {
        this.material.uniforms.wind.value.copy(wind);
    }

    setMaxParticles(max) {
        if (max === this.maxParticles) {
            return;
        }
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
