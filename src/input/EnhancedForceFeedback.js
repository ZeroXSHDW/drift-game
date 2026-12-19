// Enhanced Force Feedback System - Detailed steering wheel feedback
// Features: Pneumatic trail, aligning moment, curb feel, surface texture, slip effects, kerb strikes

export class EnhancedForceFeedback {
    constructor(options = {}) {
        this.options = {
            // Hardware
            maxTorque: 8.0,              // Nm - wheel max torque
            maxForce: 50.0,              // N - linear force equivalent
            wheelRadius: 0.15,           // m - steering wheel radius
            
            // Base forces
            aligningMomentGain: 1.0,     // Mz from tires
            pneumaticTrailGain: 1.2,     // Pneumatic trail effect
            mechanicalTrailGain: 0.8,    // Mechanical trail from geometry
            
            // Slip effects
            slipRampUp: 0.3,             // Force ramp at slip onset
            slipPeakGain: 1.5,           // Peak force at optimal slip
            slipDropOff: 0.4,            // Force drop after peak
            
            // Curb/strip effects
            curbFrequency: 80,           // Hz - rumble strip frequency
            curbAmplitude: 2.0,          // Nm
            curbRampUp: 0.05,            // s
            kerbStrikeGain: 3.0,         // Sharp kerb impact
            kerbStrikeDuration: 0.08,    // s
            
            // Surface texture
            textureFrequency: 200,       // Hz - base texture
            textureAmplitude: 0.3,       // Nm
            textureSpeedGain: 0.5,       // Speed multiplier
            
            // Load sensitivity
            loadSensitivity: 1.0,        // Force scaling with vertical load
            minLoadForce: 0.1,           // Minimum force at zero load
            
            // Damping
            viscousDamping: 0.15,        // Nm/(rad/s)
            coulombFriction: 0.2,        // Nm static friction
            damperInertia: 0.02,         // kg·m² virtual inertia
            
            // Filtering
            highFreqCutoff: 150,         // Hz - low pass filter
            notchFilterFreq: 60,         // Hz - notch for 60Hz mains
            notchFilterQ: 10,
            
            // Drift-specific
            driftAngleGain: 1.3,         // Extra gain during drift
            transitionPulseGain: 2.0,    // Pulse on left-right transitions
            counterSteerAssist: 0.2,     // Light assist when counter-steering
            
            // Effects
            absPulse: true,              // ABS pulse simulation
            tcPulse: true,               // Traction control pulse
            flatSpotThump: true,         // Flat spot vibration
            engineVibration: true,       // Engine vibration through column
            
            ...options,
        };

        // State
        this.steeringAngle = 0;          // rad
        this.steeringVelocity = 0;       // rad/s
        this.steeringAcceleration = 0;   // rad/s²
        
        // Tire forces
        this.aligningMoment = 0;         // Nm - from tire model
        this.pneumaticTrail = 0;         // m
        this.mechanicalTrail = 0.03;     // m - from geometry
        this.verticalLoad = [3000, 3000, 3000, 3000]; // N per wheel
        
        // Slip state
        this.frontSlipAngle = 0;
        this.rearSlipAngle = 0;
        this.frontSlipRatio = 0;
        this.rearSlipRatio = 0;
        
        // Surface
        this.surfaceRoughness = 0.002;
        this.onCurb = false;
        this.curbType = null;
        this.onRumbleStrip = false;
        this.speed = 0;
        
        // Curb/kerb state
        this.curbContact = { fl: false, fr: false, rl: false, rr: false };
        this.curbDepth = { fl: 0, fr: 0, rl: 0, rr: 0 };
        this.lastKerbStrike = 0;
        this.kerbStrikeTimer = 0;
        
        // Texture noise
        this.texturePhase = 0;
        this.textureOffset = 0;
        
        // Flat spot
        this.flatSpotActive = false;
        this.flatSpotFrequency = 0;
        this.flatSpotAmplitude = 0;
        
        // Engine
        this.engineRPM = 0;
        this.engineVibrationPhase = 0;
        
        // Output
        this.outputTorque = 0;
        this.filteredTorque = 0;
        this.lastTorque = 0;
        
        // Filter state
        this.lpfState = 0;
        this.notchState1 = 0;
        this.notchState2 = 0;
        
        // History for smoothing
        this.torqueHistory = [];
    }

