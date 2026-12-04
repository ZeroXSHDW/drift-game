// Particle System - Tire smoke, dust, sparks, debris
import * as THREE from 'three';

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

    spawnTireSmoke(position, velocity, intensity = 1, tireTemp = 80) {
        const count = Math.floor(3 + intensity * 5);
        // Hotter tires = darker, thicker smoke
        const tempFactor = Math.min(1.0, Math.max(0, (tireTemp - 70) / 60));
        const smokeR = 0.4 + tempFactor * 0.2;   // gray to dark gray
        const smokeG = 0.4 + tempFactor * 0.2;
        const smokeB = 0.45 + tempFactor * 0.15;
        const color = new THREE.Color(smokeR, smokeG, smokeB);
        for (let i = 0; i < count; i++) {
            this.spawn(
                position.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 0.4,
                    Math.random() * 0.6,
                    (Math.random() - 0.5) * 0.4
                )),
                velocity.clone().add(new THREE.Vector3(
                    (Math.random() - 0.5) * 1.2,
                    Math.random() * 2.5,
                    (Math.random() - 0.5) * 1.2
                )),
                color,
                0.5 + Math.random() * 0.8,
                0.8 + Math.random() * 1.2
            );
        }
    }

    spawnDust(position, velocity, intensity = 1) {
        const count = Math.floor(2 + intensity * 3);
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

    spawnSparks(position, velocity, intensity = 1) {
        const count = Math.floor(4 + intensity * 6);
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
