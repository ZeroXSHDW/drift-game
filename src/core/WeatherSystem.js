// Weather System - Rain, wet surfaces with reflections, day/night cycle
import * as THREE from 'three';

export class WeatherSystem {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.options = {
            rainEnabled: options.rainEnabled !== false,
            wetness: options.wetness || 0,
            rainIntensity: options.rainIntensity || 0,
            timeOfDay: options.timeOfDay || 'day',
            ...options
        };

        this.rainParticles = [];
        this.rainMesh = null;
        this.maxRainDrops = 2000;
        this.rainGeometry = null;
        this.rainMaterial = null;

        this.sunLight = null;
        this.ambientLight = null;

        // Wet surface reflection mesh
        this.wetReflectionMesh = null;
        this.wetReflectionMaterial = null;

        this.dayNightCycle = {
            day: { skyColor: 0x446688, fogColor: 0x446688, sunColor: 0xffeecc, sunIntensity: 2, ambientIntensity: 0.5 },
            dawn: { skyColor: 0xffaa66, fogColor: 0xffaa66, sunColor: 0xffaa66, sunIntensity: 1.5, ambientIntensity: 0.4 },
            sunset: { skyColor: 0xff6644, fogColor: 0xff6644, sunColor: 0xff6644, sunIntensity: 1.2, ambientIntensity: 0.3 },
            night: { skyColor: 0x0a0a1a, fogColor: 0x0a0a1a, sunColor: 0x444466, sunIntensity: 0.2, ambientIntensity: 0.1 }
        };

        this.timeCycle = 0; // 0 to 1
        this.cycleSpeed = 0.0005; // real-time speed