    // Update from vehicle physics
    update(deltaTime, vehicleState) {
        this.steeringAngle = vehicleState.steeringAngle || 0;
        this.steeringVelocity = vehicleState.steeringVelocity || 0;
        this.steeringAcceleration = vehicleState.steeringAcceleration || 0;
        
        // Tire forces
        this.aligningMoment = vehicleState.aligningMoment || 0;
        this.pneumaticTrail = vehicleState.pneumaticTrail || 0.02;
        this.verticalLoad = vehicleState.verticalLoad || this.verticalLoad;
        
        // Slip
        this.frontSlipAngle = vehicleState.frontSlipAngle || 0;
        this.rearSlipAngle = vehicleState.rearSlipAngle || 0;
        this.frontSlipRatio = vehicleState.frontSlipRatio || 0;
        this.rearSlipRatio = vehicleState.rearSlipRatio || 0;
        
        // Surface
        this.surfaceRoughness = vehicleState.surfaceRoughness || this.surfaceRoughness;
        this.onCurb = vehicleState.onCurb || false;
        this.curbType = vehicleState.curbType || null;
        this.onRumbleStrip = vehicleState.onRumbleStrip || false;
        this.speed = vehicleState.speed || 0;
        
        // Curb contact
        if (vehicleState.curbContact) {
            this.curbContact = { ...vehicleState.curbContact };
        }
        if (vehicleState.curbDepth) {
            this.curbDepth = { ...vehicleState.curbDepth };
        }
        
        // Flat spot
        this.flatSpotActive = vehicleState.flatSpotActive || false;
        this.flatSpotFrequency = vehicleState.flatSpotFrequency || 0;
        this.flatSpotAmplitude = vehicleState.flatSpotAmplitude || 0;
        
        // Engine
        this.engineRPM = vehicleState.engineRPM || 0;
        
        // Drift state
        this._prevDrifting = this.isDrifting;
        this.isDrifting = vehicleState.isDrifting || false;
        this.driftAngle = vehicleState.driftAngle || 0;
        this.transitioning = vehicleState.transitioning || false;
        this.transitionDirection = vehicleState.transitionDirection || 0;
        
        // Calculate all force components
        this.calculateForces(deltaTime);
        
        // Apply filters
        this.applyFilters(deltaTime);
        
        // Store history
        this.torqueHistory.push(this.filteredTorque);
        if (this.torqueHistory.length > 10) this.torqueHistory.shift();
        
        return {
            torque: this.filteredTorque,
            rawTorque: this.outputTorque,
            components: this.getForceComponents(),
        };
    }

