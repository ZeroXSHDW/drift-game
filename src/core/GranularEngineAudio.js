// Granular Engine Audio Synthesis System
// Real-time engine sound with load/RPM layers, gear whine, turbo spool, backfire
import * as THREE from 'three';

export class GranularEngineAudio {
    constructor(audioContext, options = {}) {
        this.audioContext = audioContext;
        this.masterGain = audioContext.createGain();
        this.masterGain.gain.value = options.masterVolume || 0.7;
        this.masterGain.connect(audioContext.destination);
        
        // Engine state
        this.rpm = 800; // idle RPM
        this.targetRpm = 800;
        this.load = 0; // 0-1 throttle position
        this.gear = 1;
        this.maxRpm = options.maxRpm || 8500;
        this.idleRpm = options.idleRpm || 800;
        this.redline = options.redline || 8000;
        this.cylinders = options.cylinders || 6;
        
        // Audio nodes
        this.oscillators = [];
        this.gains = [];
        this.filters = [];
        this.granularBuffers = [];
        this.granularSources = [];
        
        // Load layers (different RPM ranges)
        this.layers = [
            { name: 'idle', rpmRange: [800, 2000], baseFreq: 40, harmonics: [1, 2, 3, 4, 5] },
            { name: 'low', rpmRange: [1500, 3500], baseFreq: 80, harmonics: [1, 2, 3, 4, 5, 6] },
            { name: 'mid', rpmRange: [3000, 5500], baseFreq: 160, harmonics: [1, 2, 3, 4, 5, 6, 7, 8] },
            { name: 'high', rpmRange: [5000, 7500], baseFreq: 320, harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
            { name: 'redline', rpmRange: [7000, 9000], baseFreq: 480, harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] }
        ];
        
        // Gear whine
        this.gearWhine = null;
        this.gearWhineGain = null;
        
        // Turbo
        this.turboSpool = null;
        this.turboGain = null;
        this.turboFilter = null;
        this.turboPsi = 0;
        
        // Backfire
        this.backfireBuffer = null;
        this.backfireGain = null;
        this.lastBackfireTime = 0;
        
        // Exhaust resonance
        this.exhaustResonance = null;
        this.exhaustGain = null;
        
        // Transmission whine
        this.transmissionWhine = null;
        this.transmissionGain = null;
        
        // Initialize
        this._initLayers();
        this._initGearWhine();
        this._initTurbo();
        this._initBackfire();
        this._initExhaustResonance();
        this._initTransmissionWhine();
        
        // Load samples if provided
        if (options.samples) {
            this._loadSamples(options.samples);
        }
        
        // Update interval
        this.updateInterval = null;
        this.start();
    }
    
    _initLayers() {
        this.layers.forEach((layer, layerIndex) => {
            const layerGain = this.audioContext.createGain();
            layerGain.gain.value = 0;
            layerGain.connect(this.masterGain);
            
            const layerFilter = this.audioContext.createBiquadFilter();
            layerFilter.type = 'bandpass';
            layerFilter.Q.value = 2;
            layerFilter.frequency.value = layer.baseFreq * layer.harmonics[0];
            layerFilter.connect(layerGain);
            
            const oscillators = [];
            const gains = [];
            
            layer.harmonics.forEach((harmonic, hIndex) => {
                const osc = this.audioContext.createOscillator();
                osc.type = hIndex === 0 ? 'sawtooth' : 'square';
                osc.frequency.value = layer.baseFreq * harmonic;
                osc.connect(layerFilter);
                oscillators.push(osc);
                
                const gain = this.audioContext.createGain();
                gain.gain.value = 1.0 / (harmonic * 1.5);
                osc.connect(gain);
                gain.connect(layerFilter);
                gains.push(gain);
            });
            
            this.oscillators.push(oscillators);
            this.gains.push(gains);
            this.filters.push(layerFilter);
            
            // Start oscillators
            oscillators.forEach(osc => osc.start());
        });
    }
    
    _initGearWhine() {
        this.gearWhineGain = this.audioContext.createGain();
        this.gearWhineGain.gain.value = 0;
        this.gearWhineGain.connect(this.masterGain);
        
        this.gearWhine = this.audioContext.createOscillator();
        this.gearWhine.type = 'sine';
        this.gearWhine.frequency.value = 800;
        this.gearWhine.connect(this.gearWhineGain);
        this.gearWhine.start();
    }
    
