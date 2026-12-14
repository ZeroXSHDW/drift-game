import { describe, it, expect } from 'vitest';
import { MathUtils } from './Utils.js';

describe('MathUtils numerical safety', () => {
    describe('safeDiv', () => {
        it('returns correct quotient for normal input', () => {
            expect(MathUtils.safeDiv(10, 2)).toBe(5);
        });

        it('returns fallback on divide by zero', () => {
            expect(MathUtils.safeDiv(10, 0)).toBe(0);
            expect(MathUtils.safeDiv(10, 0, -1)).toBe(-1);
        });

        it('returns fallback on non-finite denominator', () => {
            expect(MathUtils.safeDiv(10, NaN, 7)).toBe(7);
            expect(MathUtils.safeDiv(10, Infinity, 7)).toBe(7);
        });

        it('returns fallback when numerator is non-finite', () => {
            expect(MathUtils.safeDiv(NaN, 2, 3)).toBe(3);
            expect(MathUtils.safeDiv(Infinity, 2, 3)).toBe(3);
        });

        it('handles negative numbers', () => {
            expect(MathUtils.safeDiv(-10, 2)).toBe(-5);
            expect(MathUtils.safeDiv(10, -2)).toBe(-5);
        });

        it('handles very small divisors without overflowing to Infinity', () => {
            expect(Number.isFinite(MathUtils.safeDiv(1e308, 1e-308, 0))).toBe(true);
        });
    });

    describe('finiteOr', () => {
        it('returns value when finite', () => {
            expect(MathUtils.finiteOr(42, 0)).toBe(42);
            expect(MathUtils.finiteOr(-1.5, 0)).toBe(-1.5);
        });

        it('returns fallback when NaN', () => {
            expect(MathUtils.finiteOr(NaN, 5)).toBe(5);
        });

        it('returns fallback when Infinity', () => {
            expect(MathUtils.finiteOr(Infinity, 5)).toBe(5);
            expect(MathUtils.finiteOr(-Infinity, 5)).toBe(5);
        });

        it('defaults fallback to 0', () => {
            expect(MathUtils.finiteOr(NaN)).toBe(0);
        });
    });

    describe('safeClamp', () => {
        it('clamps normally for finite input', () => {
            expect(MathUtils.safeClamp(5, 0, 10)).toBe(5);
            expect(MathUtils.safeClamp(-5, 0, 10)).toBe(0);
            expect(MathUtils.safeClamp(15, 0, 10)).toBe(10);
        });

        it('returns min for NaN input', () => {
            expect(MathUtils.safeClamp(NaN, 1, 10)).toBe(1);
        });

        it('returns min for Infinity input', () => {
            expect(MathUtils.safeClamp(Infinity, 1, 10)).toBe(1);
        });
    });

    describe('damp', () => {
        it('converges toward target over time', () => {
            let current = 0;
            const target = 100;
            for (let i = 0; i < 300; i++) {
                current = MathUtils.damp(current, target, 5, 1 / 60);
            }
            expect(current).toBeGreaterThan(99);
            expect(current).toBeLessThanOrEqual(100);
        });

        it('never overshoots the target', () => {
            const start = 0;
            const target = 100;
            const after = MathUtils.damp(start, target, 10, 0.5);
            expect(after).toBeGreaterThan(start);
            expect(after).toBeLessThan(target);
        });

        it('is stable with large lambda and delta', () => {
            const result = MathUtils.damp(0, 100, 1000, 1);
            expect(Number.isFinite(result)).toBe(true);
            expect(result).toBeCloseTo(100, 5);
        });

        it('returns current when delta is zero', () => {
            expect(MathUtils.damp(37, 100, 5, 0)).toBe(37);
        });
    });

    describe('wrapAngle', () => {
        it('leaves angles within [-PI, PI] unchanged', () => {
            expect(MathUtils.wrapAngle(0)).toBe(0);
            expect(MathUtils.wrapAngle(Math.PI / 2)).toBeCloseTo(Math.PI / 2);
            expect(MathUtils.wrapAngle(-Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
        });

        it('wraps PI*2 to 0', () => {
            expect(MathUtils.wrapAngle(Math.PI * 2)).toBeCloseTo(0);
        });

        it('wraps 3PI/2 to -PI/2', () => {
            expect(MathUtils.wrapAngle((3 * Math.PI) / 2)).toBeCloseTo(-Math.PI / 2);
        });

        it('wraps -3PI/2 to PI/2', () => {
            expect(MathUtils.wrapAngle((-3 * Math.PI) / 2)).toBeCloseTo(Math.PI / 2);
        });

        it('handles multiple full revolutions', () => {
            expect(MathUtils.wrapAngle(Math.PI * 6)).toBeCloseTo(0);
            expect(MathUtils.wrapAngle(-Math.PI * 10)).toBeCloseTo(0);
        });

        it('returns 0 for non-finite input', () => {
            expect(MathUtils.wrapAngle(NaN)).toBe(0);
            expect(MathUtils.wrapAngle(Infinity)).toBe(0);
        });
    });

    describe('moveToward', () => {
        it('moves toward target by maxDelta', () => {
            expect(MathUtils.moveToward(0, 10, 3)).toBe(3);
            expect(MathUtils.moveToward(0, -10, 3)).toBe(-3);
        });

        it('does not overshoot the target', () => {
            expect(MathUtils.moveToward(8, 10, 3)).toBe(10);
            expect(MathUtils.moveToward(-8, -10, 3)).toBe(-10);
        });

        it('stays put when already at target', () => {
            expect(MathUtils.moveToward(5, 5, 1)).toBe(5);
        });

        it('handles zero maxDelta', () => {
            expect(MathUtils.moveToward(0, 10, 0)).toBe(0);
        });
    });

    describe('angleDelta', () => {
        it('returns shortest signed difference', () => {
            expect(MathUtils.angleDelta(Math.PI / 2, 0)).toBeCloseTo(Math.PI / 2);
            expect(MathUtils.angleDelta(0, Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
        });

        it('wraps large differences to shortest path', () => {
            // Going from 350deg to 10deg is +20deg, not -340deg
            const a = (350 * Math.PI) / 180;
            const b = (10 * Math.PI) / 180;
            expect(MathUtils.angleDelta(b, a)).toBeCloseTo((20 * Math.PI) / 180, 5);
        });

        it('returns 0 for equal angles', () => {
            expect(MathUtils.angleDelta(1.23, 1.23)).toBeCloseTo(0);
        });
    });

    describe('existing utilities regression', () => {
        it('clamp still works', () => {
            expect(MathUtils.clamp(5, 0, 10)).toBe(5);
        });

        it('lerp still works', () => {
            expect(MathUtils.lerp(0, 10, 0.5)).toBe(5);
        });

        it('degToRad / radToDeg round-trip', () => {
            const deg = 137;
            expect(MathUtils.radToDeg(MathUtils.degToRad(deg))).toBeCloseTo(deg);
        });
    });
});
