// Force Feedback System for Steering Wheel Support
// Uses Gamepad API with Haptic Actuators (WebHID for advanced wheels)
import * as THREE from 'three';

export class ForceFeedbackSystem {
    constructor(options = {}) {
        this.options = {
            enabled: true,
            autoDetect: true,
            // Force feedback parameters
            maxTorque: 5.0, // Nm - maximum torque output
            damping: 0.3, // Damping coefficient
            friction: 0.15, // Static friction
            inertia: 0.05, // Wheel inertia
            // Effect gains
            alignGain: 1.0, // Self-aligning torque gain
            slipGain: 0.8, // Slip/grip loss vibration
            curbGain: 1.2, // Curb/rumble strip effect
            collisionGain: 1.5, // Collision impact
            absGain: 0.5, // ABS vibration
            engineGain: 0.3, // Engine vibration
            roadGain: 0.4, // Road texture vibration
            // Frequency ranges
            lowFreqRange: [20, 80], // Hz - for engine, road
            highFreqRange: [80, 300], // Hz - for slip, ABS, collisions
            // Smoothing
            smoothing: 0.15,
            deadzone: 0.02,
            // Device
            preferredDevice: null, // 'logitech', 'thrustmaster', 'fanatec', 'auto'
            // Advanced road feel
            roadDetailGain: 0.5, // Additional gain for road texture detail
            curbDetailGain: 0.3, // Additional gain for curb detail
            // FFB saturation - prevents clipping at high forces
            ffbSaturation: 1.0, // Maximum force feedback magnitude
            ...options,
        };

        this.gamepad = null;
        this.hapticActuators = [];
        this.isConnected = false;
        this.deviceInfo = null;

        // Current effect state
        this.state = {
            alignTorque: 0,
            slipVibration: 0,
            slipFrequency: 0,
            curbVibration: 0,
            curbFrequency: 0,
            collisionVibration: 0,
            collisionTime: 0,
            absVibration: 0,
            absFrequency: 0,
            engineVibration: 0,
            engineFrequency: 0,
            roadVibration: 0,
            roadFrequency: 0,
            springForce: 0,
            damperForce: 0,
            frictionForce: 0,
            inertiaForce: 0,
        };

        // Smoothed output
        this.outputTorque = 0;
        this.outputVibration = 0;
        this.outputFrequency = 0;

        // Vehicle reference
        this.vehicle = null;
        this.physicsWorld = null;

        // Effect timers
        this.effectTimers = {
            collision: 0,
            curb: 0,
            abs: 0,
        };

        // Road texture simulation
        this.roadTexturePhase = 0;
        this.roadTextureSeed = Math.random() * 1000;

        // Callbacks
        this.onDeviceConnect = null;
        this.onDeviceDisconnect = null;
        this.onEffectUpdate = null;
    }

    async init(vehicle, physicsWorld) {
        this.vehicle = vehicle;
        this.physicsWorld = physicsWorld;

        if (this.options.autoDetect) {
            await this.detectDevices();
        }

        // Listen for gamepad events
        window.addEventListener('gamepadconnected', e => this.onGamepadConnected(e));
        window.addEventListener('gamepaddisconnected', e => this.onGamepadDisconnected(e));

        // Check for already connected gamepads
        const gamepads = navigator.getGamepads();
        for (const gp of gamepads) {
            if (gp && this.isSteeringWheel(gp)) {
                this.onGamepadConnected({ gamepad: gp });
                break;
            }
        }
    }

    isSteeringWheel(gamepad) {
        const id = gamepad.id.toLowerCase();
        const wheelKeywords = [
            'g29',
            'g920',
            'g923',
            'g27',
            'g25',
            't300',
            't500',
            'tx',
            'tgt',
            'ts-xw',
            'ts-pc',
            'csl',
            'dd1',
            'dd2',
            'podium',
            'racing wheel',
            'steering wheel',
            'driving force',
            'force feedback',
        ];
        return wheelKeywords.some(kw => id.includes(kw));
    }

    async detectDevices() {
        // Request HID access for advanced wheels (Fanatec, etc.)
        if ('hid' in navigator) {
            try {
                const devices = await navigator.hid.getDevices();
                for (const device of devices) {
                    if (this.isHIDWheel(device)) {
                        await this.connectHIDDevice(device);
                    }
                }
                navigator.hid.addEventListener('connect', e => {
                    if (this.isHIDWheel(e.device)) {
                        this.connectHIDDevice(e.device);
                    }
                });
            } catch (e) {
                console.warn('HID access not available:', e.message);
            }
        }
    }

