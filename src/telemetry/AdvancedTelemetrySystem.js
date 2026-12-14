// Advanced Telemetry System - MoTeC-style Data Analysis
// Real-time logging, lap analysis, sector times, data export
import * as THREE from 'three';

export class AdvancedTelemetrySystem {
    constructor(options = {}) {
        this.options = {
            sampleRate: 60, // Hz
            maxSamples: 36000, // 10 minutes at 60Hz
            autoStart: true,
            logToConsole: false,
            exportFormat: 'csv', // 'csv', 'json', 'motec' (LD)
            // Channels to record
            channels: {
                // Vehicle dynamics
                speed: true,
                rpm: true,
                gear: true,
                throttle: true,
                brake: true,
                steering: true,
                handbrake: true,
                clutch: true,
                // Position & orientation
                posX: true,
                posY: true,
                posZ: true,
                yaw: true,
                pitch: true,
                roll: true,
                // Velocity & acceleration
                velX: true,
                velY: true,
                velZ: true,
                accX: true,
                accY: true,
                accZ: true,
                // Angular velocity
                angVelX: true,
                angVelY: true,
                angVelZ: true,
                // Wheel data (per wheel)
                wheelSpeedFL: true,
                wheelSpeedFR: true,
                wheelSpeedRL: true,
                wheelSpeedRR: true,
                slipAngleFL: true,
                slipAngleFR: true,
                slipAngleRL: true,
                slipAngleRR: true,
                slipRatioFL: true,
                slipRatioFR: true,
                slipRatioRL: true,
                slipRatioRR: true,
                wheelLoadFL: true,
                wheelLoadFR: true,
                wheelLoadRL: true,
                wheelLoadRR: true,
                wheelTempFL: true,
                wheelTempFR: true,
                wheelTempRL: true,
                wheelTempRR: true,
                wheelWearFL: true,
                wheelWearFR: true,
                wheelWearRL: true,
                wheelWearRR: true,
                // Suspension
                suspensionTravelFL: true,
                suspensionTravelFR: true,
                suspensionTravelRL: true,
                suspensionTravelRR: true,
                suspensionForceFL: true,
                suspensionForceFR: true,
                suspensionForceRL: true,
                suspensionForceRR: true,
                // Tire pressure
                pressureFL: true,
                pressureFR: true,
                pressureRL: true,
                pressureRR: true,
                // Aero
                downforceFront: true,
                downforceRear: true,
                drag: true,
                // Engine
                engineTorque: true,
                boostPressure: true,
                oilTemp: true,
                waterTemp: true,
                fuelLevel: true,
                // Drift specific
                driftAngle: true,
                driftScore: true,
                comboMultiplier: true,
                // Track
                lapTime: true,
                sector1Time: true,
                sector2Time: true,
                sector3Time: true,
                trackPosition: true,
                distance: true,
            },
            ...options,
        };

        this.isRecording = false;
        this.samples = [];
        this.currentSample = null;
        this.sampleInterval = 1000 / this.options.sampleRate;
        this.lastSampleTime = 0;
        this.sessionStartTime = 0;
        this.sessionId = this.generateSessionId();

        // Lap/sector tracking
        this.laps = [];
        this.currentLap = null;
        this.sectorTimes = { 1: [], 2: [], 3: [] };
        this.sectorTriggers = []; // World positions for sector splits
        this.trackLength = 0;

        // Analysis cache
        this.analysisCache = {};
        this.cacheValid = false;

        // Vehicle reference
        this.vehicle = null;
        this.physicsWorld = null;
        this.trackManager = null;

        // Callbacks
        this.onLapComplete = null;
        this.onSectorComplete = null;
        this.onSampleRecorded = null;
    }