    calculateForces(deltaTime) {
        const opts = this.options;
        let torque = 0;
        
        // === 1. ALIGNING MOMENT (primary force) ===
        // Mz from front tires, scaled by pneumatic trail
        const frontLoad = (this.verticalLoad[0] + this.verticalLoad[1]) * 0.5;
        const loadFactor = THREE.MathUtils.clamp(frontLoad / 4000, opts.minLoadForce, 2.0);
        
        let mzForce = this.aligningMoment * opts.aligningMomentGain * loadFactor;
        
        // Pneumatic trail effect - force builds with slip angle then drops
        const slipAngleAbs = Math.abs(this.frontSlipAngle);
        if (slipAngleAbs > 0.02) {
            const slipFactor = this.calculateSlipCurve(slipAngleAbs);
            mzForce *= slipFactor;
        }
        
        torque += mzForce;
        
        // === 2. MECHANICAL TRAIL ===
        // Geometric trail from caster/KPI
        const mechForce = this.verticalLoad[0] * this.mechanicalTrail * Math.sin(this.steeringAngle) * opts.mechanicalTrailGain;
        torque += mechForce;
        
        // === 3. REAR SLIP EFFECT (drift feel) ===
        // Rear slip creates torque through chassis
        if (Math.abs(this.rearSlipAngle) > 0.1) {
            const rearLoad = (this.verticalLoad[2] + this.verticalLoad[3]) * 0.5;
            const rearLoadFactor = THREE.MathUtils.clamp(rearLoad / 4000, 0.5, 2.0);
            const rearSlipForce = this.rearSlipAngle * rearLoadFactor * 0.5 * opts.driftAngleGain;
            torque += rearSlipForce;
        }
        
        // === 4. CURB / RUMBLE STRIP EFFECTS ===
        if (this.onCurb || this.onRumbleStrip) {
            torque += this.calculateCurbForces(deltaTime);
        }
        
        // === 5. KERB STRIKES (sharp impacts) ===
        torque += this.calculateKerbStrikes(deltaTime);
        
        // === 6. SURFACE TEXTURE ===
        torque += this.calculateTextureForces(deltaTime);
        
        // === 7. FLAT SPOT THUMP ===
        if (this.flatSpotActive && opts.flatSpotThump) {
            torque += this.calculateFlatSpotForce(deltaTime);
        }
        
        // === 8. ENGINE VIBRATION ===
        if (opts.engineVibration && this.engineRPM > 1000) {
            torque += this.calculateEngineVibration(deltaTime);
        }
        
        // === 9. TRANSITION PULSE ===
        if (this.transitioning && opts.transitionPulseGain > 0) {
            torque += this.calculateTransitionPulse();
        }
        
        // === 10. COUNTER-STEER ASSIST ===
        if (this.isDrifting && opts.counterSteerAssist > 0) {
            torque += this.calculateCounterSteerAssist();
        }
        
        // === 11. DRIFT INITIATION KICK ===
        torque += this.calculateDriftInitiationKick(deltaTime);
        
        // === 12. SUSTAINED DRIFT VIBRATION ===
        torque += this.calculateSustainedDriftVibration(deltaTime);
        
        // === 13. OVERDRIVEN WARNING ===
        torque += this.calculateOverdrivenWarning(deltaTime);
        
        // === 14. ANGLE HOLDING FEEDBACK ===
        torque += this.calculateAngleHoldingFeedback(deltaTime);
        
        // === 15. TRANSITION SNAP ===
        torque += this.calculateTransitionSnap(deltaTime);
        
        // === 16. TIRE LOAD SENSITIVITY (enhanced) ===
        torque += this.calculateLoadSensitiveFeedback(deltaTime);
        
        // === 17. SELF-ALIGNING TORQUE DROP-OFF ===
        torque += this.calculateSelfAligningDropOff(deltaTime);
        
        // === 18. VISCOUS DAMPING ===
        torque -= this.steeringVelocity * opts.viscousDamping;
        
        // === 12. COULOMB FRICTION ===
        if (Math.abs(this.steeringVelocity) < 0.01) {
            torque -= Math.sign(torque) * opts.coulombFriction * Math.min(1, Math.abs(torque) / opts.coulombFriction);
        }
        
        // === 13. VIRTUAL INERTIA ===
        torque -= this.steeringAcceleration * opts.damperInertia;
        
        this.outputTorque = THREE.MathUtils.clamp(torque, -opts.maxTorque, opts.maxTorque);
    }

    calculateSlipCurve(slipAngle) {
        const opts = this.options;
        const peakSlip = 0.15; // rad (~8.5 deg)
        
        if (slipAngle < peakSlip) {
            // Ramp up
            return opts.slipRampUp + (opts.slipPeakGain - opts.slipRampUp) * (slipAngle / peakSlip);
        } else {
            // Drop off
            const excess = slipAngle - peakSlip;
            return Math.max(opts.slipDropOff, opts.slipPeakGain - excess * 2);
        }
    }

    calculateCurbForces(deltaTime) {
        const opts = this.options;
        let force = 0;
        
        // Check each wheel for curb contact
        let anyCurb = false;
        let totalDepth = 0;
        
        for (const wheel of ['fl', 'fr', 'rl', 'rr']) {
            if (this.curbContact[wheel]) {
                anyCurb = true;
                totalDepth += this.curbDepth[wheel] || 0;
            }
        }
        
        if (!anyCurb) return 0;
        
        // Rumble strip vibration
        if (this.onRumbleStrip || this.curbType === 'rumble_strip') {
            this.texturePhase += deltaTime * opts.curbFrequency * 2 * Math.PI;
            const rumbleForce = Math.sin(this.texturePhase) * opts.curbAmplitude * (totalDepth / 0.05);
            force += rumbleForce;
        }
        
        // Curb climbing/descending force
        const curbForce = totalDepth * 50 * Math.sign(this.steeringVelocity + 0.001);
        force += curbForce;
        
        return force;
    }

