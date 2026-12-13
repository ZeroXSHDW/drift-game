// Telemetry & Replay System - MoTeC-style logging, replay analysis, sector times
import { StorageUtils } from '../utils/Utils.js';

export class TelemetrySystem {
    constructor(options = {}) {
        this.options = {
            maxFrames: options.maxFrames || 3600, // 60 seconds at 60fps
            saveKey: 'driftGameReplays',
            ...options,
        };

        this.recording = false;
        this.frames = [];
        this.frameCount = 0;
        this.sessionStart = 0;
        this.replays = this.loadReplays();
    }

    start() {
        this.recording = true;
        this.frames = [];
        this.frameCount = 0;
        this.sessionStart = performance.now();
    }

    stop() {
        this.recording = false;
    }

    recordFrame(vehicle, input, delta) {
        if (!this.recording || !vehicle) {
            return;
        }
        if (
            !vehicle.position ||
            !vehicle.quaternion ||
            !vehicle.velocity ||
            !vehicle.angularVelocity
        ) {
            return;
        }

        const frame = {
            t: this.frameCount * delta,
            position: { x: vehicle.position.x, y: vehicle.position.y, z: vehicle.position.z },
            quaternion: {
                x: vehicle.quaternion.x,
                y: vehicle.quaternion.y,
                z: vehicle.quaternion.z,
                w: vehicle.quaternion.w,
            },
            velocity: { x: vehicle.velocity.x, y: vehicle.velocity.y, z: vehicle.velocity.z },
            angularVelocity: {
                x: vehicle.angularVelocity.x,
                y: vehicle.angularVelocity.y,
                z: vehicle.angularVelocity.z,
            },
            engineRPM: vehicle.engineRPM,
            gear: vehicle.gear,
            throttle: vehicle.throttle,
            brake: vehicle.brake,
            handbrake: vehicle.handbrake,
            steeringAngle: vehicle.steeringAngle,
            driftAngle: vehicle.driftAngle,
            speed: vehicle.getSpeedKmh ? vehicle.getSpeedKmh() : 0,
            tireTemps: vehicle.getTireTemperatures ? vehicle.getTireTemperatures() : {},
            brakeTemps: vehicle.getBrakeTemperatures ? vehicle.getBrakeTemperatures() : [],
        };

        this.frames.push(frame);
        this.frameCount++;

        if (this.frames.length > this.options.maxFrames) {
            this.frames.shift();
        }
    }

    saveReplay(name, track, car) {
        if (this.frames.length === 0) {
            return null;
        }

        const replay = {
            id: Date.now().toString(),
            name: name || `Replay ${new Date().toLocaleString()}`,
            track,
            car,
            date: new Date().toISOString(),
            duration: this.frames[this.frames.length - 1]?.t || 0,
            frames: this.frames,
        };

        this.replays.unshift(replay);
        if (this.replays.length > 50) {
            this.replays.pop();
        }

        StorageUtils.save(this.options.saveKey, this.replays);
        return replay;
    }

    loadReplays() {
        return StorageUtils.load(this.options.saveKey, []);
    }

    getReplays() {
        return this.replays;
    }

    deleteReplay(id) {
        this.replays = this.replays.filter(r => r.id !== id);
        StorageUtils.save(this.options.saveKey, this.replays);
    }

    isRecording() {
        return this.recording;
    }

    getFrameCount() {
        return this.frameCount;
    }

    getStats() {
        if (this.frames.length === 0) {
            return null;
        }

        let maxSpeed = 0;
        let maxDriftAngle = 0;
        let totalThrottle = 0;
        let totalBrake = 0;
        let driftTime = 0;

        for (const frame of this.frames) {
            if (frame.speed > maxSpeed) {
                maxSpeed = frame.speed;
            }
            if (Math.abs(frame.driftAngle) > maxDriftAngle) {
                maxDriftAngle = Math.abs(frame.driftAngle);
            }
            totalThrottle += frame.throttle;
            totalBrake += frame.brake;
            if (Math.abs(frame.driftAngle) > 15 && frame.speed > 30) {
                driftTime += (this.frames[1]?.t || 0) - (this.frames[0]?.t || 0) || 0;
            }
        }

        return {
            maxSpeed: Math.round(maxSpeed),
            maxDriftAngle: Math.round(maxDriftAngle),
            avgThrottle: ((totalThrottle / this.frames.length) * 100).toFixed(0),
            avgBrake: ((totalBrake / this.frames.length) * 100).toFixed(0),
            driftTime: driftTime.toFixed(1),
            frameCount: this.frames.length,
        };
    }
}

export class SectorTimer {
    constructor() {
        this.sectors = [];
        this.currentSector = 0;
        this.sectorStartTime = 0;
        this.bestSectorTimes = {};
        this.lapStartTime = 0;
        this.currentLap = 0;
    }

    setSectors(sectorPositions) {
        this.sectors = sectorPositions.map((pos, i) => ({
            id: `sector_${i}`,
            position: pos,
            bestTime: Infinity,
        }));
        this.reset();
    }

    startLap() {
        this.lapStartTime = performance.now();
        this.currentSector = 0;
        this.sectorStartTime = this.lapStartTime;
    }

    checkSector(vehiclePosition) {
        if (this.currentSector >= this.sectors.length) {
            return null;
        }

        const sector = this.sectors[this.currentSector];
        const dist = vehiclePosition.distanceTo(sector.position);

        if (dist < 10) {
            const now = performance.now();
            const sectorTime = now - this.sectorStartTime;
            this.sectorStartTime = now;

            if (sectorTime < sector.bestTime) {
                sector.bestTime = sectorTime;
            }

            const result = {
                sectorId: sector.id,
                sectorNumber: this.currentSector + 1,
                time: sectorTime,
                bestTime: sector.bestTime,
            };

            this.currentSector++;

            // If completed all sectors, lap done
            if (this.currentSector >= this.sectors.length) {
                const lapTime = now - this.lapStartTime;
                this.currentLap++;
                this.lapStartTime = now;
                this.currentSector = 0;
                this.sectorStartTime = now;
                result.lapComplete = true;
                result.lapTime = lapTime;
            }

            return result;
        }

        return null;
    }

    getCurrentSector() {
        return this.currentSector;
    }

    getBestSectorTime(sectorId) {
        const sector = this.sectors.find(s => s.id === sectorId);
        return sector ? sector.bestTime : Infinity;
    }
}
