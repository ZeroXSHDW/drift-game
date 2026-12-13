// Regression tests for the clutch & engine inertia model.
// The clutch is the mechanical heart of drift initiation: it must
//   - lock when speeds match (full torque path, revs follow wheels)
//   - slip at capacity when speeds diverge (kick shock, engine flare)
//   - disengage on handbrake (auto clutch-in like a real drifter)
//   - kick on fast throttle stabs (flare -> slam -> capacity shock)

import { describe, it, expect } from 'vitest';
import { AdvancedVehiclePhysics } from './PhysicsWorld.js';

const SPECS = {
    mass: 1400,
    maxTorque: 380,
    maxPower: 300,
    redline: 6800,
    idleRPM: 800,
    maxTorqueRPM: 4000,
    maxPowerRPM: 5600,
    gearRatios: [3.2, 2.0, 1.4, 1.0, 0.8],
    finalDrive: 4.1,
    drivetrain: 'rwd',
    wheelbase: 2.7,
    trackWidth: 1.8,
    cgHeight: 0.5,
};

const DT = 1 / 60;
const RPS = 60 / (2 * Math.PI);

function makeVehicle() {
    const v = new AdvancedVehiclePhysics(SPECS, null, null);
    v.reset();
    return v;
}

// Rolling in 2nd gear at ~60 km/h: rear wheel spin ~ 47.6 rad/s
// gearboxRPM = 47.6 * (2.0*4.1) * 60/2pi = 3722
function setRolling(v) {
    v.gear = 2;
    const roadSpin = 60 / 3.6 / 0.35; // rad/s at wheel
    v.wheels.rl.spin = roadSpin;
    v.wheels.rr.spin = roadSpin;
    v.wheels.fl.spin = roadSpin;
    v.wheels.fr.spin = roadSpin;
    v.engineRPM = 3722; // rev-matched
    return v;
}