    calculateKerbStrikes(deltaTime) {
        const opts = this.options;
        
        // Detect new kerb strikes (sudden curb contact)
        let strikeDetected = false;
        let maxDepth = 0;
        
        for (const wheel of ['fl', 'fr', 'rl', 'rr']) {
            if (this.curbContact[wheel] && this.curbDepth[wheel] > 0.03) {
                // Check if this is a new strike (depth increased rapidly)
                strikeDetected = true;
                maxDepth = Math.max(maxDepth, this.curbDepth[wheel]);
            }
        }
        
        if (strikeDetected && this.kerbStrikeTimer <= 0) {
            this.kerbStrikeTimer = opts.kerbStrikeDuration;
            this.lastKerbStrike = maxDepth;
        }
        
        if (this.kerbStrikeTimer > 0) {
            this.kerbStrikeTimer -= deltaTime;
            const progress = 1 - this.kerbStrikeTimer / opts.kerbStrikeDuration;
            // Sharp impact that decays
            const strikeForce = this.lastKerbStrike * opts.kerbStrikeGain * Math.exp(-progress * 8) * Math.sin(progress * 20);
            return strikeForce;
        }
        
        return 0;
    }

    calculateTextureForces(deltaTime) {
        const opts = this.options;
        
        // Base texture frequency increases with speed
        const baseFreq = opts.textureFrequency;
        const speedFreq = this.speed * opts.textureSpeedGain * 0.5;
        const totalFreq = baseFreq + speedFreq;
        
        this.texturePhase += deltaTime * totalFreq * 2 * Math.PI;
        
        // Multi-layer texture
        const layer1 = Math.sin(this.texturePhase) * opts.textureAmplitude * 0.5;
        const layer2 = Math.sin(this.texturePhase * 2.3 + 1.2) * opts.textureAmplitude * 0.3;
        const layer3 = Math.sin(this.texturePhase * 5.7 + 0.7) * opts.textureAmplitude * 0.2;
        
        // Scale by surface roughness
        const roughnessScale = THREE.MathUtils.clamp(this.surfaceRoughness / 0.002, 0.2, 3.0);
        
        return (layer1 + layer2 + layer3) * roughnessScale;
    }

    calculateFlatSpotForce(deltaTime) {
        // Flat spot creates periodic thump at wheel rotation frequency
        this.textureOffset += deltaTime * this.flatSpotFrequency * 2 * Math.PI;
        return Math.sin(this.textureOffset) * this.flatSpotAmplitude * 2.0;
    }

    calculateEngineVibration(deltaTime) {
        // Engine vibration through steering column
        // Primary: firing frequency (RPM/60 * cylinders/2 for 4-stroke)
        // Secondary: 2x firing frequency
        const firingFreq = (this.engineRPM / 60) * 3; // 6-cylinder
        const secondaryFreq = firingFreq * 2;
        
        this.engineVibrationPhase += deltaTime * firingFreq * 2 * Math.PI;
        
        const primary = Math.sin(this.engineVibrationPhase) * 0.05;
        const secondary = Math.sin(this.engineVibrationPhase * 2 + 0.5) * 0.02;
        
        // Scale with throttle and RPM
        const throttle = 0.5; // Would come from vehicle state
        const rpmScale = THREE.MathUtils.clamp(this.engineRPM / 6000, 0.2, 1.0);
        
        return (primary + secondary) * throttle * rpmScale;
    }

    calculateTransitionPulse() {
        // Pulse when transitioning left-right during drift
        const opts = this.options;
        return this.transitionDirection * opts.transitionPulseGain * Math.sign(this.steeringVelocity);
    }

    calculateCounterSteerAssist() {
        // Light assisting torque when counter-steering
        const opts = this.options;
        const assistDir = -Math.sign(this.driftAngle); // Opposite to drift angle
        const assistMag = Math.abs(this.driftAngle) * opts.counterSteerAssist;
        return assistDir * assistMag;
    }

    // === DRIFT-SPECIFIC FORCE FEEDBACK ===

    calculateDriftInitiationKick(deltaTime) {
        // Strong torque pulse when drift is initiated
        if (!this._prevDrifting && this.isDrifting) {
            this._driftInitTimer = 0.35; // 350ms kick
            this._driftInitDirection = Math.sign(this.driftAngle);
        }
        
        if (this._driftInitTimer > 0) {
            this._driftInitTimer -= deltaTime;
            const progress = 1 - this._driftInitTimer / 0.35;
            // Sharp kick that decays - more pronounced
            const kickForce = this._driftInitDirection * 4.0 * Math.exp(-progress * 8) * Math.sin(progress * 35);
            return kickForce;
        }
        return 0;
    }