    _initTurbo() {
        this.turboGain = this.audioContext.createGain();
        this.turboGain.gain.value = 0;
        this.turboGain.connect(this.masterGain);
        
        this.turboFilter = this.audioContext.createBiquadFilter();
        this.turboFilter.type = 'highpass';
        this.turboFilter.frequency.value = 2000;
        this.turboFilter.Q.value = 2;
        this.turboFilter.connect(this.turboGain);
        
        // Turbo spool noise
        this.turboSpool = this.audioContext.createBufferSource();
        this._createTurboNoise();
        this.turboSpool.loop = true;
        this.turboSpool.connect(this.turboFilter);
        this.turboSpool.start();
    }
    
    _createTurboNoise() {
        const bufferSize = this.audioContext.sampleRate * 2;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        
        // Generate filtered noise for turbo spool
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            // Low-pass filter for turbo character
            lastOut = lastOut * 0.99 + white * 0.01;
            data[i] = lastOut * 0.3;
        }
        
        this.turboSpool.buffer = buffer;
    }
    
    _initBackfire() {
        this.backfireGain = this.audioContext.createGain();
        this.backfireGain.gain.value = 0;
        this.backfireGain.connect(this.masterGain);
        
        // Create backfire buffer (explosive pop)
        this._createBackfireBuffer();
    }
    
    _createBackfireBuffer() {
        const duration = 0.3;
        const sampleRate = this.audioContext.sampleRate;
        const length = sampleRate * duration;
        this.backfireBuffer = this.audioContext.createBuffer(1, length, sampleRate);
        const data = this.backfireBuffer.getChannelData(0);
        
        for (let i = 0; i < length; i++) {
            const t = i / sampleRate;
            const envelope = Math.exp(-t * 15) * (1 - Math.exp(-t * 100));
            const noise = (Math.random() * 2 - 1) * envelope;
            const tone = Math.sin(2 * Math.PI * 80 * t * Math.exp(-t * 5)) * envelope * 0.5;
            data[i] = (noise + tone) * 0.8;
        }
    }
    
    _initExhaustResonance() {
        this.exhaustGain = this.audioContext.createGain();
        this.exhaustGain.gain.value = 0;
        this.exhaustGain.connect(this.masterGain);
        
        this.exhaustResonance = this.audioContext.createBiquadFilter();
        this.exhaustResonance.type = 'bandpass';
        this.exhaustResonance.frequency.value = 120;
        this.exhaustResonance.Q.value = 10;
        this.exhaustResonance.connect(this.exhaustGain);
        
        // Feed engine fundamental into resonance
        this.oscillators[0][0].connect(this.exhaustResonance);
    }
    
    _initTransmissionWhine() {
        this.transmissionGain = this.audioContext.createGain();
        this.transmissionGain.gain.value = 0;
        this.transmissionGain.connect(this.masterGain);
        
        this.transmissionWhine = this.audioContext.createOscillator();
        this.transmissionWhine.type = 'sine';
        this.transmissionWhine.frequency.value = 1200;
        this.transmissionWhine.connect(this.transmissionGain);
        this.transmissionWhine.start();
    }
    
    async _loadSamples(samples) {
        // Load external samples for more realism
        // samples: { idle: url, low: url, mid: url, high: url, backfire: url, turbo: url }
        for (const [name, url] of Object.entries(samples)) {
            try {
                const response = await fetch(url);
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
                
                if (name === 'backfire') {
                    this.backfireBuffer = audioBuffer;
                } else if (name === 'turbo') {
                    this.turboSpool.buffer = audioBuffer;
                } else {
                    // Store for granular playback
                    this.granularBuffers[name] = audioBuffer;
                }
            } catch (e) {
                console.warn(`Failed to load audio sample: ${name}`, e);
            }
        }
    }
    
    start() {
        if (this.updateInterval) return;
        this.updateInterval = setInterval(() => this._updateAudioParams(), 16); // ~60Hz
    }
    
    stop() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }
        
        // Stop all oscillators
        this.oscillators.forEach(layer => layer.forEach(osc => osc.stop()));
        if (this.gearWhine) this.gearWhine.stop();
        if (this.turboSpool) this.turboSpool.stop();
        if (this.transmissionWhine) this.transmissionWhine.stop();
    }
    
    setRpm(rpm) {
        this.targetRpm = Math.max(this.idleRpm, Math.min(this.maxRpm, rpm));
    }
    
    setLoad(load) {
        this.load = Math.max(0, Math.min(1, load));
    }
    
    setGear(gear) {
        this.gear = Math.max(1, Math.min(6, gear));
    }
    
    setTurboPsi(psi) {
        this.turboPsi = Math.max(0, psi);
    }
    
    triggerBackfire() {
        const now = this.audioContext.currentTime;
        if (now - this.lastBackfireTime < 0.1) return; // Debounce
        
        this.lastBackfireTime = now;
        
        const source = this.audioContext.createBufferSource();
        source.buffer = this.backfireBuffer;
        
        const gain = this.audioContext.createGain();
        gain.gain.value = 0.8 * (0.5 + this.load * 0.5);
        gain.connect(this.masterGain);
        
        // Add pitch variation
        const pitch = this.audioContext.createGain();
        // Can't easily pitch shift buffer source without OfflineAudioContext
        // So we use playbackRate
        source.playbackRate.value = 0.8 + Math.random() * 0.4;
        
        source.connect(gain);
        source.start(now);
        
        // Also trigger a brief volume dip in engine (simulates exhaust pressure drop)
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value * 0.3, now);
        this.masterGain.gain.exponentialRampToValueAtTime(this.masterGain.gain.value, now + 0.05);
    }
    
    _updateAudioParams() {
        // Smooth RPM interpolation
        const rpmDiff = this.targetRpm - this.rpm;
        this.rpm += rpmDiff * 0.15; // Smooth response
        
        const rpmRatio = (this.rpm - this.idleRpm) / (this.redline - this.idleRpm);
        const clampedRatio = Math.max(0, Math.min(1, rpmRatio));
        
        // Fundamental frequency from RPM
        // For 4-stroke: firing frequency = RPM * cylinders / 120
        const fundamentalFreq = this.rpm * this.cylinders / 120;
        
        // Update each layer based on RPM range
        this.layers.forEach((layer, layerIndex) => {
            const [minRpm, maxRpm] = layer.rpmRange;
            const layerRpmRatio = (this.rpm - minRpm) / (maxRpm - minRpm);
            const layerActive = Math.max(0, Math.min(1, layerRpmRatio));
            
            // Crossfade between layers
            let layerVolume = 0;
            if (this.rpm >= minRpm && this.rpm <= maxRpm) {
                layerVolume = 1.0 - Math.abs(layerRpmRatio - 0.5) * 2;
            } else if (this.rpm < minRpm && layerIndex === 0) {
                layerVolume = 1.0; // Idle layer always active at low RPM
            }
            
            // Apply load modulation
            layerVolume *= 0.3 + this.load * 0.7;
            
            // Smooth gain
            const targetGain = layerVolume * layerVolume; // Square for more dynamic range
            const gainNode = this.gains[layerIndex][0]; // Use first gain as master for layer
            if (gainNode) {
                gainNode.gain.setTargetAtTime(targetGain, this.audioContext.currentTime, 0.05);
            }
            
            // Update oscillator frequencies
            this.oscillators[layerIndex].forEach((osc, hIndex) => {
                const harmonic = layer.harmonics[hIndex];
                const targetFreq = fundamentalFreq * harmonic;
                
                // Add slight detune for richness
                const detune = (Math.random() - 0.5) * 2; // cents
                osc.frequency.setTargetAtTime(targetFreq, this.audioContext.currentTime, 0.02);
                osc.detune.setTargetAtTime(detune, this.audioContext.currentTime, 0.1);
            });
            
            // Update filter
            this.filters[layerIndex].frequency.setTargetAtTime(
                fundamentalFreq * layer.harmonics[Math.floor(layer.harmonics.length / 2)],
                this.audioContext.currentTime,
                0.05
            );
        });
        
        // Gear whine - scales with speed and gear
        const speedFactor = this.rpm / this.redline;
        const gearWhineFreq = 400 * this.gear * (0.5 + speedFactor);
        this.gearWhine.frequency.setTargetAtTime(gearWhineFreq, this.audioContext.currentTime, 0.1);
        this.gearWhineGain.gain.setTargetAtTime(
            0.05 * speedFactor * this.load * (this.gear > 1 ? 1 : 0),
            this.audioContext.currentTime,
            0.1
        );
        
        // Turbo spool
        const turboVolume = Math.min(1, this.turboPsi / 20) * this.load * 0.5;
        this.turboGain.gain.setTargetAtTime(turboVolume, this.audioContext.currentTime, 0.2);
        
        // Turbo pitch changes with boost
        if (this.turboSpool.playbackRate) {
            this.turboSpool.playbackRate.setTargetAtTime(
                0.5 + this.turboPsi / 40,
                this.audioContext.currentTime,
                0.3
            );
        }
        
        // Exhaust resonance
        this.exhaustGain.gain.setTargetAtTime(
            0.1 * (0.3 + clampedRatio * 0.7) * (0.5 + this.load * 0.5),
            this.audioContext.currentTime,
            0.1
        );
        this.exhaustResonance.frequency.setTargetAtTime(
            fundamentalFreq * 0.5,
            this.audioContext.currentTime,
            0.05
        );
        
        // Transmission whine (straight-cut gear sound)
        const transFreq = 800 * this.gear * (0.8 + speedFactor * 0.4);
        this.transmissionWhine.frequency.setTargetAtTime(transFreq, this.audioContext.currentTime, 0.1);
        this.transmissionGain.gain.setTargetAtTime(
            0.03 * speedFactor * (this.gear > 1 ? 1 : 0) * (1 - this.load * 0.5),
            this.audioContext.currentTime,
            0.1
        );
        
        // Master volume based on RPM
        this.masterGain.gain.setTargetAtTime(
            0.5 + clampedRatio * 0.5,
            this.audioContext.currentTime,
            0.1
        );
    }
    
    // Granular synthesis for more realistic engine texture
    _playGranularLayer(layerName, rpm, load) {
        const buffer = this.granularBuffers[layerName];
        if (!buffer) return;
        
        // Granular parameters
        const grainSize = 0.05; // 50ms grains
        const overlap = 0.5;
        const density = 20; // grains per second
        
        // This would require a more complex implementation with multiple grain sources
        // For now, we use the oscillator-based approach above
    }
    
    setMasterVolume(volume) {
        this.masterGain.gain.setTargetAtTime(volume, this.audioContext.currentTime, 0.1);
    }
    
    getState() {
        return {
            rpm: this.rpm,
            targetRpm: this.targetRpm,
            load: this.load,
            gear: this.gear,
            turboPsi: this.turboPsi
        };
    }
}

