// Particle System - Tire smoke, dust, sparks, debris
import * as THREE from 'three';

// Compound-specific smoke colors (matching TireCompounds.js)
const COMPOUND_SMOKE_COLORS = {
    soft:     { r: 1.0, g: 0.2, b: 0.4,   name: 'Soft'     }, // Pink/red smoke
    medium:   { r: 1.0, g: 0.8, b: 0.0,   name: 'Medium'   }, // Yellow/gold smoke
    hard:     { r: 0.5, g: 0.5, b: 0.55,  name: 'Hard'     }, // Gray smoke
    wet:      { r: 0.0, g: 0.5, b: 1.0,   name: 'Wet'      }, // Blue smoke (water spray)
    drift:    { r: 1.0, g: 0.4, b: 0.1,   name: 'Drift'    }, // Orange smoke
    semiSlick:{ r: 0.8, g: 0.2, b: 0.8,   name: 'Semi-Slick' }, // Purple smoke
    default:  { r: 0.5, g: 0.5, b: 0.55,  name: 'Default'  }  // Gray
};

export class ParticleSystem {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.particles = [];
        this.maxParticles = options.maxParticles || 500;
        this.geometry = new THREE.BufferGeometry();
        this.positions = new Float32Array(this.maxParticles * 3);
        this.sizes = new Float32Array(this.maxParticles);
        this.colors = new Float32Array(this.maxParticles * 3);
        this.lifeTimes = new Float32Array(this.maxParticles);
        this.maxLifes = new Float32Array(this.maxParticles);
        this.velocities = new Float32Array(this.maxParticles * 3);
        this.count = 0;

        this.material = new THREE.PointsMaterial({
            size: 0.5,
            sizeAttenuation: true,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            vertexColors: true
        });

