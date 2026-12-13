// Weight-transfer regression tests.
// Dynamic corner loads are the reason real cars drift: the outside tires
// gain grip as the inside tires lighten, and dive/squat shift the front/rear
// balance under braking/acceleration. Guards:
//   - transfer axes are CAR-frame (world axes would misallocate mid-drift)
//   - lateral sign: OUTSIDE of the turn gains load
//   - longitudinal sign: braking dives the front, accel squats the rear
//   - loads stay finite and non-negative

import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { SuspensionSystem } from './AdvancedPhysics.js';

const MASS = 1400;
const G = 9.81;

function makeSusp() {
    return new SuspensionSystem({ wheelbase: 2.7, trackWidth: 1.8, cgHeight: 0.5 });
}

function loadsFor(forcesWorld) {
    const susp = makeSusp();
    const q = new THREE.Quaternion(); // identity: fwd = +Z, car-right = -X
    const vehicle = {
        mass: MASS,
        forces: forcesWorld,
        quaternion: q,
        velocity: new THREE.Vector3(30, 0, 0),
        downforceCoefficient: 0.1,
        frontalArea: 2.0,
        aeroFrontLoad: undefined,
        aeroRearLoad: undefined,
    };
    return susp.calculateCornerLoads(vehicle);
}

// Forces are given in WORLD axes with identity quaternion, so world axes ==
// car axes here: +Z forward, world -X == car right, world +X == car left.

describe('Weight transfer (car-frame corner loads)', () => {
    it('steady corner: OUTSIDE (right) pair gains load turning left', () => {
        // Centripetal force toward car-left (world +X), magnitude 1.2g
        const F = new THREE.Vector3(1.2 * MASS * G, 0, 0);
        const [FL, FR, RL, RR] = loadsFor(F);
        expect(FR + RR).toBeGreaterThan(FL + RL);
        // Standard transfer magnitude: m*a*h/track split front/rear
        const transferTotal = (MASS * 1.2 * G * 0.5) / 1.8;
        const outside = FR + RR,
            inside = FL + RL;
        expect(outside - inside).toBeCloseTo(transferTotal * 2, -2); // ±100N
    });

    it('steady corner: inside (left) pair loses load but stays non-negative', () => {
        const F = new THREE.Vector3(1.2 * MASS * G, 0, 0);
        const [FL, , RL] = loadsFor(F);
        expect(FL).toBeGreaterThanOrEqual(0);
        expect(RL).toBeGreaterThanOrEqual(0);
        expect(FL).toBeLessThan(MASS * G * 0.26); // well below static share
    });

    it('braking dives the FRONT axle', () => {
        // Deceleration: net force opposite travel (world -Z)
        const F = new THREE.Vector3(0, 0, -1.0 * MASS * G);
        const [FL, FR, RL, RR] = loadsFor(F);
        expect(FL + FR).toBeGreaterThan(RL + RR);
    });

    it('acceleration squats the REAR axle', () => {
        const F = new THREE.Vector3(0, 0, 1.0 * MASS * G);
        const [FL, FR, RL, RR] = loadsFor(F);
        expect(RL + RR).toBeGreaterThan(FL + FR);
    });

    it('no lateral force: symmetric left/right loads', () => {
        const F = new THREE.Vector3(0, 0, 0);
        const [FL, FR, RL, RR] = loadsFor(F);
        expect(FL).toBeCloseTo(FR, 0);
        expect(RL).toBeCloseTo(RR, 0);
    });

    it('extreme 2g corner never produces negative or non-finite loads', () => {
        const F = new THREE.Vector3(2.0 * MASS * G, 0, 0);
        const loads = loadsFor(F);
        loads.forEach(n => {
            expect(Number.isFinite(n)).toBe(true);
            expect(n).toBeGreaterThanOrEqual(0);
        });
    });

    it('transfer respects car frame: 90deg yaw swaps the axes', () => {
        // Rotate the car 90deg about Y: car forward now points along world -X
        // (right-hand rotation: +Z -> +X for -90deg... verify via actual quat).
        // A pure world-Z force should then register as pure LATERAL in the
        // car frame (no longitudinal transfer). This is the drift-yaw case.
        const susp = makeSusp();
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
        // With -90deg yaw: local +Z (forward) maps to world +X? Compute via fwd:
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
        const F = fwd.clone().multiplyScalar(0.8 * MASS * G); // force along car-forward
        const vehicle = {
            mass: MASS,
            forces: F,
            quaternion: q,
            velocity: new THREE.Vector3(0, 0, 30),
            downforceCoefficient: 0.1,
            frontalArea: 2.0,
            aeroFrontLoad: undefined,
            aeroRearLoad: undefined,
        };
        const [FL, FR, RL, RR] = susp.calculateCornerLoads(vehicle);
        // Pure longitudinal: front/rear differ, left/right stay symmetric
        expect(Math.abs(FL - FR)).toBeLessThan(1);
        expect(Math.abs(RL - RR)).toBeLessThan(1);
        // And the front/rear split moved (force is longitudinal in car frame)
        expect(FL + FR).not.toBeCloseTo(RL + RR, 0);
    });
});
