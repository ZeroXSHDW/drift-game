// Snow System - Falling snow with accumulation on surfaces
import * as THREE from 'three';

export class SnowSystem {
    constructor(scene, camera, options = {}) {
        this.scene = scene;
        this.camera = camera;
        this.options = {
            maxSnowflakes: 3000,
            snowIntensity: 0,
            snowSpeed: 2,
            windSpeed: 0.5,
            ...options,
        };

        this.snowParticles = [];
        this.snowMesh = null;
        this.snowGeometry = null;
        this.snowMaterial = null;
        this.enabled = true;
        this.accumulation = 0; // 0 to 1

        this.init();
    }

    init() {
        this.snowGeometry = new THREE.BufferGeometry();
        const count = this.options.maxSnowflakes;
        const positions = new Float32Array(count * 3);
        const velocities = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const rotations = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 500;
            positions[i * 3 + 1] = Math.random() * 100;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 500;

            velocities[i * 3] = (Math.random() - 0.5) * this.options.windSpeed;
            velocities[i * 3 + 1] = -this.options.snowSpeed - Math.random() * 3;
            velocities[i * 3 + 2] = (Math.random() - 0.5) * this.options.windSpeed;

            sizes[i] = 0.05 + Math.random() * 0.15;
            rotations[i] = Math.random() * Math.PI * 2;
        }

        this.snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.snowGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        this.snowGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        this.snowGeometry.setAttribute('rotation', new THREE.BufferAttribute(rotations, 1));

        this.snowMaterial = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.2,
            transparent: true,
            opacity: 0.8,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
        });

        this.snowMesh = new THREE.Points(this.snowGeometry, this.snowMaterial);
        this.snowMesh.visible = false;
        this.scene.add(this.snowMesh);
    }

    update(delta) {
        if (!this.enabled || this.options.snowIntensity <= 0) {
            if (this.snowMesh) {
                this.snowMesh.visible = false;
            }
            return;
        }

        this.snowMesh.visible = true;
        this.snowMesh.position.copy(this.camera.position);
        this.snowMesh.position.y += 40;

        const positions = this.snowGeometry.attributes.position.array;
        const velocities = this.snowGeometry.attributes.velocity.array;
        const count = this.options.maxSnowflakes;
        const intensity = this.options.snowIntensity;

        for (let i = 0; i < count; i++) {
            positions[i * 3] += velocities[i * 3] * delta * intensity;
            positions[i * 3 + 1] += velocities[i * 3 + 1] * delta * intensity;
            positions[i * 3 + 2] += velocities[i * 3 + 2] * delta * intensity;

            // Add wind drift
            positions[i * 3] +=
                Math.sin(this.snowMesh.position.y * 0.01 + i) * 0.5 * delta * intensity;

            if (positions[i * 3 + 1] < 0) {
                positions[i * 3 + 1] = 100;
                positions[i * 3] = this.camera.position.x + (Math.random() - 0.5) * 300;
                positions[i * 3 + 2] = this.camera.position.z + (Math.random() - 0.5) * 300;
                velocities[i * 3] = (Math.random() - 0.5) * this.options.windSpeed;
            }
        }

        this.snowGeometry.attributes.position.needsUpdate = true;
        this.snowMaterial.opacity = 0.6 * intensity;
        this.snowMaterial.size = 0.15 * (1 + intensity);
    }

    setSnow(intensity) {
        this.options.snowIntensity = THREE.MathUtils.clamp(intensity, 0, 1);
        this.accumulation = this.options.snowIntensity;
    }

    getAccumulation() {
        return this.accumulation;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    dispose() {
        if (this.snowMesh) {
            this.scene.remove(this.snowMesh);
            this.snowGeometry.dispose();
            this.snowMaterial.dispose();
        }
    }
}