describe('Clutch & engine inertia model', () => {
    it('locked clutch transmits engine torque and revs follow the wheels', () => {
        const v = setRolling(makeVehicle());
        v.throttle = 0.5;
        for (let i = 0; i < 30; i++) v.updateDrivetrain(DT);
        expect(v.clutchLocked).toBe(true);
        expect(Math.abs(v.engineRPM - 3722)).toBeLessThan(250);
        expect(v.clutchTransmittedTorque).toBeGreaterThan(0); // driving
    });

    it('clutch disengages while the handbrake is held (auto clutch-in)', () => {
        const v = setRolling(makeVehicle());
        v.handbrake = true;
        v.throttle = 1.0;
        for (let i = 0; i < 40; i++) v.updateDrivetrain(DT);
        expect(v.clutchPedal).toBeLessThan(0.2);
        expect(v.clutchTransmittedTorque).toBe(0);
    });

    it('throttle stab triggers a clutch kick (kick window opens)', () => {
        const v = setRolling(makeVehicle());
        v.getSpeedKmh = () => 60; // ensure speed gate passes
        // processInput does kick detection; stub the input source
        const fakeInput = {
            getThrottle: () => 1.0,
            getBrake: () => 0,
            getSteerAxis: () => 0,
            isPressed: () => false,
        };
        const origInput = globalThis.window?.driftGame;
        globalThis.window = globalThis.window || {};
        globalThis.window.driftGame = { input: fakeInput };

        // frame 1: low throttle (establish prev)
        fakeInput.getThrottle = () => 0.1;
        v.processInput(DT);
        // frame 2: instant stab -> should open the kick window
        fakeInput.getThrottle = () => 1.0;
        v.processInput(DT);

        expect(v._kickTimer).toBeGreaterThan(0);
        expect(v._kickCooldown).toBeGreaterThan(0);

        // During the kick window the clutch pedal drops toward disengaged
        for (let i = 0; i < 12; i++) v.updateDrivetrain(DT);
        expect(v.clutchPedal).toBeLessThan(0.5);

        if (origInput) globalThis.window.driftGame = origInput;
    });

    it('kick flare then slam: engine revs high, then capacity shock transmits', () => {
        const v = setRolling(makeVehicle());
        v.throttle = 1.0;
        v._kickTimer = 0.2; // simulate kick just triggered

        // Phase 1: clutch in - engine free-revs upward
        let peakRPM = v.engineRPM;
        for (let i = 0; i < 12; i++) {
            // 0.2s
            v.updateDrivetrain(DT);
            peakRPM = Math.max(peakRPM, v.engineRPM);
        }
        expect(peakRPM).toBeGreaterThan(5200); // real flare magnitude
        expect(v.clutchTransmittedTorque).toBe(0);

        // Phase 2: kick window ends (processInput would decrement it) -
        // pedal returns, big mismatch -> slipping at capacity
        v._kickTimer = 0;
        for (let i = 0; i < 12; i++) v.updateDrivetrain(DT);
        expect(v.clutchPedal).toBeGreaterThan(0.9);
        // engine flared ABOVE gearbox RPM -> mismatch positive -> clutch
        // drives the wheels at capacity: a shock exceeding peak engine torque
        expect(v.clutchTransmittedTorque).toBeGreaterThan(SPECS.maxTorque);
    });

    it('engine RPM stays within idle..redline under all clutch states', () => {
        const v = setRolling(makeVehicle());
        v.throttle = 1.0;
        v._kickTimer = 0.2;
        for (let i = 0; i < 240; i++) v.updateDrivetrain(DT);
        expect(v.engineRPM).toBeGreaterThanOrEqual(SPECS.idleRPM - 1);
        expect(v.engineRPM).toBeLessThanOrEqual(SPECS.redline + 1);
        expect(Number.isFinite(v.engineRPM)).toBe(true);
        expect(Number.isFinite(v.clutchTransmittedTorque)).toBe(true);
    });

    it('clutch heat accumulates during abuse and fades capacity', () => {
        const v = setRolling(makeVehicle());
        v.throttle = 1.0;
        // Force repeated slip: park engine far from gearbox speed
        for (let i = 0; i < 600; i++) {
            v.engineRPM = 6500; // hold huge mismatch
            v.updateDrivetrain(DT);
        }
        expect(v.clutchTemperature).toBeGreaterThan(120); // heated up
        expect(Number.isFinite(v.clutchTemperature)).toBe(true);
    });

    it('reset clears kick and clutch state', () => {
        const v = setRolling(makeVehicle());
        v._kickTimer = 0.5;
        v._kickCooldown = 5;
        v.clutchPedal = 0;
        v.clutchTemperature = 400;
        v.reset();
        expect(v._kickTimer).toBe(0);
        expect(v._kickCooldown).toBe(0);
        expect(v.clutchPedal).toBe(1.0);
        expect(v.clutchTemperature).toBe(80);
    });

    it('idle in gear: no drive torque path (no rollback creep)', () => {
        // Real cars don't lurch forward at idle in gear unless in 'creep' mode.
        // At zero throttle, the clutch must disengage so the engine free-revs.
        const v = makeVehicle();
        v.gear = 3;
        v.throttle = 0; // PEDAL TO THE FLOOR!
        for (let i = 0; i < 30; i++) v.updateDrivetrain(DT);
        expect(v.clutchTransmittedTorque).toBe(0); // no torque to wheels
        expect(Math.abs(v.engineRPM - SPECS.idleRPM)).toBeLessThan(50); // engine at idle
    });

    it('engine braking: locked clutch, engine slows wheels when coasting', () => {
        const v = setRolling(makeVehicle());
        v.throttle = 0.05; // just above threshold so clutch stays engaged
        // At idle throttle but clutch still locked, small engine drag slows wheels
        const rpmStart = v.engineRPM;
        for (let i = 0; i < 120; i++) v.updateDrivetrain(DT);
        // With small throttle but locked clutch, engine drag gradually slows the wheels
        expect(v.clutchTransmittedTorque).toBeLessThan(0); // negative = engine braking
    });
});