    generateSessionId() {
        return `telemetry_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    init(vehicle, physicsWorld, trackManager) {
        this.vehicle = vehicle;
        this.physicsWorld = physicsWorld;
        this.trackManager = trackManager;

        // Setup sector triggers from track
        this.setupSectorTriggers();

        if (this.options.autoStart) {
            this.start();
        }
    }

    setupSectorTriggers() {
        // Default 3 equal sectors if track doesn't define them
        if (this.trackManager && this.trackManager.getCurrentTrack) {
            const track = this.trackManager.getCurrentTrack();
            if (track && track.sectorTriggers) {
                this.sectorTriggers = track.sectorTriggers;
                this.trackLength = track.length || 5000;
            } else {
                // Create default sectors based on track bounds
                this.createDefaultSectors(track);
            }
        }
    }

    createDefaultSectors(track) {
        // Estimate track length and create 3 sectors
        this.trackLength = track?.length || 5000;
        // Sector triggers would be defined by track spline points
        // For now, use distance-based sectors
        this.sectorTriggers = [
            { sector: 1, distance: this.trackLength / 3 },
            { sector: 2, distance: (this.trackLength * 2) / 3 },
            { sector: 3, distance: this.trackLength },
        ];
    }

    start() {
        if (this.isRecording) {
            return;
        }
        this.isRecording = true;
        this.sessionStartTime = performance.now();
        this.lastSampleTime = this.sessionStartTime;
        this.sessionId = this.generateSessionId();
        this.samples = [];
        this.laps = [];
        this.currentLap = this.createLapData();
        console.warn('Telemetry recording started:', this.sessionId);
    }

    stop() {
        if (!this.isRecording) {
            return;
        }
        this.isRecording = false;
        this.finalizeLap();
        console.warn('Telemetry recording stopped. Samples:', this.samples.length);
    }

    createLapData() {
        return {
            id: this.laps.length + 1,
            startTime: performance.now() - this.sessionStartTime,
            endTime: null,
            lapTime: null,
            sectorTimes: [null, null, null],
            sectorStartTimes: [0, null, null],
            samples: [],
            maxSpeed: 0,
            avgSpeed: 0,
            maxDriftAngle: 0,
            maxRPM: 0,
            maxGForce: 0,
            fuelUsed: 0,
            tireWear: { fl: 0, fr: 0, rl: 0, rr: 0 },
            isValid: true,
            invalidReason: null,
        };
    }

    update(_delta) {
        if (!this.isRecording || !this.vehicle) {
            return;
        }

        const now = performance.now();
        const elapsed = now - this.sessionStartTime;

        // Sample at fixed rate
        if (now - this.lastSampleTime >= this.sampleInterval) {
            this.recordSample(elapsed);
            this.lastSampleTime = now;
        }

        // Check sector/lap triggers
        this.checkTriggers(elapsed);

        // Update current lap data
        this.updateCurrentLap(elapsed);
    }

    recordSample(elapsed) {
        const v = this.vehicle;
        const sample = { t: elapsed };

        // Helper to add channel if enabled
        const add = (key, value) => {
            if (this.options.channels[key]) {
                sample[key] = value;
            }
        };

        // Vehicle dynamics
        const speed = v.velocity.length();
        const speedKmh = speed * 3.6;
        add('speed', speedKmh);
        add('rpm', v.engineRPM || 0);
        add('gear', v.gear || 0);
        add('throttle', v.throttle || 0);
        add('brake', v.brake || 0);
        add('steering', v.steeringAngle || 0);
        add('handbrake', v.handbrake ? 1 : 0);
        add('clutch', v.clutch || 0);

        // Position & orientation
        add('posX', v.position.x);
        add('posY', v.position.y);
        add('posZ', v.position.z);
        const euler = new THREE.Euler().setFromQuaternion(v.quaternion, 'YXZ');
        add('yaw', THREE.MathUtils.radToDeg(euler.y));
        add('pitch', THREE.MathUtils.radToDeg(euler.x));
        add('roll', THREE.MathUtils.radToDeg(euler.z));

        // Velocity & acceleration (world space)
        add('velX', v.velocity.x);
        add('velY', v.velocity.y);
        add('velZ', v.velocity.z);
        add('accX', v.acceleration?.x || 0);
        add('accY', v.acceleration?.y || 0);
        add('accZ', v.acceleration?.z || 0);

        // Angular velocity
        add('angVelX', v.angularVelocity?.x || 0);
        add('angVelY', v.angularVelocity?.y || 0);
        add('angVelZ', v.angularVelocity?.z || 0);

        // Wheel data
        ['fl', 'fr', 'rl', 'rr'].forEach((key, _i) => {
            const wheel = v.wheels[key];
            if (wheel) {
                add(`wheelSpeed${key.toUpperCase()}`, wheel.spin * 0.35 * 3.6); // km/h
                add(
                    `slipAngle${key.toUpperCase()}`,
                    THREE.MathUtils.radToDeg(wheel.slipAngle || 0)
                );
                add(`slipRatio${key.toUpperCase()}`, wheel.slipRatio || 0);
                add(`wheelLoad${key.toUpperCase()}`, wheel.load || 0);
                add(`wheelTemp${key.toUpperCase()}`, wheel.temperature || 80);
                add(`wheelWear${key.toUpperCase()}`, wheel.wear || 0);
            }
        });

        // Suspension
        if (v.suspension && v.suspension.travel) {
            ['fl', 'fr', 'rl', 'rr'].forEach((key, i) => {
                add(`suspensionTravel${key.toUpperCase()}`, v.suspension.travel[i] || 0);
                add(`suspensionForce${key.toUpperCase()}`, v.suspension.forces[i] || 0);
            });
        }

        // Tire pressure
        add('pressureFL', v.frontTirePressure || 2.2);
        add('pressureFR', v.frontTirePressure || 2.2);
        add('pressureRL', v.rearTirePressure || 2.2);
        add('pressureRR', v.rearTirePressure || 2.2);

        // Aero
        add('downforceFront', v.aeroDownforceFront || 0);
        add('downforceRear', v.aeroDownforceRear || 0);
        add('drag', v.aeroDrag || 0);

        // Engine
        add('engineTorque', v.engineTorque || 0);
        add('boostPressure', v.boostPressure || 0);
        add('oilTemp', v.oilTemp || 100);
        add('waterTemp', v.waterTemp || 90);
        add('fuelLevel', v.fuelLevel || 100);

        // Drift specific
        add('driftAngle', THREE.MathUtils.radToDeg(Math.abs(v.getDriftAngle?.() || 0)));
        add('driftScore', v.driftScore || 0);
        add('comboMultiplier', v.comboMultiplier || 1);

        // Track position
        const trackPos = this.getTrackPosition();
        add('lapTime', this.currentLap ? (elapsed - this.currentLap.startTime) / 1000 : 0);
        add('trackPosition', trackPos);
        add('distance', this.getDistanceTraveled());

        // Store sample
        this.samples.push(sample);
        this.currentLap.samples.push(sample);

        // Limit samples
        if (this.samples.length > this.options.maxSamples) {
            this.samples.shift();
        }

        this.cacheValid = false;
        if (this.onSampleRecorded) {
            this.onSampleRecorded(sample);
        }
    }

    getTrackPosition() {
        // Return normalized track position (0-1)
        if (!this.trackManager) {
            return 0;
        }
        const track = this.trackManager.getCurrentTrack();
        if (!track || !track.spline) {
            return 0;
        }
        // Would use spline projection in real implementation
        return 0;
    }

    getDistanceTraveled() {
        // Calculate from lap start
        if (!this.currentLap || this.currentLap.samples.length < 2) {
            return 0;
        }
        const samples = this.currentLap.samples;
        let dist = 0;
        for (let i = 1; i < samples.length; i++) {
            const dx = samples[i].posX - samples[i - 1].posX;
            const dy = samples[i].posY - samples[i - 1].posY;
            const dz = samples[i].posZ - samples[i - 1].posZ;
            dist += Math.sqrt(dx * dx + dy * dy + dz * dz);
        }
        return dist;
    }

    checkTriggers(elapsed) {
        if (!this.vehicle || this.sectorTriggers.length === 0) {
            return;
        }

        const pos = this.vehicle.position;

        // Check sector triggers
        this.sectorTriggers.forEach(trigger => {
            if (!trigger.crossed) {
                // Simple distance check (would use spline projection in reality)
                const dist = this.getDistanceAlongTrack(pos);
                if (dist >= trigger.distance) {
                    this.crossSector(trigger.sector, elapsed);
                    trigger.crossed = true;
                }
            }
        });

        // Check lap trigger (start/finish)
        if (this.currentLap && this.currentLap.samples.length > 10) {
            const dist = this.getDistanceAlongTrack(pos);
            if (
                dist > this.trackLength * 0.9 &&
                this.getDistanceAlongTrack(this.currentLap.samples[0]) < this.trackLength * 0.1
            ) {
                this.completeLap(elapsed);
            }
        }
    }

    getDistanceAlongTrack(_position) {
        // Simplified - would use track spline in real implementation
        return 0;
    }

    crossSector(sector, elapsed) {
        if (!this.currentLap) {
            return;
        }
        const sectorIndex = sector - 1;
        const sectorStartTime = this.currentLap.sectorStartTimes[sectorIndex];
        if (sectorStartTime !== null && sectorIndex < 2) {
            const sectorTime = (elapsed - sectorStartTime) / 1000;
            this.currentLap.sectorTimes[sectorIndex] = sectorTime;
            this.currentLap.sectorStartTimes[sectorIndex + 1] = elapsed;
            this.sectorTimes[sector].push(sectorTime);
            if (this.onSectorComplete) {
                this.onSectorComplete(sector, sectorTime, this.currentLap);
            }
        }
    }

    completeLap(elapsed) {
        if (!this.currentLap) {
            return;
        }
        const lapTime = (elapsed - this.currentLap.startTime) / 1000;
        this.currentLap.endTime = elapsed;
        this.currentLap.lapTime = lapTime;

        // Final sector
        if (this.currentLap.sectorStartTimes[2] !== null) {
            this.currentLap.sectorTimes[2] = (elapsed - this.currentLap.sectorStartTimes[2]) / 1000;
            this.sectorTimes[3].push(this.currentLap.sectorTimes[2]);
        }

        this.finalizeLap();
        this.laps.push(this.currentLap);

        if (this.onLapComplete) {
            this.onLapComplete(this.currentLap);
        }

        // Start new lap
        this.currentLap = this.createLapData();
        this.resetSectorTriggers();
    }

    finalizeLap() {
        if (!this.currentLap) {
            return;
        }
        const samples = this.currentLap.samples;
        if (samples.length === 0) {
            return;
        }

        let maxSpeed = 0,
            maxRPM = 0,
            maxDriftAngle = 0,
            maxGForce = 0;
        let speedSum = 0;

        samples.forEach(s => {
            maxSpeed = Math.max(maxSpeed, s.speed || 0);
            maxRPM = Math.max(maxRPM, s.rpm || 0);
            maxDriftAngle = Math.max(maxDriftAngle, s.driftAngle || 0);
            // G-force from acceleration
            const gx = s.accX || 0;
            const gy = s.accY || 0;
            const gz = s.accZ || 0;
            const gForce = Math.sqrt(gx * gx + gy * gy + gz * gz) / 9.81;
            maxGForce = Math.max(maxGForce, gForce);
            speedSum += s.speed || 0;
        });

        this.currentLap.maxSpeed = maxSpeed;
        this.currentLap.avgSpeed = speedSum / samples.length;
        this.currentLap.maxRPM = maxRPM;
        this.currentLap.maxDriftAngle = maxDriftAngle;
        this.currentLap.maxGForce = maxGForce;

        // Tire wear
        const lastSample = samples[samples.length - 1];
        this.currentLap.tireWear = {
            fl: lastSample.wheelWearFL || 0,
            fr: lastSample.wheelWearFR || 0,
            rl: lastSample.wheelWearRL || 0,
            rr: lastSample.wheelWearRR || 0,
        };
    }

    resetSectorTriggers() {
        this.sectorTriggers.forEach(t => (t.crossed = false));
    }

    updateCurrentLap(_elapsed) {
        if (!this.currentLap) {
            return;
        }
        // Update real-time lap data for UI
    }

    // Analysis methods
    getLapAnalysis(lapIndex = -1) {
        const lap = lapIndex === -1 ? this.laps[this.laps.length - 1] : this.laps[lapIndex];
        if (!lap) {
            return null;
        }

        return {
            lapNumber: lap.id,
            lapTime: lap.lapTime,
            sectorTimes: lap.sectorTimes,
            maxSpeed: lap.maxSpeed,
            avgSpeed: lap.avgSpeed,
            maxDriftAngle: lap.maxDriftAngle,
            maxRPM: lap.maxRPM,
            maxGForce: lap.maxGForce,
            tireWear: lap.tireWear,
            isValid: lap.isValid,
            invalidReason: lap.invalidReason,
            // Sector analysis
            sectorAnalysis: this.analyzeSectors(lap),
            // Speed trace
            speedTrace: this.getSpeedTrace(lap),
            // Drift trace
            driftTrace: this.getDriftTrace(lap),
            // G-force trace
            gForceTrace: this.getGForceTrace(lap),
            // Racing line analysis
            racingLine: this.getRacingLine(lap),
        };
    }

    analyzeSectors(lap) {
        return lap.sectorTimes.map((time, i) => ({
            sector: i + 1,
            time: time,
            deltaToBest: time ? time - Math.min(...this.sectorTimes[i + 1].filter(t => t)) : null,
        }));
    }

    getSpeedTrace(lap) {
        return lap.samples.map(s => ({ t: s.t, speed: s.speed }));
    }

    getDriftTrace(lap) {
        return lap.samples.map(s => ({ t: s.t, angle: s.driftAngle, score: s.driftScore }));
    }

    getGForceTrace(lap) {
        return lap.samples.map(s => {
            const gx = s.accX || 0;
            const gy = s.accY || 0;
            const gz = s.accZ || 0;
            return { t: s.t, gForce: Math.sqrt(gx * gx + gy * gy + gz * gz) / 9.81 };
        });
    }

    getRacingLine(lap) {
        return lap.samples.map(s => ({
            x: s.posX,
            y: s.posY,
            z: s.posZ,
            speed: s.speed,
            driftAngle: s.driftAngle,
        }));
    }

    getBestLap() {
        const validLaps = this.laps.filter(l => l.isValid && l.lapTime);
        if (validLaps.length === 0) {
            return null;
        }
        return validLaps.reduce((best, lap) => (lap.lapTime < best.lapTime ? lap : best));
    }

    getSessionSummary() {
        const validLaps = this.laps.filter(l => l.isValid && l.lapTime);
        const bestLap = this.getBestLap();

        return {
            sessionId: this.sessionId,
            duration: (performance.now() - this.sessionStartTime) / 1000,
            totalLaps: this.laps.length,
            validLaps: validLaps.length,
            bestLapTime: bestLap?.lapTime,
            bestLapNumber: bestLap?.id,
            averageLapTime:
                validLaps.length > 0
                    ? validLaps.reduce((sum, l) => sum + l.lapTime, 0) / validLaps.length
                    : null,
            totalDistance: this.getTotalDistance(),
            maxSpeed: Math.max(...validLaps.map(l => l.maxSpeed)),
            avgMaxSpeed:
                validLaps.length > 0
                    ? validLaps.reduce((sum, l) => sum + l.maxSpeed, 0) / validLaps.length
                    : 0,
            sectorBestTimes: {
                1: Math.min(...this.sectorTimes[1].filter(t => t), Infinity),
                2: Math.min(...this.sectorTimes[2].filter(t => t), Infinity),
                3: Math.min(...this.sectorTimes[3].filter(t => t), Infinity),
            },
        };
    }

    getTotalDistance() {
        return this.laps.reduce(
            (sum, lap) => sum + (lap.samples.length > 1 ? this.calculateLapDistance(lap) : 0),
            0
        );
    }

    calculateLapDistance(lap) {
        let dist = 0;
        const samples = lap.samples;
        for (let i = 1; i < samples.length; i++) {
            const dx = samples[i].posX - samples[i - 1].posX;
            const dy = samples[i].posY - samples[i - 1].posY;
            const dz = samples[i].posZ - samples[i - 1].posZ;
            dist += Math.sqrt(dx * dx + dy * dy + dz * dz);
        }
        return dist;
    }

    // Comparison
    compareLaps(lapIndexA, lapIndexB) {
        const lapA = this.laps[lapIndexA];
        const lapB = this.laps[lapIndexB];
        if (!lapA || !lapB) {
            return null;
        }

        // Time delta trace
        const minSamples = Math.min(lapA.samples.length, lapB.samples.length);
        const deltaTrace = [];
        for (let i = 0; i < minSamples; i++) {
            const timeA = lapA.samples[i].t;
            const timeB = lapB.samples[i].t;
            deltaTrace.push({ t: timeA, delta: timeB - timeA });
        }

        return {
            lapA: lapA.id,
            lapB: lapB.id,
            timeDelta: lapB.lapTime - lapA.lapTime,
            sectorDeltas: lapB.sectorTimes.map((t, i) => t - (lapA.sectorTimes[i] || 0)),
            deltaTrace: deltaTrace,
            speedComparison: this.compareSpeedTraces(lapA, lapB),
            driftComparison: this.compareDriftTraces(lapA, lapB),
        };
    }

    compareSpeedTraces(lapA, lapB) {
        const minLen = Math.min(lapA.samples.length, lapB.samples.length);
        return Array.from({ length: minLen }, (_, i) => ({
            t: lapA.samples[i].t,
            speedA: lapA.samples[i].speed,
            speedB: lapB.samples[i].speed,
            delta: lapB.samples[i].speed - lapA.samples[i].speed,
        }));
    }

    compareDriftTraces(lapA, lapB) {
        const minLen = Math.min(lapA.samples.length, lapB.samples.length);
        return Array.from({ length: minLen }, (_, i) => ({
            t: lapA.samples[i].t,
            angleA: lapA.samples[i].driftAngle,
            angleB: lapB.samples[i].driftAngle,
            delta: lapB.samples[i].driftAngle - lapA.samples[i].driftAngle,
        }));
    }

    // Export
    export(format = this.options.exportFormat) {
        switch (format) {
            case 'csv':
                return this.exportCSV();
            case 'json':
                return this.exportJSON();
            case 'motec':
                return this.exportMoTeC();
            default:
                return this.exportCSV();
        }
    }

    exportCSV() {
        if (this.samples.length === 0) {
            return '';
        }

        // Get all channel names from first sample
        const channels = Object.keys(this.samples[0]).filter(k => k !== 't');
        const header = ['time', ...channels].join(',');

        const rows = this.samples.map(s => {
            const vals = channels.map(c => (s[c] !== undefined ? s[c] : ''));
            return [s.t.toFixed(3), ...vals].join(',');
        });

        return [header, ...rows].join('\n');
    }

    exportJSON() {
        return JSON.stringify(
            {
                sessionId: this.sessionId,
                startTime: this.sessionStartTime,
                sampleRate: this.options.sampleRate,
                channels: this.options.channels,
                laps: this.laps.map(l => ({
                    id: l.id,
                    lapTime: l.lapTime,
                    sectorTimes: l.sectorTimes,
                    maxSpeed: l.maxSpeed,
                    avgSpeed: l.avgSpeed,
                    maxDriftAngle: l.maxDriftAngle,
                    maxRPM: l.maxRPM,
                    maxGForce: l.maxGForce,
                    tireWear: l.tireWear,
                    isValid: l.isValid,
                })),
                samples: this.samples,
            },
            null,
            2
        );
    }

    exportMoTeC() {
        // Simplified MoTeC LD (Log Data) format - CSV with specific headers
        // Real MoTeC format is binary; this is a text approximation
        let output = '';
        output += `[Session]\n`;
        output += `SessionID,${this.sessionId}\n`;
        output += `StartTime,${new Date(this.sessionStartTime).toISOString()}\n`;
        output += `SampleRate,${this.options.sampleRate}\n`;
        output += `Vehicle,${this.vehicle?.specs?.name || 'Unknown'}\n`;
        output += `Track,${this.trackManager?.getCurrentTrack()?.id || 'Unknown'}\n\n`;

        output += `[Laps]\n`;
        output += `Lap,Time,Sector1,Sector2,Sector3,MaxSpeed,AvgSpeed,MaxDrift,MaxRPM,MaxG,Valid\n`;
        this.laps.forEach(lap => {
            if (lap.lapTime) {
                output += `${lap.id},${lap.lapTime.toFixed(3)},${lap.sectorTimes.map(t => t?.toFixed(3) || '').join(',')},${lap.maxSpeed.toFixed(1)},${lap.avgSpeed.toFixed(1)},${lap.maxDriftAngle.toFixed(1)},${lap.maxRPM},${lap.maxGForce.toFixed(2)},${lap.isValid ? 1 : 0}\n`;
            }
        });
        output += `\n`;

        output += `[Data]\n`;
        const channels = Object.keys(this.samples[0]).filter(k => k !== 't');
        output += `Time,${channels.join(',')}\n`;
        this.samples.forEach(s => {
            const vals = channels.map(c => (s[c] !== undefined ? s[c] : ''));
            output += `${s.t.toFixed(3)},${vals.join(',')}\n`;
        });

        return output;
    }

    download(filename = null) {
        const data = this.export();
        const ext = this.options.exportFormat === 'motec' ? 'ld' : this.options.exportFormat;
        const name = filename || `${this.sessionId}.${ext}`;
        const blob = new Blob([data], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
    }

    // Load from file
    static async loadFromFile(file) {
        const text = await file.text();
        // Parse CSV or JSON
        if (text.trim().startsWith('{')) {
            return JSON.parse(text);
        } else {
            return this.parseCSV(text);
        }
    }

    static parseCSV(text) {
        const lines = text.trim().split('\n');
        const headers = lines[0].split(',');
        const samples = [];
        for (let i = 1; i < lines.length; i++) {
            const vals = lines[i].split(',');
            const sample = { t: parseFloat(vals[0]) };
            headers.slice(1).forEach((h, j) => {
                sample[h] = parseFloat(vals[j + 1]) || 0;
            });
            samples.push(sample);
        }
        return { samples };
    }

    // Real-time data for UI
    getRealtimeData() {
        if (this.samples.length === 0) {
            return null;
        }
        const latest = this.samples[this.samples.length - 1];
        return {
            speed: latest.speed,
            rpm: latest.rpm,
            gear: latest.gear,
            throttle: latest.throttle,
            brake: latest.brake,
            steering: latest.steering,
            driftAngle: latest.driftAngle,
            gForceLat: latest.accX ? latest.accX / 9.81 : 0,
            gForceLon: latest.accZ ? latest.accZ / 9.81 : 0,
            gForceVert: latest.accY ? latest.accY / 9.81 : 0,
            wheelTemps: {
                fl: latest.wheelTempFL,
                fr: latest.wheelTempFR,
                rl: latest.wheelTempRL,
                rr: latest.wheelTempRR,
            },
            wheelWear: {
                fl: latest.wheelWearFL,
                fr: latest.wheelWearFR,
                rl: latest.wheelWearRL,
                rr: latest.wheelWearRR,
            },
            suspensionTravel: {
                fl: latest.suspensionTravelFL,
                fr: latest.suspensionTravelFR,
                rl: latest.suspensionTravelRL,
                rr: latest.suspensionTravelRR,
            },
            tirePressures: {
                fl: latest.pressureFL,
                fr: latest.pressureFR,
                rl: latest.pressureRL,
                rr: latest.pressureRR,
            },
            currentLap: this.currentLap
                ? {
                      lapTime:
                          (performance.now() - this.sessionStartTime - this.currentLap.startTime) /
                          1000,
                      sectorTimes: this.currentLap.sectorTimes,
                      maxSpeed: this.currentLap.maxSpeed,
                      maxDriftAngle: this.currentLap.maxDriftAngle,
                  }
                : null,
        };
    }

    clear() {
        this.samples = [];
        this.laps = [];
        this.currentLap = this.createLapData();
        this.sectorTimes = { 1: [], 2: [], 3: [] };
        this.cacheValid = false;
    }

    dispose() {
        this.stop();
        this.clear();
    }
}
