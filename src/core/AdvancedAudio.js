// Advanced Audio System - Realistic engine, tire, transmission, and environmental audio
// Features: Granular engine synthesis, tire scrub layers, transmission whine, backfire, spatial audio

export class AdvancedAudio {
    constructor(options = {}) {
        this.options = {
            // Master
            masterVolume: 0.8,
            engineVolume: 1.0,
            tireVolume: 1.0,
            transmissionVolume: 0.7,
            environmentVolume: 0.5,
            uiVolume: 0.8,
            
            // Engine synthesis
            engineType: 'turbo_i6',     // 'na_v8', 'turbo_i6', 'turbo_i4', 'rotary', 'na_i6'
            cylinders: 6,
            firingOrder: [1, 5, 3, 6, 2, 4], // Typical I6
            
            // Sample layers
            useGranularSynthesis: true,
            sampleRate: 44100,
            bufferSize: 4096,
            
            // Tire audio
            tireScrubLayers: 3,
            tirePeakFrequency: 800,     // Hz - peak scrub frequency
            tireRolloff: 24,            // dB/octave
            
            // Transmission
            gearWhineGain: 0.5,
            straightCutGain: 0.3,       // Straight-cut gear whine
            diffWhineGain: 0.2,
            
            // Backfire/anti-lag
            backfireEnabled: true,
            backfireProbability: 0.3,
            antiLagPopGain: 1.2,
            
            // Spatial
            listenerPosition: new THREE.Vector3(0, 1.1, 0.3),
            dopplerFactor: 1.0,
            
            // Reverb zones
            reverbEnabled: true,
            tunnelReverb: 0.6,
            garageReverb: 0.4,
            openReverb: 0.1,
            
            ...options,
        };

        // Audio context
        this.audioContext = null;
        this.masterGain = null;
        this.engineGain = null;
        this.tireGain = null;
        this.transmissionGain = null;
        this.environmentGain = null;
        
        // Engine synthesis
        this.engineOscillators = [];
        this.engineFilters = [];
        this.engineGainNodes = [];
        this.engineLFO = null;
        
        // Granular engine
        this.grainBuffer = null;
        this.grainSources = [];
        this.grainIndex = 0;
        this.maxGrains = 32;
        
        // Tire audio
        this.tireNoiseSource = null;
        this.tireFilter = null;
        this.tireScrubSources = [];
        this.tireScrubFilters = [];
        
        // Transmission
        this.transmissionWhine = null;
        this.transmissionFilter = null;
        
        // Backfire
        this.backfireBuffer = null;
        this.backfireGain = null;
        
        // Environment
        this.reverbNode = null;
        this.currentReverbPreset = 'open';
        
        // State
        this.engineRPM = 800;
        this.targetRPM = 800;
        this.throttle = 0;
        this.load = 0;
        this.gear = 1;
        this.speed = 0;
        this.boost = 0;
        this.antiLagActive = false;
        this.shifting = false;
        this.flatShifting = false;
        
        // Tire state
        this.frontSlipAngle = 0;
        this.rearSlipAngle = 0;
        this.frontSlipRatio = 0;
        this.rearSlipRatio = 0;
        this.onCurb = false;
        this.curbType = null;
        this.onRumbleStrip = false;
        
        // Drift-specific audio state
        this.driftAngle = 0;
        this.driftPhase = 'idle'; // 'idle', 'initiation', 'building', 'optimal', 'overdriven', 'reducing', 'hold'
        this.prevDriftAngle = 0;
        this.prevDriftPhase = 'idle';
        this.driftInitiationMethod = 'handbrake'; // 'handbrake', 'clutch_kick', 'power_over', 'scandinavian_flick', 'braking_entry'
        this.exhaustCrackleEnabled = true;
        this.exhaustCrackleTimer = 0;
        this.antiLagPopsEnabled = true;
        
        // Exhaust crackle synthesis
        this.crackleSources = [];
        this.maxCrackles = 8;
        
        // Spatial
        this.listenerPosition = this.options.listenerPosition.clone();
        this.listenerOrientation = new THREE.Quaternion();
        
        // Initialized flag
        this.initialized = false;
    }

    // Initialize audio context (must be called after user interaction)
    async initialize() {
        if (this.initialized) return;
        
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)({
            sampleRate: this.options.sampleRate,
        });
        
        // Create master gain chain
        this.masterGain = this.audioContext.createGain();
        this.masterGain.gain.value = this.options.masterVolume;
        this.masterGain.connect(this.audioContext.destination);
        
        // Category gains
        this.engineGain = this.audioContext.createGain();
        this.engineGain.gain.value = this.options.engineVolume;
        this.engineGain.connect(this.masterGain);
        