// Integration with main AudioEngine
export class AudioEngine {
    constructor(options = {}) {
        this.enabled = options.enabled !== false;
        this.masterVolume = options.masterVolume || 0.7;
        
        this.audioContext = null;
        this.engineAudio = null;
        this.ambientAudio = null;
        this.tireAudio = null;
        
        this.vehicle = null;
        this.lastRpm = 0;
        this.lastLoad = 0;
        this.lastGear = 1;
        this.lastSpeed = 0;
        
        if (this.enabled) {
            this._initAudioContext();
        }
    }
    
    async _initAudioContext() {
        // Create audio context on user interaction
        document.addEventListener('click', () => this._createContext(), { once: true });
        document.addEventListener('keydown', () => this._createContext(), { once: true });
    }

    // Public entry point used by Game.startSession()/init(). Safe to call any
    // number of times; browsers only allow audio to start from a user gesture,
    // so any failure is non-fatal and the click/keydown listeners created in
    // the constructor will retry on the next interaction.
    init() {
        if (!this.enabled) return;
        if (!this.audioContext) {
            this._createContext().catch((e) => {
                console.warn('Audio engine init deferred:', e);
            });
        } else if (this.audioContext.state === 'suspended') {
            this.audioContext.resume().catch(() => {});
        }
    }
    
