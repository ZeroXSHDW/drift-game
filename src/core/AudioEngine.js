// Audio Engine - Engine synthesis, tire squeal, environmental audio
import * as THREE from 'three';

export class AudioEngine {
    constructor(options = {}) {
        this.options = {
            enabled: options.enabled !== false,
            masterVolume: options.masterVolume !== undefined ? options.masterVolume : 0.5,
            engineVolume: options.engineVolume !== undefined ? options.engineVolume : 0.8,
            tireVolume: options.tireVolume !== undefined ? options.tireVolume : 0.7,
            ambientVolume: options.ambientVolume !== undefined ? options.ambientVolume : 0.5,
            uiVolume: options.uiVolume !== undefined ? options.uiVolume : 0.6,
            spatialAudio: options.spatialAudio !== false,
            dynamicRangeCompression: options.dynamicRangeCompression !== false,
            engineQuality: options.engineQuality || 'high', // low, medium, high
            sampleRate: options.sampleRate || 48000,
            // Tire audio layers (multi-layer tire squeal and rumble)
            tireAudioLayers: options.tireAudioLayers || {
                // Low freq: tire carcass deformation rumble
                rumble:       { freq: [40, 80],     trigger: [0.1, 0.15],     gain: 0.3 },
                // Mid freq: tread block squirm
                squirm:       { freq: [200, 500],   trigger: [0.2, 0.0],      gain: 0.2 },
                // High freq: surface interaction (squeal/chirp)
                squeal:       { freq: [800, 3000],  trigger: [0.3, 0.35],     gain: 0.5 },
                // Surface-specific: gravel crunch, wet hiss, concrete chirp
                surface:      { freq: [100, 800],   trigger: [0, 0],        gain: 0.15 }
            },
            ...options,
        };

        this.audioContext = null;
        this.initialized = false;
        this.listener = null;
        this.panner = null;

        // Master gain chain
        this.masterGain = null;
        this.compressor = null;
        this.limiter = null;

        // Engine sound nodes
        this.engineOscillator = null;
        this.engineGain = null;
        this.engineFilter = null;
        this.subOscillator = null;
        this.subGain = null;
        this.engineHarmonics = [];
        this.engineHarmonicGains = [];

        // Transmission whine
        this.transmissionOscillator = null;
        this.transmissionGain = null;
        this.transmissionFilter = null;

        // Exhaust layers
        this.exhaustOscillator = null;
        this.exhaustGain = null;
        this.exhaustFilter = null;
        this.exhaustPops = [];

        // Tire squeal nodes
        this.squealOscillator = null;
        this.squealGain = null;
        this.squealFilter = null;
        this.scrubOscillator = null;
        this.scrubGain = null;
        this.scrubFilter = null;
        this.tireRumbleOscillator = null;
        this.tireRumbleGain = null;

        // Environmental
        this.windGain = null;
        this.windOscillator = null;
        this.windFilter = null;

        // Turbo / backfire
        this.turboGain = null;
        this.turboOscillator = null;
        this.turboFilter = null;
        this.wastegateGain = null;
        this.backfireGain = null;

        // Rain audio
        this.rainGain = null;
        this.rainOscillator = null;
        this.rainFilter = null;

        // Interior/exterior mode
        this.interiorMode = false;
        this.interiorFilter = null;
        this.interiorGain = null;

        // Spatial audio
        this.enginePanner = null;
        this.tirePanner = null;
        this.exhaustPanner = null;

        // State
        this.currentRPM = 800;
        this.maxRPM = 7000;
        this.throttle = 0;
        this.prevThrottle = 0;
        this.slipAmount = 0;
        this.scrubAmount = 0;
        this.speed = 0;
        this.gear = 1;
        this.hasTurbo = false;
        this.boostPressure = 0;
        this.prevBoostPressure = 0;
        this.vehicle = null;
        this.engineProfile = null;

        // Car sound profile
        this.engineProfile = null;

        // Audio buffers for samples
        this.backfireBuffer = null;
        this.shiftClunkBuffer = null;
        this.collisionBuffers = [];

        // Update loop
        this.updateInterval = null;
    }

