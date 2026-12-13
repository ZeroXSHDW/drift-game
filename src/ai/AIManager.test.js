// Tests for the AIOpponent strategy / recovery logic in AIManager.
import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { AIOpponent } from './AIManager.js';

// Build a minimal track + straight racing line so the constructor can run.
function makeTrack() {
    const cones = [];
    // Create a simple straight track with enough cones (minimum 4: 2 left, 2 right)
    for (let i = 0; i < 10; i++) {
        cones.push({ type: 'left', position: new THREE.Vector3(-6, 0, i * 16) });
        cones.push({ type: 'right', position: new THREE.Vector3(6, 0, i * 16) });
    }
    return {
        cones,
        length: 160,
        startPosition: new THREE.Vector3(0, 0, 0),
        startRotation: new THREE.Quaternion(),
    };
}

function makeCarSpecs() {
    return {
        mass: 1500,
        wheelbase: 2.7,
        maxTorque: 400,
        redline: 7000,
        idleRPM: 800,
        gearRatios: [3.5, 2.2, 1.5, 1.1, 0.9],
        finalDrive: 3.7,
        dragCoefficient: 0.32,
        frontalArea: 2.2,
        tireGrip: 1.0,
        drivetrain: 'rwd',
    };
}

describe('AIOpponent', () => {
    let opponent;
    let track;
    let carSpecs;

    beforeEach(() => {
        track = makeTrack();
        carSpecs = makeCarSpecs();
        opponent = new AIOpponent(1, carSpecs, track, { aggression: 0.5, skill: 0.7 });
        // Ensure quaternion is initialized
        opponent.quaternion.identity();
        opponent.position.set(0, 0.5, 10);
        opponent.velocity.set(0, 0, 20);
        opponent.angularVelocity.set(0, 0, 0);
    });

    it('initializes with valid defaults', () => {
        expect(opponent.aggression).toBeGreaterThan(0);
        expect(opponent.skill).toBeGreaterThan(0);
        expect(opponent.racingLine.length).toBeGreaterThan(0);
    });

    it('generates sector points from track cones', () => {
        expect(opponent.sectorPoints.length).toBe(3);
    });

    it('adaptToPlayer does not throw when player is faster', () => {
        const playerVehicle = {
            getSpeedKmh: () => 200,
        };
        expect(() => opponent.adaptToPlayer(0.016, playerVehicle)).not.toThrow();
    });

    it('adaptToPlayer does not throw when player is slower', () => {
        const playerVehicle = {
            getSpeedKmh: () => 50,
        };
        expect(() => opponent.adaptToPlayer(0.016, playerVehicle)).not.toThrow();
    });

    it('updateAI runs without error with no player', () => {
        expect(() => opponent.updateAI(0.016, null, [])).not.toThrow();
    });

    it('recoverIfLost resets position when far off track', () => {
        opponent.position.set(1000, 0.5, 1000); // Far from racing line
        opponent.velocity.set(0, 0, 0);
        opponent.recovery.offTrackTime = 10; // Force recovery
        opponent.recovery.recoveryCooldown = 0;
        opponent.recoverIfLost(0.016);
        // After recovery, should be near some point on the racing line
        let minDist = Infinity;
        for (const pt of opponent.racingLine) {
            const d = opponent.position.distanceTo(pt);
            if (d < minDist) minDist = d;
        }
        expect(minDist).toBeLessThan(10);
    });

    it('recoverIfLost does nothing when on track', () => {
        const linePoint = opponent.racingLine[Math.min(5, opponent.racingLine.length - 1)];
        opponent.position.copy(linePoint);
        opponent.position.y = 0.5;
        opponent.velocity.set(0, 0, 20);
        const beforePos = opponent.position.clone();
        opponent.recoverIfLost(0.016);
        expect(opponent.position.equals(beforePos)).toBe(true);
    });

    it('getRacingLineTarget returns a point on the line', () => {
        opponent.racingLineIndex = 5;
        const target = opponent.getRacingLineTarget();
        expect(target).toBeInstanceOf(THREE.Vector3);
    });

    it('estimateRearSlip returns 0 at low speed', () => {
        opponent.velocity.set(0, 0, 2);
        expect(opponent.estimateRearSlip()).toBe(0);
    });

    it('getState returns telemetry snapshot', () => {
        const state = opponent.getState();
        expect(state).toHaveProperty('position');
        expect(state).toHaveProperty('speed');
        expect(state).toHaveProperty('gear');
        expect(state).toHaveProperty('positionRank');
        expect(state.position).toHaveProperty('x');
        expect(state.position).toHaveProperty('y');
        expect(state.position).toHaveProperty('z');
    });
});