        this.tireGain = this.audioContext.createGain();
        this.tireGain.gain.value = this.options.tireVolume;
        this.tireGain.connect(this.masterGain);
        
        this.transmissionGain = this.audioContext.createGain();
        this.transmissionGain.gain.value = this.options.transmissionVolume;
        this.transmissionGain.connect(this.masterGain);
        
        this.environmentGain = this.audioContext.createGain();
        this.environmentGain.gain.value = this.options.environmentVolume;
        this.environmentGain.connect(this.masterGain);
        
        // Reverb
        if (this.options.reverbEnabled) {
            this.reverbNode = this.audioContext.createConvolver();
            this.reverbGain = this.audioContext.createGain();
            this.reverbGain.gain.value = 0.3;
            
            // Create impulse response for default reverb
            await this.createDefaultReverb();
            
            this.reverbNode.connect(this.reverbGain);
            this.reverbGain.connect(this.masterGain);
            
            // Send from categories
            this.engineGain.connect(this.reverbNode);
            this.transmissionGain.connect(this.reverbNode);
        }
        
        // Initialize engine synthesis
        this.initEngineSynthesis();
        
        // Initialize tire audio
        this.initTireAudio();
        
        // Initialize transmission audio
        this.initTransmissionAudio();
        
        // Generate backfire sample
        this.generateBackfireSample();
        
        // Generate exhaust crackle samples
        this.crackleBuffers = [];
        for (let i = 0; i < 4; i++) {
            this.crackleBuffers.push(this.generateCrackleSample());
        }
        
        // Start audio processing loop
        this.startAudioLoop();
        