    calculateSustainedDriftVibration(deltaTime) {
        // Vibration at tire scrub frequency during sustained drift
        if (!this.isDrifting || Math.abs(this.driftAngle) < 0.15) return 0;
        
        const opts = this.options;
        const driftAngleAbs = Math.abs(this.driftAngle);
        const speedFactor = THREE.MathUtils.clamp(this.speed / 70, 0.25, 1.0);
        
        // Frequency increases with drift angle and speed
        const baseFreq = 35 + driftAngleAbs * 70; // 35-110 Hz
        this._driftVibePhase = (this._driftVibePhase || 0) + deltaTime * baseFreq * 2 * Math.PI;
        
        // Amplitude based on drift intensity and rear slip
        const rearSlip = Math.abs(this.rearSlipAngle);
        const amplitude = THREE.MathUtils.clamp(rearSlip * 1.0, 0, 1) * speedFactor * 0.6;
        
        // Multi-harmonic for realistic tire scrub feel
        const vibe1 = Math.sin(this._driftVibePhase) * amplitude;
        const vibe2 = Math.sin(this._driftVibePhase * 2.5 + 1.5) * amplitude * 0.6;
        const vibe3 = Math.sin(this._driftVibePhase * 6.2 + 0.9) * amplitude * 0.3;
        
        return (vibe1 + vibe2 + vibe3) * opts.driftAngleGain;
    }

    calculateOverdrivenWarning(deltaTime) {
        // Harsh vibration when drift angle exceeds optimal
        if (!this.isDrifting || Math.abs(this.driftAngle) < 0.85) return 0; // ~49 deg
        
        const overdrivenAmount = Math.abs(this.driftAngle) - 0.85;
        const warningFreq = 12 + overdrivenAmount * 40; // 12-55 Hz harsh buzz
        this._overdrivenPhase = (this._overdrivenPhase || 0) + deltaTime * warningFreq * 2 * Math.PI;
        
        // Square wave for harsh feel - with some harmonics
        const square = Math.sign(Math.sin(this._overdrivenPhase));
        const amplitude = THREE.MathUtils.clamp(overdrivenAmount * 2.5, 0, 2.0);
        
        return square * amplitude;
    }

    calculateAngleHoldingFeedback(deltaTime) {
        // Subtle pulse when holding optimal drift angle (20-55 deg)
        if (!this.isDrifting) return 0;
        
        const driftDeg = Math.abs(this.driftAngle) * (180 / Math.PI);
        if (driftDeg < 20 || driftDeg > 55) return 0;
        
        // Gentle pulse at 2 Hz when in optimal zone
        this._holdPulsePhase = (this._holdPulsePhase || 0) + deltaTime * 4 * Math.PI;
        const pulse = Math.sin(this._holdPulsePhase);
        
        // Only pulse when pulse is positive (gentle nudge)
        // Stronger at center of optimal range
        const centerDistance = Math.abs(driftDeg - 35); // 35 is center of optimal
        const amplitude = THREE.MathUtils.clamp(1.0 - centerDistance / 20, 0, 1) * 0.4;
        
        return pulse > 0 ? pulse * amplitude : 0;
    }

    calculateTransitionSnap(deltaTime) {
        // Sharp torque snap when transitioning left-right
        if (!this.transitioning) return 0;
        
        const opts = this.options;
        const transitionForce = this.transitionDirection * opts.transitionPulseGain * 2.5;
        
        // Add a decaying oscillation
        this._transitionOscPhase = (this._transitionOscPhase || 0) + deltaTime * 100 * 2 * Math.PI;
        const oscillation = Math.sin(this._transitionOscPhase) * Math.exp(-this._transitionOscPhase / 5);
        
        return transitionForce + oscillation * 2.0;
    }

    // === 16. TIRE LOAD SENSITIVITY (enhanced) ===
    calculateLoadSensitiveFeedback(deltaTime) {
        // Force feedback scales with vertical load on front tires
        // Light load = lighter wheel, heavy load = heavier wheel
        const frontLoad = (this.verticalLoad[0] + this.verticalLoad[1]) * 0.5;
        const loadRatio = THREE.MathUtils.clamp(frontLoad / 4000, 0.3, 2.0);
        
        // Base aligning moment scaled by load
        const baseForce = this.aligningMoment * this.options.aligningMomentGain;
        const loadForce = baseForce * (loadRatio - 1.0) * this.options.loadSensitivity;
        
        // Load transfer effect during drift - inside front unloads
        const loadDiff = this.verticalLoad[0] - this.verticalLoad[1]; // fl - fr
        const loadTransferForce = loadDiff * 0.0005 * Math.sign(this.driftAngle);
        
        return loadForce + loadTransferForce;
    }

