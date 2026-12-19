// Particle System - Tire smoke, dust, sparks, debris
import * as THREE from 'three';

// Compound-specific smoke colors — realistic thick white/silver tire smoke with subtle tint accents
const COMPOUND_SMOKE_COLORS = {
    soft: { r: 0.94, g: 0.91, b: 0.93, name: 'Soft' },
    medium: { r: 0.92, g: 0.94, b: 0.97, name: 'Medium' },
    sport: { r: 0.93, g: 0.95, b: 0.98, name: 'Sport' },
    hard: { r: 0.85, g: 0.87, b: 0.9, name: 'Hard' },
    wet: { r: 0.78, g: 0.88, b: 0.98, name: 'Wet' },
    rain: { r: 0.78, g: 0.88, b: 0.98, name: 'Rain' },
    drift: { r: 0.96, g: 0.96, b: 0.99, name: 'Drift' },
    semiSlick: { r: 0.9, g: 0.92, b: 0.95, name: 'Semi-Slick' },
    default: { r: 0.91, g: 0.93, b: 0.96, name: 'Default' },
};

function createSoftPuffTexture() {
    if (typeof document === 'undefined') {
        return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);

    // Layered off-center radial puffs for organic billowing cloud silhouette
    const blobs = [
        [64, 64, 58, 0.52],
        [52, 58, 42, 0.32],
        [76, 60, 40, 0.3],
        [62, 74, 44, 0.28],
        [66, 50, 38, 0.25],
    ];
    blobs.forEach(([cx, cy, r, alpha]) => {
        const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
        g.addColorStop(0.0, `rgba(255,255,255,${alpha})`);
        g.addColorStop(0.45, `rgba(245,248,255,${alpha * 0.58})`);
        g.addColorStop(1.0, 'rgba(240,245,255,0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
}

export class ParticleSystem {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.particles = [];
        this.maxParticles = options.maxParticles || 1500;
        this.geometry = new THREE.BufferGeometry();
        this.positions = new Float32Array(this.maxParticles * 3);
        this.sizes = new Float32Array(this.maxParticles);
        this.baseSizes = new Float32Array(this.maxParticles);
        this.alphas = new Float32Array(this.maxParticles);
        this.colors = new Float32Array(this.maxParticles * 3);
        this.lifeTimes = new Float32Array(this.maxParticles);
        this.maxLifes = new Float32Array(this.maxParticles);
        this.velocities = new Float32Array(this.maxParticles * 3);
        this.count = 0;

        const puffTex = createSoftPuffTexture();
        this.material = new THREE.ShaderMaterial({
            uniforms: {
                uMap: { value: puffTex },
                uHasMap: { value: puffTex ? 1.0 : 0.0 },
                uPixelRatio: {
                    value:
                        typeof window !== 'undefined'
                            ? Math.min(window.devicePixelRatio || 1, 2)
                            : 1,
                },
            },
            vertexShader: `
                attribute float size;
                attribute float alpha;
                attribute vec3 color;
                varying vec3 vColor;
                varying float vAlpha;
                uniform float uPixelRatio;
                void main() {
                    vColor = color;
                    vAlpha = alpha;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = clamp(size * uPixelRatio * (230.0 / max(1.2, -mvPosition.z)), 2.0, 96.0);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                uniform sampler2D uMap;
                uniform float uHasMap;
                varying vec3 vColor;
                varying float vAlpha;
                void main() {
                    vec4 tex = uHasMap > 0.5 ? texture2D(uMap, gl_PointCoord) : vec4(1.0);
                    float dist = length(gl_PointCoord - vec2(0.5));
                    float radial = uHasMap > 0.5 ? tex.a : smoothstep(0.5, 0.1, dist);
                    float outAlpha = radial * vAlpha;
                    if (outAlpha < 0.01) discard;
                    gl_FragColor = vec4(vColor, outAlpha);
                }
            `,
            transparent: true,
            depthWrite: false,
            blending: THREE.NormalBlending,
        });

        this.mesh = new THREE.Points(this.geometry, this.material);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 4;
        this.scene.add(this.mesh);

        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
        this.geometry.setAttribute('alpha', new THREE.BufferAttribute(this.alphas, 1));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.geometry.setDrawRange(0, 0);

        // LOD settings
        this.camera = options.camera || null;
        this.lodDistances = options.lodDistances || [30, 70, 140];
        this.lodMultipliers = [1.0, 0.7, 0.4, 0.2];
    }

    setMaxParticles(maxParticles) {
        if (!maxParticles || maxParticles === this.maxParticles) {
            return;
        }

        this.maxParticles = maxParticles;
        this.positions = new Float32Array(this.maxParticles * 3);
        this.sizes = new Float32Array(this.maxParticles);
        this.baseSizes = new Float32Array(this.maxParticles);
        this.alphas = new Float32Array(this.maxParticles);
        this.colors = new Float32Array(this.maxParticles * 3);
        this.lifeTimes = new Float32Array(this.maxParticles);
        this.maxLifes = new Float32Array(this.maxParticles);
        this.velocities = new Float32Array(this.maxParticles * 3);
        this.count = 0;

        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
        this.geometry.setAttribute('alpha', new THREE.BufferAttribute(this.alphas, 1));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.geometry.setDrawRange(0, 0);
    }

    setCamera(camera) {
        this.camera = camera;
    }

    getLODMultiplier(position) {
        if (!this.camera) {
            return 1.0;
        }

        const dist = position.distanceTo(this.camera.position);
        for (let i = 0; i < this.lodDistances.length; i++) {
            if (dist < this.lodDistances[i]) {
                return this.lodMultipliers[i];
            }
        }
        return this.lodMultipliers[this.lodMultipliers.length - 1];
    }

    spawn(position, velocity, color, size, life, alpha = 0.55) {
        if (this.count >= this.maxParticles) {
            return;
        }

        const idx = this.count;
        const i3 = idx * 3;

        this.positions[i3] = position.x;
        this.positions[i3 + 1] = position.y;
        this.positions[i3 + 2] = position.z;

        this.sizes[idx] = size;
        this.baseSizes[idx] = size;
        this.alphas[idx] = alpha;

        this.colors[i3] = color.r;
        this.colors[i3 + 1] = color.g;
        this.colors[i3 + 2] = color.b;

        this.lifeTimes[idx] = life;
        this.maxLifes[idx] = Math.max(0.05, life);

        this.velocities[i3] = velocity.x;
        this.velocities[i3 + 1] = velocity.y;
        this.velocities[i3 + 2] = velocity.z;

        this.count++;
    }

    spawnTireSmokeContactPatch(
        position,
        wheelVel,
        _slipAngle = 0,
        _slipRatio = 0,
        intensity = 1,
        tireTemp = 90,
        compound = 'default'
    ) {
        // Billowing rear contact-patch drift smoke trailing naturally behind the sliding tire
        const dampedVel = wheelVel
            ? new THREE.Vector3(
                  wheelVel.x * 0.22,
                  0.55 + Math.min(1.6, intensity * 0.45),
                  wheelVel.z * 0.22
              )
            : new THREE.Vector3(0, 0.8, 0);
        this.spawnTireSmoke(
            position,
            dampedVel,
            Math.min(2.2, Math.max(0.5, intensity)),
            tireTemp,
            compound
        );
    }

    spawnDonutSmoke(position, throttle = 1, compound = 'default') {
        const ringVel = new THREE.Vector3(
            (Math.random() - 0.5) * 2.5,
            0.9 + throttle * 0.8,
            (Math.random() - 0.5) * 2.5
        );
        this.spawnTireSmoke(position, ringVel, 1.4 * throttle, 105, compound);
    }

    spawnTireSmoke(position, velocity, intensity = 1, tireTemp = 85, compound = 'default') {
        const lodMult = this.getLODMultiplier(position);

        // Temperature-based density: hotter tires = more smoke
        // Optimal drift temp ~90-110°C produces max smoke - SHARPER peak
        const tempFactor = THREE.MathUtils.clamp(
            1 - Math.abs(tireTemp - 100) / 50, // Sharper peak at optimal temp
            0.25,
            1.0
        );

        // Intensity modified by temperature
        const effectiveIntensity = intensity * tempFactor;

        // Particle count scales with intensity and quality setting - MORE particles for thick smoke
        const baseCount = 4 + effectiveIntensity * 5; // More base particles
        const count = Math.min(20, Math.max(3, Math.floor(baseCount * lodMult)));

        const compoundColor = COMPOUND_SMOKE_COLORS[compound] || COMPOUND_SMOKE_COLORS.default;
        const baseColor = new THREE.Color(compoundColor.r, compoundColor.g, compoundColor.b);

        const speed = velocity.length();

        for (let i = 0; i < count; i++) {
            const shade = 0.75 + Math.random() * 0.25; // Wider range
            const color = new THREE.Color(
                Math.min(1, baseColor.r * shade),
                Math.min(1, baseColor.g * shade),
                Math.min(1, baseColor.b * shade)
            );

            // Spawn in contact patch area with wider spread for thick billowing
            const spawnOffset = new THREE.Vector3(
                (Math.random() - 0.5) * 0.6, // Wider
                0.02 + Math.random() * 0.2,
                (Math.random() - 0.5) * 0.6 // Wider
            );

            // Velocity-aligned streaking: smoke follows wheel velocity
            const streakStrength = THREE.MathUtils.clamp(speed / 25, 0, 1);
            const smokeVel = velocity
                .clone()
                .multiplyScalar(0.12 + streakStrength * 0.3) // More carry
                .add(
                    new THREE.Vector3(
                        (Math.random() - 0.5) * (1.0 + streakStrength * 1.0),
                        0.25 + Math.random() * (1.0 + effectiveIntensity * 0.5),
                        (Math.random() - 0.5) * (1.0 + streakStrength * 1.0)
                    )
                );

            // Size grows with intensity and temperature - BIGGER puffs
            const baseSize = 0.6 + Math.min(1.3, effectiveIntensity * 0.5) + Math.random() * 0.5;

            // Longer life for dramatic billowing and lingering
            const life = 1.1 + Math.random() * (1.0 + effectiveIntensity * 0.7);

            // Alpha based on intensity - more opaque for thick smoke
            const alpha = Math.min(0.65, 0.2 + effectiveIntensity * 0.18);

            this.spawn(position.clone().add(spawnOffset), smokeVel, color, baseSize, life, alpha);
        }
    }

    spawnDust(position, velocity, intensity = 1) {
        const lodMult = this.getLODMultiplier(position);
        const count = Math.floor((2 + intensity * 3) * lodMult);
        if (count <= 0) {
            return;
        }

        const color = new THREE.Color(0x887766);
        for (let i = 0; i < count; i++) {
            this.spawn(
                position
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 0.4,
                            0,
                            (Math.random() - 0.5) * 0.4
                        )
                    ),
                velocity
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 0.5,
                            Math.random() * 0.5,
                            (Math.random() - 0.5) * 0.5
                        )
                    ),
                color,
                0.3 + Math.random() * 0.5,
                0.4 + Math.random() * 0.6
            );
        }
    }

    spawnSurfaceDust(position, velocity, surfaceProps, intensity = 1) {
        const lodMult = this.getLODMultiplier(position);
        const dustMult = surfaceProps.dustMultiplier || 0.1;
        const count = Math.floor((2 + intensity * 3 * dustMult) * lodMult);
        if (count <= 0) {
            return;
        }

        // Use surface color for dust
        const surfaceColor = surfaceProps.color || 0x887766;
        const color = new THREE.Color(surfaceColor);

        for (let i = 0; i < count; i++) {
            this.spawn(
                position
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 0.5,
                            0,
                            (Math.random() - 0.5) * 0.5
                        )
                    ),
                velocity
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 0.8,
                            Math.random() * 0.8,
                            (Math.random() - 0.5) * 0.8
                        )
                    ),
                color,
                0.2 + Math.random() * 0.6,
                0.3 + Math.random() * 0.8
            );
        }
    }

    spawnSparks(position, velocity, intensity = 1) {
        const lodMult = this.getLODMultiplier(position);
        const count = Math.floor((4 + intensity * 6) * lodMult);
        if (count <= 0) {
            return;
        }

        const color = new THREE.Color(0xffaa00);
        for (let i = 0; i < count; i++) {
            this.spawn(
                position.clone(),
                velocity
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 3,
                            (Math.random() - 0.5) * 3,
                            (Math.random() - 0.5) * 3
                        )
                    ),
                color,
                0.1 + Math.random() * 0.2,
                0.3 + Math.random() * 0.4
            );
        }
    }

    // Heat haze from hot tires/brakes
    spawnHeatHaze(position, temperature) {
        const lodMult = this.getLODMultiplier(position);
        // Only spawn at high temperatures
        if (temperature < 120) {
            return;
        }
        const intensity = Math.min(1.0, (temperature - 120) / 80);
        const count = Math.floor(2 * intensity * lodMult);
        if (count <= 0) {
            return;
        }

        for (let i = 0; i < count; i++) {
            this.spawn(
                position
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 0.3,
                            Math.random() * 0.2,
                            (Math.random() - 0.5) * 0.3
                        )
                    ),
                new THREE.Vector3(
                    (Math.random() - 0.5) * 0.5,
                    Math.random() * 1.5 + 0.5,
                    (Math.random() - 0.5) * 0.5
                ),
                new THREE.Color(1.0, 0.9, 0.7), // Warm shimmer
                0.5 + intensity * 0.5,
                0.2 + Math.random() * 0.3
            );
        }
    }

    // Exhaust particles - continuous, visible streams
    spawnExhaust(position, velocity, throttle, rpm, hasTurbo) {
        const lodMult = this.getLODMultiplier(position);

        // More particles at higher throttle and RPM
        const throttleFactor = Math.max(0.1, throttle);
        const rpmFactor = THREE.MathUtils.clamp(rpm / 6000, 0, 1);
        const count = Math.floor((2 + throttleFactor * 6 + rpmFactor * 3) * lodMult);
        if (count <= 0) {
            return;
        }

        // Exhaust pulse frequency based on RPM
        const _pulseFreq = rpm / 60; // pulses per second per cylinder
        const _pulsePhase = Math.random() * Math.PI * 2;

        for (let i = 0; i < count; i++) {
            // Exhaust gas velocity (high speed backward) - stronger stream
            const exhaustVel = velocity
                .clone()
                .multiplyScalar(0.08)
                .add(
                    new THREE.Vector3(
                        (Math.random() - 0.5) * 0.5,
                        Math.random() * 1.0 + 0.2,
                        (Math.random() - 0.5) * 0.5
                    )
                )
                .addScaledVector(velocity.clone().normalize().negate(), 3 + throttle * 5);

            // Color varies with throttle and RPM - richer = darker, high RPM = hotter
            const richness = THREE.MathUtils.clamp(throttle * 1.3 + rpmFactor * 0.3, 0, 1);
            const heat = rpmFactor;
            const color = new THREE.Color(
                0.08 + richness * 0.2 + heat * 0.15,
                0.06 + richness * 0.12 + heat * 0.08,
                0.03 + heat * 0.05
            );

            this.spawn(
                position.clone(),
                exhaustVel,
                color,
                0.2 + throttle * 0.3 + rpmFactor * 0.15,
                0.25 + Math.random() * 0.35
            );
        }

        // Turbo flutter particles when lifting off with boost
        if (hasTurbo && throttle < 0.2 && rpmFactor > 0.4) {
            this.spawnTurboFlutter(position, velocity, rpmFactor);
        }
    }

    // Turbo flutter / compressor surge particles (for lift-off with boost)
    spawnTurboFlutter(position, velocity, boostPressure) {
        const lodMult = this.getLODMultiplier(position);
        if (boostPressure < 0.3) {
            return;
        }
        const count = Math.floor(4 * boostPressure * lodMult);
        if (count <= 0) {
            return;
        }

        for (let i = 0; i < count; i++) {
            const flutterVel = velocity
                .clone()
                .multiplyScalar(0.05)
                .add(
                    new THREE.Vector3(
                        (Math.random() - 0.5) * 1.5,
                        Math.random() * 0.8 + 0.3,
                        (Math.random() - 0.5) * 1.5
                    )
                )
                .addScaledVector(velocity.clone().normalize().negate(), 3 + boostPressure * 2);

            // Cool blue-white for compressor surge
            const color = new THREE.Color(
                0.4 + Math.random() * 0.2,
                0.6 + Math.random() * 0.2,
                1.0
            );

            this.spawn(
                position.clone(),
                flutterVel,
                color,
                0.25 + boostPressure * 0.2,
                0.1 + Math.random() * 0.2
            );
        }
    }

    // Speed lines for sense of speed
    spawnSpeedLines(position, velocity, speedKmh) {
        const lodMult = this.getLODMultiplier(position);
        if (speedKmh < 120) {
            return;
        }
        const intensity = Math.min(1.0, (speedKmh - 120) / 100);
        const count = Math.floor(3 * intensity * lodMult);
        if (count <= 0) {
            return;
        }

        const speedDir = velocity.clone().normalize().negate();

        for (let i = 0; i < count; i++) {
            this.spawn(
                position
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 2,
                            Math.random() * 1.5,
                            (Math.random() - 0.5) * 2
                        )
                    ),
                speedDir
                    .clone()
                    .multiplyScalar(20 + speedKmh * 0.1)
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 2,
                            (Math.random() - 0.5) * 1,
                            (Math.random() - 0.5) * 2
                        )
                    ),
                new THREE.Color(0.8, 0.9, 1.0), // Bluish speed lines
                0.1 + intensity * 0.2,
                0.1 + Math.random() * 0.2
            );
        }
    }

    spawnComboBurst(position, comboMultiplier) {
        // Emit combo burst particles based on current combo level
        let count = 5; // base particle count
        let color = 0xffa500; // default orange
        let size = 2;
        let life = 1.2;

        if (comboMultiplier >= 7.0) {
            // Overdrive combo - maximum effect
            count = 15;
            color = 0xff00ff; // magenta
            size = 3;
            life = 1.8;
        } else if (comboMultiplier >= 3.0) {
            // Hot combo - strong effect
            count = 10;
            color = 0xff6b00; // orange-red
            size = 2.5;
            life = 1.5;
        } else if (comboMultiplier >= 1.5) {
            // Warm combo - moderate effect
            count = 6;
            color = 0xffff00; // yellow
            size = 2;
            life = 1.2;
        } else {
            // Cold combo - light effect
            count = 3;
            color = 0x00bfff; // cold blue
            size = 1.5;
            life = 0.8;
        }

        const basePos = new THREE.Vector3(position.x, position.y + 1, position.z);

        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
            const speed = new THREE.Vector3(
                Math.cos(angle) * (0.5 + Math.random()),
                0.5 + Math.random() * 0.5,
                Math.sin(angle) * (0.5 + Math.random())
            );
            this.spawn(basePos, speed, color, size, life);
        }
    }

    update(delta) {
        if (this.count === 0) {
            return;
        }

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;

            this.lifeTimes[i] -= delta;

            if (this.lifeTimes[i] <= 0) {
                const lastIdx = this.count - 1;
                if (i !== lastIdx) {
                    const l3 = lastIdx * 3;
                    this.positions[i3] = this.positions[l3];
                    this.positions[i3 + 1] = this.positions[l3 + 1];
                    this.positions[i3 + 2] = this.positions[l3 + 2];
                    this.sizes[i] = this.sizes[lastIdx];
                    this.baseSizes[i] = this.baseSizes[lastIdx];
                    this.alphas[i] = this.alphas[lastIdx];
                    this.colors[i3] = this.colors[l3];
                    this.colors[i3 + 1] = this.colors[l3 + 1];
                    this.colors[i3 + 2] = this.colors[l3 + 2];
                    this.lifeTimes[i] = this.lifeTimes[lastIdx];
                    this.maxLifes[i] = this.maxLifes[lastIdx];
                    this.velocities[i3] = this.velocities[l3];
                    this.velocities[i3 + 1] = this.velocities[l3 + 1];
                    this.velocities[i3 + 2] = this.velocities[l3 + 2];
                }
                this.count--;
                i--;
                continue;
            }

            // Air drag slows horizontal drift while warm tire smoke expands & billows upward
            const lifeRatio = Math.max(0, this.lifeTimes[i] / this.maxLifes[i]);
            const ageRatio = 1.0 - lifeRatio;
            const drag = Math.exp(-delta * 1.85);
            this.velocities[i3] *= drag;
            this.velocities[i3 + 1] =
                this.velocities[i3 + 1] * Math.exp(-delta * 0.9) + 0.35 * delta;
            this.velocities[i3 + 2] *= drag;

            this.positions[i3] += this.velocities[i3] * delta;
            this.positions[i3 + 1] = Math.max(
                0.12,
                this.positions[i3 + 1] + this.velocities[i3 + 1] * delta
            );
            this.positions[i3 + 2] += this.velocities[i3 + 2] * delta;

            // Expand cloud plume smoothly from 1x to 3.4x and fade out gracefully
            const base = this.baseSizes[i] || 1.0;
            this.sizes[i] = base * (1.0 + ageRatio * 2.4);
            const fadeIn = Math.min(1.0, ageRatio * 7.0);
            this.alphas[i] = 0.48 * fadeIn * Math.pow(lifeRatio, 1.35);
        }

        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.size.needsUpdate = true;
        this.geometry.attributes.alpha.needsUpdate = true;
        this.geometry.attributes.color.needsUpdate = true;

        this.geometry.setDrawRange(0, this.count);
    }

    dispose() {
        if (this.mesh) {
            this.scene.remove(this.mesh);
            this.geometry.dispose();
            this.material.dispose();
        }
    }
}