        this.initialized = true;
        console.log('Advanced audio initialized');
    }

    async createDefaultReverb() {
        // Generate a simple impulse response
        const duration = 2.0;
        const sampleRate = this.audioContext.sampleRate;
        const length = duration * sampleRate;
        const impulse = this.audioContext.createBuffer(2, length, sampleRate);
        
        for (let channel = 0; channel < 2; channel++) {
            const data = impulse.getChannelData(channel);
            for (let i = 0; i < length; i++) {
                const t = i / sampleRate;
                // Exponential decay with early reflections
                const decay = Math.exp(-t * 3);
                const early = t < 0.05 ? Math.sin(t * 2000) * 0.5 : 0;
                data[i] = (Math.random() * 2 - 1) * decay * 0.3 + early * decay;
            }
        }
        
        this.reverbNode.buffer = impulse;
    }

    initEngineSynthesis() {
        const cylinders = this.options.cylinders;
        const firingOrder = this.options.firingOrder;
        
        // Create oscillator per cylinder for granular synthesis
        for (let i = 0; i < cylinders; i++) {
            const osc = this.audioContext.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.value = 50; // Base frequency
            
            const filter = this.audioContext.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 200;
            filter.Q.value = 5;
            
            const gain = this.audioContext.createGain();
            gain.gain.value = 0;
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.engineGain);
            
            osc.start();
            
            this.engineOscillators.push(osc);
            this.engineFilters.push(filter);
            this.engineGainNodes.push(gain);
        }
        
        // Add sub-harmonic for body resonance
        this.bodyOsc = this.audioContext.createOscillator();
        this.bodyOsc.type = 'sine';
        this.bodyOsc.frequency.value = 30;
        this.bodyGain = this.audioContext.createGain();
        this.bodyGain.gain.value = 0;
        this.bodyOsc.connect(this.bodyGain);
        this.bodyGain.connect(this.engineGain);
        this.bodyOsc.start();
        
        // Turbo whistle
        this.turboOsc = this.audioContext.createOscillator();
        this.turboOsc.type = 'sine';
        this.turboOsc.frequency.value = 2000;
        this.turboGain = this.audioContext.createGain();
        this.turboGain.gain.value = 0;
        this.turboFilter = this.audioContext.createBiquadFilter();
        this.turboFilter.type = 'bandpass';
        this.turboFilter.frequency.value = 2000;
        this.turboFilter.Q.value = 10;
        this.turboOsc.connect(this.turboFilter);
        this.turboFilter.connect(this.turboGain);
        this.turboGain.connect(this.engineGain);
        this.turboOsc.start();
        
        // Wastegate flutter
        this.wastegateOsc = this.audioContext.createOscillator();
        this.wastegateOsc.type = 'square';
        this.wastegateOsc.frequency.value = 50;
        this.wastegateGain = this.audioContext.createGain();
        this.wastegateGain.gain.value = 0;
        this.wastegateOsc.connect(this.wastegateGain);
        this.wastegateGain.connect(this.engineGain);
        this.wastegateOsc.start();
        
        // Engine LFO for vibrato
        this.engineLFO = this.audioContext.createOscillator();
        this.engineLFO.type = 'sine';
        this.engineLFO.frequency.value = 5;
        this.engineLFOGain = this.audioContext.createGain();
        this.engineLFOGain.gain.value = 0;
        this.engineLFO.connect(this.engineLFOGain);
        this.engineLFO.start();
    }

    initTireAudio() {
        // Tire noise source (filtered white noise)
        const bufferSize = this.options.bufferSize;
        const noiseBuffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const noiseData = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            noiseData[i] = Math.random() * 2 - 1;
        }
        
        this.tireNoiseSource = this.audioContext.createBufferSource();
        this.tireNoiseSource.buffer = noiseBuffer;
        this.tireNoiseSource.loop = true;
        
        this.tireFilter = this.audioContext.createBiquadFilter();
        this.tireFilter.type = 'bandpass';
        this.tireFilter.frequency.value = this.options.tirePeakFrequency;
        this.tireFilter.Q.value = 2;
        
        this.tireNoiseSource.connect(this.tireFilter);
        this.tireFilter.connect(this.tireGain);
        this.tireNoiseSource.start();
        
        // Scrub layers for different slip angles
        for (let i = 0; i < this.options.tireScrubLayers; i++) {
            const scrubSource = this.audioContext.createBufferSource();
            scrubSource.buffer = noiseBuffer;
            scrubSource.loop = true;
            
            const scrubFilter = this.audioContext.createBiquadFilter();
            scrubFilter.type = 'bandpass';
            scrubFilter.frequency.value = this.options.tirePeakFrequency * (1 + i * 0.5);
            scrubFilter.Q.value = 3 + i;
            
            const scrubGain = this.audioContext.createGain();
            scrubGain.gain.value = 0;
            
            scrubSource.connect(scrubFilter);
            scrubFilter.connect(scrubGain);
            scrubGain.connect(this.tireGain);
            scrubSource.start();
            
            this.tireScrubSources.push(scrubSource);
            this.tireScrubFilters.push(scrubFilter);
            this.tireScrubGains.push(scrubGain);
        }
        
        this.tireScrubGains = [];
    }

    initTransmissionAudio() {
        // Gear whine (straight-cut simulation)
        this.transmissionWhine = this.audioContext.createOscillator();
        this.transmissionWhine.type = 'sawtooth';
        this.transmissionWhine.frequency.value = 100;
        
        this.transmissionFilter = this.audioContext.createBiquadFilter();
        this.transmissionFilter.type = 'bandpass';
        this.transmissionFilter.frequency.value = 500;
        this.transmissionFilter.Q.value = 5;
        
        const transGain = this.audioContext.createGain();
        transGain.gain.value = 0;
        
        this.transmissionWhine.connect(this.transmissionFilter);
        this.transmissionFilter.connect(transGain);
        transGain.connect(this.transmissionGain);
        this.transmissionWhine.start();
        
        this.transmissionGainNode = transGain;
        
        // Diff whine
        this.diffWhine = this.audioContext.createOscillator();
        this.diffWhine.type = 'sine';
        this.diffWhine.frequency.value = 200;
        const diffGain = this.audioContext.createGain();
        diffGain.gain.value = 0;
        this.diffWhine.connect(diffGain);
        diffGain.connect(this.transmissionGain);
        this.diffWhine.start();
        this.diffGainNode = diffGain;
    }

    generateBackfireSample() {
        // Generate a backfire sound programmatically
        const duration = 0.3;
        const sampleRate = this.audioContext.sampleRate;
        const length = duration * sampleRate;
        this.backfireBuffer = this.audioContext.createBuffer(1, length, sampleRate);
        const data = this.backfireBuffer.getChannelData(0);
        
        for (let i = 0; i < length; i++) {
            const t = i / sampleRate;
            // Sharp transient with decaying tail
            const env = Math.exp(-t * 30) * (1 - Math.exp(-t * 500));
            const freq = 150 + Math.random() * 100;
            const tone = Math.sin(t * freq * 2 * Math.PI) * Math.exp(-t * 100);
            const noise = (Math.random() * 2 - 1) * Math.exp(-t * 20);
            data[i] = (tone + noise * 0.5) * env;
        }
        
        this.backfireGain = this.audioContext.createGain();
        this.backfireGain.gain.value = 0;
        this.backfireGain.connect(this.engineGain);
    }
    
    generateCrackleSample() {
        // Generate exhaust crackle/pop samples
        const duration = 0.15;
        const sampleRate = this.audioContext.sampleRate;
        const length = duration * sampleRate;
        const buffer = this.audioContext.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < length; i++) {
            const t = i / sampleRate;
            // Short sharp pop
            const env = Math.exp(-t * 80) * (1 - Math.exp(-t * 1000));
            const freq = 200 + Math.random() * 300;
            const tone = Math.sin(t * freq * 2 * Math.PI) * Math.exp(-t * 200);
            const noise = (Math.random() * 2 - 1) * Math.exp(-t * 40);
            data[i] = (tone + noise * 0.3) * env;
        }
        
        return buffer;
    }

    playBackfire(intensity = 1.0) {
        if (!this.backfireBuffer || !this.options.backfireEnabled) return;
        
        const source = this.audioContext.createBufferSource();
        source.buffer = this.backfireBuffer;
        
        const gain = this.audioContext.createGain();
        gain.gain.value = intensity * 0.8;
        gain.connect(this.engineGain);
        
        // Pitch variation
        source.playbackRate.value = 0.8 + Math.random() * 0.4;
        
        source.connect(gain);
        source.start();
    }

    startAudioLoop() {
        const updateAudio = () => {
            if (!this.initialized) return;
            
            this.updateEngineAudio();
            this.updateTireAudio();
            this.updateTransmissionAudio();
            this.updateDriftAudio();
            this.updateSpatialAudio();
            
            requestAnimationFrame(updateAudio);
        };
        requestAnimationFrame(updateAudio);
    }

    updateEngineAudio() {
        const opts = this.options;
        const now = this.audioContext.currentTime;
        
        // Smooth RPM
        const rpmDiff = this.targetRPM - this.engineRPM;
        this.engineRPM += rpmDiff * 0.1;
        
        // Base frequency from RPM
        const baseFreq = (this.engineRPM / 60) * (this.options.cylinders / 2); // Firing frequency
        
        // Update each cylinder oscillator with phase offset
        for (let i = 0; i < this.options.cylinders; i++) {
            const phaseOffset = (this.options.firingOrder[i] - 1) / this.options.cylinders;
            const freq = baseFreq * (1 + phaseOffset * 0.02); // Slight detune
            
            this.engineOscillators[i].frequency.setTargetAtTime(freq, now, 0.01);
            
            // Gain based on throttle and load
            const baseGain = this.throttle * 0.3 + this.load * 0.4;
            const cylinderGain = baseGain * (0.8 + Math.random() * 0.2);
            this.engineGainNodes[i].gain.setTargetAtTime(cylinderGain, now, 0.02);
            
            // Filter tracking
            this.engineFilters[i].frequency.setTargetAtTime(freq * 2, now, 0.01);
        }
        
        // Body resonance
        const bodyFreq = this.engineRPM / 60 * 0.5; // Half-order vibration
        this.bodyOsc.frequency.setTargetAtTime(bodyFreq, now, 0.05);
        this.bodyGain.gain.setTargetAtTime((this.throttle * 0.2 + this.load * 0.3) * 0.5, now, 0.05);
        
        // Turbo whistle
        if (this.boost > 0) {
            const turboFreq = 1500 + this.boost * 1000 + this.engineRPM * 0.1;
            this.turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.01);
            this.turboGain.gain.setTargetAtTime(this.boost * this.throttle * 0.3, now, 0.02);
            this.turboFilter.frequency.setTargetAtTime(turboFreq, now, 0.01);
        } else {
            this.turboGain.gain.setTargetAtTime(0, now, 0.1);
        }
        
        // Wastegate flutter (on lift at high boost)
        if (this.boost > 0.5 && this.throttle < 0.1 && this.engineRPM > 3000) {
            const flutterFreq = 30 + this.boost * 20;
            this.wastegateOsc.frequency.setTargetAtTime(flutterFreq, now, 0.01);
            this.wastegateGain.gain.setTargetAtTime(this.boost * (1 - this.throttle) * 0.15, now, 0.02);
        } else {
            this.wastegateGain.gain.setTargetAtTime(0, now, 0.1);
        }
        
        // Engine LFO (vibrato from mechanical vibration)
        this.engineLFO.frequency.setTargetAtTime(this.engineRPM / 60 * 0.5, now, 0.1);
        this.engineLFOGain.gain.setTargetAtTime(this.load * 0.02, now, 0.1);
        
        // Anti-lag pops
        if (this.antiLagActive && this.throttle < 0.2 && this.engineRPM > 3500) {
            if (Math.random() < this.options.backfireProbability * 0.1) {
                this.playBackfire(0.5 + Math.random() * 0.5);
            }
        }
        
        // Shift sounds
        if (this.shifting) {
            // Quick throttle cut sound
            for (let i = 0; i < this.options.cylinders; i++) {
                this.engineGainNodes[i].gain.setTargetAtTime(0, now, 0.005);
            }
            // Transmission clunk
            this.playShiftClunk();
        }
        
        // Flat shift - maintain boost
        if (this.flatShifting) {
            this.turboGain.gain.setTargetAtTime(this.boost * 0.8, now, 0.01);
        }
    }

    playShiftClunk() {
        // Generate a quick mechanical clunk
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 80;
        
        const gain = ctx.createGain();
        gain.gain.value = 0.3;
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        
        osc.connect(gain);
        gain.connect(this.transmissionGain);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    }

    updateTireAudio() {
        const now = this.audioContext.currentTime;
        const opts = this.options;
        
        // Base tire noise - always present at speed
        const speedFactor = THREE.MathUtils.clamp(this.speed / 100, 0, 1);
        const baseNoiseGain = speedFactor * 0.3;
        this.tireFilter.frequency.setTargetAtTime(opts.tirePeakFrequency * (0.5 + speedFactor), now, 0.1);
        this.tireNoiseSource.playbackRate.setTargetAtTime(0.5 + speedFactor, now, 0.1);
        
        // Only audible at speed
        this.tireFilter.connect(this.tireGain); // Ensure connected
        
        // Scrub layers based on slip angles
        const frontSlip = Math.abs(this.frontSlipAngle);
        const rearSlip = Math.abs(this.rearSlipAngle);
        const maxSlip = Math.max(frontSlip, rearSlip);
        
        for (let i = 0; i < this.tireScrubSources.length; i++) {
            const layerSlipThreshold = 0.05 + i * 0.1; // 0.05, 0.15, 0.25 rad
            
            if (maxSlip > layerSlipThreshold) {
                const slipExcess = maxSlip - layerSlipThreshold;
                const layerGain = THREE.MathUtils.clamp(slipExcess * 5, 0, 1) * speedFactor;
                
                this.tireScrubGains[i].gain.setTargetAtTime(layerGain * 0.4, now, 0.05);
                this.tireScrubFilters[i].frequency.setTargetAtTime(
                    opts.tirePeakFrequency * (1 + i * 0.5) * (0.8 + maxSlip * 2),
                    now,
                    0.05
                );
                this.tireScrubSources[i].playbackRate.setTargetAtTime(0.8 + maxSlip, now, 0.05);
            } else {
                this.tireScrubGains[i].gain.setTargetAtTime(0, now, 0.1);
            }
        }
        
        // Curb/rumble strip sound
        if (this.onRumbleStrip || this.curbType === 'rumble_strip') {
            const rumbleGain = speedFactor * 0.6;
            // Add low-frequency rumble
            this.tireFilter.frequency.setTargetAtTime(80, now, 0.02);
            this.tireFilter.Q.setTargetAtTime(10, now, 0.02);
        } else if (this.onCurb) {
            const curbGain = speedFactor * 0.4;
            this.tireFilter.frequency.setTargetAtTime(120, now, 0.02);
        }
    }

    updateTransmissionAudio() {
        const now = this.audioContext.currentTime;
        
        // Gear whine frequency based on output shaft speed
        const gearRatio = [3.5, 2.2, 1.5, 1.1, 0.85, 0.7][this.gear - 1] || 1;
        const finalDrive = 3.7;
        const outputSpeed = this.speed / 0.33; // Approx wheel speed rad/s
        const inputSpeed = outputSpeed * gearRatio * finalDrive;
        const whineFreq = inputSpeed / (2 * Math.PI) * 20; // 20 teeth on gear
        
        this.transmissionWhine.frequency.setTargetAtTime(
            THREE.MathUtils.clamp(whineFreq, 50, 2000),
            now,
            0.05
        );
        
        // Whine gain based on load and gear
        const whineGain = this.load * 0.3 * (this.gear <= 3 ? 1.0 : 0.5) * this.options.gearWhineGain;
        this.transmissionGainNode.gain.setTargetAtTime(whineGain, now, 0.1);
        this.transmissionFilter.frequency.setTargetAtTime(whineFreq * 1.5, now, 0.05);
        
        // Diff whine
        const diffFreq = outputSpeed / (2 * Math.PI) * 10;
        this.diffWhine.frequency.setTargetAtTime(THREE.MathUtils.clamp(diffFreq, 30, 500), now, 0.1);
        this.diffGainNode.gain.setTargetAtTime(this.load * 0.15 * this.options.diffWhineGain, now, 0.1);
        
        // Straight-cut whine (race transmission)
        if (this.options.straightCutGain > 0) {
            // Additional harmonics for straight-cut
        }
    }
    
    // Drift-specific audio updates
    updateDriftAudio() {
        const now = this.audioContext.currentTime;
        const driftAngleDeg = Math.abs(this.driftAngle) * (180 / Math.PI);
        const speedKmh = this.speed * 3.6;
        
        // Determine drift phase
        if (this.prevDriftAngle !== undefined) {
            const angleDelta = this.driftAngle - this.prevDriftAngle;
            const angleDeltaDeg = angleDelta * (180 / Math.PI);
            
            if (this.driftPhase === 'idle' && driftAngleDeg > 15) {
                this.driftPhase = 'initiation';
            } else if (Math.abs(angleDeltaDeg) > 3) {
                this.driftPhase = angleDeltaDeg > 0 ? 'building' : 'reducing';
            } else if (driftAngleDeg > 55) {
                this.driftPhase = 'overdriven';
            } else if (driftAngleDeg >= 30 && driftAngleDeg <= 55) {
                this.driftPhase = 'optimal';
            } else if (driftAngleDeg > 15) {
                this.driftPhase = 'hold';
            } else {
                this.driftPhase = 'idle';
            }
        }
        this.prevDriftAngle = this.driftAngle;
        
        // Exhaust crackle/pops on overrun (lift-off at high RPM)
        if (this.exhaustCrackleEnabled && this.throttle < 0.15 && this.targetRPM > 4000 && speedKmh > 40) {
            this.exhaustCrackleTimer += 1/60; // Approx frame time
            
            // Crackle frequency increases with RPM and boost
            const crackleInterval = THREE.MathUtils.lerp(0.8, 0.15, 
                THREE.MathUtils.clamp((this.targetRPM - 3000) / 4000 + (this.boost || 0) * 0.3, 0, 1));
            
            if (this.exhaustCrackleTimer >= crackleInterval) {
                this.exhaustCrackleTimer = 0;
                this.playExhaustCrackle();
            }
        }
        
        // Anti-lag pops during drift (when anti-lag active and off-throttle)
        if (this.antiLagPopsEnabled && this.antiLagActive && this.throttle < 0.2 && this.targetRPM > 3500) {
            if (Math.random() < this.options.backfireProbability * 0.15) {
                this.playBackfire(0.6 + Math.random() * 0.4);
            }
        }
        
        // Engine note enrichment during drift - more aggressive sound
        if (this.driftPhase !== 'idle') {
            // Add slight distortion/growl to engine
            const driftIntensity = THREE.MathUtils.clamp(driftAngleDeg / 60, 0, 1);
            const loadBoost = driftIntensity * 0.3;
            
            // Increase engine gain slightly for more presence
            this.engineGain.gain.setTargetAtTime(
                this.options.engineVolume * (1 + loadBoost * 0.2),
                now, 0.1
            );
            
            // Turbo whistle more prominent during drift
            if (this.boost > 0) {
                this.turboGain.gain.setTargetAtTime(
                    this.boost * this.throttle * 0.4 + driftIntensity * 0.15,
                    now, 0.05
                );
            }
        } else {
            // Return to normal
            this.engineGain.gain.setTargetAtTime(this.options.engineVolume, now, 0.2);
        }
        
        // Tire squeal enhancement during drift
        this.updateDriftTireAudio(now, driftAngleDeg, speedKmh);
        
        // Transition sound - when drift direction changes
        if (this.prevDriftAngle !== undefined && 
            Math.sign(this.driftAngle) !== Math.sign(this.prevDriftAngle) && 
            Math.abs(this.driftAngle) > 0.2) {
            this.playTransitionSound();
        }
        
        // Initiation method audio cues
        if (this.prevDriftPhase === 'idle' && this.driftPhase === 'initiation') {
            this.playInitiationSound(this.driftInitiationMethod);
        }
        
        this.prevDriftPhase = this.driftPhase;
    }
    
    playExhaustCrackle() {
        if (!this.crackleBuffers.length) return;
        
        const buffer = this.crackleBuffers[Math.floor(Math.random() * this.crackleBuffers.length)];
        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        
        const gain = this.audioContext.createGain();
        // Volume based on RPM and boost
        const crackleVol = THREE.MathUtils.clamp((this.targetRPM - 3000) / 5000 + (this.boost || 0) * 0.2, 0.2, 1.0);
        gain.gain.value = crackleVol * 0.5;
        gain.connect(this.engineGain);
        
        // Pitch variation
        source.playbackRate.value = 0.9 + Math.random() * 0.3;
        
        source.connect(gain);
        source.start();
    }
    
    playTransitionSound() {
        // Quick exhaust bark on transition
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 120;
        
        const gain = ctx.createGain();
        gain.gain.value = 0.25;
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 200;
        filter.Q.value = 5;
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.engineGain);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
    }

    // Play sound based on drift initiation method
    playInitiationSound(method) {
        const ctx = this.audioContext;
        const now = ctx.currentTime;
        
        switch (method) {
            case 'handbrake':
                // Sharp hydraulic sound + tire chirp
                this.playHydraulicSound();
                this.playTireChirp(2);
                break;
            case 'clutch_kick':
                // Engine rev spike + tire chirp
                this.playRevSpike();
                this.playTireChirp(1);
                break;
            case 'power_over':
                // Turbo spool + gradual tire breakaway
                this.playTurboSpool();
                break;
            case 'scandinavian_flick':
                // Double chirp (weight transfer left-right)
                this.playTireChirp(1);
                setTimeout(() => this.playTireChirp(1), 150);
                break;
            case 'braking_entry':
                // Brake squeal + turn-in chirp
                this.playBrakeSqueal();
                this.playTireChirp(1);
                break;
            default:
                // Generic initiation chirp
                this.playTireChirp(1);
        }
    }

    playHydraulicSound() {
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 400;
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.engineGain);
        osc.start(now);
        osc.stop(now + 0.12);
    }

    playRevSpike() {
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(400, now + 0.05);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.15);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 300;
        filter.Q.value = 8;
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.engineGain);
        osc.start(now);
        osc.stop(now + 0.2);
    }

    playTurboSpool() {
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(2500, now + 0.3);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.12, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 600;
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.engineGain);
        osc.start(now);
        osc.stop(now + 0.4);
    }

    playTireChirp(count = 1) {
        const ctx = this.audioContext;
        for (let i = 0; i < count; i++) {
            const delay = i * 0.08;
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(1200, now + delay);
            osc.frequency.exponentialRampToValueAtTime(600, now + delay + 0.06);
            
            const gain = ctx.createGain();
            gain.gain.setValueAtTime(0.18, now + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.08);
            
            const filter = ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 1000;
            filter.Q.value = 10;
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.tireGain);
            osc.start(now + delay);
            osc.stop(now + delay + 0.1);
        }
    }

    playBrakeSqueal() {
        const ctx = this.audioContext;
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(2200, now);
        osc.frequency.exponentialRampToValueAtTime(1800, now + 0.15);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 1500;
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.tireGain);
        osc.start(now);
        osc.stop(now + 0.25);
    }
    
    updateDriftTireAudio(now, driftAngleDeg, speedKmh) {
        // Enhanced tire scrub for drift angles
        const rearSlip = Math.abs(this.rearSlipAngle);
        const frontSlip = Math.abs(this.frontSlipAngle);
        const maxSlip = Math.max(frontSlip, rearSlip);
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 120, 0, 1);
        
        // Drift angle adds to effective slip for audio
        const driftSlip = driftAngleDeg / 90; // 0-1 at 90 degrees
        const effectiveSlip = Math.max(maxSlip, driftSlip * 0.6);
        
        // Update scrub layers with drift awareness
        for (let i = 0; i < this.tireScrubSources.length; i++) {
            const layerSlipThreshold = 0.04 + i * 0.09; // More sensitive
            
            if (effectiveSlip > layerSlipThreshold) {
                const slipExcess = effectiveSlip - layerSlipThreshold;
                const layerGain = THREE.MathUtils.clamp(slipExcess * 8, 0, 1) * speedFactor;
                
                // Boost gain for drift - more responsive
                const driftBoost = this.driftPhase === 'optimal' ? 1.8 : 
                                 this.driftPhase === 'overdriven' ? 2.5 :
                                 this.driftPhase === 'initiation' ? 2.0 :
                                 this.driftPhase === 'building' ? 1.6 :
                                 this.driftPhase === 'hold' ? 1.4 : 1.0;
                
                this.tireScrubGains[i].gain.setTargetAtTime(
                    layerGain * 0.6 * driftBoost, 
                    now, 0.02
                );
                
                // Frequency shifts with drift angle - higher pitch = more angle
                const baseFreq = this.options.tirePeakFrequency * (1 + i * 0.45);
                const driftFreqShift = 1 + driftSlip * 1.8;
                this.tireScrubFilters[i].frequency.setTargetAtTime(
                    baseFreq * driftFreqShift,
                    now,
                    0.02
                );
                
                this.tireScrubSources[i].playbackRate.setTargetAtTime(
                    0.7 + effectiveSlip * 1.5,
                    now,
                    0.02
                );
            } else {
                this.tireScrubGains[i].gain.setTargetAtTime(0, now, 0.08);
            }
        }
        
        // Add low-frequency "tire roar" at high drift angles
        if (driftAngleDeg > 30 && speedKmh > 45) {
            const roarGain = THREE.MathUtils.clamp((driftAngleDeg - 30) / 45, 0, 1) * speedFactor * 0.4;
            // This would need a dedicated low-frequency oscillator - using existing tire noise with low filter
            this.tireFilter.frequency.setTargetAtTime(80 + driftSlip * 200, now, 0.03);
            this.tireFilter.Q.setTargetAtTime(4 + driftSlip * 10, now, 0.03);
        }
        
        // Add transition chirp when drift direction changes
        if (this.prevDriftAngle !== undefined && 
            Math.sign(this.driftAngle) !== Math.sign(this.prevDriftAngle) && 
            Math.abs(this.driftAngle) > 0.15) {
            this.playTransitionChirp();
        }
    }
    
    playTransitionChirp() {
        // Quick tire chirp on transition
        const ctx = this.audioContext;
        const now = ctx.currentTime;
        
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1500, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.08);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1200;
        filter.Q.value = 12;
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.tireGain);
        osc.start(now);
        osc.stop(now + 0.12);
    }

    updateSpatialAudio() {
        // Update listener position/orientation
        const listener = this.audioContext.listener;
        if (listener.positionX) {
            // Modern API
            listener.positionX.setTargetAtTime(this.listenerPosition.x, this.audioContext.currentTime, 0.01);
            listener.positionY.setTargetAtTime(this.listenerPosition.y, this.audioContext.currentTime, 0.01);
            listener.positionZ.setTargetAtTime(this.listenerPosition.z, this.audioContext.currentTime, 0.01);
            
            const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.listenerOrientation);
            const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.listenerOrientation);
            
            listener.forwardX.setTargetAtTime(forward.x, this.audioContext.currentTime, 0.01);
            listener.forwardY.setTargetAtTime(forward.y, this.audioContext.currentTime, 0.01);
            listener.forwardZ.setTargetAtTime(forward.z, this.audioContext.currentTime, 0.01);
            
            listener.upX.setTargetAtTime(up.x, this.audioContext.currentTime, 0.01);
            listener.upY.setTargetAtTime(up.y, this.audioContext.currentTime, 0.01);
            listener.upZ.setTargetAtTime(up.z, this.audioContext.currentTime, 0.01);
        }
    }

    // Public API for game state updates
    setEngineState(state) {
        this.targetRPM = state.rpm || this.targetRPM;
        this.throttle = state.throttle || this.throttle;
        this.load = state.load || this.load;
        this.gear = state.gear || this.gear;
        this.boost = state.boost || this.boost;
        this.antiLagActive = state.antiLagActive || false;
        this.shifting = state.shifting || false;
        this.flatShifting = state.flatShifting || false;
    }

    setTireState(state) {
        this.frontSlipAngle = state.frontSlipAngle || 0;
        this.rearSlipAngle = state.rearSlipAngle || 0;
        this.frontSlipRatio = state.frontSlipRatio || 0;
        this.rearSlipRatio = state.rearSlipRatio || 0;
        this.onCurb = state.onCurb || false;
        this.curbType = state.curbType || null;
        this.onRumbleStrip = state.onRumbleStrip || false;
    }

    setVehicleState(state) {
        this.speed = state.speed || 0;
        
        // Update listener position to follow car
        if (state.position) {
            this.listenerPosition.copy(state.position);
            this.listenerPosition.y += 1.1; // Ear height
        }
        if (state.quaternion) {
            this.listenerOrientation.copy(state.quaternion);
        }
    }
    
    setDriftState(state) {
        this.driftAngle = state.driftAngle || 0;
        this.driftPhase = state.driftPhase || this.driftPhase;
        this.driftInitiationMethod = state.driftInitiationMethod || this.driftInitiationMethod;
    }

    setReverbZone(zone) {
        if (!this.reverbNode || zone === this.currentReverbZone) return;
        
        const presets = {
            open: { decay: 0.5, wet: 0.1 },
            tunnel: { decay: 3.0, wet: 0.5 },
            garage: { decay: 1.5, wet: 0.3 },
            grandstand: { decay: 2.5, wet: 0.4 },
        };
        
        const preset = presets[zone] || presets.open;
        this.currentReverbZone = zone;
        
        // Would need to generate new impulse response for different decay times
        // For now just adjust wet level
        if (this.reverbGain) {
            this.reverbGain.gain.setTargetAtTime(preset.wet, this.audioContext.currentTime, 0.5);
        }
    }

    setVolume(category, volume) {
        const gains = {
            master: this.masterGain,
            engine: this.engineGain,
            tire: this.tireGain,
            transmission: this.transmissionGain,
            environment: this.environmentGain,
        };
        
        if (gains[category]) {
            gains[category].gain.setTargetAtTime(volume, this.audioContext.currentTime, 0.1);
        }
    }

    suspend() {
        if (this.audioContext) {
            this.audioContext.suspend();
        }
    }

    resume() {
        if (this.audioContext) {
            this.audioContext.resume();
        }
    }

    getState() {
        return {
            engineRPM: this.engineRPM,
            targetRPM: this.targetRPM,
            initialized: this.initialized,
            audioContextState: this.audioContext?.state,
        };
    }
}