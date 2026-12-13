// Granular Engine Audio Synthesis System
// Real-time engine sound with load/RPM layers, gear whine, turbo spool, backfire
import * as THREE from 'three';

// Car-specific engine profiles
const CAR_ENGINE_PROFILES = {
    v8: {
        baseFreq: 35,
        harmonicWeights: [1.0, 0.6, 0.4, 0.3, 0.2, 0.15, 0.1, 0.08],
        exhaustFreq: 28,
        whineAmount: 0.1,
        layers: [
            { name: 'idle', rpmRange: [600, 2000], baseFreq: 35, harmonics: [1, 1.5, 2, 2.5, 3] },
            { name: 'low', rpmRange: [1500, 3000], baseFreq: 70, harmonics: [1, 2, 3, 4, 5] },
            { name: 'mid', rpmRange: [2500, 4500], baseFreq: 140, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'high',
                rpmRange: [4000, 6000],
                baseFreq: 280,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'redline',
                rpmRange: [5500, 7000],
                baseFreq: 420,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
            },
        ],
    },
    v6: {
        baseFreq: 42,
        harmonicWeights: [1.0, 0.5, 0.35, 0.25, 0.18, 0.12],
        exhaustFreq: 35,
        whineAmount: 0.08,
        layers: [
            { name: 'idle', rpmRange: [700, 2200], baseFreq: 42, harmonics: [1, 2, 3, 4, 5] },
            { name: 'low', rpmRange: [2000, 3800], baseFreq: 84, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'mid',
                rpmRange: [3500, 5500],
                baseFreq: 168,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
            {
                name: 'high',
                rpmRange: [5000, 7000],
                baseFreq: 336,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'redline',
                rpmRange: [6500, 8000],
                baseFreq: 504,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
        ],
    },
    inline4: {
        baseFreq: 55,
        harmonicWeights: [1.0, 0.4, 0.25, 0.15, 0.1, 0.08],
        exhaustFreq: 48,
        whineAmount: 0.05,
        layers: [
            { name: 'idle', rpmRange: [750, 2500], baseFreq: 55, harmonics: [1, 2, 3, 4] },
            { name: 'low', rpmRange: [2200, 4200], baseFreq: 110, harmonics: [1, 2, 3, 4, 5] },
            { name: 'mid', rpmRange: [3800, 5800], baseFreq: 220, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'high',
                rpmRange: [5300, 7500],
                baseFreq: 440,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
            {
                name: 'redline',
                rpmRange: [7000, 8500],
                baseFreq: 660,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
        ],
    },
    inline6: {
        baseFreq: 40,
        harmonicWeights: [1.0, 0.7, 0.5, 0.35, 0.25, 0.18],
        exhaustFreq: 33,
        whineAmount: 0.06,
        layers: [
            { name: 'idle', rpmRange: [700, 2200], baseFreq: 40, harmonics: [1, 2, 3, 4, 5] },
            { name: 'low', rpmRange: [2000, 3800], baseFreq: 80, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'mid',
                rpmRange: [3500, 5500],
                baseFreq: 160,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'high',
                rpmRange: [5000, 7000],
                baseFreq: 320,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
            {
                name: 'redline',
                rpmRange: [6500, 8500],
                baseFreq: 480,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
            },
        ],
    },
    inline5: {
        baseFreq: 48,
        harmonicWeights: [1.0, 0.55, 0.35, 0.22, 0.15],
        exhaustFreq: 40,
        whineAmount: 0.07,
        layers: [
            { name: 'idle', rpmRange: [700, 2200], baseFreq: 48, harmonics: [1, 2, 3, 4, 5] },
            { name: 'low', rpmRange: [2000, 3800], baseFreq: 96, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'mid',
                rpmRange: [3500, 5500],
                baseFreq: 192,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
            {
                name: 'high',
                rpmRange: [5000, 7000],
                baseFreq: 384,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'redline',
                rpmRange: [6500, 8000],
                baseFreq: 576,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
        ],
    },
    boxer4: {
        baseFreq: 50,
        harmonicWeights: [1.0, 0.3, 0.4, 0.2, 0.15, 0.1],
        exhaustFreq: 42,
        whineAmount: 0.04,
        layers: [
            { name: 'idle', rpmRange: [750, 2500], baseFreq: 50, harmonics: [1, 1.5, 2, 2.5, 3] },
            {
                name: 'low',
                rpmRange: [2200, 4200],
                baseFreq: 100,
                harmonics: [1, 1.5, 2, 2.5, 3, 3.5],
            },
            {
                name: 'mid',
                rpmRange: [3800, 5800],
                baseFreq: 200,
                harmonics: [1, 1.5, 2, 2.5, 3, 3.5, 4],
            },
            {
                name: 'high',
                rpmRange: [5300, 7500],
                baseFreq: 400,
                harmonics: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5],
            },
            {
                name: 'redline',
                rpmRange: [7000, 8500],
                baseFreq: 600,
                harmonics: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5],
            },
        ],
    },
    rotary: {
        baseFreq: 65,
        harmonicWeights: [1.0, 0.8, 0.6, 0.45, 0.35, 0.25],
        exhaustFreq: 55,
        whineAmount: 0.03,
        layers: [
            { name: 'idle', rpmRange: [800, 2500], baseFreq: 65, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'low',
                rpmRange: [2200, 4500],
                baseFreq: 130,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
            {
                name: 'mid',
                rpmRange: [4000, 6500],
                baseFreq: 260,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'high',
                rpmRange: [6000, 8000],
                baseFreq: 520,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
            {
                name: 'redline',
                rpmRange: [7500, 9500],
                baseFreq: 780,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
            },
        ],
    },
    v6_turbo: {
        baseFreq: 42,
        harmonicWeights: [1.0, 0.5, 0.35, 0.25, 0.18, 0.12],
        exhaustFreq: 35,
        whineAmount: 0.15,
        layers: [
            { name: 'idle', rpmRange: [700, 2200], baseFreq: 42, harmonics: [1, 2, 3, 4, 5] },
            { name: 'low', rpmRange: [2000, 3800], baseFreq: 84, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'mid',
                rpmRange: [3500, 5500],
                baseFreq: 168,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
            {
                name: 'high',
                rpmRange: [5000, 7000],
                baseFreq: 336,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'redline',
                rpmRange: [6500, 8000],
                baseFreq: 504,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
        ],
    },
    inline6_turbo: {
        baseFreq: 40,
        harmonicWeights: [1.0, 0.7, 0.5, 0.35, 0.25, 0.18],
        exhaustFreq: 33,
        whineAmount: 0.12,
        layers: [
            { name: 'idle', rpmRange: [700, 2200], baseFreq: 40, harmonics: [1, 2, 3, 4, 5] },
            { name: 'low', rpmRange: [2000, 3800], baseFreq: 80, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'mid',
                rpmRange: [3500, 5500],
                baseFreq: 160,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'high',
                rpmRange: [5000, 7000],
                baseFreq: 320,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
            {
                name: 'redline',
                rpmRange: [6500, 8500],
                baseFreq: 480,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
            },
        ],
    },
    inline4_turbo: {
        baseFreq: 55,
        harmonicWeights: [1.0, 0.4, 0.25, 0.15, 0.1, 0.08],
        exhaustFreq: 48,
        whineAmount: 0.15,
        layers: [
            { name: 'idle', rpmRange: [750, 2500], baseFreq: 55, harmonics: [1, 2, 3, 4] },
            { name: 'low', rpmRange: [2200, 4200], baseFreq: 110, harmonics: [1, 2, 3, 4, 5] },
            { name: 'mid', rpmRange: [3800, 5800], baseFreq: 220, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'high',
                rpmRange: [5300, 7500],
                baseFreq: 440,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
            {
                name: 'redline',
                rpmRange: [7000, 8500],
                baseFreq: 660,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
        ],
    },
    inline5_turbo: {
        baseFreq: 48,
        harmonicWeights: [1.0, 0.55, 0.35, 0.22, 0.15],
        exhaustFreq: 40,
        whineAmount: 0.18,
        layers: [
            { name: 'idle', rpmRange: [700, 2200], baseFreq: 48, harmonics: [1, 2, 3, 4, 5] },
            { name: 'low', rpmRange: [2000, 3800], baseFreq: 96, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'mid',
                rpmRange: [3500, 5500],
                baseFreq: 192,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
            {
                name: 'high',
                rpmRange: [5000, 7000],
                baseFreq: 384,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'redline',
                rpmRange: [6500, 8000],
                baseFreq: 576,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
        ],
    },
    inline4_highrev: {
        baseFreq: 55,
        harmonicWeights: [1.0, 0.45, 0.3, 0.2, 0.15, 0.12],
        exhaustFreq: 48,
        whineAmount: 0.05,
        layers: [
            { name: 'idle', rpmRange: [800, 3000], baseFreq: 55, harmonics: [1, 2, 3, 4] },
            { name: 'low', rpmRange: [2500, 5000], baseFreq: 110, harmonics: [1, 2, 3, 4, 5] },
            { name: 'mid', rpmRange: [4500, 7000], baseFreq: 220, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'high',
                rpmRange: [6500, 8500],
                baseFreq: 440,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
            {
                name: 'redline',
                rpmRange: [8000, 9500],
                baseFreq: 660,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
        ],
    },
    rb26: {
        baseFreq: 40,
        harmonicWeights: [1.0, 0.75, 0.55, 0.4, 0.28, 0.2],
        exhaustFreq: 33,
        whineAmount: 0.18,
        layers: [
            { name: 'idle', rpmRange: [800, 2500], baseFreq: 40, harmonics: [1, 2, 3, 4, 5] },
            { name: 'low', rpmRange: [2200, 4200], baseFreq: 80, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'mid',
                rpmRange: [3800, 5800],
                baseFreq: 160,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8],
            },
            {
                name: 'high',
                rpmRange: [5300, 7000],
                baseFreq: 320,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9],
            },
            {
                name: 'redline',
                rpmRange: [6500, 8000],
                baseFreq: 480,
                harmonics: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
            },
        ],
    },
    classic_inline4: {
        baseFreq: 60,
        harmonicWeights: [1.0, 0.35, 0.2, 0.12, 0.08],
        exhaustFreq: 52,
        whineAmount: 0.02,
        layers: [
            { name: 'idle', rpmRange: [800, 2500], baseFreq: 60, harmonics: [1, 2, 3] },
            { name: 'low', rpmRange: [2200, 4000], baseFreq: 120, harmonics: [1, 2, 3, 4] },
            { name: 'mid', rpmRange: [3500, 5500], baseFreq: 240, harmonics: [1, 2, 3, 4, 5] },
            { name: 'high', rpmRange: [5000, 6200], baseFreq: 480, harmonics: [1, 2, 3, 4, 5, 6] },
            {
                name: 'redline',
                rpmRange: [5800, 6500],
                baseFreq: 720,
                harmonics: [1, 2, 3, 4, 5, 6, 7],
            },
        ],
    },
};

export class GranularEngineAudio {
    constructor(audioContext, options = {}) {
        this.audioContext = audioContext;
        this.masterGain = audioContext.createGain();
        this.masterGain.gain.value = options.masterVolume || 0.7;
        this.masterGain.connect(audioContext.destination);

        // Engine state
        this.rpm = 0;
        this.targetRpm = 0;
        this.load = 0;
        this.gear = 1;
        this.maxRpm = options.maxRpm || 8500;
        this.idleRpm = options.idleRpm || 800;
        this.redline = options.redline || 8000;
        this.cylinders = options.cylinders || 6;

        // Car-specific sound profile
        this.soundProfile = options.soundProfile || {
            type: 'inline6',
            cylinders: 6,
            idleRpm: 800,
            redline: 8000,
            character: 'smooth',
            turboWhistle: false,
            gearWhine: 0.1,
        };

        // Audio nodes
        this.oscillators = [];
        this.gains = [];
        this.filters = [];
        this.granularBuffers = [];
        this.granularSources = [];

        // Load layers (different RPM ranges) - will be set from profile
        this.layers = [];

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

        // Initialize with profile
        this._applySoundProfile();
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

    _applySoundProfile() {
        const profile = CAR_ENGINE_PROFILES[this.soundProfile.type] || CAR_ENGINE_PROFILES.inline6;
        this.layers = profile.layers;
        this.cylinders = this.soundProfile.cylinders;
        this.idleRpm = this.soundProfile.idleRpm;
        this.redline = this.soundProfile.redline;
        this.maxRpm = this.soundProfile.redline + 500;
        this.rpm = this.idleRpm;
        this.targetRpm = this.idleRpm;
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
        if (this.updateInterval) {
            return;
        }
        this.updateInterval = setInterval(() => this._updateAudioParams(), 16); // ~60Hz
    }

    stop() {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
            this.updateInterval = null;
        }

        // Stop all oscillators
        this.oscillators.forEach(layer => layer.forEach(osc => osc.stop()));
        if (this.gearWhine) {
            this.gearWhine.stop();
        }
        if (this.turboSpool) {
            this.turboSpool.stop();
        }
        if (this.transmissionWhine) {
            this.transmissionWhine.stop();
        }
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
        if (now - this.lastBackfireTime < 0.1) {
            return;
        } // Debounce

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
        const fundamentalFreq = (this.rpm * this.cylinders) / 120;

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
        this.transmissionWhine.frequency.setTargetAtTime(
            transFreq,
            this.audioContext.currentTime,
            0.1
        );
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
        if (!buffer) {
            return;
        }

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
            turboPsi: this.turboPsi,
        };
    }

    setSoundProfile(profile) {
        // Store the new profile
        this.soundProfile = profile;

        // Re-apply the sound profile
        const engineProfile =
            CAR_ENGINE_PROFILES[this.soundProfile.type] || CAR_ENGINE_PROFILES.inline6;

        // Update engine parameters
        this.cylinders = this.soundProfile.cylinders;
        this.idleRpm = this.soundProfile.idleRpm;
        this.redline = this.soundProfile.redline;
        this.maxRpm = this.soundProfile.redline + 500;

        // Update layers
        this.layers = engineProfile.layers;

        // Rebuild oscillators for new layers
        this._rebuildLayers();

        // Update gear whine amount
        if (this.gearWhineGain) {
            this.gearWhineAmount = this.soundProfile.gearWhine || 0.1;
        }

        // Update turbo whistle presence
        this.hasTurboWhistle = this.soundProfile.turboWhistle || false;
    }

    _rebuildLayers() {
        // Stop existing oscillators
        this.oscillators.forEach(layer =>
            layer.forEach(osc => {
                try {
                    osc.stop();
                } catch (e) {}
            })
        );

        // Clear arrays
        this.oscillators = [];
        this.gains = [];
        this.filters = [];

        // Recreate layers
        this._initLayers();

        // Reconnect exhaust resonance to new fundamental
        if (this.exhaustResonance && this.oscillators[0] && this.oscillators[0][0]) {
            this.oscillators[0][0].connect(this.exhaustResonance);
        }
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

        // Current car sound profile
        this.currentCarSoundProfile = null;

        if (this.enabled) {
            this._initAudioContext();
        }
    }

    async _initAudioContext() {
        // Create audio context on user interaction
        document.addEventListener('click', () => this._createContext(), { once: true });
        document.addEventListener('keydown', () => this._createContext(), { once: true });
    }

    // Set the car sound profile (call when car changes)
    setCarSoundProfile(profile) {
        this.currentCarSoundProfile = profile;
        if (this.engineAudio) {
            this.engineAudio.setSoundProfile(profile);
        }
    }

    // Public entry point used by Game.startSession()/init(). Safe to call any
    // number of times; browsers only allow audio to start from a user gesture,
    // so any failure is non-fatal and the click/keydown listeners created in
    // the constructor will retry on the next interaction.
    init() {
        if (!this.enabled) {
            return;
        }
        if (!this.audioContext) {
            this._createContext().catch(e => {
                console.warn('Audio engine init deferred:', e);
            });
        } else if (this.audioContext.state === 'suspended') {
            this.audioContext.resume().catch(() => {});
        }
    }

    async _createContext() {
        if (this.audioContext) {
            return;
        }

        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

        // Resume if suspended
        if (this.audioContext.state === 'suspended') {
            await this.audioContext.resume();
        }

        // Create granular engine audio with car-specific profile
        this.engineAudio = new GranularEngineAudio(this.audioContext, {
            masterVolume: this.masterVolume,
            maxRpm: this.currentCarSoundProfile?.redline
                ? this.currentCarSoundProfile.redline + 500
                : 8500,
            idleRpm: this.currentCarSoundProfile?.idleRpm || 800,
            redline: this.currentCarSoundProfile?.redline || 8000,
            cylinders: this.currentCarSoundProfile?.cylinders || 6,
            soundProfile: this.currentCarSoundProfile || {
                type: 'inline6',
                cylinders: 6,
                idleRpm: 800,
                redline: 8000,
                character: 'smooth',
                turboWhistle: false,
                gearWhine: 0.1,
            },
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
        // Continuous resonant rubber-scrub & drift tire-squeal synthesizer
        this.tireGain = this.audioContext.createGain();
        this.tireGain.gain.value = 0.0;
        this.tireGain.connect(this.engineAudio.masterGain);

        this.tireFilter = this.audioContext.createBiquadFilter();
        this.tireFilter.type = 'bandpass';
        this.tireFilter.frequency.value = 1150;
        this.tireFilter.Q.value = 4.2;
        this.tireFilter.connect(this.tireGain);

        // Seamless 2s pink-noise + rubber-harmonics loop buffer
        const duration = 2.0;
        const sampleRate = this.audioContext.sampleRate;
        const length = sampleRate * duration;
        this.tireBuffer = this.audioContext.createBuffer(1, length, sampleRate);
        const data = this.tireBuffer.getChannelData(0);
        let b0 = 0,
            b1 = 0,
            b2 = 0;
        for (let i = 0; i < length; i++) {
            const t = i / sampleRate;
            const white = Math.random() * 2 - 1;
            b0 = 0.997 * b0 + white * 0.029;
            b1 = 0.985 * b1 + white * 0.032;
            b2 = 0.95 * b2 + white * 0.048;
            const scrub = (b0 + b1 + b2) * 1.4;
            const howl =
                Math.sin(2 * Math.PI * (920 + Math.sin(t * Math.PI * 4) * 85) * t) * 0.22 +
                Math.sin(2 * Math.PI * (1480 + Math.cos(t * Math.PI * 3) * 65) * t) * 0.14;
            data[i] = Math.max(-0.9, Math.min(0.9, scrub + howl));
        }

        this.tireLoopSource = this.audioContext.createBufferSource();
        this.tireLoopSource.buffer = this.tireBuffer;
        this.tireLoopSource.loop = true;
        this.tireLoopSource.connect(this.tireFilter);
        this.tireLoopSource.start(0);
    }

    setVehicle(vehicle) {
        this.vehicle = vehicle;
    }

    update(delta) {
        if (!this.enabled || !this.audioContext || !this.engineAudio || !this.vehicle) {
            return;
        }

        if (this.audioContext.state === 'suspended') {
            // Wait for user gesture listener rather than spamming resume() 60x/sec
            if (!this._gestureHooked && typeof window !== 'undefined') {
                this._gestureHooked = true;
                const unlock = () => {
                    if (this.audioContext && this.audioContext.state === 'suspended') {
                        this.audioContext.resume().catch(() => {});
                    }
                };
                window.addEventListener('keydown', unlock, { once: true });
                window.addEventListener('pointerdown', unlock, { once: true });
            }
            return;
        }

        const vehicle = this.vehicle;
        const rpm = vehicle.getRPM?.() || vehicle.engineRPM || vehicle.engine?.rpm || 800;
        const load = vehicle.throttle ?? vehicle.controls?.throttle ?? 0;
        const gear = Math.max(
            1,
            Math.abs(vehicle.getGear?.() ?? vehicle.gear ?? vehicle.transmission?.gear ?? 1)
        );
        const speed = vehicle.getSpeedKmh?.() || 0;
        const turboPsi =
            vehicle.boostPressure !== undefined
                ? vehicle.boostPressure * 14.5
                : vehicle.turbo?.boostPsi || 0;

        // Update engine audio
        this.engineAudio.setRpm(rpm);
        this.engineAudio.setLoad(load);
        this.engineAudio.setGear(gear);
        this.engineAudio.setTurboPsi(turboPsi);

        // Wind noise
        if (this.windGain && this.windSource) {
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
        }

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

        if (this.tireGain && this.tireFilter && this.tireLoopSource) {
            const driftDeg = Math.abs(vehicle.getDriftAngle?.() || 0);
            const slideEnergy =
                Math.max(maxSlip * 0.75, driftDeg / 42) *
                Math.min(1, Math.max(0, (speed - 14) / 55));
            const targetTireGain = slideEnergy > 0.08 ? Math.min(0.26, slideEnergy * 0.24) : 0.0;
            const now = this.audioContext.currentTime;
            this.tireGain.gain.setTargetAtTime(targetTireGain, now, 0.045);
            this.tireFilter.frequency.setTargetAtTime(
                950 + Math.min(900, speed * 5.5 + driftDeg * 8),
                now,
                0.06
            );
            this.tireLoopSource.playbackRate.setTargetAtTime(
                0.88 + Math.min(0.45, speed / 240),
                now,
                0.08
            );
        }

        // Backfire pop on high-RPM gearshifts & throttle lift-off
        const shiftedAtHighRpm =
            this.lastGear !== undefined && gear !== this.lastGear && rpm > 4200;
        const liftOffAtHighRpm =
            this.lastLoad > 0.55 && load < 0.14 && rpm > 4800 && Math.random() < 0.35;
        if (shiftedAtHighRpm || liftOffAtHighRpm) {
            this.engineAudio.triggerBackfire();
        }

        this.lastRpm = rpm;
        this.lastLoad = load;
        this.lastGear = gear;
        this.lastSpeed = speed;
    }

    _playTireSqueal(slip, speed) {
        const now = this.audioContext.currentTime;
        if (this._lastTireSqueal && now - this._lastTireSqueal < 0.1) {
            return;
        }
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