        this.initRain();
        this.initWetReflection();
    }

    initRain() {
        this.rainGeometry = new THREE.BufferGeometry();
        const rainCount = this.maxRainDrops;
        const positions = new Float32Array(rainCount * 3);
        const velocities = new Float32Array(rainCount * 3);

        for (let i = 0; i < rainCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 400;
            positions[i * 3 + 1] = Math.random() * 50;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 400;

            velocities[i * 3] = 0;
            velocities[i * 3 + 1] = -15 - Math.random() * 10;
            velocities[i * 3 + 2] = 0;
        }

        this.rainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.rainGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));

        this.rainMaterial = new THREE.PointsMaterial({
            color: 0xaaaaaa,
            size: 0.1,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending
        });

        this.rainMesh = new THREE.Points(this.rainGeometry, this.rainMaterial);
        this.rainMesh.visible = this.options.rainEnabled && this.options.rainIntensity > 0;
        this.scene.add(this.rainMesh);
    }

    initWetReflection() {
        // Large reflective plane for wet track surface reflections
        const wetGeo = new THREE.PlaneGeometry(4000, 4000, 128, 128);
        wetGeo.rotateX(-Math.PI / 2);

        this.wetReflectionMaterial = new THREE.MeshStandardMaterial({
            color: 0x22222a,
            roughness: 0.1,
            metalness: 0.85,
            transparent: true,
            opacity: 0.0,
            envMapIntensity: 1.8,
            side: THREE.DoubleSide
        });

        this.wetReflectionMesh = new THREE.Mesh(wetGeo, this.wetReflectionMaterial);
        this.wetReflectionMesh.position.y = 0.01;
        this.wetReflectionMesh.receiveShadow = true;
        this.wetReflectionMesh.visible = false;
        this.scene.add(this.wetReflectionMesh);
    }

    update(delta, camera) {
        // Update day/night cycle
        if (this.cycleSpeed > 0) {
            this.timeCycle = (this.timeCycle + delta * this.cycleSpeed) % 1;
            this.updateLighting();
        }

        // Update rain
        if (this.rainMesh && this.options.rainIntensity > 0) {
            this.rainMesh.visible = true;
            this.rainMesh.position.copy(camera.position);
            this.rainMesh.position.y += 25;

            const positions = this.rainGeometry.attributes.position.array;
            const velocities = this.rainGeometry.attributes.velocity.array;
            const rainCount = this.maxRainDrops;

            for (let i = 0; i < rainCount; i++) {
                positions[i * 3 + 1] += velocities[i * 3 + 1] * delta;

                if (positions[i * 3 + 1] < 0) {
                    positions[i * 3 + 1] = 50;
                    positions[i * 3] = camera.position.x + (Math.random() - 0.5) * 200;
                    positions[i * 3 + 2] = camera.position.z + (Math.random() - 0.5) * 200;
                }
            }

            this.rainGeometry.attributes.position.needsUpdate = true;
            this.rainMaterial.opacity = 0.4 * this.options.rainIntensity;
        } else if (this.rainMesh) {
            this.rainMesh.visible = false;
        }

        // Update wet surface reflection visibility and opacity
        if (this.wetReflectionMesh) {
            const wetness = this.options.wetness;
            this.wetReflectionMesh.visible = wetness > 0.05;
            if (wetness > 0.05) {
                this.wetReflectionMaterial.opacity = THREE.MathUtils.clamp(wetness * 0.85, 0, 0.85);
                this.wetReflectionMaterial.needsUpdate = true;
            }
        }
    }

    setRain(intensity) {
        this.options.rainIntensity = THREE.MathUtils.clamp(intensity, 0, 1);
        this.options.wetness = this.options.rainIntensity;
    }

    updateLighting() {
        // Interpolate between day/night states based on time cycle
        const t = this.timeCycle;
        const cycleLength = 4;
        const phase = (t * cycleLength) % cycleLength;
        let from, to, lerp;

        if (phase < 1) {
            from = this.dayNightCycle.day;
            to = this.dayNightCycle.dawn;
            lerp = phase;
        } else if (phase < 2) {
            from = this.dayNightCycle.dawn;
            to = this.dayNightCycle.day;
            lerp = phase - 1;
        } else if (phase < 3) {
            from = this.dayNightCycle.day;
            to = this.dayNightCycle.sunset;
            lerp = phase - 2;
        } else {
            from = this.dayNightCycle.sunset;
            to = this.dayNightCycle.day;
            lerp = phase - 3;
        }

        // Interpolate colors
        const skyColor = this.lerpColor(from.skyColor, to.skyColor, lerp);
        const fogColor = this.lerpColor(from.fogColor, to.fogColor, lerp);
        const sunColor = this.lerpColor(from.sunColor, to.sunColor, lerp);
        const sunIntensity = from.sunIntensity + (to.sunIntensity - from.sunIntensity) * lerp;
        const ambientIntensity = from.ambientIntensity + (to.ambientIntensity - from.ambientIntensity) * lerp;

        // Apply to scene
        this.scene.background.setHex(skyColor);
        this.scene.fog.color.setHex(fogColor);

        if (this.sunLight) {
            this.sunLight.color.setHex(sunColor);
            this.sunLight.intensity = sunIntensity;

            // Move sun based on time
            const angle = (t * Math.PI * 2) - Math.PI / 2;
            const sunDistance = 200;
            this.sunLight.position.set(
                Math.cos(angle) * sunDistance,
                Math.sin(angle) * sunDistance * 0.5 + 100,
                Math.sin(angle) * sunDistance * 0.3
            );
        }

        if (this.ambientLight) {
            this.ambientLight.intensity = ambientIntensity;
        }

        return { skyColor, fogColor, sunColor, sunIntensity, ambientIntensity, timeOfDay: this.getTimeOfDay() };
    }

    getTimeOfDay() {
        const t = this.timeCycle;
        if (t < 0.25) return 'day';
        if (t < 0.5) return 'dawn';
        if (t < 0.75) return 'sunset';
        return 'night';
    }

    lerpColor(c1, c2, t) {
        const color1 = new THREE.Color(c1);
        const color2 = new THREE.Color(c2);
        return color1.lerp(color2, t).getHex();
    }

    setSunLight(light) {
        this.sunLight = light;
    }

    setAmbientLight(light) {
        this.ambientLight = light;
    }

    getWetness() {
        return this.options.wetness;
    }

    getSurfaceGripMultiplier(surfaceType) {
        const baseGrips = {
            asphalt: 1.0,
            concrete: 0.95,
            wet_asphalt: 0.6,
            gravel: 0.4,
            grass: 0.25,
            dirt: 0.35,
            kerb: 0.8,
            ice: 0.08
        };
        const base = baseGrips[surfaceType] || 1.0;
        const wetPenalty = this.options.wetness * 0.4;
        return Math.max(0.1, base - wetPenalty);
    }

    setEnvironmentMap(envMap) {
        if (this.wetReflectionMaterial) {
            this.wetReflectionMaterial.envMap = envMap;
            this.wetReflectionMaterial.needsUpdate = true;
        }
    }

    dispose() {
        if (this.rainMesh) {
            this.scene.remove(this.rainMesh);
            this.rainGeometry.dispose();
            this.rainMaterial.dispose();
        }
        if (this.wetReflectionMesh) {
            this.scene.remove(this.wetReflectionMesh);
            this.wetReflectionMaterial.dispose();
        }
    }
}