    init() {
        if (!this.options.enabled) {
            return;
        }
        if (this.initialized) {
            return;
        }

        try {
            const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextCtor) {
                console.warn('Web Audio API not supported');
                return;
            }

            // Defer AudioContext creation until first user gesture; creating it
            // synchronously at init() (called during startup before any gesture)
            // triggers Chrome's autoplay-policy warning and a permanently suspended
            // context. Everything that needs the context moves behind the gesture.
            const boot = () => {
                if (this.initialized) {
                    return;
                }
                if (!this.audioContext) {
                    this.audioContext = new AudioContextCtor({
                        sampleRate: this.options.sampleRate,
                        latencyHint: 'interactive',
                    });
                }
                this.initialized = true;

                this.initMasterChain();
                this.initEngineSound();
                this.initTransmissionWhine();
                this.initExhaust();
                this.initTireSounds();
                this.initWind();
                this.initTurbo();
                this.initRain();
                this.initSpatialAudio();
                this.generateSampleBuffers();
                if (this.audioContext.state === 'suspended') {
                    this.audioContext.resume();
                }
            };

            // If init() is (re-)called after a gesture already happened, boot now;
            // otherwise wait for the first click / keydown.
            if (typeof document !== 'undefined' && document.hasFocus && document.hasFocus()) {
                // A focus check is not a user gesture; still defer to be safe.
            }
            const startOnGesture = () => {
                boot();
                window.removeEventListener('click', startOnGesture);
                window.removeEventListener('keydown', startOnGesture);
            };
            window.addEventListener('click', startOnGesture, { once: false });
            window.addEventListener('keydown', startOnGesture, { once: false });

            // Start update loop
            this.startUpdateLoop();
        } catch (e) {
            console.warn('Audio engine failed to initialize:', e);
        }
    }

    initMasterChain() {
        if (!this.audioContext) {
            return;
        }

        // Master gain
        this.masterGain = this.audioContext.createGain();
        this.masterGain.gain.value = this.options.masterVolume;

        // Compressor for dynamic range control
        if (this.options.dynamicRangeCompression) {
            this.compressor = this.audioContext.createDynamicsCompressor();
            this.compressor.threshold.value = -24;
            this.compressor.knee.value = 30;
            this.compressor.ratio.value = 12;
            this.compressor.attack.value = 0.003;
            this.compressor.release.value = 0.25;
            this.masterGain.connect(this.compressor);
            this.compressor.connect(this.audioContext.destination);
        } else {
            this.masterGain.connect(this.audioContext.destination);
        }

        // Limiter (hard clipping prevention)
        this.limiter = this.audioContext.createDynamicsCompressor();
        this.limiter.threshold.value = -3;
        this.limiter.knee.value = 0;
        this.limiter.ratio.value = 20;
        this.limiter.attack.value = 0;
        this.limiter.release.value = 0.1;
        if (this.compressor) {
            this.compressor.connect(this.limiter);
            this.limiter.connect(this.audioContext.destination);
        } else {
            this.masterGain.connect(this.limiter);
            this.limiter.connect(this.audioContext.destination);
        }

        // Create listener for spatial audio
        this.listener = this.audioContext.listener;
    }

    initEngineSound() {
        if (!this.audioContext) {
            return;
        }

        // Main engine oscillator (fundamental)
        this.engineOscillator = this.audioContext.createOscillator();
        this.engineOscillator.type = 'sawtooth';

        this.engineFilter = this.audioContext.createBiquadFilter();
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.value = 200;
        this.engineFilter.Q.value = 3;

        this.engineGain = this.audioContext.createGain();
        this.engineGain.gain.value = 0;

        // Sub-oscillator for bass rumble
        this.subOscillator = this.audioContext.createOscillator();
        this.subOscillator.type = 'sine';
        this.subGain = this.audioContext.createGain();
        this.subGain.gain.value = 0;

        // Harmonic oscillators for richer engine sound
        const harmonicRatios = [2, 3, 4, 5, 6, 7, 8];
        harmonicRatios.forEach((ratio, i) => {
            const osc = this.audioContext.createOscillator();
            osc.type = i < 3 ? 'sawtooth' : 'square';
            const gain = this.audioContext.createGain();
            gain.gain.value = 0;
            const filter = this.audioContext.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 5000;
            filter.Q.value = 1;

            osc.connect(filter);
            filter.connect(gain);
            if (this.options.spatialAudio && this.enginePanner) {
                gain.connect(this.enginePanner);
            } else {
                gain.connect(this.masterGain);
            }

            this.engineHarmonics.push({ osc, filter, gain, ratio });
            osc.start();
        });

        // Connect main chain
        this.engineOscillator.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);

        this.subOscillator.connect(this.subGain);

        if (this.options.spatialAudio && this.enginePanner) {
            this.engineGain.connect(this.enginePanner);
            this.subGain.connect(this.enginePanner);
        } else {
            this.engineGain.connect(this.masterGain);
            this.subGain.connect(this.masterGain);
        }

        this.engineOscillator.start();
        this.subOscillator.start();

        // Initialize tire audio layers
        this.initTireAudioLayers();
    }

    initTireAudioLayers() {
        const tireAudioLayers = this.options.tireAudioLayers;

        // Rumble layer (low freq: tire deformation)
        if (tireAudioLayers.rumble) {
            this.tireRumbleOscillator = this.audioContext.createOscillator();
            this.tireRumbleOscillator.type = 'triangle';
            this.tireRumbleGain = this.audioContext.createGain();
            this.tireRumbleGain.gain.value = 0;
            this.tireRumbleOscillator.connect(this.tireRumbleGain);
            this.tireRumbleGain.connect(this.masterGain);
        }

        // Squirm layer (mid freq: tread block squirm)
        if (tireAudioLayers.squirm) {
            this.scrubOscillator = this.audioContext.createOscillator();
            this.scrubOscillator.type = 'triangle';
            this.scrubGain = this.audioContext.createGain();
            this.scrubGain.gain.value = 0;
            this.scrubOscillator.connect(this.scrubGain);
            this.scrubGain.connect(this.masterGain);
        }

        // Squeal layer (high freq: surface interaction)
        if (tireAudioLayers.squeal) {
            this.squealOscillator = this.audioContext.createOscillator();
            this.squealOscillator.type = 'square';
            this.squealFilter = this.audioContext.createBiquadFilter();
            this.squealFilter.type = 'bandpass';
            this.squealGain = this.audioContext.createGain();
            this.squealGain.gain.value = 0;
            this.squealOscillator.connect(this.squealFilter);
            this.squealFilter.connect(this.squealGain);
            this.squealGain.connect(this.masterGain);
        }

        // Surface layer (varies by surface type)
        if (tireAudioLayers.surface) {
            this.surfaceOscillator = this.audioContext.createOscillator();
            this.surfaceOscillator.type = 'noise';
            this.surfaceGain = this.audioContext.createGain();
            this.surfaceGain.gain.value = 0;
            this.surfaceOscillator.connect(this.surfaceGain);
            this.surfaceGain.connect(this.masterGain);
        }
    }

    initTransmissionWhine() {
        if (!this.audioContext) {
            return;
        }

        this.transmissionOscillator = this.audioContext.createOscillator();
        this.transmissionOscillator.type = 'sine';

        this.transmissionFilter = this.audioContext.createBiquadFilter();
        this.transmissionFilter.type = 'bandpass';
        this.transmissionFilter.frequency.value = 800;
        this.transmissionFilter.Q.value = 10;

        this.transmissionGain = this.audioContext.createGain();
        this.transmissionGain.gain.value = 0;

        this.transmissionOscillator.connect(this.transmissionFilter);
        this.transmissionFilter.connect(this.transmissionGain);

        if (this.options.spatialAudio && this.enginePanner) {
            this.transmissionGain.connect(this.enginePanner);
        } else {
            this.transmissionGain.connect(this.masterGain);
        }

        this.transmissionOscillator.start();
    }

    initExhaust() {
        if (!this.audioContext) {
            return;
        }

        // Exhaust rumble
        this.exhaustOscillator = this.audioContext.createOscillator();
        this.exhaustOscillator.type = 'square';

        this.exhaustFilter = this.audioContext.createBiquadFilter();
        this.exhaustFilter.type = 'lowpass';
        this.exhaustFilter.frequency.value = 150;
        this.exhaustFilter.Q.value = 2;

        this.exhaustGain = this.audioContext.createGain();
        this.exhaustGain.gain.value = 0;

        this.exhaustOscillator.connect(this.exhaustFilter);
        this.exhaustFilter.connect(this.exhaustGain);

        if (this.options.spatialAudio && this.exhaustPanner) {
            this.exhaustGain.connect(this.exhaustPanner);
        } else {
            this.exhaustGain.connect(this.masterGain);
        }

        this.exhaustOscillator.start();
    }

    initTireSounds() {
        if (!this.audioContext) {
            return;
        }

        // High-pitched squeal (peak slip angle)
        this.squealOscillator = this.audioContext.createOscillator();
        this.squealOscillator.type = 'square';

        this.squealFilter = this.audioContext.createBiquadFilter();
        this.squealFilter.type = 'bandpass';
        this.squealFilter.frequency.value = 3000;
        this.squealFilter.Q.value = 5;

        this.squealGain = this.audioContext.createGain();
        this.squealGain.gain.value = 0;

        this.squealOscillator.connect(this.squealFilter);
        this.squealFilter.connect(this.squealGain);

        // Mid-range scrub (sustained sliding)
        this.scrubOscillator = this.audioContext.createOscillator();
        this.scrubOscillator.type = 'sawtooth';

        this.scrubFilter = this.audioContext.createBiquadFilter();
        this.scrubFilter.type = 'bandpass';
        this.scrubFilter.frequency.value = 800;
        this.scrubFilter.Q.value = 3;

        this.scrubGain = this.audioContext.createGain();
        this.scrubGain.gain.value = 0;

        this.scrubOscillator.connect(this.scrubFilter);
        this.scrubFilter.connect(this.scrubGain);

        // Low rumble (tire deformation)
        this.tireRumbleOscillator = this.audioContext.createOscillator();
        this.tireRumbleOscillator.type = 'sine';

        this.tireRumbleGain = this.audioContext.createGain();
        this.tireRumbleGain.gain.value = 0;

        this.tireRumbleOscillator.connect(this.tireRumbleGain);

        // Chirp/transient layer (drift initiation, transitions)
        this.chirpOscillator = this.audioContext.createOscillator();
        this.chirpOscillator.type = 'triangle';

        this.chirpFilter = this.audioContext.createBiquadFilter();
        this.chirpFilter.type = 'bandpass';
        this.chirpFilter.frequency.value = 1500;
        this.chirpFilter.Q.value = 4;

        this.chirpGain = this.audioContext.createGain();
        this.chirpGain.gain.value = 0;
        this.chirpActive = false;
        this.chirpDecay = 0;

        this.chirpOscillator.connect(this.chirpFilter);
        this.chirpFilter.connect(this.chirpGain);

        // Front tire chirp (turn-in feedback, light and brief)
        this.frontChirpOscillator = this.audioContext.createOscillator();
        this.frontChirpOscillator.type = 'sine';

        this.frontChirpFilter = this.audioContext.createBiquadFilter();
        this.frontChirpFilter.type = 'bandpass';
        this.frontChirpFilter.frequency.value = 2200;
        this.frontChirpFilter.Q.value = 5;

        this.frontChirpGain = this.audioContext.createGain();
        this.frontChirpGain.gain.value = 0;

        this.frontChirpOscillator.connect(this.frontChirpFilter);
        this.frontChirpFilter.connect(this.frontChirpGain);

        // Surface texture layer (rumble strips, asphalt texture)
        this.textureOscillator = this.audioContext.createOscillator();
        this.textureOscillator.type = 'sawtooth';

        this.textureFilter = this.audioContext.createBiquadFilter();
        this.textureFilter.type = 'bandpass';
        this.textureFilter.frequency.value = 120;
        this.textureFilter.Q.value = 2;

        this.textureGain = this.audioContext.createGain();
        this.textureGain.gain.value = 0;

        this.textureOscillator.connect(this.textureFilter);
        this.textureFilter.connect(this.textureGain);

        // Connect all to panner or master
        const connectTo =
            this.options.spatialAudio && this.tirePanner ? this.tirePanner : this.masterGain;

        this.squealGain.connect(connectTo);
        this.scrubGain.connect(connectTo);
        this.tireRumbleGain.connect(connectTo);
        this.chirpGain.connect(connectTo);
        this.frontChirpGain.connect(connectTo);
        this.textureGain.connect(connectTo);

        this.squealOscillator.start();
        this.scrubOscillator.start();
        this.tireRumbleOscillator.start();
        this.chirpOscillator.start();
        this.frontChirpOscillator.start();
        this.textureOscillator.start();
        this.chirpOscillator.start();
        this.textureOscillator.start();

        // Surface type tracking
        this.currentSurface = 'asphalt';
        this.surfaceRoughness = 0.3;
    }

    initWind() {
        if (!this.audioContext) {
            return;
        }

        this.windOscillator = this.audioContext.createOscillator();
        this.windOscillator.type = 'sawtooth';

        this.windFilter = this.audioContext.createBiquadFilter();
        this.windFilter.type = 'lowpass';
        this.windFilter.frequency.value = 400;

        this.windGain = this.audioContext.createGain();
        this.windGain.gain.value = 0;

        this.windOscillator.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.masterGain);

        this.windOscillator.start();
    }

    initTurbo() {
        if (!this.audioContext) {
            return;
        }

        // Turbo whistle
        this.turboOscillator = this.audioContext.createOscillator();
        this.turboOscillator.type = 'sine';

        this.turboFilter = this.audioContext.createBiquadFilter();
        this.turboFilter.type = 'bandpass';
        this.turboFilter.frequency.value = 1200;
        this.turboFilter.Q.value = 8;

        this.turboGain = this.audioContext.createGain();
        this.turboGain.gain.value = 0;

        this.turboOscillator.connect(this.turboFilter);
        this.turboFilter.connect(this.turboGain);

        // Wastegate flutter
        this.wastegateGain = this.audioContext.createGain();
        this.wastegateGain.gain.value = 0;

        if (this.options.spatialAudio && this.enginePanner) {
            this.turboGain.connect(this.enginePanner);
            this.wastegateGain.connect(this.enginePanner);
        } else {
            this.turboGain.connect(this.masterGain);
            this.wastegateGain.connect(this.masterGain);
        }

        this.turboOscillator.start();
    }

    initRain() {
        if (!this.audioContext) {
            return;
        }

        this.rainOscillator = this.audioContext.createOscillator();
        this.rainOscillator.type = 'sawtooth';

        this.rainFilter = this.audioContext.createBiquadFilter();
        this.rainFilter.type = 'highpass';
        this.rainFilter.frequency.value = 3000;

        this.rainGain = this.audioContext.createGain();
        this.rainGain.gain.value = 0;

        this.rainOscillator.connect(this.rainFilter);
        this.rainFilter.connect(this.rainGain);
        this.rainGain.connect(this.masterGain);

        this.rainOscillator.start();
    }

    initSpatialAudio() {
        if (!this.audioContext || !this.options.spatialAudio) {
            return;
        }

        // Engine panner (positioned at engine)
        this.enginePanner = this.audioContext.createPanner();
        this.enginePanner.panningModel = 'HRTF';
        this.enginePanner.distanceModel = 'inverse';
        this.enginePanner.refDistance = 1;
        this.enginePanner.maxDistance = 100;
        this.enginePanner.rolloffFactor = 1;
        this.enginePanner.coneInnerAngle = 360;
        this.enginePanner.coneOuterAngle = 360;
        this.enginePanner.coneOuterGain = 0;
        this.enginePanner.connect(this.masterGain);

        // Tire panner (positioned at rear wheels)
        this.tirePanner = this.audioContext.createPanner();
        this.tirePanner.panningModel = 'HRTF';
        this.tirePanner.distanceModel = 'inverse';
        this.tirePanner.refDistance = 2;
        this.tirePanner.maxDistance = 50;
        this.tirePanner.rolloffFactor = 1.5;
        this.tirePanner.connect(this.masterGain);

        // Exhaust panner (positioned at rear)
        this.exhaustPanner = this.audioContext.createPanner();
        this.exhaustPanner.panningModel = 'HRTF';
        this.exhaustPanner.distanceModel = 'inverse';
        this.exhaustPanner.refDistance = 1;
        this.exhaustPanner.maxDistance = 80;
        this.exhaustPanner.rolloffFactor = 1.2;
        this.exhaustPanner.connect(this.masterGain);
    }

    generateSampleBuffers() {
        if (!this.audioContext) {
            return;
        }

        // Backfire buffer
        const backfireSize = this.audioContext.sampleRate * 0.4;
        this.backfireBuffer = this.audioContext.createBuffer(
            1,
            backfireSize,
            this.audioContext.sampleRate
        );
        const backfireData = this.backfireBuffer.getChannelData(0);
        for (let i = 0; i < backfireSize; i++) {
            const t = i / this.audioContext.sampleRate;
            // Sharp initial crack followed by low rumble
            backfireData[i] =
                (Math.sin(200 * t * Math.PI * 2) * Math.exp(-t * 8) +
                    Math.sin(80 * t * Math.PI * 2) * Math.exp(-t * 3)) *
                0.4;
        }

        // Shift clunk buffer
        const shiftSize = this.audioContext.sampleRate * 0.08;
        this.shiftClunkBuffer = this.audioContext.createBuffer(
            1,
            shiftSize,
            this.audioContext.sampleRate
        );
        const shiftData = this.shiftClunkBuffer.getChannelData(0);
        for (let i = 0; i < shiftSize; i++) {
            shiftData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (shiftSize * 0.05)) * 0.3;
        }

        // Collision buffers (multiple variations)
        for (let v = 0; v < 3; v++) {
            const collSize = this.audioContext.sampleRate * 0.15;
            const buffer = this.audioContext.createBuffer(
                1,
                collSize,
                this.audioContext.sampleRate
            );
            const data = buffer.getChannelData(0);
            for (let i = 0; i < collSize; i++) {
                data[i] =
                    (Math.random() * 2 - 1) * Math.exp(-i / (collSize * 0.1)) * (0.5 + v * 0.2);
            }
            this.collisionBuffers.push(buffer);
        }
    }

    startUpdateLoop() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
        this.updateInterval = setInterval(() => this.updateAudioParams(), 16); // ~60Hz
    }

    updateAudioParams() {
        if (!this.initialized || !this.audioContext) {
            return;
        }

        const now = this.audioContext.currentTime;
        const smoothTime = 0.05;

        // Update engine harmonics based on RPM and throttle
        if (this.engineProfile) {
            this.updateEngineHarmonics(now, smoothTime);
        }

        // Update transmission whine based on speed and gear
        this.updateTransmissionWhine(now, smoothTime);

        // Update exhaust based on RPM and throttle
        this.updateExhaust(now, smoothTime);

        // Update turbo sounds
        this.updateTurbo(now, smoothTime);

        // Update tire audio layers
        if (this.vehicle) {
            this.updateTireAudio(now, smoothTime,
                this.vehicle.tireModels?.fl?.slipRatio ?? 0,
                this.vehicle.tireModels?.fl?.slipAngle ?? 0,
                this.vehicle.surfaceType || 'asphalt');
        }

        // Check for backfire conditions
        this.checkBackfire();

        // Check for wastegate flutter

    playBackfire() {
        if (!this.initialized || !this.backfireBuffer) {
            return;
        }
        const now = this.audioContext.currentTime;
        const source = this.audioContext.createBufferSource();
        source.buffer = this.backfireBuffer;
        const gainNode = this.audioContext.createGain();
        gainNode.gain.value = 0.3 * this.options.engineVolume;
        source.connect(gainNode);
        gainNode.connect(this.masterGain);
        source.start(now);
    }

    playExhaustPop() {
        if (!this.initialized || !this.turboGain) {
            return;
        }
        // Create a quick pop using the turbo oscillator
        const popOscillator = this.audioContext.createOscillator();
        popOscillator.type = 'triangle';
        popOscillator.frequency.value = 400 + Math.random() * 200;
        const popGain = this.audioContext.createGain();
        popGain.gain.value = 0.2 * this.options.engineVolume;
        popOscillator.connect(popGain);
        popGain.connect(this.turboGain);
        popOscillator.start();
        // Fade out quickly
        const now = this.audioContext.currentTime;
        popGain.gain.setTargetAtTime(0, now, 0.1);
    }

        this.checkWastegate();

        // Update spatial positions
        if (this.options.spatialAudio && this.vehicle) {
            this.updateSpatialPositions();
        }

        // Update interior filter
        if (this.interiorMode && this.interiorFilter) {
            this.updateInteriorFilter();
        }
    }

    updateEngineHarmonics(now, smoothTime) {
        const normRPM = this.currentRPM / this.maxRPM;
        const baseFreq = this.engineProfile.baseFreq || 40;
        const freq = baseFreq + normRPM * (this.engineProfile.maxFreq || 400);

        // Fundamental
        this.engineOscillator.frequency.setTargetAtTime(freq, now, smoothTime);
        this.engineFilter.frequency.setTargetAtTime(200 + normRPM * 3000, now, 0.1);

        // Sub bass
        this.subOscillator.frequency.setTargetAtTime(freq * 0.5, now, smoothTime);

        // Harmonics
        this.engineHarmonics.forEach((h, i) => {
            const harmonicFreq = freq * h.ratio;
            const harmonicGain = this.engineProfile.harmonicGains?.[i] || 1 / (h.ratio * 2);

            h.osc.frequency.setTargetAtTime(harmonicFreq, now, smoothTime);
            h.gain.gain.setTargetAtTime(
                harmonicGain * this.throttle * this.options.engineVolume * 0.15,
                now,
                smoothTime
            );
            h.filter.frequency.setTargetAtTime(2000 + normRPM * 4000, now, 0.1);
        });

        // Main engine gain
        const mainGain =
            this.throttle * (this.engineProfile.mainGain || 0.4) * this.options.engineVolume;
        this.engineGain.gain.setTargetAtTime(mainGain, now, smoothTime);
        this.subGain.gain.setTargetAtTime(
            this.throttle * (this.engineProfile.subGain || 0.3) * this.options.engineVolume,
            now,
            smoothTime
        );
    }

    updateTransmissionWhine(now, smoothTime) {
        if (!this.transmissionOscillator) {
            return;
        }

        // Transmission whine based on speed and gear
        const speedFactor = this.speed / 250; // Normalize to ~250 km/h
        const gearFactor = this.gear / 6;
        const whineFreq = 400 + speedFactor * 1200 + gearFactor * 300;
        const whineGain =
            Math.min(speedFactor * 0.15 * this.throttle, 0.12) * this.options.engineVolume;

        this.transmissionOscillator.frequency.setTargetAtTime(whineFreq, now, smoothTime);
        this.transmissionFilter.frequency.setTargetAtTime(whineFreq, now, smoothTime);
        this.transmissionGain.gain.setTargetAtTime(whineGain, now, smoothTime);
    }

    updateTireAudio(now, smoothTime, slipRatio, slipAngle, surfaceType) {
        const tireAudioLayers = this.options.tireAudioLayers || {};

        // Rumble layer (low freq: tire deformation)
        if (this.tireRumbleOscillator && tireAudioLayers.rumble) {
            const [minFreq, maxFreq] = tireAudioLayers.rumble.freq;
            const [minTrigger, maxTrigger] = tireAudioLayers.rumble.trigger;
            const trigger = slipRatio > minTrigger || slipAngle > maxTrigger;
            const freq = minFreq + (maxFreq - minFreq) * (Math.abs(slipRatio) + Math.abs(slipAngle)) * 0.5;
            const gain = tireAudioLayers.rumble.gain * this.options.tireVolume;

            if (trigger) {
                this.tireRumbleOscillator.frequency.setTargetAtTime(freq, now, smoothTime);
                this.tireRumbleOscillator.start();
                this.tireRumbleGain.gain.setTargetAtTime(gain, now, smoothTime);
            } else {
                this.tireRumbleGain.gain.setTargetAtTime(0, now, smoothTime * 2);
                this.tireRumbleOscillator.stop();
            }
        }

        // Squirm layer (mid freq: tread block squirm)
        if (this.scrubOscillator && tireAudioLayers.squirm) {
            const [minFreq, maxFreq] = tireAudioLayers.squirm.freq;
            const [minTrigger, maxTrigger] = tireAudioLayers.squirm.trigger;
            const trigger = slipAngle > minTrigger;
            const freq = minFreq + (maxFreq - minFreq) * Math.abs(slipAngle);
            const gain = tireAudioLayers.squirm.gain * this.options.tireVolume;

            if (trigger) {
                this.scrubOscillator.frequency.setTargetAtTime(freq, now, smoothTime);
                this.scrubOscillator.start();
                this.scrubGain.gain.setTargetAtTime(gain, now, smoothTime);
            } else {
                this.scrubGain.gain.setTargetAtTime(0, now, smoothTime * 2);
                this.scrubOscillator.stop();
            }
        }

        // Squeal layer (high freq: surface interaction)
        if (this.squealOscillator && tireAudioLayers.squeal) {
            const [minFreq, maxFreq] = tireAudioLayers.squeal.freq;
            const [minTrigger, maxTrigger] = tireAudioLayers.squeal.trigger;
            const trigger = slipRatio > minTrigger || slipAngle > maxTrigger;
            const freq = minFreq + (maxFreq - minFreq) * (Math.abs(slipRatio) + Math.abs(slipAngle)) * 0.5;
            const gain = tireAudioLayers.squeal.gain * this.options.tireVolume;

            if (trigger) {
                this.squealOscillator.frequency.setTargetAtTime(freq, now, smoothTime);
                this.squealOscillator.start();
                this.squealGain.gain.setTargetAtTime(gain, now, smoothTime);
            } else {
                this.squealGain.gain.setTargetAtTime(0, now, smoothTime * 2);
                this.squealOscillator.stop();
            }
        }

        // Surface layer (varies by surface type)
        if (this.surfaceOscillator && tireAudioLayers.surface) {
            const [minFreq, maxFreq] = tireAudioLayers.surface.freq;
            const [minTrigger, maxTrigger] = tireAudioLayers.surface.trigger;
            const surfaceTrigger = surfaceType !== 'asphalt';
            const freq = minFreq + (maxFreq - minFreq) * 0.5;
            const gain = tireAudioLayers.surface.gain * this.options.tireVolume;

            if (surfaceTrigger) {
                this.surfaceOscillator.frequency.setTargetAtTime(freq, now, smoothTime);
                this.surfaceOscillator.start();
                this.surfaceGain.gain.setTargetAtTime(gain, now, smoothTime);
            } else {
                this.surfaceGain.gain.setTargetAtTime(0, now, smoothTime * 2);
                this.surfaceOscillator.stop();
            }
        }
    }

    updateExhaust(now, smoothTime) {
        if (!this.turboOscillator || !this.hasTurbo) {
            return;
        }

        const turboFreq = 800 + this.boostPressure * 1200;
        const turboGain = this.boostPressure * 0.15 * this.options.engineVolume;

        this.turboOscillator.frequency.setTargetAtTime(turboFreq, now, smoothTime);
        this.turboFilter.frequency.setTargetAtTime(turboFreq, now, smoothTime);
        this.turboGain.gain.setTargetAtTime(turboGain, now, smoothTime);
    }

    checkBackfire() {
        // Backfire on sudden throttle release at high RPM
        if (this.prevThrottle > 0.7 && this.throttle < 0.3 && this.currentRPM > this.maxRPM * 0.6) {
            if (Math.random() < 0.7) {
                // 70% chance
                this.playBackfire();
            }
        }
        // Exhaust pops on lift-off (anti-lag style)
        if (this.prevThrottle > 0.5 && this.throttle < 0.2 && this.currentRPM > 3000) {
            if (Math.random() < 0.5) {
                this.playExhaustPop();
            }
        }
        this.prevThrottle = this.throttle;
    }

    checkWastegate() {
        // Wastegate flutter on sudden boost drop
        if (this.prevBoostPressure > 0.5 && this.boostPressure < this.prevBoostPressure * 0.5) {
            this.playWastegateFlutter();
        }
        this.prevBoostPressure = this.boostPressure;
    }

    playWastegateFlutter() {
        if (!this.initialized || !this.wastegateGain) {
            return;
        }

        const flutterCount = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < flutterCount; i++) {
            setTimeout(() => {
                if (!this.initialized) {
                    return;
                }

                const bufferSize = this.audioContext.sampleRate * 0.05;
                const buffer = this.audioContext.createBuffer(
                    1,
                    bufferSize,
                    this.audioContext.sampleRate
                );
                const data = buffer.getChannelData(0);

                for (let j = 0; j < bufferSize; j++) {
                    const t = j / this.audioContext.sampleRate;
                    data[j] = Math.sin(2000 * t * Math.PI * 2) * Math.exp(-t * 50) * 0.2;
                }

                const source = this.audioContext.createBufferSource();
                source.buffer = buffer;
                const gainNode = this.audioContext.createGain();
                gainNode.gain.value = 0.15;
                source.connect(gainNode);
                gainNode.connect(this.wastegateGain);
                source.start();
            }, i * 30);
        }
    }

    updateSpatialPositions() {
        if (!this.vehicle) {
            return;
        }
        if (!this.vehicle.position || !this.vehicle.quaternion) {
            return;
        }

        const pos = this.vehicle.position;
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.vehicle.quaternion);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.vehicle.quaternion);
        const _right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.vehicle.quaternion);

        // Engine position (front of car)
        const enginePos = pos
            .clone()
            .add(forward.clone().multiplyScalar(-1.5))
            .add(up.clone().multiplyScalar(0.3));
        this.enginePanner.positionX.setValueAtTime(enginePos.x, this.audioContext.currentTime);
        this.enginePanner.positionY.setValueAtTime(enginePos.y, this.audioContext.currentTime);
        this.enginePanner.positionZ.setValueAtTime(enginePos.z, this.audioContext.currentTime);
        this.enginePanner.orientationX.setValueAtTime(forward.x, this.audioContext.currentTime);
        this.enginePanner.orientationY.setValueAtTime(forward.y, this.audioContext.currentTime);
        this.enginePanner.orientationZ.setValueAtTime(forward.z, this.audioContext.currentTime);

        // Exhaust position (rear of car)
        const exhaustPos = pos
            .clone()
            .add(forward.clone().multiplyScalar(2.5))
            .add(up.clone().multiplyScalar(0.2));
        this.exhaustPanner.positionX.setValueAtTime(exhaustPos.x, this.audioContext.currentTime);
        this.exhaustPanner.positionY.setValueAtTime(exhaustPos.y, this.audioContext.currentTime);
        this.exhaustPanner.positionZ.setValueAtTime(exhaustPos.z, this.audioContext.currentTime);

        // Tire position (rear wheels average)
        const tirePos = pos
            .clone()
            .add(forward.clone().multiplyScalar(1.5))
            .add(up.clone().multiplyScalar(0.1));
        this.tirePanner.positionX.setValueAtTime(tirePos.x, this.audioContext.currentTime);
        this.tirePanner.positionY.setValueAtTime(tirePos.y, this.audioContext.currentTime);
        this.tirePanner.positionZ.setValueAtTime(tirePos.z, this.audioContext.currentTime);

        // Listener position (camera)
        if (this.listener && this.vehicle.camera) {
            const camPos = this.vehicle.camera.position;
            this.listener.positionX.setValueAtTime(camPos.x, this.audioContext.currentTime);
            this.listener.positionY.setValueAtTime(camPos.y, this.audioContext.currentTime);
            this.listener.positionZ.setValueAtTime(camPos.z, this.audioContext.currentTime);

            const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(
                this.vehicle.camera.quaternion
            );
            const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(
                this.vehicle.camera.quaternion
            );
            this.listener.forwardX.setValueAtTime(camForward.x, this.audioContext.currentTime);
            this.listener.forwardY.setValueAtTime(camForward.y, this.audioContext.currentTime);
            this.listener.forwardZ.setValueAtTime(camForward.z, this.audioContext.currentTime);
            this.listener.upX.setValueAtTime(camUp.x, this.audioContext.currentTime);
            this.listener.upY.setValueAtTime(camUp.y, this.audioContext.currentTime);
            this.listener.upZ.setValueAtTime(camUp.z, this.audioContext.currentTime);
        }
    }

    updateInteriorFilter() {
        if (!this.interiorFilter) {
            return;
        }

        // Low-pass filter for interior sound
        const rpmFactor = this.currentRPM / this.maxRPM;
        const freq = 800 + rpmFactor * 2000;
        this.interiorFilter.frequency.setTargetAtTime(freq, this.audioContext.currentTime, 0.2);
    }

    setVehicle(vehicle) {
        this.vehicle = vehicle;

        // Set up interior filter if in cockpit view
        if (vehicle && vehicle.camera) {
            this.setupInteriorAudio();
        }
    }

    setupInteriorAudio() {
        if (!this.audioContext) {
            return;
        }

        this.interiorFilter = this.audioContext.createBiquadFilter();
        this.interiorFilter.type = 'lowpass';
        this.interiorFilter.frequency.value = 1000;
        this.interiorFilter.Q.value = 1;

        this.interiorGain = this.audioContext.createGain();
        this.interiorGain.gain.value = 0.7; // Interior is quieter

        // Insert interior filter in the chain
        // This would need re-routing of audio nodes
    }

    setCarSoundProfile(profileName) {
        const profiles = {
            v8_natural: {
                baseFreq: 35,
                maxFreq: 350,
                mainGain: 0.5,
                subGain: 0.4,
                harmonicGains: [0.3, 0.25, 0.2, 0.15, 0.1, 0.08, 0.05],
                cylinders: 8,
                firingOrder: 'crossplane',
            },
            v8_flatplane: {
                baseFreq: 40,
                maxFreq: 400,
                mainGain: 0.5,
                subGain: 0.35,
                harmonicGains: [0.35, 0.3, 0.25, 0.2, 0.15, 0.1, 0.08],
                cylinders: 8,
                firingOrder: 'flatplane',
            },
            v6: {
                baseFreq: 45,
                maxFreq: 380,
                mainGain: 0.45,
                subGain: 0.3,
                harmonicGains: [0.25, 0.2, 0.15, 0.12, 0.1, 0.08, 0.05],
                cylinders: 6,
            },
            inline4_natural: {
                baseFreq: 50,
                maxFreq: 450,
                mainGain: 0.4,
                subGain: 0.25,
                harmonicGains: [0.2, 0.18, 0.15, 0.12, 0.1, 0.08, 0.05],
                cylinders: 4,
            },
            inline4_turbo: {
                baseFreq: 55,
                maxFreq: 500,
                mainGain: 0.4,
                subGain: 0.25,
                harmonicGains: [0.25, 0.22, 0.18, 0.15, 0.12, 0.1, 0.08],
                cylinders: 4,
                turboWhine: true,
            },
            boxer4: {
                baseFreq: 48,
                maxFreq: 420,
                mainGain: 0.45,
                subGain: 0.35,
                harmonicGains: [0.3, 0.25, 0.2, 0.15, 0.12, 0.1, 0.08],
                cylinders: 4,
                uniqueRumble: true,
            },
            rotary: {
                baseFreq: 60,
                maxFreq: 600,
                mainGain: 0.35,
                subGain: 0.2,
                harmonicGains: [0.4, 0.35, 0.3, 0.25, 0.2, 0.15, 0.1],
                cylinders: 0, // Rotary has unique sound
                smooth: true,
            },
            inline5: {
                baseFreq: 42,
                maxFreq: 380,
                mainGain: 0.45,
                subGain: 0.35,
                harmonicGains: [0.3, 0.25, 0.22, 0.18, 0.15, 0.12, 0.1],
                cylinders: 5,
            },
            inline4_highrev: {
                baseFreq: 55,
                maxFreq: 550,
                mainGain: 0.4,
                subGain: 0.2,
                harmonicGains: [0.25, 0.22, 0.18, 0.15, 0.12, 0.1, 0.08],
                cylinders: 4,
                highRev: true,
            },
            rb26: {
                baseFreq: 40,
                maxFreq: 480,
                mainGain: 0.45,
                subGain: 0.35,
                harmonicGains: [0.35, 0.3, 0.25, 0.2, 0.15, 0.12, 0.08],
                cylinders: 6,
                turboWhine: true,
            },
            classic_inline4: {
                baseFreq: 60,
                maxFreq: 400,
                mainGain: 0.35,
                subGain: 0.25,
                harmonicGains: [0.2, 0.15, 0.12, 0.1, 0.08, 0.06, 0.04],
                cylinders: 4,
                vintage: true,
            },
            v10: {
                baseFreq: 38,
                maxFreq: 360,
                mainGain: 0.5,
                subGain: 0.4,
                harmonicGains: [0.35, 0.3, 0.25, 0.2, 0.15, 0.12, 0.1],
                cylinders: 10,
            },
        };

        this.engineProfile = profiles[profileName] || profiles.inline4_natural;

        // Update oscillator types based on engine type
        if (this.engineProfile.cylinders === 0) {
            // Rotary
            this.engineOscillator.type = 'sine';
            this.engineHarmonics.forEach((h, i) => {
                h.osc.type = i < 2 ? 'sine' : 'triangle';
            });
        } else if (this.engineProfile.cylinders >= 8) {
            this.engineOscillator.type = 'sawtooth';
            this.engineHarmonics.forEach((h, i) => {
                h.osc.type = i < 4 ? 'sawtooth' : 'square';
            });
        } else if (this.engineProfile.cylinders >= 6) {
            this.engineOscillator.type = 'sawtooth';
            this.engineHarmonics.forEach((h, i) => {
                h.osc.type = i < 3 ? 'sawtooth' : 'square';
            });
        } else {
            this.engineOscillator.type = 'square';
            this.engineHarmonics.forEach((h, i) => {
                h.osc.type = i < 2 ? 'square' : 'sawtooth';
            });
        }
    }

    setRPM(rpm, maxRPM) {
        if (!this.initialized) {
            return;
        }
        this.currentRPM = rpm;
        this.maxRPM = maxRPM || 7000;
    }

    setThrottle(throttle) {
        if (!this.initialized) {
            return;
        }
        this.throttle = throttle;
    }

    // Drift-tuned setSlip with rear/front separation and peak-grip audio cues
    setSlip(
        slipAmount,
        scrubAmount,
        speed,
        slipAngle = 0,
        slipRatio = 0,
        isDrifting = false,
        driftInitiated = false,
        clutchKickActive = false,
        rearSlipAngle = 0,
        frontSlipAngle = 0,
        rearSlipRatio = 0,
        frontSlipRatio = 0
    ) {
        if (!this.initialized) {
            return;
        }
        this.slipAmount = slipAmount;
        this.scrubAmount = scrubAmount || 0;
        this.speed = speed;

        const now = this.audioContext.currentTime;
        const smoothTime = 0.03;

        // Surface multipliers - DRIFT TUNED
        const surfaceMult =
            {
                asphalt: {
                    squeal: 1.0,
                    scrub: 1.0,
                    rumble: 1.0,
                    chirp: 1.0,
                    texture: 1.0,
                    rumbleFreq: 1.0,
                },
                concrete: {
                    squeal: 1.1,
                    scrub: 1.0,
                    rumble: 1.2,
                    chirp: 1.1,
                    texture: 1.3,
                    rumbleFreq: 1.0,
                },
                wet_asphalt: {
                    squeal: 0.6,
                    scrub: 0.8,
                    rumble: 0.7,
                    chirp: 0.5,
                    texture: 0.5,
                    rumbleFreq: 0.8,
                },
                gravel: {
                    squeal: 0.3,
                    scrub: 1.5,
                    rumble: 2.0,
                    chirp: 0.2,
                    texture: 3.0,
                    rumbleFreq: 0.7,
                },
                grass: {
                    squeal: 0.1,
                    scrub: 0.5,
                    rumble: 1.5,
                    chirp: 0.05,
                    texture: 2.0,
                    rumbleFreq: 0.6,
                },
                kerb: {
                    squeal: 0.8,
                    scrub: 1.2,
                    rumble: 3.0,
                    chirp: 1.5,
                    texture: 5.0,
                    rumbleFreq: 1.2,
                },
                rumble_strip: {
                    squeal: 0.5,
                    scrub: 1.0,
                    rumble: 1.0,
                    chirp: 1.0,
                    texture: 8.0,
                    rumbleFreq: 1.0,
                },
            }[this.currentSurface] || surfaceMult.asphalt;

        const speedKmh = speed * 3.6;
        const speedFactor = THREE.MathUtils.clamp(speedKmh / 200, 0, 1);

        // Separate rear/front slip for audio
        const rearSlipAngleDeg = THREE.MathUtils.radToDeg(Math.abs(rearSlipAngle));
        const frontSlipAngleDeg = THREE.MathUtils.radToDeg(Math.abs(frontSlipAngle));
        const rearSlipRatioAbs = Math.abs(rearSlipRatio);
        const frontSlipRatioAbs = Math.abs(frontSlipRatio);
        const maxSlipAngleDeg = Math.max(rearSlipAngleDeg, frontSlipAngleDeg);
        const maxSlipRatioAbs = Math.max(rearSlipRatioAbs, frontSlipRatioAbs);

        // === REAR TIRE AUDIO (what the player actually controls) ===
        // Squeal peaks at ~25-35° drift angle (optimal drift zone)
        const rearSquealPeak = 30; // degrees - the "sweet spot"
        const rearSquealNorm = rearSlipAngleDeg / rearSquealPeak;
        // Bell curve: quiet at low angle, LOUD at peak, quiets past peak (tire overheating/sliding too much)
        const rearSquealIntensity =
            Math.exp(-Math.pow(rearSquealNorm - 1.0, 2) * 1.5) * rearSquealNorm * speedFactor;
        const rearSquealGain =
            Math.min(rearSquealIntensity * 0.55, 0.7) *
            this.options.tireVolume *
            surfaceMult.squeal;
        this.squealGain.gain.setTargetAtTime(rearSquealGain, now, smoothTime);

        // Frequency drops slightly at peak for "fat" sound, rises when overdriven
        const rearSquealFreq =
            2000 +
            rearSlipAngleDeg * 20 +
            speedKmh * 6 -
            Math.max(0, rearSlipAngleDeg - rearSquealPeak) * 30;
        this.squealOscillator.frequency.setTargetAtTime(rearSquealFreq, now, smoothTime * 0.5);

        // Rear scrub (power-over slip) - lower mid tone
        const rearScrubIntensity = Math.pow(rearSlipRatioAbs / 0.4, 1.1) * speedFactor;
        const rearScrubGain =
            Math.min(rearScrubIntensity * 0.4, 0.6) * this.options.tireVolume * surfaceMult.scrub;
        this.scrubGain.gain.setTargetAtTime(rearScrubGain, now, smoothTime);
        const rearScrubFreq = 450 + rearSlipRatioAbs * 900 + speedKmh * 4;
        this.scrubOscillator.frequency.setTargetAtTime(rearScrubFreq, now, smoothTime);

        // === FRONT TIRE AUDIO (turn-in feedback) ===
        // Light chirp on turn-in, quiet during sustained drift
        const frontChirpGain =
            Math.min((frontSlipAngleDeg / 15) * 0.25 * speedFactor, 0.3) * this.options.tireVolume;
        if (this.frontChirpGain) {
            this.frontChirpGain.gain.setTargetAtTime(frontChirpGain, now, 0.02);
        }

        // === RUMBLE - tire deformation under load (STRONGER) ===
        // Based on combined rear load
        const rearLoad = Math.max(rearSlipAngleDeg / 45, rearSlipRatioAbs / 0.5);
        const rumbleGain =
            Math.min(rearLoad * speedFactor * 0.003, 0.4) *
            this.options.tireVolume *
            surfaceMult.rumble;
        this.tireRumbleGain.gain.setTargetAtTime(rumbleGain, now, smoothTime * 2);
        const rumbleFreq = (35 + speedKmh * 0.3) * surfaceMult.rumbleFreq;
        this.tireRumbleOscillator.frequency.setTargetAtTime(rumbleFreq, now, smoothTime * 2);

        // === CHIRP LAYER - drift initiation, transitions, clutch kicks ===
        // More sensitive: triggers on any rapid slip angle change > 5°
        const slipChange = Math.abs(this.prevSlipAngle - rearSlipAngleDeg);
        const shouldChirp = driftInitiated || clutchKickActive || (isDrifting && slipChange > 5);
        if (shouldChirp && !this.chirpActive) {
            this.chirpActive = true;
            this.chirpDecay = 0.18; // slightly longer
            const chirpGain = 0.5 * this.options.tireVolume * surfaceMult.chirp;
            this.chirpGain.gain.setTargetAtTime(chirpGain, now, 0.008);
            this.chirpOscillator.frequency.setTargetAtTime(1600 + speedKmh * 4, now, 0.008);
        }

        if (this.chirpActive) {
            this.chirpDecay -= smoothTime;
            if (this.chirpDecay <= 0) {
                this.chirpActive = false;
                this.chirpGain.gain.setTargetAtTime(0, now, 0.12);
            }
        }
        this.prevSlipAngle = rearSlipAngleDeg;

        // === SURFACE TEXTURE ===
        const textureGain =
            this.surfaceRoughness *
            speedFactor *
            0.001 *
            this.options.tireVolume *
            surfaceMult.texture;
        this.textureGain.gain.setTargetAtTime(Math.min(textureGain, 0.2), now, smoothTime * 3);
        this.textureOscillator.frequency.setTargetAtTime(70 + speedKmh * 1.2, now, smoothTime);
    }

    setSurface(surfaceType, roughness = 0.3) {
        this.currentSurface = surfaceType;
        this.surfaceRoughness = roughness;
    }

    setWind(speed) {
        if (!this.initialized || !this.windGain) {
            return;
        }
        const windIntensity = Math.min(speed * 0.02, 0.3) * this.options.ambientVolume;
        this.windGain.gain.setTargetAtTime(windIntensity, this.audioContext.currentTime, 0.5);

        const freq = 100 + speed * 2;
        this.windOscillator.frequency.setTargetAtTime(freq, this.audioContext.currentTime, 0.5);
    }

    setTurbo(hasTurbo, boostPressure) {
        if (!this.initialized || !this.turboGain) {
            return;
        }
        this.hasTurbo = hasTurbo;
        this.boostPressure = boostPressure;
    }

    setRain(rainIntensity) {
        if (!this.initialized || !this.rainGain) {
            return;
        }
        const rainGain = rainIntensity * 0.2 * this.options.ambientVolume;
        this.rainGain.gain.setTargetAtTime(rainGain, this.audioContext.currentTime, 0.5);
        const rainFreq = 4000 + rainIntensity * 2000;
        this.rainFilter.frequency.setTargetAtTime(rainFreq, this.audioContext.currentTime, 0.5);
    }

    setInteriorMode(enabled) {
        this.interiorMode = enabled;
        // Would need to re-route audio through interior filter
    }

    shiftGear(newGear) {
        if (!this.initialized) {
            return;
        }
        if (newGear !== this.gear && newGear > 0) {
            // Play shift clunk
            const source = this.audioContext.createBufferSource();
            source.buffer = this.shiftClunkBuffer;
            const gainNode = this.audioContext.createGain();
            gainNode.gain.value = 0.15 * this.options.engineVolume;
            source.connect(gainNode);
            if (this.options.spatialAudio && this.enginePanner) {
                gainNode.connect(this.enginePanner);
            } else {
                gainNode.connect(this.masterGain);
            }
            source.start();
        }
        this.gear = newGear;
    }

    playBackfire() {
        if (!this.initialized || !this.backfireBuffer) {
            return;
        }

        const source = this.audioContext.createBufferSource();
        source.buffer = this.backfireBuffer;
        const gainNode = this.audioContext.createGain();
        gainNode.gain.value = 0.35 * this.options.engineVolume;
        source.connect(gainNode);

        if (this.options.spatialAudio && this.exhaustPanner) {
            gainNode.connect(this.exhaustPanner);
        } else {
            gainNode.connect(this.masterGain);
        }
        source.start();
    }

    playCollision(impact) {
        if (!this.initialized || this.collisionBuffers.length === 0) {
            return;
        }

        const buffer =
            this.collisionBuffers[Math.floor(Math.random() * this.collisionBuffers.length)];
        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        const gainNode = this.audioContext.createGain();
        gainNode.gain.value = Math.min(impact * 0.01, 0.5) * this.options.ambientVolume;
        source.connect(gainNode);
        gainNode.connect(this.masterGain);
        source.start();
    }

    // Alias for playBackfire (used by gameplay code)
    triggerBackfire() {
        this.playBackfire();
    }

    // Shift clunk sound
    triggerShiftClunk(isDownshift = false) {
        this.playCollision(isDownshift ? 0.3 : 0.2);
    }

    // Rev match blip sound
    triggerRevMatchBlip() {
        if (!this.initialized || !this.backfireBuffer) {
            return;
        }
        const source = this.audioContext.createBufferSource();
        source.buffer = this.backfireBuffer;
        const gainNode = this.audioContext.createGain();
        gainNode.gain.value = 0.25 * this.options.engineVolume;
        source.connect(gainNode);
        if (this.options.spatialAudio && this.exhaustPanner) {
            gainNode.connect(this.exhaustPanner);
        } else {
            gainNode.connect(this.masterGain);
        }
        source.start();
    }

    // Turbo flutter sound
    triggerTurboFlutter() {
        this.playWastegateFlutter();
    }

    // Set surface type for tire sounds
    setSurfaceType(surfaceType, isDrifting = false) {
        // Map surface type to tire sound parameters
        // This could adjust squeal frequency, volume, etc.
        this.currentSurface = surfaceType;
        this.isDriftingOnSurface = isDrifting;
    }

    // Drift initiation sound
    triggerDriftInitiation(type = 'handbrake') {
        if (type === 'handbrake') {
            this.playCollision(0.5); // Handbrake pop
        } else {
            this.playCollision(0.3); // Power-over rumble
        }
    }

    setMasterVolume(volume) {
        this.options.masterVolume = volume;
        if (this.masterGain) {
            this.masterGain.gain.value = volume;
        }
    }

    setEngineVolume(volume) {
        this.options.engineVolume = volume;
    }

    setTireVolume(volume) {
        this.options.tireVolume = volume;
    }

    setAmbientVolume(volume) {
        this.options.ambientVolume = volume;
    }

    setEngineQuality(quality) {
        this.options.engineQuality = quality;
        // Would adjust synthesis complexity
    }

    // Main update method - call every frame with vehicle and delta time
    update(delta, vehicle) {
        if (!this.initialized || !vehicle) {
            return;
        }

        const now = this.audioContext.currentTime;

        // Update engine sounds
        this.updateEngineSounds(vehicle, delta, now);

        // Update tire/slip sounds
        this.updateTireSounds(vehicle, delta, now);

        // Update wind sound
        this.updateWindSound(vehicle, now);

        // Update turbo sounds
        this.updateTurboSounds(vehicle, now);

        // Update interior filter if in cockpit view
        this.updateInteriorFilter();
    }

    updateEngineSounds(vehicle, delta, now) {
        const rpm = vehicle.engineRPM || 800;
        const throttle = vehicle.throttle || 0;
        const maxRPM = vehicle.redline || 7000;

        this.currentRPM = rpm;
        this.maxRPM = maxRPM;

        // Engine frequency based on RPM
        const rpmNorm = rpm / maxRPM;
        const baseFreq = this.engineProfile?.baseFreq || 50;
        const maxFreq = this.engineProfile?.maxFreq || 450;
        const targetFreq = baseFreq + (maxFreq - baseFreq) * rpmNorm;

        if (this.engineOscillator) {
            this.engineOscillator.frequency.setTargetAtTime(targetFreq, now, 0.05);
        }

        // Engine volume based on throttle and RPM
        const loadFactor = throttle * (0.3 + rpmNorm * 0.7);
        const targetGain =
            loadFactor * (this.engineProfile?.mainGain || 0.4) * this.options.engineVolume;

        if (this.engineGain) {
            this.engineGain.gain.setTargetAtTime(targetGain, now, 0.05);
        }

        // Sub-harmonic (deeper tone)
        if (this.subOscillator && this.subGain) {
            this.subOscillator.frequency.setTargetAtTime(targetFreq * 0.5, now, 0.05);
            this.subGain.gain.setTargetAtTime(targetGain * 0.6, now, 0.05);
        }

        // Harmonics
        if (this.engineHarmonics && this.engineHarmonicGains) {
            this.engineHarmonics.forEach((osc, i) => {
                const mult = i + 2;
                osc.frequency.setTargetAtTime(targetFreq * mult, now, 0.05);
                const harmonicGain =
                    (this.engineProfile?.harmonicGains?.[i] || 0.1) *
                    loadFactor *
                    this.options.engineVolume;
                this.engineHarmonicGains[i].gain.setTargetAtTime(harmonicGain, now, 0.05);
            });
        }

        // Exhaust note
        if (this.exhaustOscillator && this.exhaustGain) {
            const exhaustFreq = targetFreq * 0.5; // Lower frequency for exhaust
            this.exhaustOscillator.frequency.setTargetAtTime(exhaustFreq, now, 0.05);
            const exhaustGain = loadFactor * 0.3 * this.options.engineVolume;
            this.exhaustGain.gain.setTargetAtTime(exhaustGain, now, 0.05);
        }

        // Transmission whine
        if (this.transmissionOscillator && this.transmissionGain) {
            const speed = vehicle.getSpeedKmh();
            if (speed > 10) {
                const transFreq = 100 + speed * 2;
                this.transmissionOscillator.frequency.setTargetAtTime(transFreq, now, 0.1);
                this.transmissionGain.gain.setTargetAtTime(
                    0.1 * this.options.engineVolume,
                    now,
                    0.1
                );
            } else {
                this.transmissionGain.gain.setTargetAtTime(0, now, 0.2);
            }
        }
    }

    updateTireSounds(vehicle, delta, now) {
        // Calculate separate rear/front slip for audio feedback
        let rearSlipAngle = 0,
            frontSlipAngle = 0;
        let rearSlipRatio = 0,
            frontSlipRatio = 0;
        let rearContact = 0,
            frontContact = 0;

        ['fl', 'fr', 'rl', 'rr'].forEach(key => {
            const wheel = vehicle.wheels?.[key];
            if (wheel && wheel.contact) {
                const isRear = key.startsWith('r');
                if (isRear) {
                    rearSlipAngle = Math.max(rearSlipAngle, Math.abs(wheel.slipAngle || 0));
                    rearSlipRatio = Math.max(rearSlipRatio, Math.abs(wheel.slipRatio || 0));
                    rearContact++;
                } else {
                    frontSlipAngle = Math.max(frontSlipAngle, Math.abs(wheel.slipAngle || 0));
                    frontSlipRatio = Math.max(frontSlipRatio, Math.abs(wheel.slipRatio || 0));
                    frontContact++;
                }
            }
        });

        // Fallback if only some wheels have contact
        const speed = vehicle.velocity?.length() || 0;
        const speedKmh = speed * 3.6;
        const isDrifting = vehicle.isDrifting || false;
        const driftInitiated = vehicle._driftInitiated || false;
        const clutchKickActive = vehicle._clutchKickActive || false;

        // Call the detailed setSlip with rear/front separation
        this.setSlip(
            rearSlipAngle / 0.5, // normalized rear slip angle
            rearSlipRatio / 0.5, // normalized rear slip ratio
            speed,
            rearSlipAngle, // rear slip angle (radians)
            rearSlipRatio, // rear slip ratio
            isDrifting,
            driftInitiated,
            clutchKickActive,
            rearSlipAngle, // rear slip angle
            frontSlipAngle, // front slip angle
            rearSlipRatio, // rear slip ratio
            frontSlipRatio // front slip ratio
        );

        // Update surface type from physics world
        if (vehicle.world && vehicle.world.trackSurfaceManager) {
            const pos = vehicle.position;
            const surface = vehicle.world.getSurfaceProperties(pos.x, pos.z);
            if (surface && surface.type !== this.currentSurface) {
                this.setSurface(surface.type, surface.roughness || 0.3);
            }
        }
    }

    updateWindSound(vehicle, now) {
        const speed = vehicle.velocity?.length() || 0;
        const speedKmh = speed * 3.6;

        if (speedKmh > 20 && this.windGain) {
            const windIntensity = Math.min(speedKmh / 300, 0.4) * this.options.ambientVolume;
            this.windGain.gain.setTargetAtTime(windIntensity, now, 0.5);
            const freq = 100 + speedKmh * 1.5;
            this.windOscillator.frequency.setTargetAtTime(freq, now, 0.5);
        } else if (this.windGain) {
            this.windGain.gain.setTargetAtTime(0, now, 1.0);
        }
    }

    updateTurboSounds(vehicle, now) {
        if (!vehicle.hasTurbo) {
            return;
        }

        const boost = vehicle.boostPressure || 0;
        const throttle = vehicle.throttle || 0;
        const rpm = vehicle.engineRPM || 800;
        const rpmNorm = rpm / (vehicle.redline || 7000);

        // Turbo whistle
        if (this.turboGain && this.turboOscillator) {
            if (boost > 0.1 && throttle > 0.3) {
                const whistleGain = boost * rpmNorm * 0.3 * this.options.engineVolume;
                this.turboGain.gain.setTargetAtTime(whistleGain, now, 0.05);
                const whistleFreq = 2000 + boost * 2000 + rpmNorm * 1000;
                this.turboOscillator.frequency.setTargetAtTime(whistleFreq, now, 0.05);
            } else {
                this.turboGain.gain.setTargetAtTime(0, now, 0.2);
            }
        }

        // Wastegate flutter on lift-off
        if (this.wastegateGain && this.prevThrottle !== undefined) {
            if (this.prevThrottle > 0.7 && throttle < 0.2 && boost > 0.3) {
                // Trigger flutter
                this.wastegateGain.gain.setTargetAtTime(0.4 * this.options.engineVolume, now, 0.01);
                this.wastegateGain.gain.setTargetAtTime(0, now, 0.15);
            }
        }
        this.prevThrottle = throttle;
    }

    dispose() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
        if (this.audioContext) {
            this.audioContext.close();
        }
    }
}
