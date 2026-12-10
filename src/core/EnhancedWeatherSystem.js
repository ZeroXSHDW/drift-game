// Enhanced Weather System - Puddles, Aquaplaning, Tire Spray, Dynamic Wet Surfaces
import * as THREE from 'three';
import { PuddleSystem } from './PuddleSystem.js';
import { ParticleSystem } from './ParticleSystem.js';

export class EnhancedWeatherSystem {
    constructor(scene, particleSystem, options = {}) {
        this.scene = scene;
        this.particles = particleSystem;
        this.options = {
            rainEnabled: options.rainEnabled !== false,
            wetness: options.wetness || 0,
            rainIntensity: options.rainIntensity || 0,
            timeOfDay: options.timeOfDay || 'day',
            puddleEnabled: options.puddleEnabled !== false,
            sprayEnabled: options.sprayEnabled !== false,
            aquaplaningEnabled: options.aquaplaningEnabled !== false,
            ...options
        };
        
        // Rain system
        this.rainParticles = [];
        this.rainMesh = null;
        this.maxRainDrops = 3000;
        this.rainGeometry = null;
        this.rainMaterial = null;
        this.rainSplashParticles = [];
        
        // Puddle system
        this.puddleSystem = null;
        if (this.options.puddleEnabled) {
            this.puddleSystem = new PuddleSystem(scene, this);
        }
        
        // Lighting
        this.sunLight = null;
        this.ambientLight = null;
        
        // Wet surface reflection
        this.wetReflectionMesh = null;
        this.wetReflectionMaterial = null;
        
        // Tire spray system
        this.sprayParticles = [];
        this.maxSprayParticles = 1000;
        this.sprayMesh = null;
        this.sprayGeometry = null;
        this.sprayMaterial = null;
        
        // Aquaplaning state
        this.aquaplaningZones = new Map(); // track position -> water depth
        this.globalWaterDepth = 0; // mm
        
        // Day/night cycle
        this.dayNightCycle = {
            day: { skyColor: 0x446688, fogColor: 0x446688, sunColor: 0xffeecc, sunIntensity: 2.5, ambientIntensity: 0.6 },
            dawn: { skyColor: 0xffaa66, fogColor: 0xffaa66, sunColor: 0xffaa66, sunIntensity: 1.8, ambientIntensity: 0.4 },
            sunset: { skyColor: 0xff6644, fogColor: 0xff6644, sunColor: 0xff6644, sunIntensity: 1.5, ambientIntensity: 0.3 },
            night: { skyColor: 0x0a0a1a, fogColor: 0x0a0a1a, sunColor: 0x444466, sunIntensity: 0.3, ambientIntensity: 0.15 }
        };
        
        this.timeCycle = 0;
        this.cycleSpeed = 0.0005;
        
        // Weather state
        this.weatherState = 'clear'; // clear, cloudy, rain, storm
        this.weatherTransition = 0;
        this.targetWeather = 'clear';
        
        // Sky/atmosphere
        this.skySphere = null;
        this.clouds = null;
        
        this._initRain();
        this._initSpray();
        this._initWetReflection();
        this._initSky();
    }
    
