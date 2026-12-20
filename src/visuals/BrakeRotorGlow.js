// Brake Rotor Glow System - Realistic temperature-based brake rotor visualization
// Features: Black body radiation color curve, heat soak/cooling, per-rotor tracking, fade effects

import * as THREE from 'three';

export class BrakeRotorGlow {
    constructor(options = {}) {
        this.options = {
            // Temperature thresholds for color transitions (Celsius)
            coldTemp: 100, // No visible glow
            dullRedTemp: 350, // Dark red
            brightRedTemp: 550, // Bright red
            orangeTemp: 750, // Orange
            yellowTemp: 950, // Yellow
            whiteTemp: 1150, // White hot
            maxTemp: 1300, // Max simulation temp

            // Visual settings
            baseOpacity: 0.0,
            maxOpacity: 0.95,
            glowThickness: 0.025, // meters
            rotorRadius: 0.16, // meters

            // Thermal dynamics
            heatRatePerKW: 0.5, // °C per kW of braking power per second
            coolingRate: 0.02, // °C per second per °C above ambient (natural convection)
            airCoolingMult: 0.15, // Additional cooling per m/s vehicle speed
            heatSoakRate: 0.005, // Heat transfer between rotors (rear-to-front bias)

            // Visual quality
            enableBloom: true,
            enableHeatDistortion: true,
            particleSparks: true,

            ...options,
        };

        this.rotors = new Map(); // wheelId -> { mesh, material, temperature, targetTemp, lastBrakeForce, sparkEmitter }
        this.ambientTemp = 20;
        this.vehicleSpeed = 0;
        this.time = 0;
    }

    // Register a brake rotor for a wheel
    registerRotor(wheelId, rotorMesh, isFront = true) {
        if (!rotorMesh) {
            return;
        }

        // Create glow mesh if not exists
        let glowMesh = rotorMesh.getObjectByName('brakeGlow');
        if (!glowMesh) {
            const glowGeometry = new THREE.RingGeometry(
                this.options.rotorRadius - 0.02,
                this.options.rotorRadius + this.options.glowThickness,
                32
            );

            const glowMaterial = new THREE.MeshBasicMaterial({
                color: 0x000000,
                transparent: true,
                opacity: 0,
                side: THREE.DoubleSide,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
                toneMapped: false,
            });

            glowMesh = new THREE.Mesh(glowGeometry, glowMaterial);
            glowMesh.name = 'brakeGlow';
            glowMesh.rotation.x = -Math.PI / 2;
            glowMesh.position.set(0, 0, isFront ? -0.08 : 0.08); // Offset slightly behind rotor
            rotorMesh.add(glowMesh);
        }

        // Spark emitter for extreme temps
        let sparkEmitter = null;
        if (this.options.particleSparks) {
            sparkEmitter = this.createSparkEmitter(rotorMesh);
        }

        this.rotors.set(wheelId, {
            rotorMesh,
            glowMesh,
            glowMaterial: glowMesh.material,
            temperature: this.ambientTemp,
            targetTemp: this.ambientTemp,
            lastBrakeForce: 0,
            isFront,
            sparkEmitter,
            lastSparkTime: 0,
            heatSoak: 0,
        });

        console.log(`Registered brake rotor glow for ${wheelId}`);
    }

