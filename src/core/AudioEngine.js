// Audio Engine - Engine synthesis, tire squeal, environmental audio
import * as THREE from 'three';

export class AudioEngine {
    constructor(options = {}) {
        this.options = {
            enabled: options.enabled !== false,
            masterVolume: options.masterVolume !== undefined ? options.masterVolume : 0.5,
            ...options
        };

        this.audioContext = null;
        this.initialized = false;
        this.listener = null;

        // Engine sound nodes
        this.engineOscillator = null;
        this.engineGain = null;
        this.engineFilter = null;

        // Tire squeal nodes
        this.squealOscillator = null;
        this.squealGain = null;
        this.squealFilter = null;

        // Environmental
        this.windGain = null;
        this.windOscillator = null;

        // Turbo / backfire
        this.turboGain = null;
        this.turboOscillator = null;
        this.backfireGain = null;

        // Rain audio
        this.rainGain = null;
        this.rainOscillator = null;

        // State
        this.currentRPM = 800;
        this.maxRPM = 7000;
        this.throttle = 0;
        this.slipAmount = 0;
        this.speed = 0;
        this.gear = 1;
        this.prevThrottle = 0;
        this.hasTurbo = false;
        this.boostPressure = 0;
    }

    init() {
        if (!this.options.enabled) return;
        if (this.initialized) return;

        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (!AudioContext) {
                console.warn('Web Audio API not supported');
                return;
            }

            this.audioContext = new AudioContext();
            this.initialized = true;

            this.initEngineSound();
            this.initTireSqueal();
            this.initWind();
            this.initTurbo();
            this.initRain();

            // Resume on user gesture
            const resume = () => {
                if (this.audioContext.state === 'suspended') {
                    this.audioContext.resume();
                }
            };
            window.addEventListener('click', resume, { once: true });
            window.addEventListener('keydown', resume, { once: true });
        } catch (e) {
            console.warn('Audio engine failed to initialize:', e);
        }
    }

    initEngineSound() {
        if (!this.audioContext) return;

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

        this.engineOscillator.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.audioContext.destination);

        this.subOscillator.connect(this.subGain);
        this.subGain.connect(this.audioContext.destination);

        this.engineOscillator.start();
        this.subOscillator.start();
    }

    initTireSqueal() {
        if (!this.audioContext) return;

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
        this.squealGain.connect(this.audioContext.destination);

        this.squealOscillator.start();
    }

    initWind() {
        if (!this.audioContext) return;

        this.windOscillator = this.audioContext.createOscillator();
        this.windOscillator.type = 'sawtooth';

        this.windFilter = this.audioContext.createBiquadFilter();
        this.windFilter.type = 'lowpass';
        this.windFilter.frequency.value = 400;

        this.windGain = this.audioContext.createGain();
        this.windGain.gain.value = 0;

        this.windOscillator.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.audioContext.destination);

        this.windOscillator.start();
    }

    initRain() {
        if (!this.audioContext) return;

        this.rainOscillator = this.audioContext.createOscillator();
        this.rainOscillator.type = 'sawtooth';

        this.rainFilter = this.audioContext.createBiquadFilter();
        this.rainFilter.type = 'highpass';
        this.rainFilter.frequency.value = 3000;

        this.rainGain = this.audioContext.createGain();
        this.rainGain.gain.value = 0;

        this.rainOscillator.connect(this.rainFilter);
        this.rainFilter.connect(this.rainGain);
        this.rainGain.connect(this.audioContext.destination);

        this.rainOscillator.start();
    }

    setRPM(rpm, maxRPM) {
        if (!this.initialized) return;
        this.currentRPM = rpm;
        this.maxRPM = maxRPM || 7000;

        const normRPM = this.currentRPM / this.maxRPM;

        // Engine frequency based on RPM (4-stroke: 2 revolutions per cycle, 4 cylinders)
        const baseFreq = 40;
        const freq = baseFreq + normRPM * 400;
        this.engineOscillator.frequency.setTargetAtTime(freq, this.audioContext.currentTime, 0.05);

        // Sub bass
        this.subOscillator.frequency.setTargetAtTime(freq * 0.5, this.audioContext.currentTime, 0.05);

        // Filter opens up with RPM
        const filterFreq = 200 + normRPM * 3000;
        this.engineFilter.frequency.setTargetAtTime(filterFreq, this.audioContext.currentTime, 0.1);
    }

    setThrottle(throttle) {
        if (!this.initialized) return;
        this.throttle = throttle;

        const gain = throttle * 0.4;
        this.engineGain.gain.setTargetAtTime(gain, this.audioContext.currentTime, 0.1);
        this.subGain.gain.setTargetAtTime(throttle * 0.3, this.audioContext.currentTime, 0.1);
    }

    setSquel(slipAmount, speed) {
        if (!this.initialized) return;
        this.slipAmount = slipAmount;
        this.speed = speed;

        const squealIntensity = slipAmount * speed * 0.001;
        const gain = Math.min(squealIntensity * 0.3, 0.5);
        this.squealGain.gain.setTargetAtTime(gain, this.audioContext.currentTime, 0.05);

        // Pitch based on speed
        const freq = 2000 + speed * 20;
        this.squealOscillator.frequency.setTargetAtTime(freq, this.audioContext.currentTime, 0.1);
    }

    setWind(speed) {
        if (!this.initialized || !this.windGain) return;
        const windIntensity = Math.min(speed * 0.02, 0.3);
        this.windGain.gain.setTargetAtTime(windIntensity, this.audioContext.currentTime, 0.5);

        const freq = 100 + speed * 2;
        this.windOscillator.frequency.setTargetAtTime(freq, this.audioContext.currentTime, 0.5);
    }

    setTurbo(hasTurbo, boostPressure) {
        if (!this.initialized || !this.turboGain) return;
        this.hasTurbo = hasTurbo;
        this.boostPressure = boostPressure;

        // Turbo whistle based on boost
        const turboFreq = 800 + boostPressure * 1200;
        this.turboOscillator.frequency.setTargetAtTime(turboFreq, this.audioContext.currentTime, 0.1);
        const turboGain = hasTurbo ? boostPressure * 0.15 : 0;
        this.turboGain.gain.setTargetAtTime(turboGain, this.audioContext.currentTime, 0.1);
    }

    setRain(rainIntensity) {
        if (!this.initialized || !this.rainGain) return;
        const rainGain = rainIntensity * 0.2;
        this.rainGain.gain.setTargetAtTime(rainGain, this.audioContext.currentTime, 0.5);
        const rainFreq = 4000 + rainIntensity * 2000;
        this.rainFilter.frequency.setTargetAtTime(rainFreq, this.audioContext.currentTime, 0.5);
    }

    shiftGear(newGear) {
        if (!this.initialized) return;
        if (newGear !== this.gear && newGear > 0) {
            // Gear shift clunk
            const bufferSize = this.audioContext.sampleRate * 0.05;
            const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.02));
            }
            const source = this.audioContext.createBufferSource();
            source.buffer = buffer;
            const gainNode = this.audioContext.createGain();
            gainNode.gain.value = 0.15;
            source.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            source.start();
        }
        this.gear = newGear;
    }

    playBackfire() {
        if (!this.initialized) return;
        const bufferSize = this.audioContext.sampleRate * 0.3;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            const t = i / this.audioContext.sampleRate;
            data[i] = Math.sin(150 * t * Math.PI * 2) * Math.exp(-t * 5) * 0.3;
        }
        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        const gainNode = this.audioContext.createGain();
        gainNode.gain.value = 0.25;
        source.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        source.start();
    }

    playCollision(impact) {
        if (!this.initialized) return;
        const bufferSize = this.audioContext.sampleRate * 0.1;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.1));
        }

        const source = this.audioContext.createBufferSource();
        source.buffer = buffer;
        const gainNode = this.audioContext.createGain();
        gainNode.gain.value = Math.min(impact * 0.01, 0.5);
        source.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        source.start();
    }

    setMasterVolume(volume) {
        this.options.masterVolume = volume;
        if (this.audioContext) {
            this.audioContext.destination.gain.value = volume;
        }
    }

    dispose() {
        if (this.audioContext) {
            this.audioContext.close();
        }
    }
}
