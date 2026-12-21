// SmokeSystemV2 - Compound-specific, temperature-sensitive, volumetric tire smoke
// Features: Different smoke colors/densities per compound, temperature effects, volumetric rendering, wind interaction

import * as THREE from 'three';

export class SmokeSystemV2 {
    constructor(options = {}) {
        this.options = {
            maxParticles: options.maxParticles || 5000,
            particleSize: options.particleSize || 0.15,
            particleLifetime: options.particleLifetime || 3.0,
            emissionRate: options.emissionRate || 100, // particles per second at max slip
            enableVolumetric: options.enableVolumetric !== false,
            enableWind: options.enableWind !== false,
            enableTemperatureColor: options.enableTemperatureColor !== false,
            enableCompoundColors: options.enableCompoundColors !== false,
            quality: options.quality || 'high', // 'low', 'medium', 'high'
        };

        // Compound-specific smoke properties
        this.compoundSmoke = {
            soft: {
                color: [0.95, 0.95, 1.0], // Bright white with blue tint
                density: 1.5,
                expansion: 1.6,
                buoyancy: 1.4,
                tempColorShift: 0.4,
                particleSize: 0.22,
                lifetime: 4.0,
                // Drift-specific properties
                driftDensityMult: 3.0,
                driftSizeMult: 2.0,
                driftLifetimeMult: 2.0,
                driftSpreadMult: 2.5,
                // Enhanced properties
                turbulenceStrength: 0.8,
                groundHug: 0.9,
                billowFactor: 1.3,
            },
            medium: {
                color: [0.92, 0.92, 0.98], // White with slight blue
                density: 1.2,
                expansion: 1.4,
                buoyancy: 1.1,
                tempColorShift: 0.3,
                particleSize: 0.18,
                lifetime: 3.5,
                driftDensityMult: 2.2,
                driftSizeMult: 1.6,
                driftLifetimeMult: 1.6,
                driftSpreadMult: 2.0,
                turbulenceStrength: 0.7,
                groundHug: 0.85,
                billowFactor: 1.2,
            },
            hard: {
                color: [0.88, 0.88, 0.93], // Clean off-white
                density: 0.9,
                expansion: 1.2,
                buoyancy: 0.9,
                tempColorShift: 0.15,
                particleSize: 0.15,
                lifetime: 3.0,
                driftDensityMult: 1.8,
                driftSizeMult: 1.4,
                driftLifetimeMult: 1.4,
                driftSpreadMult: 1.8,
                turbulenceStrength: 0.6,
                groundHug: 0.8,
                billowFactor: 1.1,
            },
            drift: {
                color: [1.0, 1.0, 1.0], // Pure white - maximum visibility
                density: 2.2,
                expansion: 2.2,
                buoyancy: 1.8,
                tempColorShift: 0.6,
                particleSize: 0.28,
                lifetime: 5.5,
                driftDensityMult: 3.5,
                driftSizeMult: 2.2,
                driftLifetimeMult: 2.2,
                driftSpreadMult: 3.0,
                turbulenceStrength: 1.0,
                groundHug: 0.95,
                billowFactor: 1.5,
            },
            semislick: {
                color: [0.9, 0.9, 0.95], // Clean white
                density: 1.3,
                expansion: 1.5,
                buoyancy: 1.2,
                tempColorShift: 0.3,
                particleSize: 0.2,
                lifetime: 3.8,
                driftDensityMult: 2.0,
                driftSizeMult: 1.5,
                driftLifetimeMult: 1.5,
                driftSpreadMult: 1.8,
                turbulenceStrength: 0.75,
                groundHug: 0.88,
                billowFactor: 1.25,
            },
        };

        // Drift-specific smoke enhancement
        this.driftSmokeMode = false;
        this.driftSmokeIntensity = 0;

        // Particle system
        this.particles = [];
        this.particlePool = [];
        this.geometry = null;
        this.material = null;
        this.mesh = null;
        this.scene = null;

        // Wind
        this.windVelocity = new THREE.Vector3(0, 0, 0);
        this.windTurbulence = 0;

        // Emission state per wheel
        this.wheelEmission = {
            fl: {
                active: false,
                rate: 0,
                compound: 'drift',
                temp: 80,
                slip: 0,
                position: new THREE.Vector3(),
                velocity: new THREE.Vector3(),
            },
            fr: {
                active: false,
                rate: 0,
                compound: 'drift',
                temp: 80,
                slip: 0,
                position: new THREE.Vector3(),
                velocity: new THREE.Vector3(),
            },
            rl: {
                active: false,
                rate: 0,
                compound: 'drift',
                temp: 80,
                slip: 0,
                position: new THREE.Vector3(),
                velocity: new THREE.Vector3(),
            },
            rr: {
                active: false,
                rate: 0,
                compound: 'drift',
                temp: 80,
                slip: 0,
                position: new THREE.Vector3(),
                velocity: new THREE.Vector3(),
            },
        };

        // Performance
        this.lastEmissionTime = 0;
        this.frameCount = 0;
        this.time = 0; // For noise animation

        // Simplex noise permutation table
        this.perm = new Uint8Array(512);
        this.permMod12 = new Uint8Array(512);
        this.grad3 = new Float32Array([
            1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1,
            0, -1, 1, 0, 1, -1, 0, -1, -1,
        ]);
        for (let i = 0; i < 256; i++) {
            this.perm[i] = this.perm[i + 256] = i;
        }
        // Shuffle
        for (let i = 255; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.perm[i], this.perm[j]] = [this.perm[j], this.perm[i]];
        }
        for (let i = 0; i < 512; i++) {
            this.permMod12[i] = this.perm[i] % 12;
        }
    }

    init(scene) {
        this.scene = scene;
        this.createParticleSystem();
    }

    createParticleSystem() {
        const maxParticles = this.options.maxParticles;

        // Geometry with instanced attributes
        this.geometry = new THREE.InstancedBufferGeometry();

        // Base quad geometry (2 triangles)
        const baseGeo = new THREE.PlaneGeometry(1, 1);
        this.geometry.index = baseGeo.index;
        this.geometry.attributes.position = baseGeo.attributes.position;
        this.geometry.attributes.uv = baseGeo.attributes.uv;

        // Instanced attributes
        const positions = new Float32Array(maxParticles * 3);
        const colors = new Float32Array(maxParticles * 4);
        const sizes = new Float32Array(maxParticles);
        const lifetimes = new Float32Array(maxParticles * 2); // current, max
        const velocities = new Float32Array(maxParticles * 3);
        const rotations = new Float32Array(maxParticles * 2); // current, speed
        const expansions = new Float32Array(maxParticles); // expansion rate

        this.geometry.setAttribute(
            'instancePosition',
            new THREE.InstancedBufferAttribute(positions, 3)
        );
        this.geometry.setAttribute('instanceColor', new THREE.InstancedBufferAttribute(colors, 4));
        this.geometry.setAttribute('instanceSize', new THREE.InstancedBufferAttribute(sizes, 1));
        this.geometry.setAttribute(
            'instanceLifetime',
            new THREE.InstancedBufferAttribute(lifetimes, 2)
        );
        this.geometry.setAttribute(
            'instanceVelocity',
            new THREE.InstancedBufferAttribute(velocities, 3)
        );
        this.geometry.setAttribute(
            'instanceRotation',
            new THREE.InstancedBufferAttribute(rotations, 2)
        );
        this.geometry.setAttribute(
            'instanceExpansion',
            new THREE.InstancedBufferAttribute(expansions, 1)
        );

        // Shader material for volumetric smoke with enhanced lighting
        this.material = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uCameraPos: { value: new THREE.Vector3() },
                uSunDirection: { value: new THREE.Vector3(0.3, -0.8, 0.4).normalize() },
                uSunColor: { value: new THREE.Color(0xffffee) },
                uSunIntensity: { value: 1.0 },
                uAmbientColor: { value: new THREE.Color(0x445566) },
                uShadowMap: { value: null },
                uShadowCameraNear: { value: 1.0 },
                uShadowCameraFar: { value: 200.0 },
                uShadowMatrix: { value: new THREE.Matrix4() },
                uWindVelocity: { value: new THREE.Vector3() },
                uWindTurbulence: { value: 0 },
                uParticleTexture: { value: this.createSmokeTexture() },
                uQuality: { value: this.getQualityValue() },
                uSunAltitude: { value: 0.5 },
                uFogColor: { value: new THREE.Color(0x8899aa) },
                uFogDensity: { value: 0.001 },
            },
            vertexShader: this.getVertexShader(),
            fragmentShader: this.getFragmentShader(),
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending,
            side: THREE.DoubleSide,
        });

        this.mesh = new THREE.Mesh(this.geometry, this.material);
        this.mesh.frustumCulled = false; // Smoke particles can be large
        this.scene.add(this.mesh);

        // Initialize particle pool
        for (let i = 0; i < maxParticles; i++) {
            this.particlePool.push(i);
        }
    }

    getQualityValue() {
        switch (this.options.quality) {
            case 'low':
                return 0.5;
            case 'medium':
                return 0.75;
            case 'high':
                return 1.0;
            default:
                return 1.0;
        }
    }

    createSmokeTexture() {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');

        // Create soft circular gradient for volumetric smoke
        const gradient = ctx.createRadialGradient(
            size / 2,
            size / 2,
            0,
            size / 2,
            size / 2,
            size / 2
        );
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(0.3, 'rgba(255,255,255,0.8)');
        gradient.addColorStop(0.6, 'rgba(255,255,255,0.4)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, size, size);

        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        return texture;
    }

    getVertexShader() {
        return `
            attribute vec3 instancePosition;
            attribute vec4 instanceColor;
            attribute float instanceSize;
            attribute vec2 instanceLifetime; // x = current, y = max
            attribute vec3 instanceVelocity;
            attribute vec2 instanceRotation; // x = current, y = speed
            attribute float instanceExpansion;
            
            uniform float uTime;
            uniform vec3 uCameraPos;
            uniform vec3 uSunDirection;
            uniform float uWindTurbulence;
            uniform vec3 uWindVelocity;
            uniform float uQuality;
            
            varying vec4 vColor;
            varying float vLifeRatio;
            varying vec2 vUv;
            varying float vSize;
            varying vec3 vWorldPos;
            varying vec3 vNormal;
            varying float vSunDot;
            varying float vDepth;
            
            // Noise functions for turbulence
            vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
            vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
            vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
            vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
            
            float snoise(vec3 v) {
                const vec2 C = vec2(1.0/6.0, 1.0/3.0);
                const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
                vec3 i = floor(v + dot(v, C.yyy));
                vec3 x0 = v - i + dot(i, C.xxx);
                vec3 g = step(x0.yzx, x0.xyz);
                vec3 l = 1.0 - g;
                vec3 i1 = min(g.xyz, l.zxy);
                vec3 i2 = max(g.xyz, l.zxy);
                vec3 x1 = x0 - i1 + C.xxx;
                vec3 x2 = x0 - i2 + C.yyy;
                vec3 x3 = x0 - D.yyy;
                i = mod289(i);
                vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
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
                return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
            }
            
            void main() {
                vUv = uv;
                vColor = instanceColor;
                vLifeRatio = instanceLifetime.x / max(instanceLifetime.y, 0.001);
                vSize = instanceSize;
                
                // Billboards always face camera
                vec3 pos = instancePosition;
                
                // Apply velocity over lifetime
                float life = instanceLifetime.x;
                pos += instanceVelocity * life;
                
                // Wind effect
                vec3 wind = uWindVelocity * life * 0.5;
                
                // Turbulence
                if (uWindTurbulence > 0.0) {
                    vec3 noisePos = pos * 0.5 + uTime * 0.3;
                    float n1 = snoise(noisePos);
                    float n2 = snoise(noisePos * 2.0 + 100.0);
                    wind += vec3(n1, n2, n1) * uWindTurbulence * life;
                }
                
                pos += wind;
                
                // Buoyancy - smoke rises with turbulence
                pos.y += life * life * 0.3;
                pos.y += snoise(vec3(pos.x * 0.1, life * 2.0, pos.z * 0.1)) * life * 0.15;
                
                // Expansion over lifetime - capped so smoke hugs tires instead of blinding camera
                float scale = min(1.4, instanceSize * (1.0 + min(1.5, instanceExpansion) * life * 0.8));
                
                // Rotation with slight wobble
                float rot = instanceRotation.x + instanceRotation.y * life + snoise(vec3(pos.x * 0.2, uTime, pos.z * 0.2)) * 0.3;
                
                // Billboard matrix - face camera
                vec3 toCamera = normalize(uCameraPos - pos);
                vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCamera));
                vec3 up = cross(toCamera, right);
                
                // Apply rotation
                float c = cos(rot);
                float s = sin(rot);
                vec3 rotatedRight = right * c + up * s;
                vec3 rotatedUp = -right * s + up * c;
                
                vec3 transformed = pos + (uv.x - 0.5) * scale * rotatedRight + (uv.y - 0.5) * scale * rotatedUp;
                
                // Pass world position for lighting
                vWorldPos = pos;
                vNormal = normalize(cross(rotatedRight, rotatedUp));
                vSunDot = max(0.0, dot(vNormal, uSunDirection));
                
                gl_Position = projectionMatrix * modelViewMatrix * vec4(transformed, 1.0);
                vDepth = gl_Position.z;
                
                // Size attenuation
                gl_PointSize = clamp(scale * (300.0 / max(1.0, abs(gl_Position.z))), 1.0, 64.0);
            }
        `;
    }

    getFragmentShader() {
        return `
            uniform sampler2D uParticleTexture;
            uniform float uQuality;
            uniform vec3 uSunColor;
            uniform float uSunIntensity;
            uniform vec3 uAmbientColor;
            uniform float uSunAltitude;
            uniform vec3 uFogColor;
            uniform float uFogDensity;
            
            varying vec4 vColor;
            varying float vLifeRatio;
            varying vec2 vUv;
            varying float vSize;
            varying vec3 vWorldPos;
            varying vec3 vNormal;
            varying float vSunDot;
            varying float vDepth;
            
            void main() {
                // Sample particle texture
                vec4 tex = texture2D(uParticleTexture, vUv);
                
                // Soft edges with smoother falloff
                float dist = length(vUv - vec2(0.5));
                float alpha = smoothstep(0.5, 0.05, dist) * tex.a;
                
                // Fade out over lifetime - more natural
                alpha *= (1.0 - vLifeRatio * vLifeRatio * vLifeRatio);
                
                // Quality-based fade for performance
                alpha *= uQuality;
                
                // === VOLUMETRIC LIGHTING ===
                
                // Sun lighting with volumetric scattering
                float sunFactor = vSunDot * uSunIntensity;
                
                // Backscattering (when sun is behind particle) - creates glow
                float backScatter = pow(1.0 - vSunDot, 3.0) * 0.5;
                
                // Side scattering - Mie scattering approximation
                float sideScatter = pow(1.0 - abs(vSunDot), 1.5) * 0.3;
                
                // Base color from particle
                vec3 baseColor = vColor.rgb;
                
                // Temperature-based color shift
                float lifeRatio = vLifeRatio;
                float tempShift = lifeRatio * 0.3;
                baseColor = mix(baseColor, baseColor * vec3(1.2, 0.9, 0.7), tempShift);
                
                // Volumetric lighting
                vec3 sunLight = uSunColor * (sunFactor + backScatter * 0.8 + sideScatter * 0.5);
                vec3 ambientLight = uAmbientColor * 0.3;

                // God rays / light scattering through smoke (Mie scattering)
                // Only visible when sun is behind/above the particle
                float sunBehind = max(0.0, dot(vWorldPos - uCameraPos, uSunDirection));
                float godRay = pow(sunBehind, 4.0) * uSunIntensity * 0.3;
                litColor += uSunColor * godRay;
                
                // Combine lighting
                vec3 litColor = baseColor * (ambientLight + sunLight);
                
                // Self-illumination for hot particles (glow)
                float selfGlow = smoothstep(0.5, 0.0, length(vUv - vec2(0.5))) * (1.0 - lifeRatio) * 0.4;
                litColor += vColor.rgb * selfGlow * vec3(1.2, 1.0, 0.8);
                
                // Center core brightness
                float core = smoothstep(0.5, 0.0, length(vUv - vec2(0.5))) * (1.0 - lifeRatio * 0.5) * 0.3;
                litColor += uSunColor * core * 0.5;
                
                // Atmospheric fog
                float fogFactor = 1.0 - exp(-uFogDensity * abs(vDepth) * 0.01);
                litColor = mix(litColor, uFogColor, fogFactor * 0.3);
                
                // Final alpha with volumetric depth cue (capped softly so smoke never blinds the camera)
                float finalAlpha = clamp(alpha * vColor.a * (0.5 + 0.5 * vSunDot) * (1.0 - fogFactor * 0.2) * 0.14, 0.0, 0.22);
                
                gl_FragColor = vec4(litColor, finalAlpha);
                
                // Discard invisible particles
                if (gl_FragColor.a < 0.005) discard;
            }
        `;
    }

    // Update wheel emission state
    updateWheelEmission(wheelId, data) {
        const emission = this.wheelEmission[wheelId];
        if (!emission) {
            return;
        }

        const {
            slipRatio = 0,
            slipAngle = 0,
            speed = 0,
            Fz = 0,
            temperature = 80,
            compound = 'drift',
            position,
            velocity,
            isSlipping = false,
        } = data;

        // Combined slip magnitude
        const combinedSlip = Math.sqrt(slipRatio * slipRatio + slipAngle * slipAngle);

        // Only emit when slipping significantly
        const slipThreshold = 0.1;
        emission.active = combinedSlip > slipThreshold && speed > 5 && Fz > 500;

        // Calculate drift direction for velocity-aligned streaming
        // Smoke billows outward from the tire but also has a component in the direction of travel
        const driftAngle = slipAngle; // Use slip angle as the drift direction indicator
        emission.driftDirection = new THREE.Vector3(
            Math.sin(driftAngle),
            0,
            Math.cos(driftAngle)
        );

        if (emission.active) {
            // Emission rate based on slip, load, and compound
            const compoundData = this.compoundSmoke[compound] || this.compoundSmoke.drift;

            emission.rate = Math.min(
                this.options.emissionRate * compoundData.density,
                combinedSlip * 200 * compoundData.density * (Fz / 4000)
            );

            emission.compound = compound;
            emission.temp = temperature;
            emission.slip = combinedSlip;

            if (position) {
                emission.position.copy(position);
            }
            if (velocity) {
                emission.velocity.copy(velocity);
            }
        } else {
            emission.rate = 0;
        }
    }

    // Emit particles from active wheels - DUAL LAYER: dense contact patch + billowing volume
    emitParticles(deltaTime) {
        const positions = this.geometry.attributes.instancePosition.array;
        const colors = this.geometry.attributes.instanceColor.array;
        const sizes = this.geometry.attributes.instanceSize.array;
        const lifetimes = this.geometry.attributes.instanceLifetime.array;
        const velocities = this.geometry.attributes.instanceVelocity.array;
        const rotations = this.geometry.attributes.instanceRotation.array;
        const expansions = this.geometry.attributes.instanceExpansion.array;

        // Smooth drift smoke intensity
        this.driftSmokeIntensity = THREE.MathUtils.lerp(
            this.driftSmokeIntensity,
            this.driftSmokeMode ? 1.0 : 0.0,
            deltaTime * 4
        );

        for (const [wheelId, emission] of Object.entries(this.wheelEmission)) {
            if (!emission.active || emission.rate <= 0) {
                continue;
            }

            const compoundData = this.compoundSmoke[emission.compound] || this.compoundSmoke.drift;
            const isRear = wheelId === 'rl' || wheelId === 'rr';

            // Get drift-specific multipliers from compound data
            const driftDensityMult = compoundData.driftDensityMult || 1.0;
            const driftSizeMult = compoundData.driftSizeMult || 1.0;
            const driftLifetimeMult = compoundData.driftLifetimeMult || 1.0;
            const driftSpreadMult = compoundData.driftSpreadMult || 1.0;
            const turbulenceStrength = compoundData.turbulenceStrength || 0.7;
            const billowFactor = compoundData.billowFactor || 1.2;
            const groundHug = compoundData.groundHug || 0.9;

            // Drift smoke multiplier - rear tires produce more smoke during drift
            const driftMultiplier =
                this.driftSmokeMode && isRear
                    ? driftDensityMult + this.driftSmokeIntensity * (driftDensityMult * 1.0)
                    : 1.0;

            // Additional slip-based multiplier for more responsive smoke
            const slipMultiplier = Math.min(3.0, 1.0 + emission.slip * 2.5);
            const totalMultiplier = driftMultiplier * slipMultiplier;

            // Billowing effect - more particles during sustained drifts
            const billowMultiplier = this.driftSmokeMode && isRear ? billowFactor : 1.0;
            const finalMultiplier = totalMultiplier * billowMultiplier;

            // Additional multiplier based on slip intensity
            const slipMult = Math.min(3.0, 1.0 + emission.slip * 2.5);
            const particlesToEmit = Math.floor(
                emission.rate * deltaTime * finalMultiplier * slipMult
            );

            // === DUAL LAYER EMISSION ===
            // Layer 1: Dense contact patch smoke (low, fast, short-lived)
            // Layer 2: Billowing volume smoke (higher, slower, longer-lived)
            const layer1Ratio = 0.6; // 60% dense layer
            const layer2Ratio = 0.4; // 40% billowing layer

            const spreadMult = this.driftSmokeMode && isRear ? driftSpreadMult : 1.0;
            for (let layer = 0; layer < 2; layer++) {
                const isLayer1 = layer === 0;
                const layerParticles = Math.floor(
                    particlesToEmit * (isLayer1 ? layer1Ratio : layer2Ratio)
                );
                const layerSpreadMult = isLayer1 ? spreadMult * 0.5 : spreadMult * 1.5;
                const layerHeightOffset = isLayer1 ? -0.02 : 0.1;
                const layerHeightRange = isLayer1 ? 0.08 : 0.4;
                const layerVelMult = isLayer1 ? 1.5 : 0.6;
                const layerLifeMult = isLayer1 ? 0.5 : 1.5;
                const layerSizeMult = isLayer1 ? 0.8 : 1.3;
                const layerAlphaMult = isLayer1 ? 1.3 : 0.7;
                const layerExpansionMult = isLayer1 ? 0.7 : 1.4;

                for (let i = 0; i < layerParticles; i++) {
                    if (this.particlePool.length === 0) {
                        break;
                    }

                    const idx = this.particlePool.pop();
                    this.particles.push(idx);

                    // Position - dual layer height distribution
                    const offsetX = (Math.random() - 0.5) * 0.25 * layerSpreadMult;
                    const offsetY = layerHeightOffset + Math.random() * layerHeightRange;
                    const offsetZ = (Math.random() - 0.5) * 0.2 * layerSpreadMult;

                    positions[idx * 3] = emission.position.x + offsetX;
                    positions[idx * 3 + 1] = emission.position.y + offsetY;
                    positions[idx * 3 + 2] = emission.position.z + offsetZ;

                    // Velocity-aligned streaking: add initial velocity along drift direction
                    // Layer 1 (dense) has stronger streaking, layer 2 more billowing
                    const streakMult = isLayer1 ? 0.8 : 0.5;
                    const driftDir = emission.driftDirection || new THREE.Vector3(0, 0, 1);
                    velocities[idx * 3] = driftDir.x * emission.rate * layerVelMult * streakMult * deltaTime;
                    velocities[idx * 3 + 1] = 0; // vertical velocity
                    velocities[idx * 3 + 2] = driftDir.z * emission.rate * layerVelMult * streakMult * deltaTime;

                    // Color - compound base color with temperature shift
                    const tempFactor = Math.min(1.0, (emission.temp - 60) / 80);
                    const tempShift = compoundData.tempColorShift * tempFactor;

                    let r = compoundData.color[0];
                    let g = compoundData.color[1];
                    let b = compoundData.color[2];

                    // Temperature color shift: white -> yellow -> orange -> red
                    if (tempFactor > 0.5) {
                        const hotFactor = (tempFactor - 0.5) * 2;
                        r = Math.min(1.0, r + hotFactor * 0.3);
                        g = Math.max(0.3, g - hotFactor * 0.4);
                        b = Math.max(0.1, b - hotFactor * 0.5);
                    }

                    // Drift smoke gets slightly blue-tinted for "cold" tire smoke look
                    if (this.driftSmokeMode && isRear) {
                        b = Math.min(1.0, b + 0.05);
                    }

                    // Layer 2 (billowing) gets slightly cooler/bluer tone
                    if (!isLayer1) {
                        b = Math.min(1.0, b + 0.08);
                        r = Math.max(0.7, r - 0.05);
                    }

                    // Alpha based on slip intensity - higher for drift
                    const baseAlpha = Math.min(1.0, 0.3 + emission.slip * 1.0);
                    const alpha =
                        (this.driftSmokeMode && isRear
                            ? Math.min(1.0, baseAlpha * 1.5)
                            : baseAlpha) * layerAlphaMult;

                    colors[idx * 4] = r;
                    colors[idx * 4 + 1] = g;
                    colors[idx * 4 + 2] = b;
                    colors[idx * 4 + 3] = alpha * compoundData.density * 0.9;

                    // Size - dual layer sizing
                    const sizeMult =
                        (this.driftSmokeMode && isRear ? driftSizeMult : 1.0) * layerSizeMult;
                    sizes[idx] = Math.min(
                        0.6,
                        compoundData.particleSize * sizeMult * (0.7 + Math.random() * 0.6)
                    );

                    // Lifetime - dual layer lifetime
                    const lifeMult =
                        (this.driftSmokeMode && isRear ? driftLifetimeMult : 1.0) * layerLifeMult;
                    lifetimes[idx * 2] = 0;
                    lifetimes[idx * 2 + 1] =
                        compoundData.lifetime * lifeMult * (0.6 + Math.random() * 0.8);

                    // Velocity - dual layer behavior
                    const slipDirX = isRear
                        ? Math.sign(emission.slip) * 1.0
                        : Math.sign(emission.slip) * 0.6;
                    const slipDirZ = -1.0;

                    const baseVel = new THREE.Vector3().copy(emission.velocity);
                    baseVel.multiplyScalar(this.driftSmokeMode && isRear ? 0.15 : 0.25);

                    const randomVel = new THREE.Vector3(
                        (Math.random() - 0.5) *
                            (this.driftSmokeMode && isRear ? 4.0 : 2.5) *
                            layerVelMult,
                        Math.random() *
                            (this.driftSmokeMode && isRear ? 3.0 : 2.0) *
                            (isLayer1 ? 1.0 : 1.5),
                        (Math.random() - 0.5) *
                            (this.driftSmokeMode && isRear ? 4.0 : 2.5) *
                            layerVelMult
                    );

                    // Add turbulent velocity for more dynamic smoke
                    const turbulenceVel = new THREE.Vector3(
                        (Math.random() - 0.5) * emission.slip * 3 * layerVelMult,
                        Math.random() * emission.slip * 2 * (isLayer1 ? 0.8 : 1.2),
                        (Math.random() - 0.5) * emission.slip * 3 * layerVelMult
                    );

                    const slipVel = new THREE.Vector3(
                        slipDirX * emission.slip * 6 * layerVelMult,
                        Math.random() * emission.slip * 1.5 * (isLayer1 ? 0.7 : 1.3),
                        slipDirZ * emission.slip * 6 * layerVelMult
                    );

                    const finalVel = new THREE.Vector3()
                        .addVectors(baseVel, randomVel)
                        .add(slipVel)
                        .add(turbulenceVel);

                    velocities[idx * 3] = finalVel.x;
                    velocities[idx * 3 + 1] = finalVel.y;
                    velocities[idx * 3 + 2] = finalVel.z;

                    // Rotation
                    rotations[idx * 2] = Math.random() * Math.PI * 2;
                    rotations[idx * 2 + 1] = (Math.random() - 0.5) * 2;

                    // Expansion rate - dual layer
                    expansions[idx] =
                        compoundData.expansion * layerExpansionMult * (0.5 + Math.random() * 0.5);
                }
            }
        }

        // Mark attributes as needing update
        this.geometry.attributes.instancePosition.needsUpdate = true;
        this.geometry.attributes.instanceColor.needsUpdate = true;
        this.geometry.attributes.instanceSize.needsUpdate = true;
        this.geometry.attributes.instanceLifetime.needsUpdate = true;
        this.geometry.attributes.instanceVelocity.needsUpdate = true;
        this.geometry.attributes.instanceRotation.needsUpdate = true;
        this.geometry.attributes.instanceExpansion.needsUpdate = true;
    }

    // Update particle simulation
    updateParticles(deltaTime) {
        const positions = this.geometry.attributes.instancePosition.array;
        const lifetimes = this.geometry.attributes.instanceLifetime.array;
        const velocities = this.geometry.attributes.instanceVelocity.array;
        const rotations = this.geometry.attributes.instanceRotation.array;
        const colors = this.geometry.attributes.instanceColor.array;
        const sizes = this.geometry.attributes.instanceSize.array;
        const expansions = this.geometry.attributes.instanceExpansion.array;

        let aliveCount = 0;

        for (let i = this.particles.length - 1; i >= 0; i--) {
            const idx = this.particles[i];

            // Update lifetime
            lifetimes[idx * 2] += deltaTime;
            const life = lifetimes[idx * 2];
            const maxLife = lifetimes[idx * 2 + 1];

            if (life >= maxLife) {
                // Particle dead - return to pool
                this.particles.splice(i, 1);
                this.particlePool.push(idx);

                // Reset alpha
                colors[idx * 4 + 3] = 0;
                continue;
            }

            aliveCount++;

            const lifeRatio = life / maxLife;

            // Update position with velocity
            positions[idx * 3] += velocities[idx * 3] * deltaTime;
            positions[idx * 3 + 1] += velocities[idx * 3 + 1] * deltaTime;
            positions[idx * 3 + 2] += velocities[idx * 3 + 2] * deltaTime;

            // Wind interaction - stronger for more realistic behavior
            const windInfluence = 1.0 - lifeRatio * 0.2;
            velocities[idx * 3] += this.windVelocity.x * windInfluence * deltaTime * 0.15;
            velocities[idx * 3 + 1] += this.windVelocity.y * windInfluence * deltaTime * 0.15;
            velocities[idx * 3 + 2] += this.windVelocity.z * windInfluence * deltaTime * 0.15;

            // Turbulence - add noise based on position and time with higher frequency
            if (this.windTurbulence > 0) {
                const noiseScale = 0.4;
                const noiseX = this.simplexNoise(
                    positions[idx * 3] * noiseScale,
                    positions[idx * 3 + 1] * noiseScale,
                    positions[idx * 3 + 2] * noiseScale + this.time * 0.15
                );
                const noiseY = this.simplexNoise(
                    positions[idx * 3] * noiseScale + 100,
                    positions[idx * 3 + 1] * noiseScale + 100,
                    positions[idx * 3 + 2] * noiseScale + 200
                );
                const noiseZ = this.simplexNoise(
                    positions[idx * 3] * noiseScale + 200,
                    positions[idx * 3 + 1] * noiseScale + 200,
                    positions[idx * 3 + 2] * noiseScale + 300
                );

                const turbulenceScale = 0.8 + lifeRatio * 0.4; // More turbulence as particle ages
                velocities[idx * 3] +=
                    noiseX * this.windTurbulence * deltaTime * 0.7 * turbulenceScale;
                velocities[idx * 3 + 1] +=
                    noiseY * this.windTurbulence * deltaTime * 0.7 * turbulenceScale;
                velocities[idx * 3 + 2] +=
                    noiseZ * this.windTurbulence * deltaTime * 0.7 * turbulenceScale;
            }

            // Enhanced buoyancy - smoke rises faster initially, then slows
            const buoyancy = 0.5 + lifeRatio * 1.0; // Stronger initial rise
            velocities[idx * 3 + 1] += deltaTime * buoyancy;

            // Ground collision with better physics
            if (positions[idx * 3 + 1] < 0.03) {
                positions[idx * 3 + 1] = 0.03;
                // Realistic ground interaction - spread and slow down
                const bounce = 0.2 + lifeRatio * 0.1; // Less bounce as particle ages
                velocities[idx * 3 + 1] = Math.abs(velocities[idx * 3 + 1]) * bounce;
                // Spread horizontally on ground contact - creates billowing effect
                const spread = 0.85 + lifeRatio * 0.1; // Less spread as particle ages
                velocities[idx * 3] *= spread;
                velocities[idx * 3 + 2] *= spread;

                // Add slight vertical turbulence on ground contact
                velocities[idx * 3 + 1] += (Math.random() - 0.5) * 0.5;
            }

            // Drag - increases with age and size
            const drag = 0.98 - lifeRatio * 0.03;
            velocities[idx * 3] *= drag;
            velocities[idx * 3 + 1] *= drag * 0.95; // Slightly less vertical drag
            velocities[idx * 3 + 2] *= drag;

            // Enhanced vortex shedding for billowing effect
            const vortexStrength = 0.1 + lifeRatio * 0.2;
            const vortexX = -velocities[idx * 3 + 2] * vortexStrength;
            const vortexZ = velocities[idx * 3] * vortexStrength;
            velocities[idx * 3] += vortexX * deltaTime;
            velocities[idx * 3 + 2] += vortexZ * deltaTime;

            // Add billowing - particles move in expanding rings
            const billowStrength = 0.05 * (1.0 - lifeRatio);
            const angle = Math.atan2(velocities[idx * 3], velocities[idx * 3 + 2]);
            const billowX = Math.cos(angle) * billowStrength;
            const billowZ = Math.sin(angle) * billowStrength;
            velocities[idx * 3] += billowX * deltaTime;
            velocities[idx * 3 + 2] += billowZ * deltaTime;

            // Rotation with turbulence
            rotations[idx * 2] += rotations[idx * 2 + 1] * deltaTime;
            if (this.windTurbulence > 0) {
                rotations[idx * 2 + 1] +=
                    (Math.random() - 0.5) * this.windTurbulence * deltaTime * 0.7;
            }

            // Enhanced expansion over lifetime - more volumetric
            const baseSize = sizes[idx];
            const expansionRate = expansions[idx];
            sizes[idx] = baseSize * (1.0 + expansionRate * life * 2.5);

            // Fade color over lifetime - non-linear fade for more realistic dissipation
            const fadeRate = 0.2 + lifeRatio * 0.5;
            colors[idx * 4 + 3] *= 1.0 - fadeRate * deltaTime;

            // Color shift over lifetime - smoke turns more gray/blue as it cools
            if (lifeRatio > 0.5) {
                const coolFactor = (lifeRatio - 0.5) * 2;
                colors[idx * 4] = THREE.MathUtils.lerp(colors[idx * 4], 0.7, coolFactor * 0.02);
                colors[idx * 4 + 1] = THREE.MathUtils.lerp(
                    colors[idx * 4 + 1],
                    0.75,
                    coolFactor * 0.02
                );
                colors[idx * 4 + 2] = THREE.MathUtils.lerp(
                    colors[idx * 4 + 2],
                    0.85,
                    coolFactor * 0.02
                );
            }
        }

        this.geometry.attributes.instancePosition.needsUpdate = true;
        this.geometry.attributes.instanceLifetime.needsUpdate = true;
        this.geometry.attributes.instanceVelocity.needsUpdate = true;
        this.geometry.attributes.instanceRotation.needsUpdate = true;
        this.geometry.attributes.instanceColor.needsUpdate = true;
        this.geometry.attributes.instanceSize.needsUpdate = true;

        return aliveCount;
    }

    // Simplex 3D noise for turbulence
    simplexNoise(x, y, z) {
        const perm = this.perm;
        const permMod12 = this.permMod12;
        const grad3 = this.grad3;

        // Skew the input space to determine which simplex cell we're in
        const F3 = 1.0 / 3.0;
        const s = (x + y + z) * F3;
        const i = Math.floor(x + s);
        const j = Math.floor(y + s);
        const k = Math.floor(z + s);

        const G3 = 1.0 / 6.0;
        const t = (i + j + k) * G3;
        const X0 = i - t;
        const Y0 = j - t;
        const Z0 = k - t;
        const x0 = x - X0;
        const y0 = y - Y0;
        const z0 = z - Z0;

        // Determine which simplex we are in
        let i1, j1, k1;
        let i2, j2, k2;
        if (x0 >= y0) {
            if (y0 >= z0) {
                i1 = 1;
                j1 = 0;
                k1 = 0;
                i2 = 1;
                j2 = 1;
                k2 = 0;
            } else if (x0 >= z0) {
                i1 = 1;
                j1 = 0;
                k1 = 0;
                i2 = 1;
                j2 = 0;
                k2 = 1;
            } else {
                i1 = 0;
                j1 = 0;
                k1 = 1;
                i2 = 1;
                j2 = 0;
                k2 = 1;
            }
        } else {
            if (y0 < z0) {
                i1 = 0;
                j1 = 0;
                k1 = 1;
                i2 = 0;
                j2 = 1;
                k2 = 1;
            } else if (x0 < z0) {
                i1 = 0;
                j1 = 1;
                k1 = 0;
                i2 = 0;
                j2 = 1;
                k2 = 1;
            } else {
                i1 = 0;
                j1 = 1;
                k1 = 0;
                i2 = 1;
                j2 = 1;
                k2 = 0;
            }
        }

        const x1 = x0 - i1 + G3;
        const y1 = y0 - j1 + G3;
        const z1 = z0 - k1 + G3;
        const x2 = x0 - i2 + 2.0 * G3;
        const y2 = y0 - j2 + 2.0 * G3;
        const z2 = z0 - k2 + 2.0 * G3;
        const x3 = x0 - 1.0 + 3.0 * G3;
        const y3 = y0 - 1.0 + 3.0 * G3;
        const z3 = z0 - 1.0 + 3.0 * G3;

        const ii = i & 255;
        const jj = j & 255;
        const kk = k & 255;

        const gi0 = permMod12[ii + perm[jj + perm[kk]]] * 3;
        const gi1 = permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3;
        const gi2 = permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3;
        const gi3 = permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3;

        // Calculate contributions from four corners
        let n0, n1, n2, n3;
        let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
        if (t0 < 0) {
            n0 = 0.0;
        } else {
            t0 *= t0;
            n0 = t0 * t0 * (grad3[gi0] * x0 + grad3[gi0 + 1] * y0 + grad3[gi0 + 2] * z0);
        }

        let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
        if (t1 < 0) {
            n1 = 0.0;
        } else {
            t1 *= t1;
            n1 = t1 * t1 * (grad3[gi1] * x1 + grad3[gi1 + 1] * y1 + grad3[gi1 + 2] * z1);
        }

        let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
        if (t2 < 0) {
            n2 = 0.0;
        } else {
            t2 *= t2;
            n2 = t2 * t2 * (grad3[gi2] * x2 + grad3[gi2 + 1] * y2 + grad3[gi2 + 2] * z2);
        }

        let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
        if (t3 < 0) {
            n3 = 0.0;
        } else {
            t3 *= t3;
            n3 = t3 * t3 * (grad3[gi3] * x3 + grad3[gi3 + 1] * y3 + grad3[gi3 + 2] * z3);
        }

        return 32.0 * (n0 + n1 + n2 + n3);
    }

    // Main update
    update(deltaTime, time, vehicle) {
        // Update time for noise animation
        this.time += deltaTime;

        // Update wind (could be from weather system)
        this.updateWind(deltaTime, vehicle);

        // Update drift mode based on vehicle state
        if (vehicle) {
            this.updateDriftMode(vehicle);
        }

        // Emit new particles
        this.emitParticles(deltaTime);

        // Update existing particles
        const aliveCount = this.updateParticles(deltaTime);

        // Update shader uniforms
        this.material.uniforms.uTime.value = time;
        this.material.uniforms.uWindVelocity.value.copy(this.windVelocity);
        this.material.uniforms.uWindTurbulence.value = this.windTurbulence;

        // Update camera position for billboarding
        if (this.scene && this.scene.camera) {
            this.material.uniforms.uCameraPos.value.copy(this.scene.camera.position);

            // Sun direction from scene (if available)
            if (this.scene.sunDirection) {
                this.material.uniforms.uSunDirection.value.copy(this.scene.sunDirection);
            }

            // Sun properties from scene weather/time of day
            if (this.scene.weather) {
                const sunAlt = this.scene.weather.sunAltitude || 0.5;
                this.material.uniforms.uSunAltitude.value = sunAlt;

                // Sun color changes with time of day
                const sunColor = new THREE.Color();
                if (sunAlt > 0.3) {
                    sunColor.setHex(0xffffee);
                } else if (sunAlt > 0.1) {
                    sunColor.setHex(0xffcc88);
                } else {
                    sunColor.setHex(0xff8844);
                }
                this.material.uniforms.uSunColor.value.copy(sunColor);
                this.material.uniforms.uSunIntensity.value = THREE.MathUtils.clamp(
                    sunAlt * 1.5,
                    0.3,
                    1.5
                );

                // Ambient color
                const ambient = new THREE.Color(0x445566);
                ambient.multiplyScalar(THREE.MathUtils.clamp(sunAlt * 0.8 + 0.3, 0.3, 1.0));
                this.material.uniforms.uAmbientColor.value.copy(ambient);

                // Fog
                if (this.scene.weather.fogDensity !== undefined) {
                    this.material.uniforms.uFogDensity.value = this.scene.weather.fogDensity;
                    this.material.uniforms.uFogColor.value.copy(
                        this.scene.weather.fogColor || new THREE.Color(0x8899aa)
                    );
                }
            }
        }

        return {
            aliveParticles: aliveCount,
            poolSize: this.particlePool.length,
            totalParticles: this.options.maxParticles,
        };
    }

    updateWind(deltaTime, vehicle) {
        // Simple wind simulation - could be replaced with weather system
        this.windTurbulence = 0.3 + Math.sin(Date.now() * 0.001) * 0.2;

        // Slowly varying wind direction
        const windAngle = Date.now() * 0.0001;
        this.windVelocity.x = Math.cos(windAngle) * 1.5;
        this.windVelocity.z = Math.sin(windAngle) * 1.5;
        this.windVelocity.y = 0.2;

        // Add vehicle-speed-based wind (headwind)
        if (vehicle && vehicle.getSpeedKmh) {
            const speedKmh = vehicle.getSpeedKmh();
            if (speedKmh > 10) {
                // Headwind from vehicle motion
                const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(vehicle.quaternion);
                const headwindStrength = Math.min(speedKmh * 0.02, 5.0);
                this.windVelocity.x -= forward.x * headwindStrength;
                this.windVelocity.z -= forward.z * headwindStrength;

                // Increase turbulence at speed
                this.windTurbulence += Math.min(speedKmh * 0.001, 0.5);
            }
        }
    }

    updateDriftMode(vehicle) {
        // Determine if we're in a sustained drift for enhanced smoke
        const driftAngle = Math.abs(vehicle.getDriftAngle ? vehicle.getDriftAngle() : 0);
        const speedKmh = vehicle.getSpeedKmh ? vehicle.getSpeedKmh() : 0;
        const rearSlip = vehicle.wheels
            ? Math.max(
                  Math.abs(vehicle.wheels.rl?.slipRatio || 0),
                  Math.abs(vehicle.wheels.rr?.slipRatio || 0)
              )
            : 0;

        // Drift mode: sustained high-angle drift at speed
        // Lower angle threshold (0.22 rad ≈ 12.5°) so smoke appears earlier in drift
        // Also require significant rear slip for realistic smoke physics
        const wasDriftMode = this.driftSmokeMode;
        this.driftSmokeMode = driftAngle > 0.22 && speedKmh > 25 && rearSlip > 0.12;

        // Smooth transition with burst on drift initiation
        if (this.driftSmokeMode !== wasDriftMode) {
            if (this.driftSmokeMode) {
                this.driftSmokeIntensity = 0; // Will lerp up
                // Emit a burst at initiation for dramatic entry
                const burstOrigin =
                    this.wheelEmission?.rl?.position || this.wheelEmission?.rr?.position;
                if (burstOrigin) {
                    this.burstParticles(50, burstOrigin, 1.5);
                }
            }
        }
    }

    // Set wind from external source (weather system)
    setWind(velocity, turbulence = 0.3) {
        this.windVelocity.copy(velocity);
        this.windTurbulence = turbulence;
    }

    // Set quality at runtime
    setQuality(quality) {
        this.options.quality = quality;
        this.material.uniforms.uQuality.value = this.getQualityValue();
    }

    // Enable/disable drift smoke mode for dramatic tire smoke during sustained drifts
    setDriftSmokeMode(enabled) {
        this.driftSmokeMode = enabled;
    }

    // Get stats for debugging
    getStats() {
        return {
            alive: this.particles.length,
            pooled: this.particlePool.length,
            max: this.options.maxParticles,
            wheelsActive: Object.values(this.wheelEmission).filter(w => w.active).length,
            driftSmokeMode: this.driftSmokeMode,
            driftSmokeIntensity: this.driftSmokeIntensity,
        };
    }

    // Cleanup
    dispose() {
        if (this.mesh) {
            this.scene.remove(this.mesh);
        }
        if (this.geometry) {
            this.geometry.dispose();
        }
        if (this.material) {
            this.material.dispose();
        }
        if (this.material.uniforms.uParticleTexture.value) {
            this.material.uniforms.uParticleTexture.value.dispose();
        }
        this.particles = [];
        this.particlePool = [];
    }
}