    _initRain() {
        this.rainGeometry = new THREE.BufferGeometry();
        const rainCount = this.maxRainDrops;
        const positions = new Float32Array(rainCount * 3);
        const velocities = new Float32Array(rainCount * 3);
        const sizes = new Float32Array(rainCount);
        const opacities = new Float32Array(rainCount);
        
        for (let i = 0; i < rainCount; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 500;
            positions[i * 3 + 1] = Math.random() * 60 + 10;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 500;
            
            velocities[i * 3] = (Math.random() - 0.5) * 2; // Wind drift
            velocities[i * 3 + 1] = -20 - Math.random() * 15; // Fall speed
            velocities[i * 3 + 2] = (Math.random() - 0.5) * 2;
            
            sizes[i] = 0.05 + Math.random() * 0.15;
            opacities[i] = 0.3 + Math.random() * 0.4;
        }
        
        this.rainGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.rainGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        this.rainGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        this.rainGeometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));
        
        this.rainMaterial = new THREE.PointsMaterial({
            color: 0xaaaaaa,
            size: 0.1,
            transparent: true,
            opacity: 0.4,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
            vertexColors: false
        });
        
        this.rainMesh = new THREE.Points(this.rainGeometry, this.rainMaterial);
        this.rainMesh.visible = false;
        this.scene.add(this.rainMesh);
        
        // Rain splash particles (ground impact)
        this.rainSplashGeometry = new THREE.BufferGeometry();
        const splashCount = 500;
        const splashPositions = new Float32Array(splashCount * 3);
        const splashVelocities = new Float32Array(splashCount * 3);
        const splashLifetimes = new Float32Array(splashCount);
        
        for (let i = 0; i < splashCount; i++) {
            splashLifetimes[i] = 0; // Inactive
        }
        
        this.rainSplashGeometry.setAttribute('position', new THREE.BufferAttribute(splashPositions, 3));
        this.rainSplashGeometry.setAttribute('velocity', new THREE.BufferAttribute(splashVelocities, 3));
        this.rainSplashGeometry.setAttribute('lifetime', new THREE.BufferAttribute(splashLifetimes, 1));
        
        this.rainSplashMaterial = new THREE.PointsMaterial({
            color: 0x88aacc,
            size: 0.08,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true
        });
        
        this.rainSplashMesh = new THREE.Points(this.rainSplashGeometry, this.rainSplashMaterial);
        this.scene.add(this.rainSplashMesh);
    }
    
    _initSpray() {
        // Tire spray particles
        this.sprayGeometry = new THREE.BufferGeometry();
        const sprayCount = this.maxSprayParticles;
        const positions = new Float32Array(sprayCount * 3);
        const velocities = new Float32Array(sprayCount * 3);
        const lifetimes = new Float32Array(sprayCount);
        const sizes = new Float32Array(sprayCount);
        const colors = new Float32Array(sprayCount * 3);
        
        for (let i = 0; i < sprayCount; i++) {
            lifetimes[i] = 0;
        }
        
        this.sprayGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.sprayGeometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));
        this.sprayGeometry.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));
        this.sprayGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
        this.sprayGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        this.sprayMaterial = new THREE.PointsMaterial({
            size: 0.1,
            transparent: true,
            opacity: 0.5,
            blending: THREE.AdditiveBlending,
            sizeAttenuation: true,
            vertexColors: true
        });
        
        this.sprayMesh = new THREE.Points(this.sprayGeometry, this.sprayMaterial);
        this.scene.add(this.sprayMesh);
    }
    
    _initWetReflection() {
        const wetGeo = new THREE.PlaneGeometry(4000, 4000, 128, 128);
        wetGeo.rotateX(-Math.PI / 2);
        
        this.wetReflectionMaterial = new THREE.MeshStandardMaterial({
            color: 0x22222a,
            roughness: 0.05,
            metalness: 0.9,
            transparent: true,
            opacity: 0.0,
            envMapIntensity: 2.0,
            side: THREE.DoubleSide
        });
        
        this.wetReflectionMesh = new THREE.Mesh(wetGeo, this.wetReflectionMaterial);
        this.wetReflectionMesh.position.y = 0.01;
        this.wetReflectionMesh.receiveShadow = true;
        this.wetReflectionMesh.visible = false;
        this.scene.add(this.wetReflectionMesh);
    }
    
    _initSky() {
        // Sky sphere with procedural clouds
        const skyGeo = new THREE.SphereGeometry(5000, 64, 32);
        skyGeo.scale(-1, 1, 1); // Invert for inside view
        
        const skyMat = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(0x0077ff) },
                bottomColor: { value: new THREE.Color(0xffffff) },
                sunPosition: { value: new THREE.Vector3(0, 1, 0) },
                time: { value: 0 },
                rainIntensity: { value: 0 }
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                varying vec2 vUv;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldPosition = worldPosition.xyz;
                    vUv = uv;
                    gl_Position = projectionMatrix * viewMatrix * worldPosition;
                }
            `,
            fragmentShader: `
                uniform vec3 topColor;
                uniform vec3 bottomColor;
                uniform vec3 sunPosition;
                uniform float time;
                uniform float rainIntensity;
                
                varying vec3 vWorldPosition;
                varying vec2 vUv;
                
                float noise(vec2 p) {
                    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
                }
                
                float fbm(vec2 p) {
                    float value = 0.0;
                    float amplitude = 0.5;
                    for (int i = 0; i < 5; i++) {
                        value += amplitude * noise(p);
                        p *= 2.0;
                        amplitude *= 0.5;
                    }
                    return value;
                }
                
                void main() {
                    vec3 ray = normalize(vWorldPosition);
                    float sunDot = max(dot(ray, normalize(sunPosition)), 0.0);
                    
                    // Cloud noise
                    float clouds = fbm(vUv * 10.0 + time * 0.01) * (1.0 - rainIntensity);
                    clouds = smoothstep(0.4, 0.7, clouds);
                    
                    // Sky gradient
                    vec3 skyColor = mix(bottomColor, topColor, max(ray.y, 0.0));
                    
                    // Sun glow
                    float sunGlow = pow(sunDot, 100.0) * (1.0 - rainIntensity * 0.8);
                    skyColor += vec3(1.0, 0.8, 0.5) * sunGlow * 2.0;
                    
                    // Clouds
                    skyColor = mix(skyColor, vec3(0.7, 0.7, 0.75), clouds * (1.0 - rainIntensity));
                    skyColor = mix(skyColor, vec3(0.3, 0.3, 0.4), clouds * rainIntensity);
                    
                    // Horizon fade
                    float horizon = smoothstep(-0.1, 0.1, ray.y);
                    skyColor = mix(skyColor, bottomColor, horizon);
                    
                    gl_FragColor = vec4(skyColor, 1.0);
                }
            `,
            side: THREE.BackSide
        });
        
        this.skySphere = new THREE.Mesh(skyGeo, skyMat);
        this.scene.add(this.skySphere);
    }
    
    update(delta, camera, vehicle = null) {
        // Update day/night cycle
        if (this.cycleSpeed > 0) {
            this.timeCycle = (this.timeCycle + delta * this.cycleSpeed) % 1;
            this.updateLighting();
        }
        
        // Update weather transitions
        this._updateWeatherTransition(delta);
        
        // Update rain
        this._updateRain(delta, camera, vehicle);
        
        // Update rain splashes
        this._updateRainSplashes(delta, camera);
        
        // Update tire spray
        this._updateTireSpray(delta, vehicle);
        
        // Update puddles
        if (this.puddleSystem) {
            this.puddleSystem.update(delta, vehicle);
        }
        
        // Update aquaplaning
        if (this.options.aquaplaningEnabled && vehicle) {
            this._updateAquaplaning(delta, vehicle);
        }
        
        // Update wet surface reflection
        this._updateWetReflection();
        
        // Update sky
        this._updateSky();
    }
    
    _updateWeatherTransition(delta) {
        if (this.weatherTransition > 0) {
            this.weatherTransition -= delta * 0.2;
            if (this.weatherTransition <= 0) {
                this.weatherState = this.targetWeather;
                this.weatherTransition = 0;
            }
        }
    }
    
    _updateRain(delta, camera, vehicle) {
        if (!this.rainMesh) return;
        
        const intensity = this.options.rainIntensity;
        const isRaining = intensity > 0.05;
        
        this.rainMesh.visible = isRaining;
        
        if (isRaining) {
            // Position rain around camera
            this.rainMesh.position.copy(camera.position);
            this.rainMesh.position.y += 30;
            
            const positions = this.rainGeometry.attributes.position.array;
            const velocities = this.rainGeometry.attributes.velocity.array;
            const rainCount = this.maxRainDrops;
            
            // Wind from vehicle motion
            let windX = 0, windZ = 0;
            if (vehicle && vehicle.quaternion) {
                const speed = vehicle.getSpeedKmh?.() || 0;
                const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(vehicle.quaternion);
                windX = -forward.x * speed * 0.02;
                windZ = -forward.z * speed * 0.02;
            }
            
            for (let i = 0; i < rainCount; i++) {
                positions[i * 3] += (velocities[i * 3] + windX) * delta;
                positions[i * 3 + 1] += velocities[i * 3 + 1] * delta;
                positions[i * 3 + 2] += (velocities[i * 3 + 2] + windZ) * delta;
                
                // Respawn when hitting ground
                if (positions[i * 3 + 1] < 0.5) {
                    positions[i * 3] = camera.position.x + (Math.random() - 0.5) * 250;
                    positions[i * 3 + 1] = 60 + Math.random() * 20;
                    positions[i * 3 + 2] = camera.position.z + (Math.random() - 0.5) * 250;
                    
                    // Create splash
                    this._createRainSplash(
                        positions[i * 3],
                        0.1,
                        positions[i * 3 + 2]
                    );
                }
            }
            
            this.rainGeometry.attributes.position.needsUpdate = true;
            this.rainMaterial.opacity = 0.5 * intensity;
            this.rainMaterial.size = 0.08 + intensity * 0.1;
        }
    }
    
    _createRainSplash(x, y, z) {
        const positions = this.rainSplashGeometry.attributes.position.array;
        const velocities = this.rainSplashGeometry.attributes.velocity.array;
        const lifetimes = this.rainSplashGeometry.attributes.lifetime.array;
        const splashCount = 500;
        
        // Find inactive splash particle
        for (let i = 0; i < splashCount; i++) {
            if (lifetimes[i] <= 0) {
                positions[i * 3] = x + (Math.random() - 0.5) * 0.3;
                positions[i * 3 + 1] = y + 0.05;
                positions[i * 3 + 2] = z + (Math.random() - 0.5) * 0.3;
                
                velocities[i * 3] = (Math.random() - 0.5) * 3;
                velocities[i * 3 + 1] = Math.random() * 2 + 1;
                velocities[i * 3 + 2] = (Math.random() - 0.5) * 3;
                
                lifetimes[i] = 0.3 + Math.random() * 0.2;
                break;
            }
        }
        
        this.rainSplashGeometry.attributes.position.needsUpdate = true;
        this.rainSplashGeometry.attributes.velocity.needsUpdate = true;
        this.rainSplashGeometry.attributes.lifetime.needsUpdate = true;
    }
    
    _updateRainSplashes(delta, camera) {
        if (!this.rainSplashMesh) return;
        
        const positions = this.rainSplashGeometry.attributes.position.array;
        const velocities = this.rainSplashGeometry.attributes.velocity.array;
        const lifetimes = this.rainSplashGeometry.attributes.lifetime.array;
        const splashCount = 500;
        
        for (let i = 0; i < splashCount; i++) {
            if (lifetimes[i] > 0) {
                positions[i * 3] += velocities[i * 3] * delta;
                positions[i * 3 + 1] += velocities[i * 3 + 1] * delta;
                positions[i * 3 + 2] += velocities[i * 3 + 2] * delta;
                
                velocities[i * 3 + 1] -= 9.81 * delta; // Gravity
                velocities[i * 3] *= 0.98;
                velocities[i * 3 + 2] *= 0.98;
                
                lifetimes[i] -= delta;
                
                if (lifetimes[i] <= 0) {
                    positions[i * 3 + 1] = -10; // Hide
                }
            }
        }
        
        this.rainSplashGeometry.attributes.position.needsUpdate = true;
        this.rainSplashGeometry.attributes.velocity.needsUpdate = true;
        this.rainSplashGeometry.attributes.lifetime.needsUpdate = true;
    }
    
    _updateTireSpray(delta, vehicle) {
        if (!this.sprayMesh || !vehicle || !vehicle.wheels) return;
        
        if (!this.options.sprayEnabled) return;
        
        const positions = this.sprayGeometry.attributes.position.array;
        const velocities = this.sprayGeometry.attributes.velocity.array;
        const lifetimes = this.sprayGeometry.attributes.lifetime.array;
        const sizes = this.sprayGeometry.attributes.size.array;
        const colors = this.sprayGeometry.attributes.color.array;
        const sprayCount = this.maxSprayParticles;
        
        // Find inactive particles
        let nextInactive = 0;
        
        // Rear wheels generate spray when wet
        const rearWheels = ['rl', 'rr'];
        const wetness = this.options.wetness;
        
        if (wetness < 0.2) return; // No spray on dry track
        
        rearWheels.forEach(key => {
            const wheel = vehicle.wheels[key];
            if (!wheel || !wheel.contact) return;
            
            const speed = vehicle.getSpeedKmh?.() || 0;
            if (speed < 30) return; // Minimum speed for spray
            
            // Check required vehicle properties exist
            if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) return;
            
            // Wheel position
            const wheelPos = vehicle.wheelPositions[key].clone()
                .applyQuaternion(vehicle.quaternion)
                .add(vehicle.position);
            
            // Spray amount based on speed, wetness, and slip
            const slip = Math.max(Math.abs(wheel.slipRatio), Math.abs(wheel.slipAngle));
            const sprayAmount = wetness * (speed / 200) * (1 + slip);
            const particleCount = Math.min(5, Math.floor(sprayAmount * 2));
            
            for (let i = 0; i < particleCount; i++) {
                // Find next inactive
                while (nextInactive < sprayCount && lifetimes[nextInactive] > 0) {
                    nextInactive++;
                }
                if (nextInactive >= sprayCount) nextInactive = 0;
                
                const idx = nextInactive;
                
                // Position slightly behind and below wheel
                positions[idx * 3] = wheelPos.x + (Math.random() - 0.5) * 0.3;
                positions[idx * 3 + 1] = wheelPos.y - 0.2 + Math.random() * 0.1;
                positions[idx * 3 + 2] = wheelPos.z + (Math.random() - 0.5) * 0.2;
                
                // Velocity: backward and upward
                const backward = new THREE.Vector3(0, 0, -1).applyQuaternion(vehicle.quaternion);
                const vel = backward.clone().multiplyScalar(speed * 0.03 + Math.random() * 2);
                vel.y = Math.random() * 3 + 1;
                vel.add(new THREE.Vector3(
                    (Math.random() - 0.5) * 2,
                    0,
                    (Math.random() - 0.5) * 2
                ));
                
                velocities[idx * 3] = vel.x;
                velocities[idx * 3 + 1] = vel.y;
                velocities[idx * 3 + 2] = vel.z;
                
                // Lifetime
                lifetimes[idx] = 0.5 + Math.random() * 1.0;
                
                // Size
                sizes[idx] = 0.05 + Math.random() * 0.15;
                
                // Color (bluish white)
                colors[idx * 3] = 0.7 + Math.random() * 0.3;
                colors[idx * 3 + 1] = 0.8 + Math.random() * 0.2;
                colors[idx * 3 + 2] = 1.0;
            }
        });
        
        // Update existing spray particles
        for (let i = 0; i < sprayCount; i++) {
            if (lifetimes[i] > 0) {
                positions[i * 3] += velocities[i * 3] * delta;
                positions[i * 3 + 1] += velocities[i * 3 + 1] * delta;
                positions[i * 3 + 2] += velocities[i * 3 + 2] * delta;
                
                velocities[i * 3 + 1] -= 9.81 * delta * 0.5; // Reduced gravity for spray
                velocities[i * 3] *= 0.95;
                velocities[i * 3 + 1] *= 0.98;
                velocities[i * 3 + 2] *= 0.95;
                
                lifetimes[i] -= delta;
                
                // Fade out
                const lifeRatio = lifetimes[i] / (0.5 + 1.0);
                colors[i * 3] *= 0.99;
                colors[i * 3 + 1] *= 0.99;
                colors[i * 3 + 2] *= 0.99;
                
                if (lifetimes[i] <= 0) {
                    positions[i * 3 + 1] = -10;
                }
            }
        }
        
        this.sprayGeometry.attributes.position.needsUpdate = true;
        this.sprayGeometry.attributes.velocity.needsUpdate = true;
        this.sprayGeometry.attributes.lifetime.needsUpdate = true;
        this.sprayGeometry.attributes.size.needsUpdate = true;
        this.sprayGeometry.attributes.color.needsUpdate = true;
    }
    
    _updateAquaplaning(delta, vehicle) {
        if (!vehicle.wheels) return;
        
        const wetness = this.options.wetness;
        const waterDepth = this.globalWaterDepth; // mm
        
        // Calculate aquaplaning risk per wheel
        Object.keys(vehicle.wheels).forEach(key => {
            const wheel = vehicle.wheels[key];
            if (!wheel || !wheel.contact) return;
            
            const speed = vehicle.getSpeedKmh?.() || 0;
            const tirePressure = vehicle.tirePressure ?? vehicle.frontTirePressure ?? vehicle.rearTirePressure ?? 2.2; // bar
            const treadDepth = vehicle.tireTreadDepth ?? 8; // mm
            
            // Aquaplaning speed formula (simplified NASA formula)
            // V_aquaplane = 9 * sqrt(tire_pressure_psi) * (1 - water_depth / tread_depth)
            const pressurePsi = tirePressure * 14.5;
            const aquaplaneSpeed = 9 * Math.sqrt(pressurePsi) * Math.max(0, 1 - waterDepth / treadDepth);
            
            const aquaplaneRatio = speed / aquaplaneSpeed;
            
            if (aquaplaneRatio > 0.8 && wetness > 0.3) {
                // Wheel is aquaplaning
                wheel.aquaplaning = true;
                wheel.aquaplaneRatio = Math.min(1, aquaplaneRatio);
                
                // Reduce friction dramatically
                wheel.gripMultiplier = Math.max(0.1, 1 - (aquaplaneRatio - 0.8) * 4);
            } else {
                wheel.aquaplaning = false;
                wheel.aquaplaneRatio = 0;
                wheel.gripMultiplier = 1.0;
            }
        });
        
        // Update global water depth based on rain intensity
        const targetDepth = this.options.rainIntensity * 5; // mm
        this.globalWaterDepth += (targetDepth - this.globalWaterDepth) * delta * 0.5;
    }
    
    _updateWetReflection() {
        if (this.wetReflectionMesh) {
            const wetness = this.options.wetness;
            const targetOpacity = THREE.MathUtils.clamp(wetness * 0.9, 0, 0.9);
            
            this.wetReflectionMesh.visible = wetness > 0.05;
            if (wetness > 0.05) {
                // Smooth transition
                this.wetReflectionMaterial.opacity += (targetOpacity - this.wetReflectionMaterial.opacity) * 0.05;
                this.wetReflectionMaterial.needsUpdate = true;
            }
        }
    }
    
    _updateSky() {
        if (this.skySphere && this.skySphere.material.uniforms) {
            this.skySphere.material.uniforms.time.value = this.clock?.getElapsedTime?.() || performance.now() * 0.001;
            this.skySphere.material.uniforms.rainIntensity.value = this.options.rainIntensity;
            this.skySphere.material.uniforms.sunPosition.value.copy(this.sunLight?.position || new THREE.Vector3(0, 1, 0)).normalize();
        }
    }
    
    updateLighting() {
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
        
        const skyColor = this.lerpColor(from.skyColor, to.skyColor, lerp);
        const fogColor = this.lerpColor(from.fogColor, to.fogColor, lerp);
        const sunColor = this.lerpColor(from.sunColor, to.sunColor, lerp);
        const sunIntensity = from.sunIntensity + (to.sunIntensity - from.sunIntensity) * lerp;
        const ambientIntensity = from.ambientIntensity + (to.ambientIntensity - from.ambientIntensity) * lerp;
        
        // Apply rain darkening
        const rainFactor = this.options.rainIntensity;
        const finalSkyColor = this.lerpColor(skyColor, 0x1a1a2e, rainFactor * 0.5);
        const finalFogColor = this.lerpColor(fogColor, 0x1a1a2e, rainFactor * 0.6);
        const finalSunIntensity = sunIntensity * (1 - rainFactor * 0.7);
        
        this.scene.background.setHex(finalSkyColor);
        this.scene.fog.color.setHex(finalFogColor);
        
        if (this.sunLight) {
            this.sunLight.color.setHex(sunColor);
            this.sunLight.intensity = finalSunIntensity;
            
            // Elliptical arc with seasonal tilt
            const tYear = this.timeCycle * 4; // full year cycle mapped to day/night phases
            const seasonalTilt = Math.sin(tYear * 0.5) * 0.3; // slow tilt oscillation
            const ellipseX = 200 * (0.7 + 0.3 * Math.sin(tYear * 0.2)); // slowly varying X axis
            const ellipseY = 100 + 50 * Math.sin(tYear * 0.5); // slowly varying Y axis
            const angle = tYear - Math.PI / 2;
            this.sunLight.position.set(
                Math.cos(angle) * ellipseX,
                Math.sin(angle) * ellipseY * (0.5 + seasonalTilt) + 100,
                Math.sin(angle) * ellipseX * 0.3
            );
        }
        
        if (this.ambientLight) {
            this.ambientLight.intensity = ambientIntensity * (1 - rainFactor * 0.3);
        }
        
        return { skyColor: finalSkyColor, fogColor: finalFogColor, sunColor, sunIntensity: finalSunIntensity, ambientIntensity, timeOfDay: this.getTimeOfDay() };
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
    
    setClock(clock) {
        this.clock = clock;
    }
    
    getWetness() {
        return this.options.wetness;
    }
    
    setRain(intensity) {
        this.options.rainIntensity = THREE.MathUtils.clamp(intensity, 0, 1);
        this.options.wetness = this.options.rainIntensity;
        this.globalWaterDepth = intensity * 5;
        
        if (intensity > 0.5) {
            this.targetWeather = 'rain';
            this.weatherTransition = 1.0;
        } else if (intensity < 0.1) {
            this.targetWeather = 'clear';
            this.weatherTransition = 1.0;
        }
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
        const wetPenalty = this.options.wetness * 0.5;
        return Math.max(0.1, base - wetPenalty);
    }
    
    setEnvironmentMap(envMap) {
        if (this.wetReflectionMaterial) {
            this.wetReflectionMaterial.envMap = envMap;
            this.wetReflectionMaterial.needsUpdate = true;
        }
    }
    
    // Trigger weather change
    setWeather(weather) {
        this.targetWeather = weather;
        this.weatherTransition = 1.0;
        
        switch (weather) {
            case 'clear':
                this.setRain(0);
                break;
            case 'cloudy':
                this.setRain(0.1);
                break;
            case 'rain':
                this.setRain(0.7);
                break;
            case 'storm':
                this.setRain(1.0);
                break;
        }
    }
    
    dispose() {
        if (this.rainMesh) {
            this.scene.remove(this.rainMesh);
            this.rainGeometry.dispose();
            this.rainMaterial.dispose();
        }
        if (this.rainSplashMesh) {
            this.scene.remove(this.rainSplashMesh);
            this.rainSplashGeometry.dispose();
            this.rainSplashMaterial.dispose();
        }
        if (this.sprayMesh) {
            this.scene.remove(this.sprayMesh);
            this.sprayGeometry.dispose();
            this.sprayMaterial.dispose();
        }
        if (this.wetReflectionMesh) {
            this.scene.remove(this.wetReflectionMesh);
            this.wetReflectionMaterial.dispose();
        }
        if (this.skySphere) {
            this.scene.remove(this.skySphere);
            this.skySphere.geometry.dispose();
            this.skySphere.material.dispose();
        }
        if (this.puddleSystem) {
            this.puddleSystem.dispose();
        }
    }
}

export default EnhancedWeatherSystem;