    // === 17. SELF-ALIGNING TORQUE DROP-OFF ===
    calculateSelfAligningDropOff(deltaTime) {
        // When rear slip is high, self-aligning torque drops (tires saturated)
        // This gives the "light wheel" feel when drifting hard
        if (!this.isDrifting) return 0;
        
        const rearSlipAbs = Math.abs(this.rearSlipAngle);
        const frontSlipAbs = Math.abs(this.frontSlipAngle);
        
        // Rear saturation reduces self-aligning feedback
        if (rearSlipAbs > 0.35) { // ~20 deg rear slip
            const saturation = THREE.MathUtils.clamp((rearSlipAbs - 0.35) / 0.4, 0, 1);
            const dropOff = -this.aligningMoment * this.options.aligningMomentGain * saturation * 0.5;
            return dropOff;
        }
        
        // Front saturation (understeer) also reduces force
        if (frontSlipAbs > 0.25) {
            const saturation = THREE.MathUtils.clamp((frontSlipAbs - 0.25) / 0.3, 0, 1);
            const dropOff = -this.aligningMoment * this.options.aligningMomentGain * saturation * 0.3;
            return dropOff;
        }
        
        return 0;
    }

    applyFilters(deltaTime) {
        const opts = this.options;
        
        // Low-pass filter (high frequency cutoff)
        const lpfAlpha = Math.exp(-2 * Math.PI * opts.highFreqCutoff * deltaTime);
        this.lpfState = this.lpfState * lpfAlpha + this.outputTorque * (1 - lpfAlpha);
        
        // Notch filter at 60Hz (mains hum)
        const notchW = 2 * Math.PI * opts.notchFilterFreq;
        const notchAlpha = Math.exp(-notchW / opts.notchFilterQ * deltaTime);
        const notchBeta = Math.cos(notchW * deltaTime);
        
        const notchIn = this.lpfState;
        const notchOut = notchIn * (1 + notchAlpha) - this.notchState1 * notchAlpha * 2 * notchBeta + this.notchState2 * notchAlpha * notchAlpha;
        this.notchState2 = this.notchState1;
        this.notchState1 = notchIn;
        
        // Final output with rate limiting
        const maxRate = opts.maxTorque * 50; // Nm/s max slew
        const target = notchOut;
        const diff = target - this.filteredTorque;
        const maxChange = maxRate * deltaTime;
        
        if (Math.abs(diff) <= maxChange) {
            this.filteredTorque = target;
        } else {
            this.filteredTorque += Math.sign(diff) * maxChange;
        }
        
        this.lastTorque = this.filteredTorque;
    }

    getForceComponents() {
        return {
            aligningMoment: this.aligningMoment,
            pneumaticTrail: this.pneumaticTrail,
            mechanicalTrail: this.mechanicalTrail,
            rearSlipEffect: this.rearSlipAngle * 0.5,
            curbForce: this.onCurb ? 1 : 0,
            kerbStrike: this.kerbStrikeTimer > 0 ? 1 : 0,
            texture: this.surfaceRoughness,
            flatSpot: this.flatSpotActive ? this.flatSpotAmplitude : 0,
            engine: this.engineRPM > 1000 ? 1 : 0,
            transition: this.transitioning ? 1 : 0,
            counterSteer: this.isDrifting ? 1 : 0,
            damping: this.steeringVelocity * this.options.viscousDamping,
            friction: this.options.coulombFriction,
            inertia: this.steeringAcceleration * this.options.damperInertia,
            loadSensitivity: this.calculateLoadSensitiveFeedback(0),
            selfAligningDropOff: this.calculateSelfAligningDropOff(0),
        };
    }

    // Set effect parameters
    setGain(gainName, value) {
        if (this.options.hasOwnProperty(gainName)) {
            this.options[gainName] = value;
        }
    }

    // Get current output for hardware
    getOutput() {
        return {
            torque: this.filteredTorque,
            torqueNm: this.filteredTorque,
            forceN: this.filteredTorque / this.options.wheelRadius,
            clipped: Math.abs(this.outputTorque) >= this.options.maxTorque * 0.95,
        };
    }

    reset() {
        this.steeringAngle = 0;
        this.steeringVelocity = 0;
        this.steeringAcceleration = 0;
        this.outputTorque = 0;
        this.filteredTorque = 0;
        this.lpfState = 0;
        this.notchState1 = 0;
        this.notchState2 = 0;
        this.torqueHistory = [];
        this.texturePhase = 0;
        this.engineVibrationPhase = 0;
        this.kerbStrikeTimer = 0;
    }
}