// Integration helper for PhysicsWorld
export function createSmokeSystemForVehicle(vehicle, scene) {
    const smokeSystem = new SmokeSystemV2({
        maxParticles: 8000,
        quality: 'high',
    });

    smokeSystem.init(scene);

    // Wheel position offsets relative to vehicle center (FL, FR, RL, RR)
    const wheelOffsets = {
        fl: new THREE.Vector3(-0.9, 0.35, 1.35),
        fr: new THREE.Vector3(0.9, 0.35, 1.35),
        rl: new THREE.Vector3(-0.9, 0.35, -1.35),
        rr: new THREE.Vector3(0.9, 0.35, -1.35),
    };

    // Update function to call each frame
    const update = (deltaTime, time) => {
        // Get wheel states from vehicle
        const wheels = vehicle.wheels || {};

        // Enable drift smoke mode when vehicle is drifting at high angle
        const driftAngle = Math.abs(vehicle.getDriftAngle?.() || 0);
        const speedKmh = vehicle.getSpeedKmh
            ? vehicle.getSpeedKmh()
            : vehicle.velocity.length() * 3.6;
        const isDrifting = vehicle.isDrifting && driftAngle > 0.35 && speedKmh > 40; // ~20 deg at speed
        smokeSystem.setDriftSmokeMode(isDrifting);

        for (const [wheelId, wheel] of Object.entries(wheels)) {
            if (smokeSystem.wheelEmission[wheelId]) {
                // Compute world position of wheel contact patch
                const offset = wheelOffsets[wheelId];
                if (offset && vehicle.position && vehicle.quaternion) {
                    const worldPos = offset
                        .clone()
                        .applyQuaternion(vehicle.quaternion)
                        .add(vehicle.position);
                    worldPos.y = 0.05; // Slightly above ground

                    // Compute world velocity at wheel contact patch
                    const worldVel = vehicle.velocity.clone();
                    if (vehicle.angularVelocity) {
                        const rWorld = offset.clone().applyQuaternion(vehicle.quaternion);
                        const tangentialVel = new THREE.Vector3().crossVectors(
                            vehicle.angularVelocity,
                            rWorld
                        );
                        worldVel.add(tangentialVel);
                    }

                    smokeSystem.updateWheelEmission(wheelId, {
                        slipRatio: wheel.slipRatio || 0,
                        slipAngle: wheel.slipAngle || 0,
                        speed: vehicle.getSpeedKmh
                            ? vehicle.getSpeedKmh()
                            : vehicle.velocity.length() * 3.6,
                        Fz: wheel.load || 0,
                        temperature: wheel.temperature || 80,
                        compound: wheel.compound || wheel.compoundName || 'drift',
                        position: worldPos,
                        velocity: worldVel,
                        isSlipping:
                            Math.abs(wheel.slipRatio) > 0.1 || Math.abs(wheel.slipAngle) > 0.1,
                    });
                }
            }
        }

        return smokeSystem.update(deltaTime, time);
    };

    return { smokeSystem, update };
}