    createSparkEmitter(parentMesh) {
        const geometry = new THREE.BufferGeometry();
        const maxSparks = 50;

        const positions = new Float32Array(maxSparks * 3);
        const velocities = new Float32Array(maxSparks * 3);
        const lifetimes = new Float32Array(maxSparks);
        const sizes = new Float32Array(maxSparks);
        const colors = new Float32Array(maxSparks * 3);

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        geometry.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));
        geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: 0.015,
            transparent: true,
            opacity: 1,
            vertexColors: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            sizeAttenuation: true,
        });

        const points = new THREE.Points(geometry, material);
        points.name = 'brakeSparks';
        parentMesh.add(points);

        return {
            points,
            geometry,
            positions,
            velocities,
            lifetimes,
            sizes,
            colors,
            maxSparks,
            activeCount: 0,
        };
    }

    // Update rotor temperature based on braking
    updateRotorTemperature(wheelId, brakeForce, deltaTime) {
        const rotor = this.rotors.get(wheelId);
        if (!rotor) {
            return;
        }

        const { isFront, temperature, targetTemp, lastBrakeForce } = rotor;

        // Calculate heat generation from braking power
        // Brake power = brake force * wheel speed (approximated)
        const wheelSpeed = this.vehicleSpeed * (isFront ? 0.9 : 1.0); // Rear wheels spin faster during drift
        const brakePowerKW = brakeForce * wheelSpeed * 0.001; // Approximate kW

        // Heat generation
        const heatGenerated = brakePowerKW * this.options.heatRatePerKW * deltaTime;

        // Cooling - natural convection + forced air cooling
        const tempDiff = temperature - this.ambientTemp;
        const naturalCooling = tempDiff * this.options.coolingRate * deltaTime;
        const forcedCooling =
            tempDiff * this.options.airCoolingMult * (this.vehicleSpeed / 50) * deltaTime;
        const totalCooling = naturalCooling + forcedCooling;

        // Heat soak from adjacent rotors (front/rear bias)
        const otherWheelId = isFront
            ? wheelId === 'fl'
                ? 'rl'
                : 'rr'
            : wheelId === 'fl'
              ? 'fr'
              : 'fl';
        const otherRotor = this.rotors.get(otherWheelId);
        let heatSoak = 0;
        if (otherRotor) {
            const otherDiff = otherRotor.temperature - temperature;
            heatSoak = otherDiff * this.options.heatSoakRate * deltaTime;
        }

        // Update temperature
        let newTemp = temperature + heatGenerated - totalCooling + heatSoak;
        newTemp = THREE.MathUtils.clamp(newTemp, this.ambientTemp, this.options.maxTemp);

        rotor.temperature = newTemp;
        rotor.lastBrakeForce = brakeForce;
        rotor.heatSoak = heatSoak;
    }

    // Main update loop
    update(deltaTime, vehicleSpeed, vehicle, time) {
        this.time = time;
        this.vehicleSpeed = vehicleSpeed;

        // Update each rotor temperature
        if (vehicle && vehicle.brakeTemp) {
            const brakeTemps = vehicle.brakeTemp;
            const wheelKeys = ['fl', 'fr', 'rl', 'rr'];

            wheelKeys.forEach((key, i) => {
                const rotor = this.rotors.get(key);
                if (rotor) {
                    // Use physics engine temperature as target
                    rotor.targetTemp = brakeTemps[i] || this.ambientTemp;

                    // Smooth towards target
                    const diff = rotor.targetTemp - rotor.temperature;
                    rotor.temperature += diff * Math.min(1, deltaTime * 2.0);
                }
            });
        }

        // Update visual appearance
        for (const [wheelId, rotor] of this.rotors) {
            this.updateRotorVisual(rotor, deltaTime);
        }
    }

    updateRotorVisual(rotor, deltaTime) {
        const { glowMesh, glowMaterial, temperature, sparkEmitter } = rotor;
        if (!glowMesh || !glowMaterial) {
            return;
        }

        // Calculate color and intensity from temperature using black-body radiation approximation
        const { color, intensity, opacity } = this.temperatureToColor(temperature);

        // Smooth color transitions
        glowMaterial.color.lerp(color, Math.min(1, deltaTime * 10));
        glowMaterial.opacity = THREE.MathUtils.lerp(
            glowMaterial.opacity,
            opacity,
            Math.min(1, deltaTime * 8)
        );

        // Pulsing effect at high temps
        if (temperature > this.options.brightRedTemp) {
            const pulseFreq = THREE.MathUtils.mapLinear(
                temperature,
                this.options.brightRedTemp,
                this.options.whiteTemp,
                8,
                25
            );
            const pulse = Math.sin(this.time * pulseFreq) * 0.1 + 1.0;
            glowMaterial.opacity *= pulse;

            // Scale glow mesh slightly for breathing effect
            const scalePulse = 1.0 + (pulse - 1.0) * 0.5;
            glowMesh.scale.setScalar(scalePulse);
        } else {
            glowMesh.scale.setScalar(1.0);
        }

        // Heat distortion shimmer (scale Y very slightly)
        if (this.options.enableHeatDistortion && temperature > this.options.orangeTemp) {
            const shimmer = Math.sin(this.time * 40 + rotor.rotorMesh.uuid) * 0.002;
            glowMesh.scale.y = 1.0 + shimmer;
        }

        // Spark particles at extreme temperatures
        if (sparkEmitter && temperature > this.options.yellowTemp) {
            this.updateSparks(sparkEmitter, rotor, deltaTime);
        } else if (sparkEmitter) {
            // Fade out sparks
            this.fadeSparks(sparkEmitter, deltaTime);
        }
    }

    temperatureToColor(temp) {
        const opts = this.options;
        const color = new THREE.Color(0x000000);
        let intensity = 0;
        let opacity = 0;

        if (temp < opts.coldTemp) {
            // No glow
            return { color, intensity, opacity: 0 };
        }

        if (temp < opts.dullRedTemp) {
            // Dark red (700K - 900K equivalent)
            const t = (temp - opts.coldTemp) / (opts.dullRedTemp - opts.coldTemp);
            color.setHSL(0.98, 1.0, 0.1 + t * 0.15);
            intensity = t * 0.3;
            opacity = t * 0.2;
        } else if (temp < opts.brightRedTemp) {
            // Bright red (900K - 1100K)
            const t = (temp - opts.dullRedTemp) / (opts.brightRedTemp - opts.dullRedTemp);
            color.setHSL(0.98, 1.0, 0.25 + t * 0.2);
            intensity = 0.3 + t * 0.4;
            opacity = 0.2 + t * 0.3;
        } else if (temp < opts.orangeTemp) {
            // Orange (1100K - 1300K)
            const t = (temp - opts.brightRedTemp) / (opts.orangeTemp - opts.brightRedTemp);
            color.setHSL(0.08, 1.0, 0.45 + t * 0.15);
            intensity = 0.7 + t * 0.2;
            opacity = 0.5 + t * 0.25;
        } else if (temp < opts.yellowTemp) {
            // Yellow (1300K - 1500K)
            const t = (temp - opts.orangeTemp) / (opts.yellowTemp - opts.orangeTemp);
            color.setHSL(0.13, 1.0, 0.6 + t * 0.2);
            intensity = 0.9 + t * 0.1;
            opacity = 0.75 + t * 0.15;
        } else if (temp < opts.whiteTemp) {
            // Yellow-white (1500K - 1700K)
            const t = (temp - opts.yellowTemp) / (opts.whiteTemp - opts.yellowTemp);
            color.setHSL(0.14, 0.5 + t * 0.3, 0.8 + t * 0.15);
            intensity = 1.0;
            opacity = 0.9;
        } else {
            // White hot (1700K+)
            color.setHSL(0.1, 0.2, 1.0);
            intensity = 1.0;
            opacity = 0.95;
        }

        return {
            color,
            intensity: THREE.MathUtils.clamp(intensity, 0, 1),
            opacity: THREE.MathUtils.clamp(opacity, 0, opts.maxOpacity),
        };
    }

    updateSparks(sparkEmitter, rotor, deltaTime) {
        const {
            geometry,
            positions,
            velocities,
            lifetimes,
            sizes,
            colors,
            maxSparks,
            activeCount,
        } = sparkEmitter;
        const temp = rotor.temperature;
        const isFront = rotor.isFront;

        // Emission rate increases with temperature
        const emissionRate = THREE.MathUtils.mapLinear(
            temp,
            this.options.yellowTemp,
            this.options.maxTemp,
            5,
            100
        );
        const spawnCount = Math.floor(emissionRate * deltaTime);

        for (let i = 0; i < spawnCount; i++) {
            const idx = (activeCount + i) % maxSparks;

            // Spawn at rotor edge
            const angle = Math.random() * Math.PI * 2;
            const radius = this.options.rotorRadius * (0.8 + Math.random() * 0.2);
            positions[idx * 3] = Math.cos(angle) * radius;
            positions[idx * 3 + 1] = (Math.random() - 0.5) * 0.02; // Slight thickness
            positions[idx * 3 + 2] = Math.sin(angle) * radius + (isFront ? -0.08 : 0.08);

            // Velocity - sparks fly backward and outward
            const speed = 2 + Math.random() * 8;
            const dirAngle = angle + Math.PI + (Math.random() - 0.5) * 0.5;
            velocities[idx * 3] = Math.cos(dirAngle) * speed;
            velocities[idx * 3 + 1] = (Math.random() - 0.5) * 2;
            velocities[idx * 3 + 2] = Math.sin(dirAngle) * speed;

            lifetimes[idx] = 0;
            sizes[idx] = 0.008 + Math.random() * 0.012;

            // Spark color based on temperature
            const color = new THREE.Color();
            if (temp > this.options.whiteTemp) {
                color.setHSL(0.1, 0.2, 1.0); // White
            } else if (temp > this.options.yellowTemp) {
                color.setHSL(0.13, 1.0, 0.8); // Yellow
            } else {
                color.setHSL(0.08, 1.0, 0.6); // Orange
            }
            colors[idx * 3] = color.r;
            colors[idx * 3 + 1] = color.g;
            colors[idx * 3 + 2] = color.b;
        }

        sparkEmitter.activeCount = Math.min(maxSparks, activeCount + spawnCount);

        // Update existing sparks
        for (let i = 0; i < sparkEmitter.activeCount; i++) {
            if (lifetimes[i] < 0) {
                continue;
            }

            lifetimes[i] += deltaTime;

            if (lifetimes[i] > 0.5) {
                // Max spark lifetime 0.5s
                lifetimes[i] = -1;
                sizes[i] = 0;
                continue;
            }

            // Physics
            positions[i * 3] += velocities[i * 3] * deltaTime;
            positions[i * 3 + 1] += velocities[i * 3 + 1] * deltaTime;
            positions[i * 3 + 2] += velocities[i * 3 + 2] * deltaTime;

            // Gravity
            velocities[i * 3 + 1] -= 9.81 * deltaTime * 0.5;

            // Air drag
            velocities[i * 3] *= 0.98;
            velocities[i * 3 + 1] *= 0.98;
            velocities[i * 3 + 2] *= 0.98;

            // Fade out
            const lifeRatio = lifetimes[i] / 0.5;
            sizes[i] *= 1 - lifeRatio * 0.5;
            colors[i * 3] *= 1 - lifeRatio;
            colors[i * 3 + 1] *= 1 - lifeRatio;
            colors[i * 3 + 2] *= 1 - lifeRatio;
        }

        // Update geometry attributes
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.velocity.needsUpdate = true;
        geometry.attributes.lifetime.needsUpdate = true;
        geometry.attributes.size.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
    }

    fadeSparks(sparkEmitter, deltaTime) {
        const { geometry, lifetimes, sizes, colors, activeCount } = sparkEmitter;
        let stillActive = 0;

        for (let i = 0; i < activeCount; i++) {
            if (lifetimes[i] < 0) {
                continue;
            }

            lifetimes[i] += deltaTime;
            if (lifetimes[i] > 0.5) {
                lifetimes[i] = -1;
                sizes[i] = 0;
                continue;
            }

            const lifeRatio = lifetimes[i] / 0.5;
            sizes[i] *= 1 - lifeRatio * 0.8;
            colors[i * 3] *= 1 - lifeRatio * 0.8;
            colors[i * 3 + 1] *= 1 - lifeRatio * 0.8;
            colors[i * 3 + 2] *= 1 - lifeRatio * 0.8;

            if (sizes[i] > 0.001) {
                stillActive++;
            }
        }

        sparkEmitter.activeCount = stillActive;
        geometry.attributes.lifetime.needsUpdate = true;
        geometry.attributes.size.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
    }

    // Set ambient temperature (for weather changes)
    setAmbientTemp(temp) {
        this.ambientTemp = temp;
    }

    // Get rotor temperatures for telemetry
    getTemperatures() {
        const temps = {};
        for (const [wheelId, rotor] of this.rotors) {
            temps[wheelId] = rotor.temperature;
        }
        return temps;
    }

    dispose() {
        for (const [wheelId, rotor] of this.rotors) {
            if (rotor.glowMesh) {
                rotor.glowMesh.geometry?.dispose();
                rotor.glowMesh.material?.dispose();
            }
            if (rotor.sparkEmitter) {
                rotor.sparkEmitter.geometry?.dispose();
                rotor.sparkEmitter.points?.material?.dispose();
            }
        }
        this.rotors.clear();
    }
}

// Factory function for easy integration
export function createBrakeRotorGlowSystem(carMesh, options = {}) {
    const system = new BrakeRotorGlow(options);

    // Find wheel meshes and their rotors
    const wheelNames = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'];

    wheelNames.forEach((wheelName, i) => {
        const wheelMesh = carMesh.getObjectByName(wheelName);
        if (wheelMesh) {
            // Find rotor mesh (usually named 'rotor' or 'disc' inside wheel)
            let rotorMesh = null;
            wheelMesh.traverse(child => {
                if (
                    child.isMesh &&
                    (child.name.includes('rotor') ||
                        child.name.includes('disc') ||
                        child.name.includes('brake'))
                ) {
                    rotorMesh = child;
                }
            });

            // If no specific rotor mesh, check for cylinder geometry
            if (!rotorMesh) {
                wheelMesh.traverse(child => {
                    if (
                        child.isMesh &&
                        child.geometry &&
                        (child.geometry.type === 'CylinderGeometry' ||
                            child.geometry.type === 'CircleGeometry')
                    ) {
                        rotorMesh = child;
                    }
                });
            }

            if (rotorMesh) {
                const isFront = i < 2;
                system.registerRotor(wheelName, rotorMesh, isFront);
            }
        }
    });

    return system;
}
