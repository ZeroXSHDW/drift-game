// Puddle System - Water puddles on track with reflections during rain
import * as THREE from 'three';

export class PuddleSystem {
    constructor(scene, weatherSystem, options = {}) {
        this.scene = scene;
        this.weather = weatherSystem;
        this.options = {
            maxPuddles: 50,
            puddleSize: 3,
            ...options,
        };

        this.puddles = [];
        this.puddleMesh = null;
        this.puddleMaterial = null;
        this.enabled = true;
        this.puddleGroup = null;

        this.init();
    }

    init() {
        this.puddleGroup = new THREE.Group();

        // Create puddle instances
        const puddleGeo = new THREE.CircleGeometry(1, 32);
        puddleGeo.rotateX(-Math.PI / 2);

        this.puddleMaterial = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            roughness: 0.05,
            metalness: 0.9,
            transparent: true,
            opacity: 0.6,
            envMapIntensity: 2.0,
        });

        // Place puddles randomly on track
        for (let i = 0; i < this.options.maxPuddles; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = 100 + Math.random() * 400;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;
            const size = 0.5 + Math.random() * this.options.puddleSize;

            const puddle = new THREE.Mesh(puddleGeo, this.puddleMaterial);
            puddle.position.set(x, 0.015, z);
            puddle.scale.set(size, 1, size);
            puddle.receiveShadow = true;
            puddle.visible = false;
            this.puddleGroup.add(puddle);

            this.puddles.push({
                mesh: puddle,
                size: size,
                x: x,
                z: z,
                depth: 0.02 + Math.random() * 0.05,
                ripples: 0,
            });
        }

        this.scene.add(this.puddleGroup);
    }

    update(_delta) {
        const wetness = this.weather ? this.weather.getWetness() : 0;
        const visible = wetness > 0.2;

        this.puddles.forEach((puddle, i) => {
            puddle.mesh.visible = visible && wetness > 0.3;

            if (visible) {
                // Animate opacity with rain intensity
                const opacity = THREE.MathUtils.lerp(0.3, 0.8, wetness);
                puddle.mesh.material.opacity = opacity;

                // Subtle ripple animation
                const time = Date.now() * 0.002 + i;
                const ripple = Math.sin(time) * 0.02 + 1;
                puddle.mesh.scale.set(puddle.size * ripple, 1, puddle.size * ripple);

                // Reflectivity based on wetness
                puddle.mesh.material.envMapIntensity = 1.0 + wetness * 2.0;
            }
        });
    }

    setWeather(weatherSystem) {
        this.weather = weatherSystem;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    dispose() {
        if (this.puddleGroup) {
            this.scene.remove(this.puddleGroup);
        }
    }
}