        this.mesh = new THREE.Points(this.geometry, this.material);
        this.mesh.frustumCulled = false;
        this.scene.add(this.mesh);

        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        
        // LOD settings
        this.camera = options.camera || null;
        this.lodDistances = options.lodDistances || [20, 50, 100];
        this.lodMultipliers = [1.0, 0.5, 0.25, 0.1];
    }

    setMaxParticles(maxParticles) {
        if (maxParticles === this.maxParticles) return;
        
        this.maxParticles = maxParticles;
        
        // Reallocate buffers
        this.positions = new Float32Array(this.maxParticles * 3);
        this.sizes = new Float32Array(this.maxParticles);
        this.colors = new Float32Array(this.maxParticles * 3);
        this.lifeTimes = new Float32Array(this.maxParticles);
        this.maxLifes = new Float32Array(this.maxParticles);
        this.velocities = new Float32Array(this.maxParticles * 3);
        this.count = 0;
        
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('size', new THREE.BufferAttribute(this.sizes, 1));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    }

    setCamera(camera) {
        this.camera = camera;
    }

    getLODMultiplier(position) {
        if (!this.camera) return 1.0;
        
        const dist = position.distanceTo(this.camera.position);
        for (let i = 0; i < this.lodDistances.length; i++) {
            if (dist < this.lodDistances[i]) {
                return this.lodMultipliers[i];
            }
        }
        return this.lodMultipliers[this.lodMultipliers.length - 1];
    }

    spawn(position, velocity, color, size, life) {
        if (this.count >= this.maxParticles) return;

        const idx = this.count;
        const i3 = idx * 3;

        this.positions[i3] = position.x;
        this.positions[i3 + 1] = position.y;
        this.positions[i3 + 2] = position.z;

        this.sizes[idx] = size;

        this.colors[i3] = color.r;
        this.colors[i3 + 1] = color.g;
        this.colors[i3 + 2] = color.b;

        this.lifeTimes[idx] = life;
        this.maxLifes[idx] = life;

        this.velocities[i3] = velocity.x;
        this.velocities[i3 + 1] = velocity.y;
        this.velocities[i3 + 2] = velocity.z;

        this.count++;
    }

    spawnTireSmoke(position, velocity, intensity = 1, tireTemp = 80, compound = 'default') {
        const lodMult = this.getLODMultiplier(position);
        const count = Math.floor((3 + intensity * 5) * lodMult);
        if (count <= 0) return;
        
        // Get compound-specific base color
        const compoundColor = COMPOUND_SMOKE_COLORS[compound] || COMPOUND_SMOKE_COLORS.default;
        
        // Hotter tires = darker, thicker smoke
        const tempFactor = Math.min(1.0, Math.max(0, (tireTemp - 70) / 60));
        const tempDarken = 1.0 - tempFactor * 0.3;
        
        // Blend compound color with temperature darkening
        const smokeR = compoundColor.r * tempDarken;
        const smokeG = compoundColor.g * tempDarken;
        const smokeB = compoundColor.b * tempDarken;
        
        const baseColor = new THREE.Color(smokeR, smokeG, smokeB);
        
        for (let i = 0; i < count; i++) {
            // Add slight color variation per particle
            const variation = 0.9 + Math.random() * 0.2;
            const color = new THREE.Color(
                Math.min(1, baseColor.r * variation),
                Math.min(1, baseColor.g * variation),
                Math.min(1, baseColor.b * variation)
            );
            
            // More realistic tire smoke: spawn behind and to the side of tire
            const spawnOffset = new THREE.Vector3(
                (Math.random() - 0.5) * 0.3,  // lateral spread
                Math.random() * 0.3,           // height variation
                (Math.random() - 0.5) * 0.2    // longitudinal spread
            );
            
            // Smoke velocity: initially follows tire, then rises and disperses
            const smokeVel = velocity.clone().add(new THREE.Vector3(
                (Math.random() - 0.5) * 1.5 * intensity,  // lateral dispersion
                Math.random() * 3.0 * intensity + 1.0,    // upward rise
                (Math.random() - 0.5) * 1.5 * intensity   // longitudinal
            ));
            
            // Size based on intensity and temperature
            const baseSize = 0.4 + intensity * 0.6 + tempFactor * 0.4;
            
            this.spawn(
                position.clone().add(spawnOffset),
                smokeVel,
                color,
                baseSize + Math.random() * 0.4,
                0.8 + Math.random() * 1.5 * (1 + intensity * 0.5)
            );
        }
    }

    spawnDust(position, velocity, intensity = 1) {
        const lodMult = this.getLODMultiplier(position);
        const count = Math.floor((2 + intensity * 3) * lodMult);
        if (count <= 0) return;
        
        const color = new THREE.Color(0x887766);
        for (let i = 0; i < count; i++) {
            this.spawn(
                position.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 0.4,
                    0,
                    (Math.random() - 0.5) * 0.4
                )),
                velocity.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 0.5,
                    Math.random() * 0.5,
                    (Math.random() - 0.5) * 0.5
                )),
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
        if (count <= 0) return;
        
        // Use surface color for dust
        const surfaceColor = surfaceProps.color || 0x887766;
        const color = new THREE.Color(surfaceColor);
        
        for (let i = 0; i < count; i++) {
            this.spawn(
                position.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 0.5,
                    0,
                    (Math.random() - 0.5) * 0.5
                )),
                velocity.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 0.8,
                    Math.random() * 0.8,
                    (Math.random() - 0.5) * 0.8
                )),
                color,
                0.2 + Math.random() * 0.6,
                0.3 + Math.random() * 0.8
            );
        }
    }

    spawnSparks(position, velocity, intensity = 1) {
        const lodMult = this.getLODMultiplier(position);
        const count = Math.floor((4 + intensity * 6) * lodMult);
        if (count <= 0) return;
        
        const color = new THREE.Color(0xffaa00);
        for (let i = 0; i < count; i++) {
            this.spawn(
                position.clone(),
                velocity.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 3,
                    (Math.random() - 0.5) * 3,
                    (Math.random() - 0.5) * 3
                )),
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
        if (temperature < 120) return;
        const intensity = Math.min(1.0, (temperature - 120) / 80);
        const count = Math.floor(2 * intensity * lodMult);
        if (count <= 0) return;
        
        for (let i = 0; i < count; i++) {
            this.spawn(
                position.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 0.3,
                    Math.random() * 0.2,
                    (Math.random() - 0.5) * 0.3
                )),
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

    // Exhaust particles
    spawnExhaust(position, velocity, throttle) {
        const lodMult = this.getLODMultiplier(position);
        const count = Math.floor((1 + throttle * 3) * lodMult);
        if (count <= 0) return;
        
        for (let i = 0; i < count; i++) {
            this.spawn(
                position.clone(),
                velocity.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 0.3,
                    Math.random() * 0.5,
                    (Math.random() - 0.5) * 0.3
                )),
                new THREE.Color(0.2, 0.15, 0.1), // Dark exhaust
                0.2 + throttle * 0.3,
                0.3 + Math.random() * 0.5
            );
        }
    }

    // Speed lines for sense of speed
    spawnSpeedLines(position, velocity, speedKmh) {
        const lodMult = this.getLODMultiplier(position);
        if (speedKmh < 120) return;
        const intensity = Math.min(1.0, (speedKmh - 120) / 100);
        const count = Math.floor(3 * intensity * lodMult);
        if (count <= 0) return;
        
        const speedDir = velocity.clone().normalize().negate();
        
        for (let i = 0; i < count; i++) {
            this.spawn(
                position.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 2,
                    Math.random() * 1.5,
                    (Math.random() - 0.5) * 2
                )),
                speedDir.clone().multiplyScalar(20 + speedKmh * 0.1).add(new THREE.Vector3(
                    (Math.random() - 0.5) * 2,
                    (Math.random() - 0.5) * 1,
                    (Math.random() - 0.5) * 2
                )),
                new THREE.Color(0.8, 0.9, 1.0), // Bluish speed lines
                0.1 + intensity * 0.2,
                0.1 + Math.random() * 0.2
            );
        }
    }

    update(delta) {
        if (this.count === 0) return;

        let activeCount = 0;

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;

            this.lifeTimes[i] -= delta;

            if (this.lifeTimes[i] <= 0) {
                // Move dead particle to end
                const lastIdx = this.count - 1;
                if (i !== lastIdx) {
                    const l3 = lastIdx * 3;
                    this.positions[i3] = this.positions[l3];
                    this.positions[i3 + 1] = this.positions[l3 + 1];
                    this.positions[i3 + 2] = this.positions[l3 + 2];
                    this.sizes[i] = this.sizes[lastIdx];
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

            // Update position
            const lifeRatio = this.lifeTimes[i] / this.maxLifes[i];
            this.positions[i3] += this.velocities[i3] * delta;
            this.positions[i3 + 1] += this.velocities[i3 + 1] * delta - 9.81 * 0.3 * delta;
            this.positions[i3 + 2] += this.velocities[i3 + 2] * delta;

            // Update size - grow then fade
            this.sizes[i] = 0.3 + (1 - lifeRatio) * 0.8;

            // Fade color alpha handled by material opacity or size

            activeCount++;
        }

        // Update geometry
        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.size.needsUpdate = true;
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