    isHIDWheel(device) {
        // Known steering wheel vendor/product IDs
        const wheelDevices = [
            { vendorId: 0x046d, productId: 0xc262 }, // Logitech G29/G920
            { vendorId: 0x046d, productId: 0xc29b }, // Logitech G923
            { vendorId: 0x044f, productId: 0xb67f }, // Thrustmaster T300
            { vendorId: 0x044f, productId: 0xb68e }, // Thrustmaster T500
            { vendorId: 0x0eb7, productId: 0x0014 }, // Fanatec CSL DD
            { vendorId: 0x0eb7, productId: 0x0015 }, // Fanatec DD1/DD2
        ];
        return wheelDevices.some(
            w => w.vendorId === device.vendorId && w.productId === device.productId
        );
    }

    async connectHIDDevice(device) {
        try {
            await device.open();
            this.deviceInfo = {
                type: 'hid',
                device: device,
                name: device.productName,
                vendorId: device.vendorId,
                productId: device.productId,
            };
            this.isConnected = true;
            if (this.onDeviceConnect) {
                this.onDeviceConnect(this.deviceInfo);
            }
            console.warn('Connected to HID wheel:', device.productName);
        } catch (e) {
            console.error('Failed to connect HID device:', e);
        }
    }

    onGamepadConnected(e) {
        const gp = e.gamepad;
        if (!this.isSteeringWheel(gp)) {
            return;
        }

        this.gamepad = gp;
        this.hapticActuators = gp.hapticActuators || [];
        this.deviceInfo = {
            type: 'gamepad',
            gamepad: gp,
            name: gp.id,
            index: gp.index,
            axes: gp.axes.length,
            buttons: gp.buttons.length,
            hapticActuators: this.hapticActuators.length,
        };
        this.isConnected = true;

        // Configure for wheel
        this.configureGamepad(gp);

        if (this.onDeviceConnect) {
            this.onDeviceConnect(this.deviceInfo);
        }
        console.warn(
            'Steering wheel connected:',
            gp.id,
            `(${this.hapticActuators.length} haptic actuators)`
        );
    }

    configureGamepad(gamepad) {
        // Set up haptic actuators if available
        if (gamepad.hapticActuators) {
            gamepad.hapticActuators.forEach((_actuator, _i) => {
                // Actuator 0 typically = steering force feedback
                // Actuator 1+ = additional effects (rumble, etc.)
            });
        }
    }

    onGamepadDisconnected(e) {
        if (this.gamepad && e.gamepad.index === this.gamepad.index) {
            this.gamepad = null;
            this.hapticActuators = [];
            this.isConnected = false;
            if (this.onDeviceDisconnect) {
                this.onDeviceDisconnect(this.deviceInfo);
            }
            this.deviceInfo = null;
            console.warn('Steering wheel disconnected');
        }
    }

    update(delta) {
        if (!this.options.enabled || !this.isConnected) {
            return;
        }

        // Update gamepad state
        if (this.gamepad) {
            const gp = navigator.getGamepads()[this.gamepad.index];
            if (gp) {
                this.gamepad = gp;
            }
        }

        // Calculate all force feedback effects
        this.calculateEffects(delta);

        // Smooth and combine effects
        this.combineEffects(delta);

        // Output to device
        this.outputToDevice(delta);

        // Update effect timers
        this.updateTimers(delta);
    }

    calculateEffects(delta) {
        if (!this.vehicle) {
            return;
        }

        const v = this.vehicle;
        const speed = v.velocity.length();
        const speedKmh = speed * 3.6;

        // 1. Self-Aligning Torque (from tire slip angles)
        this.calculateAlignTorque(v, speedKmh);

        // 2. Slip/Grip Loss Vibration
        this.calculateSlipVibration(v, speedKmh);

        // 3. Curb/Rumble Strip Effect
        this.calculateCurbEffect(v, speedKmh);

        // 4. Collision Impact
        // Handled via triggerCollisionEffect()

        // 5. ABS Vibration
        this.calculateABSEffect(v);

        // 6. Engine Vibration
        this.calculateEngineVibration(v, speedKmh);

        // 7. Road Texture Vibration
        this.calculateRoadTexture(v, speedKmh, delta);

        // 8. Spring/Damper/Friction/Inertia (mechanical feel)
        this.calculateMechanicalFeel(v, speedKmh);

        // 9. DRIFT-SPECIFIC EFFECTS
        this.calculateDriftEffects(v, speedKmh);

        // 10. Weight Transfer Feedback
        this.calculateWeightTransferFeedback(v, speedKmh, delta);
    }

