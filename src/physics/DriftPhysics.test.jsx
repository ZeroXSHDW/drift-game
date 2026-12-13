// Drift realism regression tests for the MF 6.1 combined-slip weighting.
// Guards the core invariant of drifting: longitudinal & lateral slip must
// COEXIST with sane, sign-correct forces (power-over, held drifts, kick).

import { describe, it, expect } from 'vitest';
import { EnhancedPacejkaTire } from './AdvancedPhysics.js';

describe('Drift physics - combined slip (MF 6.1)', () => {
    const tire = new EnhancedPacejkaTire({});
    const Fz = 4500;

    function combined(kappa, alpha, isDriven = true) {
        const p = tire.pacejka;
        const Fx0 = p.calculateLongitudinal(kappa, Fz, 0.125, isDriven);
        const Fy0 = p.calculateLateral(alpha, 0, Fz, 0.125);
        const out = p.combineSlip(kappa, alpha, Fx0, Fy0, Fz, 0.125);
        return { ...out, Fx0, Fy0 };
    }

    it('pure cornering preserves ~full lateral grip', () => {
        const r = combined(0.0, 0.3);
        expect(r.Fy / r.Fy0).toBeGreaterThan(0.9);
    });

    it('pure driving preserves ~full longitudinal force', () => {
        const r = combined(0.4, 0.0);
        expect(r.Fx / r.Fx0).toBeGreaterThan(0.9);
    });

    it('deep power-on drift retains holdable lateral bite (drift floor)', () => {
        // kappa 0.6 @ 20deg: a drift car must keep lateral to HOLD the angle
        const r = combined(0.6, 0.35);
        const ratio = Math.abs(r.Fy / r.Fy0);
        expect(ratio).toBeGreaterThanOrEqual(0.45);
        expect(ratio).toBeLessThanOrEqual(0.75);
    });

    it('deep power-on drift retains drive bite to hold speed sideways', () => {
        const r = combined(0.6, 0.35);
        const ratio = Math.abs(r.Fx / r.Fx0);
        expect(ratio).toBeGreaterThanOrEqual(0.35);
    });

    it('wheelspin reduces lateral grip (power-over) but never inverts it', () => {
        const lightThrottle = Math.abs(combined(0.1, 0.3).Fy);
        const heavyThrottle = Math.abs(combined(0.8, 0.3).Fy);
        expect(heavyThrottle).toBeLessThan(lightThrottle);
        // Restoring force must OPPOSE the slide: negative Fy for positive alpha
        expect(combined(0.8, 0.3).Fy).toBeLessThan(0);
    });

    it('lateral slip reduces drive force (friction ellipse) but never inverts it', () => {
        const straight = Math.abs(combined(0.5, 0.0).Fx);
        const sideways = Math.abs(combined(0.5, 0.4).Fx);
        expect(sideways).toBeLessThan(straight);
        expect(combined(0.5, 0.4).Fx).toBeGreaterThan(0);
    });

    it('friction ellipse: combined magnitude never exceeds the grip limit', () => {
        for (const [k, a] of [
            [0.9, 0.5],
            [1.2, 0.3],
            [0.5, 0.9],
        ]) {
            const r = combined(k, a);
            const mag = Math.hypot(r.Fx, r.Fy);
            expect(mag).toBeLessThanOrEqual(Fz * 1.2 + 1e-6);
        }
    });

    it('zero slip returns pure forces unchanged', () => {
        const r = combined(0.0, 0.0);
        expect(r.Fx).toBeCloseTo(r.Fx0, 4);
        expect(r.Fy).toBeCloseTo(r.Fy0, 4);
    });

    it('extreme combined slip stays finite and bounded', () => {
        const r = combined(2.5, 1.5);
        expect(Number.isFinite(r.Fx)).toBe(true);
        expect(Number.isFinite(r.Fy)).toBe(true);
        expect(Math.abs(r.Fx)).toBeLessThanOrEqual(Fz * 1.2 + 1e-6);
        expect(Math.abs(r.Fy)).toBeLessThanOrEqual(Fz * 1.2 + 1e-6);
    });
});
