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
            ...options,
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
            day: {
                skyColor: 0x446688,
                fogColor: 0x446688,
                sunColor: 0xffeecc,
                sunIntensity: 2,
                ambientIntensity: 0.5,
            },
            dawn: {
                skyColor: 0xffaa66,
                fogColor: 0xffaa66,
                sunColor: 0xffaa66,
                sunIntensity: 1.5,
                ambientIntensity: 0.4,
            },
            sunset: {
                skyColor: 0xff6644,
                fogColor: 0xff6644,
                sunColor: 0xff6644,
                sunIntensity: 1.2,
                ambientIntensity: 0.3,
            },
            night: {
                skyColor: 0x0a0a1a,
                fogColor: 0x0a0a1a,
                sunColor: 0x444466,
                sunIntensity: 0.2,
                ambientIntensity: 0.1,
            },
        };

        // Wind configuration for realistic rain physics
        this.wind = {
            direction: new THREE.Vector2(0.3, 0.1), // Base wind direction (x, z normalized)
            strength: 2.0, // Base wind strength affecting rain drift
            gusts: {
                enabled: false,
                intensity: 0.5,
                interval: 3000, // ms between gusts
            },
        };

        // Rain streaks configuration
        this.rainStreaks = {
            enabled: true,
            count: 500,
            minLength: 0.3,
            maxLength: 0.8,
            minWidth: 0.05,
            maxWidth: 0.12,
            opacity: 0.3,
        };

        this.timeCycle = 0; // 0 to 1
        this.cycleSpeed = 0.0005; // real-time speed

        this.initRain();
        this.initRainStreaks();
        this.initWetReflection();
    }

    initRain() {
        this.rainGeometry = new THREE.BufferGeometry();
        const rainCount = this.maxRainDrops;
        const positions = new Float32Array(rainCount * 3);
        const velocities = new Float32Array(rainCount * 3);
        const rainLengths = new Float32Array(rainCount);
        const rainWidths = new Float32Array(rainCount);

        // Calculate initial wind direction in world space
        const windDir = this.calculateWindDirection();

        for (let i = 0; i < rainCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 400;
            positions[i * 3 + 1] = Math.random() * 50;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 400;

            // Wind-integrated velocities: x and z drift based on wind direction
            const windX = windDir.x * this.wind.strength * (0.5 + Math.random() * 0.5);
            const windZ = windDir.z * this.wind.strength * (0.5 + Math.random() * 0.5);
            const verticalSpeed = -15 - Math.random() * 10;

            velocities[i * 3] = windX;
            velocities[i * 3 + 1] = verticalSpeed;
            velocities[i * 3 + 2] = windZ;

            // Random rain streak properties for visual variety
            rainLengths[i] = 0.3 + Math.random() * 0.5;
            rainWidths[i] = 0.05 + Math.random() * 0.07;
        }

        this.rainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.rainGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        this.rainGeometry.setAttribute('rainLength', new THREE.BufferAttribute(rainLengths, 1));
        this.rainGeometry.setAttribute('rainWidth', new THREE.BufferAttribute(rainWidths, 1));

        this.rainMaterial = new THREE.PointsMaterial({
            color: 0xaaaaaa,
            size: 0.1,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
        });

        this.rainMesh = new THREE.Points(this.rainGeometry, this.rainMaterial);
        this.rainMesh.visible = this.options.rainEnabled && this.options.rainIntensity > 0;
        this.scene.add(this.rainMesh);
    }

    calculateWindDirection() {
        // Get angle from time of day (wind patterns change based on conditions)
        const tod = this.getTimeOfDay();
        let baseAngle = 0;

        switch (tod) {
            case 'day':
                baseAngle = 0.3; // Light breeze during day
                break;
            case 'sunset':
            case 'dawn':
                baseAngle = -0.2; // Different wind direction during transitions
                break;
            case 'night':
                baseAngle = 0.5; // Night breezes
                break;
        }

        // Add seasonal/wind pattern variations based on time cycle
        const angle = baseAngle + Math.sin(this.timeCycle * Math.PI * 2) * 0.2;
        return new THREE.Vector2(Math.cos(angle), Math.sin(angle)).normalize();
    }

    updateWindGusts(delta) {
        // Simulate wind gusts that affect rain drift
        if (this.wind.gusts.enabled) {
            this.wind.gusts.timer = (this.wind.gusts.timer || 0) + delta * 1000;
            if (this.wind.gusts.timer > this.wind.gusts.interval) {
                // Start gust
                this.wind.gustIntensity = this.wind.gusts.intensity * (0.5 + Math.random());
                this.wind.gusts.timer = 0;
                this.wind.gustDirection = new THREE.Vector2(
                    Math.random() - 0.5,
                    Math.random() - 0.5
                ).normalize();
                // Gust decays over time
                this.wind.gustDecay = 0.95;
            }
            if (this.wind.gustIntensity !== undefined) {
                this.wind.gustIntensity *= this.wind.gustDecay;
                if (this.wind.gustIntensity < 0.05) {
                    this.wind.gustIntensity = undefined;
                }
            }
        }
    }

    initRainStreaks() {
        // Create a separate system for rain streaks that render as lines
        if (!this.rainStreaks.enabled) {
            return;
        }

        this.rainStreakGeometry = new THREE.BufferGeometry();
        const streakCount = this.rainStreaks.count;
        const positions = new Float32Array(streakCount * 6); // 2 points per line (x1,y1,z1,x2,y2,z2)
        const colors = new Float32Array(streakCount * 6);
        const alphas = new Float32Array(streakCount);

        // Calculate initial wind direction
        const windDir = this.calculateWindDirection();

        for (let i = 0; i < streakCount; i++) {
            const yPos = Math.random() * 50;
            const startX = (Math.random() - 0.5) * 400;
            const startZ = (Math.random() - 0.5) * 400;

            // Start point
            positions[i * 6] = startX;
            positions[i * 6 + 1] = yPos;
            positions[i * 6 + 2] = startZ;

            // Random streak length and width
            const length =
                this.rainStreaks.minLength +
                Math.random() * (this.rainStreaks.maxLength - this.rainStreaks.minLength);
            const width =
                this.rainStreaks.minWidth +
                Math.random() * (this.rainStreaks.maxWidth - this.rainStreaks.minWidth);

            // End point - streaks appear to fall at an angle due to wind
            const angle = Math.atan2(windDir.y, windDir.x) + Math.PI / 2 + 0.3;
            positions[i * 6 + 3] = startX + Math.cos(angle) * length;
            positions[i * 6 + 4] = yPos - length;
            positions[i * 6 + 5] = startZ + Math.sin(angle) * length * 0.5;

            // Color gradient from brighter at top to darker at bottom
            colors[i * 6] = 0.8;
            colors[i * 6 + 1] = 0.8;
            colors[i * 6 + 2] = 0.9;
            colors[i * 6 + 3] = 0.7;
            colors[i * 6 + 4] = 0.7;
            colors[i * 6 + 5] = 0.8;

            // Alpha based on rain intensity
            alphas[i] = this.rainStreaks.opacity * this.options.rainIntensity;

            // Add slight rotation variance
            if (!this.rainStreakAngles) {
                this.rainStreakAngles = [];
            }
            this.rainStreakAngles[i] = angle + (Math.random() - 0.5) * 0.2;
        }

        this.rainStreakGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.rainStreakGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        this.rainStreakGeometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));

        const streakMaterial = new THREE.ShaderMaterial({
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            vertexColors: true,
            uniforms: {
                time: { value: 0 },
                rainIntensity: { value: this.options.rainIntensity },
            },
            vertexShader: `
                attribute float alpha;
                varying float vAlpha;
                varying vec3 vColor;
                
                void main() {
                    vAlpha = alpha;
                    vColor = color;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = width * 8.0;
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                varying float vAlpha;
                varying vec3 vColor;
                
                void main() {
                    float dist = distance(gl_PointCoord, vec2(0.5));
                    if (dist > 0.5) discard;
                    
                    vec3 color = vColor * (1.0 - dist);
                    gl_FragColor = vec4(color, vAlpha * 0.6);
                }
            `,
        });

        this.rainStreakParticles = new THREE.Points(this.rainStreakGeometry, streakMaterial);
        this.rainStreakParticles.visible = this.options.rainIntensity > 0;
        this.scene.add(this.rainStreakParticles);
    }

    updateRainStreaks(delta, camera, windDir, windStrength) {
        if (!this.rainStreakParticles || !this.rainStreakGeometry) {
            return;
        }

        this.rainStreakParticles.visible = this.options.rainIntensity > 0;
        if (!this.rainStreakParticles.visible) {
            return;
        }

        // Position streaks above the camera view
        this.rainStreakParticles.position.copy(camera.position);
        this.rainStreakParticles.position.y += 30;

        const positions = this.rainStreakGeometry.attributes.position.array;
        const streakCount = this.rainStreaks.count;

        // Animate streaks falling with wind influence
        for (let i = 0; i < streakCount; i++) {
            // Reset streak if it has fallen below
            if (positions[i * 6 + 4] < 0) {
                const yPos = 50 + Math.random() * 20;
                const startX = camera.position.x + (Math.random() - 0.5) * 200;
                const startZ = camera.position.z + (Math.random() - 0.5) * 200;

                positions[i * 6] = startX;
                positions[i * 6 + 1] = yPos;
                positions[i * 6 + 2] = startZ;

                // Calculate wind-influenced endpoint
                const length =
                    this.rainStreaks.minLength +
                    Math.random() * (this.rainStreaks.maxLength - this.rainStreaks.minLength);
                const angle = this.rainStreakAngles[i];
                positions[i * 6 + 3] = startX + Math.cos(angle) * length;
                positions[i * 6 + 4] = yPos - length;
                positions[i * 6 + 5] = startZ + Math.sin(angle) * length * 0.5;
            } else {
                // Fall downward with wind drift
                const fallSpeed = 25 + windStrength * 5;
                positions[i * 6 + 4] -= fallSpeed * delta;

                // Apply wind drift
                const windDrift = windStrength * 0.3;
                positions[i * 6] += windDir.x * windDrift * delta;
                positions[i * 6 + 2] += windDir.z * windDrift * delta;
            }
        }

        this.rainStreakGeometry.attributes.position.needsUpdate = true;

        // Update material opacity based on intensity
        if (this.rainStreakParticles.material) {
            this.rainStreakParticles.material.uniforms.rainIntensity.value =
                this.options.rainIntensity;
        }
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
            side: THREE.DoubleSide,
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

        // Update wind gusts
        this.updateWindGusts(delta);

        // Update rain
        if (this.rainMesh && this.options.rainIntensity > 0) {
            this.rainMesh.visible = true;
            this.rainMesh.position.copy(camera.position);
            this.rainMesh.position.y += 25;

            const positions = this.rainGeometry.attributes.position.array;
            const velocities = this.rainGeometry.attributes.velocity.array;
            const rainCount = this.maxRainDrops;

            // Calculate current wind direction for rain drift
            const windDir = this.calculateWindDirection();
            const currentWindStrength = this.wind.strength + (this.wind.gustIntensity || 0);

            for (let i = 0; i < rainCount; i++) {
                // Calculate wind drift for this raindrop
                const windMultiplier = 0.7 + Math.random() * 0.3;
                const windX = windDir.x * currentWindStrength * windMultiplier;
                const windZ = windDir.z * currentWindStrength * windMultiplier;

                // Update velocities with wind integration
                velocities[i * 3] = windX;
                velocities[i * 3 + 2] = windZ;

                // Update position
                positions[i * 3 + 1] += velocities[i * 3 + 1] * delta;

                // Bounce off ground with wind redistribution
                if (positions[i * 3 + 1] < 0) {
                    positions[i * 3 + 1] = 50;
                    // Reset raindrop position with wind-influenced spread
                    positions[i * 3] = camera.position.x + (Math.random() - 0.5) * 200;
                    positions[i * 3 + 2] = camera.position.z + (Math.random() - 0.5) * 200;
                }
            }

            this.rainGeometry.attributes.position.needsUpdate = true;
            this.rainMaterial.opacity =
                0.4 * this.options.rainIntensity * (0.8 + this.wind.strength * 0.2);

            // Update rain streak material if enabled
            if (this.rainStreakParticles) {
                this.updateRainStreaks(delta, camera, windDir, currentWindStrength);
            }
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
            to = this.dayNightCycle.night;
            lerp = phase - 3;
        }

        // Interpolate colors
        const skyColor = this.lerpColor(from.skyColor, to.skyColor, lerp);
        const fogColor = this.lerpColor(from.fogColor, to.fogColor, lerp);
        const sunColor = this.lerpColor(from.sunColor, to.sunColor, lerp);
        const sunIntensity = from.sunIntensity + (to.sunIntensity - from.sunIntensity) * lerp;
        const ambientIntensity =
            from.ambientIntensity + (to.ambientIntensity - from.ambientIntensity) * lerp;

        // Apply to scene
        this.scene.background.setHex(skyColor);
        this.scene.fog.color.setHex(fogColor);

        if (this.sunLight) {
            this.sunLight.color.setHex(sunColor);
            this.sunLight.intensity = sunIntensity;

            // Move sun based on time
            const angle = t * Math.PI * 2 - Math.PI / 2;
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

        return {
            skyColor,
            fogColor,
            sunColor,
            sunIntensity,
            ambientIntensity,
            timeOfDay: this.getTimeOfDay(),
        };
    }

    getTimeOfDay() {
        const t = this.timeCycle;
        if (t < 0.25) {
            return 'day';
        }
        if (t < 0.5) {
            return 'dawn';
        }
        if (t < 0.75) {
            return 'sunset';
        }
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
            ice: 0.08,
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