    async _createContext() {
        if (this.audioContext) return;
        
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        
        // Resume if suspended
        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }
        
        // Create granular engine audio
        this.engineAudio = new GranularEngineAudio(this.audioContext, {
            masterVolume: this.masterVolume,
            maxRpm: 8500,
            idleRpm: 800,
            redline: 8000,
            cylinders: 6
        });
        
        // Create ambient/tire audio
        this._createAmbientAudio();
        this._createTireAudio();
    }
    
    _createAmbientAudio() {
        // Wind noise based on speed
        this.windGain = this.audioContext.createGain();
        this.windGain.gain.value = 0;
        this.windGain.connect(this.engineAudio.masterGain);
        
        const bufferSize = this.audioContext.sampleRate * 2;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        
        // Generate wind noise
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.1;
        }
        
        this.windSource = this.audioContext.createBufferSource();
        this.windSource.buffer = buffer;
        this.windSource.loop = true;
        this.windSource.connect(this.windGain);
        this.windSource.start();
    }
    
    _createTireAudio() {
        // Tire scrub/squeal sounds
        this.tireGain = this.audioContext.createGain();
        this.tireGain.gain.value = 0;
        this.tireGain.connect(this.engineAudio.masterGain);
        
        // Create tire squeal buffer
        const duration = 1.0;
        const sampleRate = this.audioContext.sampleRate;
        const length = sampleRate * duration;
        this.tireBuffer = this.audioContext.createBuffer(1, length, sampleRate);
        const data = this.tireBuffer.getChannelData(0);
        
        for (let i = 0; i < length; i++) {
            const t = i / sampleRate;
            const freq = 2000 + Math.sin(t * 50) * 500;
            data[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 2) * 0.3;
        }
    }
    
    setVehicle(vehicle) {
        this.vehicle = vehicle;
    }
    
    update(delta) {
        if (!this.enabled || !this.audioContext || !this.vehicle) return;
        
        if (this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        
        const vehicle = this.vehicle;
        const rpm = vehicle.engine?.rpm || 800;
        const load = vehicle.controls?.throttle || 0;
        const gear = vehicle.transmission?.gear || 1;
        const speed = vehicle.getSpeedKmh?.() || 0;
        const turboPsi = vehicle.turbo?.boostPsi || 0;
        
        // Update engine audio
        this.engineAudio.setRpm(rpm);
        this.engineAudio.setLoad(load);
        this.engineAudio.setGear(gear);
        this.engineAudio.setTurboPsi(turboPsi);
        
        // Wind noise
        const speedRatio = Math.min(1, speed / 300);
        this.windGain.gain.setTargetAtTime(
            0.05 * speedRatio * speedRatio,
            this.audioContext.currentTime,
            0.2
        );
        this.windSource.playbackRate.setTargetAtTime(
            0.5 + speedRatio,
            this.audioContext.currentTime,
            0.2
        );
        
        // Tire squeal when sliding
        const maxSlip = Math.max(
            Math.abs(vehicle.wheels?.fl?.slipRatio || 0),
            Math.abs(vehicle.wheels?.fr?.slipRatio || 0),
            Math.abs(vehicle.wheels?.rl?.slipRatio || 0),
            Math.abs(vehicle.wheels?.rr?.slipRatio || 0),
            Math.abs(vehicle.wheels?.fl?.slipAngle || 0),
            Math.abs(vehicle.wheels?.fr?.slipAngle || 0),
            Math.abs(vehicle.wheels?.rl?.slipAngle || 0),
            Math.abs(vehicle.wheels?.rr?.slipAngle || 0)
        );
        
        if (maxSlip > 0.15 && speed > 20) {
            this._playTireSqueal(maxSlip, speed);
        }
        
        // Backfire on lift-off at high RPM
        if (this.lastLoad > 0.5 && load < 0.1 && rpm > 5000 && Math.random() < 0.1) {
            this.engineAudio.triggerBackfire();
        }
        
        this.lastRpm = rpm;
        this.lastLoad = load;
        this.lastGear = gear;
        this.lastSpeed = speed;
    }
    
    _playTireSqueal(slip, speed) {
        const now = this.audioContext.currentTime;
        if (this._lastTireSqueal && now - this._lastTireSqueal < 0.1) return;
        this._lastTireSqueal = now;
        
        const source = this.audioContext.createBufferSource();
        source.buffer = this.tireBuffer;
        
        const gain = this.audioContext.createGain();
        gain.gain.value = Math.min(1, slip * 2) * 0.3;
        gain.connect(this.tireGain);
        
        // Pitch based on speed
        source.playbackRate.value = 0.8 + (speed / 200) * 0.5;
        
        source.connect(gain);
        source.start(now);
    }
    
    setMasterVolume(volume) {
        this.masterVolume = volume;
        if (this.engineAudio) {
            this.engineAudio.setMasterVolume(volume);
        }
    }
    
    dispose() {
        if (this.engineAudio) {
            this.engineAudio.stop();
        }
        if (this.audioContext) {
            this.audioContext.close();
        }
    }
}

export default AudioEngine;