    calculateAlignTorque(vehicle, speedKmh) {
        // Self-aligning torque from Pacejka model
        let totalAlignTorque = 0;

        ['fl', 'fr'].forEach(key => {
            const wheel = vehicle.wheels[key];
            if (wheel.contact && wheel.load > 100) {
                // Align torque ~ slipAngle * load * pneumatic trail
                const alignTorque = wheel.slipAngle * wheel.load * 0.0008; // Nm per deg per N
                totalAlignTorque += alignTorque * (key === 'fl' ? -1 : 1); // Opposite sides
            }
        });

        // Speed scaling - more torque at speed
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 100, 0.2, 1.5);

        // Steering angle factor - peaks around 10-15 degrees
        const steerFactor = Math.sin(Math.abs(vehicle.steeringAngle) * 3) * 1.5;

        this.state.alignTorque =
            totalAlignTorque * speedFactor * steerFactor * this.options.alignGain;

        // Clamp to max torque
        this.state.alignTorque = THREE.MathUtils.clamp(
            this.state.alignTorque,
            -this.options.maxTorque,
            this.options.maxTorque
        );
    }

    calculateSlipVibration(vehicle, speedKmh) {
        // Vibration when tires lose grip (high slip angle/ratio)
        let maxSlipAngle = 0;
        let maxSlipRatio = 0;

        ['fl', 'fr', 'rl', 'rr'].forEach(key => {
            const wheel = vehicle.wheels[key];
            if (wheel.contact) {
                maxSlipAngle = Math.max(maxSlipAngle, Math.abs(wheel.slipAngle));
                maxSlipRatio = Math.max(maxSlipRatio, Math.abs(wheel.slipRatio));
            }
        });

        // Combined slip indicator
        const slipLevel = Math.max(
            THREE.MathUtils.clamp((maxSlipAngle - 0.15) / 0.3, 0, 1), // > ~8.5 deg
            THREE.MathUtils.clamp((maxSlipRatio - 0.1) / 0.3, 0, 1) // > 10% slip
        );

        if (slipLevel > 0.1 && speedKmh > 20) {
            this.state.slipVibration = slipLevel * this.options.slipGain;
            // Frequency increases with slip severity
            this.state.slipFrequency = 100 + slipLevel * 200; // 100-300 Hz
        } else {
            this.state.slipVibration = 0;
        }
    }

    calculateCurbEffect(vehicle, speedKmh) {
        if (!this.physicsWorld || !this.physicsWorld.trackSurfaceManager) {
            this.state.curbVibration = 0;
            return;
        }

        // Check if any wheel is on a rumble strip/kerb
        let onCurb = false;
        let curbIntensity = 0;

        ['fl', 'fr', 'rl', 'rr'].forEach(key => {
            const wheel = vehicle.wheels[key];
            if (wheel.contact) {
                if (!vehicle.wheelPositions?.[key] || !vehicle.quaternion || !vehicle.position) {
                    return;
                }

                const wheelPos = vehicle.wheelPositions[key]
                    .clone()
                    .applyQuaternion(vehicle.quaternion)
                    .add(vehicle.position);
                const surface = this.physicsWorld.getSurfaceProperties(wheelPos.x, wheelPos.z);
                if (surface.type === 'rumble_strip' || surface.type === 'kerb') {
                    onCurb = true;
                    curbIntensity = Math.max(curbIntensity, surface.roughness || 0.5);
                }
            }
        });

        if (onCurb && speedKmh > 10) {
            this.state.curbVibration = curbIntensity * this.options.curbGain;
            this.state.curbFrequency = 60 + curbIntensity * 100; // 60-160 Hz
            this.effectTimers.curb = 0.1; // Sustain briefly
        } else if (this.effectTimers.curb <= 0) {
            this.state.curbVibration = 0;
        }
    }

    calculateABSEffect(vehicle) {
        // Vibration when ABS activates (high brake pressure + wheel lockup)
        let absActive = false;
        let absIntensity = 0;

        ['fl', 'fr', 'rl', 'rr'].forEach(key => {
            const wheel = vehicle.wheels[key];
            if (wheel.contact && vehicle.brake > 0.3) {
                // Check for lockup (high slip ratio while braking)
                if (Math.abs(wheel.slipRatio) > 0.3 && wheel.spin < 10) {
                    absActive = true;
                    absIntensity = Math.max(absIntensity, Math.abs(wheel.slipRatio) - 0.3);
                }
            }
        });

        if (absActive) {
            this.state.absVibration = Math.min(absIntensity * this.options.absGain, 1.0);
            this.state.absFrequency = 15 + absIntensity * 20; // 15-35 Hz (ABS pulse)
            this.effectTimers.abs = 0.05;
        } else if (this.effectTimers.abs <= 0) {
            this.state.absVibration = 0;
        }
    }

    calculateEngineVibration(vehicle, _speedKmh) {
        // Engine vibration based on RPM and load
        const rpm = vehicle.engineRPM || 800;
        const throttle = vehicle.throttle || 0;
        const redline = vehicle.redline || 7000;

        const rpmNorm = rpm / redline;
        const loadFactor = throttle * (0.5 + rpmNorm * 0.5);

        if (loadFactor > 0.1) {
            this.state.engineVibration = loadFactor * this.options.engineGain;
            // Engine firing frequency (4-stroke: RPM/2 per rev for 4-cyl, adjust for cylinders)
            const cylinders = vehicle.specs?.cylinders || 4;
            this.state.engineFrequency = (rpm / 60) * (cylinders / 2) * 0.5; // Hz
        } else {
            this.state.engineVibration = 0;
        }
    }

    calculateRoadTexture(vehicle, speedKmh, delta) {
        // Procedural road texture vibration
        if (speedKmh < 5) {
            this.state.roadVibration = 0;
            return;
        }

        // Advance phase based on distance traveled
        const distance = (speedKmh / 3.6) * delta;
        this.roadTexturePhase += distance * 0.5;

        // Multi-octave noise for road texture
        const noise1 = this.simplexNoise(this.roadTexturePhase * 0.5 + this.roadTextureSeed);
        const noise2 =
            this.simplexNoise(this.roadTexturePhase * 2 + this.roadTextureSeed * 2) * 0.5;
        const noise3 =
            this.simplexNoise(this.roadTexturePhase * 8 + this.roadTextureSeed * 3) * 0.25;

        const roadTexture = (noise1 + noise2 + noise3) / 1.75;

        // Surface-dependent intensity
        let surfaceRoughness = 0.3; // Default asphalt
        if (this.physicsWorld && this.physicsWorld.trackSurfaceManager) {
            if (!vehicle.wheelPositions?.fl || !vehicle.quaternion || !vehicle.position) {
                surfaceRoughness = 0.3;
            } else {
                const wheelPos = vehicle.wheelPositions.fl
                    .clone()
                    .applyQuaternion(vehicle.quaternion)
                    .add(vehicle.position);
                const surface = this.physicsWorld.getSurfaceProperties(wheelPos.x, wheelPos.z);
                surfaceRoughness = surface.roughness || 0.3;
            }
        }

        this.state.roadVibration =
            Math.abs(roadTexture) *
            surfaceRoughness *
            this.options.roadGain *
            THREE.MathUtils.clamp(speedKmh / 200, 0.1, 1);
        this.state.roadFrequency = 30 + speedKmh * 0.3; // Increases with speed
    }

    simplexNoise(x) {
        // Simple 1D noise approximation
        const i = Math.floor(x);
        const f = x - i;
        const u = f * f * (3 - 2 * f); // Smoothstep
        const a = this.pseudoRandom(i);
        const b = this.pseudoRandom(i + 1);
        return a + (b - a) * u;
    }

    pseudoRandom(seed) {
        const x = Math.sin(seed * 12.9898) * 43758.5453;
        return (x - Math.floor(x)) * 2 - 1;
    }

    calculateMechanicalFeel(vehicle, speedKmh) {
        const steerAngle = vehicle.steeringAngle || 0;
        const steerSpeed = vehicle.steeringSpeed || 0;

        // Spring force (centering)
        this.state.springForce = -steerAngle * 2.0 * this.options.alignGain;

        // Damper force (resists quick movement)
        this.state.damperForce = -steerSpeed * this.options.damping * 5;

        // Friction (static + dynamic)
        const staticFriction = this.options.friction * (speedKmh < 5 ? 1.5 : 1.0);
        this.state.frictionForce =
            -Math.sign(steerAngle) * staticFriction * (1 - Math.exp(-Math.abs(steerAngle) * 5));

        // Inertia (resists acceleration)
        this.state.inertiaForce = -vehicle.steeringAcceleration * this.options.inertia * 100;
    }

    calculateDriftEffects(vehicle, speedKmh) {
        // Drift angle vibration - increases as drift angle increases
        // Helps driver feel the rear slip angle through the wheel
        const driftAngle = Math.abs(vehicle.driftAngle || 0); // radians
        const driftDeg = THREE.MathUtils.radToDeg(driftAngle);

        if (driftDeg > 5 && speedKmh > 20) {
            // Vibration intensity based on drift angle
            const driftVibIntensity = THREE.MathUtils.clamp((driftDeg - 5) / 50, 0, 1);

            // Add to slip vibration for a combined effect
            this.state.slipVibration = Math.max(this.state.slipVibration, driftVibIntensity * 0.6);

            // Drift frequency - lower = more "slide" feel, higher = more "tire squeal"
            // At high angle, lower frequency (sliding); at low angle, higher (squeal)
            this.state.slipFrequency = THREE.MathUtils.lerp(200, 80, driftVibIntensity);

            // When counter-steering, add a subtle torque pulse to indicate catch point
            const steerAngle = vehicle.steeringAngle || 0;
            const isCounterSteering = Math.sign(steerAngle) !== Math.sign(vehicle.driftAngle || 0);
            if (isCounterSteering && driftDeg > 15) {
                // Light torque pulse when catching the slide
                const catchTorque =
                    Math.sign(steerAngle) * driftVibIntensity * 0.3 * this.options.alignGain;
                this.state.alignTorque += catchTorque;
            }
        }

        // Handbrake initiation feedback - strong torque kick
        if (vehicle._driftInitiated && vehicle.handbrake) {
            this.state.alignTorque +=
                Math.sign(vehicle.targetSteering || 0) * 1.5 * this.options.alignGain;
            this.state.slipVibration = Math.max(this.state.slipVibration, 0.8);
            this.state.slipFrequency = 60; // Low "thud" frequency
            this.effectTimers.curb = 0.3; // Sustain the effect
        }

        // Clutch kick feedback - sharp torque spike
        if (vehicle._clutchKickTriggered) {
            this.state.alignTorque +=
                Math.sign(vehicle.targetSteering || 0) * 2.0 * this.options.alignGain;
            this.state.slipVibration = Math.max(this.state.slipVibration, 1.0);
            this.state.slipFrequency = 120; // Sharp "pop" frequency
            this.effectTimers.collision = 0.15;
        }

        // Transition feedback (left-right flick) - torque reversal pulse
        if (vehicle._lastDriftAngleSign !== undefined) {
            const currentSign = Math.sign(vehicle.driftAngle || 0);
            if (currentSign !== 0 && currentSign !== vehicle._lastDriftAngleSign) {
                // Transition detected - torque reversal pulse
                this.state.alignTorque += -currentSign * 1.0 * this.options.alignGain;
                this.state.slipVibration = Math.max(this.state.slipVibration, 0.7);
                this.state.slipFrequency = 40; // Low "wobble"
                this.effectTimers.curb = 0.2;
            }
            vehicle._lastDriftAngleSign = currentSign;
        } else {
            vehicle._lastDriftAngleSign = Math.sign(vehicle.driftAngle || 0);
        }

        // === ENHANCED DRIFT FFB ===

        // Rear slip angle torque feedback - feel the rear stepping out
        // When rear slip angle > front, torque pushes wheel toward the slide
        if (vehicle.rearSlipAngle !== undefined && vehicle.frontSlipAngle !== undefined) {
            const rearSlipDeg = THREE.MathUtils.radToDeg(Math.abs(vehicle.rearSlipAngle));
            const frontSlipDeg = THREE.MathUtils.radToDeg(Math.abs(vehicle.frontSlipAngle));
            const slipDiff = rearSlipDeg - frontSlipDeg;

            if (slipDiff > 5 && speedKmh > 25) {
                // Rear is sliding more than front - torque pushes toward slide
                const torqueMagnitude =
                    THREE.MathUtils.clamp(slipDiff / 30, 0, 1) * 0.8 * this.options.alignGain;
                const torqueDirection = Math.sign(vehicle.driftAngle || 0);
                this.state.alignTorque += torqueDirection * torqueMagnitude;
            }
        }

        // Tire load sensitivity - feel when rear unloads (light steering) or loads (heavy)
        if (vehicle.wheels) {
            const rearLoad = (vehicle.wheels.rl?.load || 0) + (vehicle.wheels.rr?.load || 0);
            const frontLoad = (vehicle.wheels.fl?.load || 0) + (vehicle.wheels.fr?.load || 0);
            const totalLoad = rearLoad + frontLoad;
            if (totalLoad > 0) {
                const rearLoadRatio = rearLoad / totalLoad;
                // Normal is ~0.5, under acceleration rear loads up, under brake front loads up
                // This affects steering weight
                const loadEffect = (rearLoadRatio - 0.5) * 0.5; // -0.25 to +0.25
                this.state.alignTorque *= 1 + loadEffect * 0.3;
            }
        }

        // Surface texture through steering (micro-vibrations)
        if (speedKmh > 10) {
            this.roadTexturePhase += speedKmh * 0.001 * (1 / 60);
            const textureVib = Math.sin(this.roadTexturePhase * 50 + this.roadTextureSeed) * 0.02;
            this.state.alignTorque += textureVib * this.options.roadGain;
        }

        // Curb/rumble strip detection from wheel loads
        if (vehicle.wheels) {
            const wheels = ['fl', 'fr', 'rl', 'rr'];
            let maxLoadChange = 0;
            wheels.forEach(w => {
                const wheel = vehicle.wheels[w];
                if (wheel.lastLoad !== undefined && wheel.load !== undefined) {
                    const loadChange = Math.abs(wheel.load - wheel.lastLoad);
                    maxLoadChange = Math.max(maxLoadChange, loadChange);
                }
                wheel.lastLoad = wheel.load;
            });

            if (maxLoadChange > 2000 && speedKmh > 30) {
                // Sudden load spike = curb
                this.state.curbVibration = Math.min(1.0, maxLoadChange / 5000);
                this.state.curbFrequency = 80 + Math.random() * 40;
                this.effectTimers.curb = 0.15;
            }
        }
    }

    calculateWeightTransferFeedback(vehicle, speedKmh, delta) {
        // Weight transfer feedback through steering torque
        // Front lightens under accel, loads under brake
        // Rear loads under accel, lightens under brake

        const throttle = vehicle.throttle || 0;
        const brake = vehicle.brake || 0;
        const accelLong = (vehicle.forces?.z || 0) / (vehicle.mass || 1600);
        const accelLat = (vehicle.forces?.x || 0) / (vehicle.mass || 1600);

        // Longitudinal weight transfer effect on steering
        // Braking = front loads = more self-aligning torque
        // Acceleration = front lightens = less self-aligning torque
        let weightTransferTorque = 0;

        if (brake > 0.2) {
            // Braking - front loads up, more aligning torque
            weightTransferTorque =
                Math.sign(vehicle.steeringAngle || 0) *
                THREE.MathUtils.clamp(brake * 0.5, 0, 0.5) *
                this.options.alignGain;
        } else if (throttle > 0.5 && vehicle.isDrifting) {
            // Power-on in drift - front lightens, steering gets lighter
            weightTransferTorque =
                -Math.sign(vehicle.steeringAngle || 0) *
                THREE.MathUtils.clamp(throttle * 0.3, 0, 0.4) *
                this.options.alignGain;
        }

        // Lateral weight transfer - outside front tire loads up
        // This increases self-aligning torque when turning
        const lateralTransferTorque =
            Math.sign(accelLat) *
            Math.sign(vehicle.steeringAngle || 0) *
            THREE.MathUtils.clamp(Math.abs(accelLat) / 15, 0, 0.6) *
            this.options.alignGain;

        this.state.alignTorque += weightTransferTorque + lateralTransferTorque;

        // Clamp align torque
        this.state.alignTorque = THREE.MathUtils.clamp(
            this.state.alignTorque,
            -this.options.maxTorque * 1.5,
            this.options.maxTorque * 1.5
        );
    }

    combineEffects(_delta) {
        // Combine torque effects
        let totalTorque = this.state.alignTorque;
        totalTorque += this.state.springForce;
        totalTorque += this.state.damperForce;
        totalTorque += this.state.frictionForce;
        totalTorque += this.state.inertiaForce;

        // Collision torque (impulse)
        if (this.effectTimers.collision > 0) {
            const collisionTorque =
                this.state.collisionVibration *
                this.options.collisionGain *
                Math.sin(this.state.collisionTime * 80) *
                Math.exp(-this.state.collisionTime * 10);
            totalTorque += collisionTorque * (Math.random() > 0.5 ? 1 : -1);
        }

        // Smooth torque output
        const targetTorque = THREE.MathUtils.clamp(
            totalTorque,
            -this.options.maxTorque,
            this.options.maxTorque
        );
        this.outputTorque += (targetTorque - this.outputTorque) * this.options.smoothing;

        // Combine vibrations (take maximum of active vibrations)
        const vibrations = [
            { amp: this.state.slipVibration, freq: this.state.slipFrequency },
            { amp: this.state.curbVibration, freq: this.state.curbFrequency },
            { amp: this.state.absVibration, freq: this.state.absFrequency },
            { amp: this.state.engineVibration, freq: this.state.engineFrequency },
            { amp: this.state.roadVibration, freq: this.state.roadFrequency },
        ];

        let maxVib = { amp: 0, freq: 0 };
        vibrations.forEach(v => {
            if (v.amp > maxVib.amp) {
                maxVib = v;
            }
        });

        // Smooth vibration output
        this.outputVibration += (maxVib.amp - this.outputVibration) * this.options.smoothing * 2;
        this.outputFrequency += (maxVib.freq - this.outputFrequency) * this.options.smoothing * 2;

        // Apply deadzone
        if (Math.abs(this.outputTorque) < this.options.deadzone * this.options.maxTorque) {
            this.outputTorque = 0;
        }
        if (this.outputVibration < this.options.deadzone) {
            this.outputVibration = 0;
        }
    }

    outputToDevice(_delta) {
        if (!this.isConnected) {
            return;
        }

        // Gamepad Haptic Actuators API
        if (this.gamepad && this.hapticActuators.length > 0) {
            this.outputToGamepad();
        }

        // HID Device
        if (this.deviceInfo && this.deviceInfo.type === 'hid') {
            this.outputToHID();
        }

        // Callback for custom handling
        if (this.onEffectUpdate) {
            this.onEffectUpdate({
                torque: this.outputTorque,
                vibration: this.outputVibration,
                frequency: this.outputFrequency,
                alignTorque: this.state.alignTorque,
                slipVibration: this.state.slipVibration,
                curbVibration: this.state.curbVibration,
                absVibration: this.state.absVibration,
                engineVibration: this.state.engineVibration,
                roadVibration: this.state.roadVibration,
                driftAngle: this.vehicle?.driftAngle || 0,
                isDrifting: this.vehicle?.isDrifting || false,
            });
        }
    }

    outputToGamepad() {
        // Actuator 0 = steering force feedback (if supported)
        // Actuator 1+ = rumble/vibration
        this.hapticActuators.forEach((actuator, i) => {
            if (i === 0 && actuator.type === 'force-feedback') {
                // Force feedback actuator - not widely supported yet
                // Convert torque to normalized value [-1, 1]
                const _normalizedTorque = this.outputTorque / this.options.maxTorque;
                // Note: Gamepad haptic API currently only supports vibration, not force feedback
                // This is prepared for future WebHID/Gamepad API extensions
            } else {
                // Vibration actuator
                const intensity = Math.min(this.outputVibration, 1.0);
                const duration = 100; // ms
                actuator
                    .playEffect('dual-rumble', {
                        startDelay: 0,
                        duration: duration,
                        weakMagnitude: intensity * 0.5,
                        strongMagnitude: intensity,
                    })
                    .catch(() => {}); // Ignore errors
            }
        });
    }

    outputToHID() {
        // Send force feedback report to HID device
        // This requires device-specific report formats
        if (this.deviceInfo.device && this.deviceInfo.device.opened) {
            const report = this.createHIDReport();
            this.deviceInfo.device.sendReport(0x01, report).catch(() => {});
        }
    }

    createHIDReport() {
        // Generic HID force feedback report (simplified)
        // Real implementation needs device-specific descriptors
        const torque = Math.round((this.outputTorque / this.options.maxTorque) * 32767);
        const vibration = Math.round(this.outputVibration * 32767);
        const frequency = Math.round(this.outputFrequency);

        // Create report buffer (format varies by device)
        const buffer = new ArrayBuffer(8);
        const view = new DataView(buffer);
        view.setInt16(0, torque, true); // Torque
        view.setUint16(2, vibration, true); // Vibration magnitude
        view.setUint16(4, frequency, true); // Frequency
        view.setUint16(6, 0, true); // Reserved
        return new Uint8Array(buffer);
    }

    updateTimers(delta) {
        this.effectTimers.collision = Math.max(0, this.effectTimers.collision - delta);
        this.effectTimers.curb = Math.max(0, this.effectTimers.curb - delta);
        this.effectTimers.abs = Math.max(0, this.effectTimers.abs - delta);

        if (this.effectTimers.collision > 0) {
            this.state.collisionTime += delta;
        } else {
            this.state.collisionTime = 0;
        }
    }

    // Public trigger methods
    triggerCollisionEffect(intensity = 1.0, duration = 0.3) {
        this.state.collisionVibration = Math.min(intensity, 1.0);
        this.effectTimers.collision = duration;
        this.state.collisionTime = 0;
    }

    triggerCurbEffect(intensity = 1.0, duration = 0.2) {
        this.state.curbVibration = Math.min(intensity, 1.0);
        this.effectTimers.curb = duration;
    }

    triggerABSEffect(intensity = 1.0) {
        this.state.absVibration = Math.min(intensity, 1.0);
        this.effectTimers.abs = 0.1;
    }

    // Generic event trigger for gameplay events
    triggerEvent(eventName, params = {}) {
        const {
            strength = 0.5,
            duration = 0.2,
            direction = 0,
            frequency = 80,
            amplitude = 0.5,
            constantForce = 0,
        } = params;

        switch (eventName) {
            case 'clutchKick':
            case 'gearShift':
            case 'backfire': {
                // Sharp torque pulse + collision-style vibration
                const sign = direction === 'down' ? -1 : direction === 'up' ? 1 : 0;
                if (sign !== 0) {
                    this.state.alignTorque += sign * strength * this.options.maxTorque * 0.8;
                }
                this.state.collisionVibration = Math.min(strength, 1.0);
                this.effectTimers.collision = duration || 0.15;
                this.state.collisionTime = 0;
                break;
            }
            case 'surface': {
                // Surface vibration (gravel, grass, etc.)
                this.state.roadVibration = Math.min(amplitude, 1.0);
                this.state.roadFrequency = Math.max(20, Math.min(300, frequency));
                this.state.curbVibration = Math.min(amplitude * 0.5, 1.0);
                this.effectTimers.curb = duration || 1.0;
                if (constantForce !== 0) {
                    this.state.alignTorque += constantForce * this.options.maxTorque * 0.1;
                }
                break;
            }
            case 'driftInit': {
                // Sharp directional pulse for drift initiation
                const sign = direction === 'sharp' ? 1 : -1;
                this.state.alignTorque += sign * strength * this.options.maxTorque * 0.5;
                this.state.collisionVibration = Math.min(strength * 0.7, 1.0);
                this.effectTimers.collision = duration || 0.15;
                this.state.collisionTime = 0;
                break;
            }
            default:
                // Unknown event - do nothing
                break;
        }
    }

    // Settings
    setGain(effect, value) {
        const gains = [
            'alignGain',
            'slipGain',
            'curbGain',
            'collisionGain',
            'absGain',
            'engineGain',
            'roadGain',
        ];
        if (gains.includes(effect)) {
            this.options[effect] = THREE.MathUtils.clamp(value, 0, 3);
        }
    }

    setMaxTorque(value) {
        this.options.maxTorque = THREE.MathUtils.clamp(value, 0.5, 20);
    }

    setEnabled(enabled) {
        this.options.enabled = enabled;
        if (!enabled) {
            this.outputTorque = 0;
            this.outputVibration = 0;
        }
    }

    getStatus() {
        return {
            connected: this.isConnected,
            device: this.deviceInfo,
            output: {
                torque: this.outputTorque,
                vibration: this.outputVibration,
                frequency: this.outputFrequency,
            },
            effects: {
                align: this.state.alignTorque,
                slip: this.state.slipVibration,
                curb: this.state.curbVibration,
                collision: this.state.collisionVibration,
                abs: this.state.absVibration,
                engine: this.state.engineVibration,
                road: this.state.roadVibration,
            },
        };
    }

    dispose() {
        window.removeEventListener('gamepadconnected', this.onGamepadConnected);
        window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);

        if (this.deviceInfo && this.deviceInfo.type === 'hid' && this.deviceInfo.device) {
            this.deviceInfo.device.close().catch(() => {});
        }

        this.gamepad = null;
        this.hapticActuators = [];
        this.isConnected = false;
    }
}
