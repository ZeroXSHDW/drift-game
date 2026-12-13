// Tests for the extracted DriftScoring module (main.js logic regression suite)
import { describe, it, expect } from 'vitest';
import {
    DRIFT_SCORING,
    isDrifting,
    calculateDriftPoints,
    advanceCombo,
    isTransition,
    transitionBonus,
    updateDriftRun,
    createDriftRunState,
    DriftRunManager,
} from './DriftScoring.js';

describe('DriftScoring - thresholds', () => {
    it('detects a scoring drift above angle & speed thresholds', () => {
        expect(isDrifting(35, 80)).toBe(true);
    });

    it('rejects straight-line driving', () => {
        expect(isDrifting(2, 120)).toBe(false);
    });

    it('rejects slow-angle pivots that should not score', () => {
        expect(isDrifting(45, 10)).toBe(false);
    });
});

describe('DriftScoring - point formula', () => {
    it('matches the main.js formula: angle * speed * 0.045 * combo', () => {
        // 35deg * 80km/h * 0.045 * 1.5 combo = 189
        expect(calculateDriftPoints(35, 80, 1.5)).toBe(189);
    });

    it('clamps extreme angles to 85 degrees', () => {
        const at85 = calculateDriftPoints(85, 100, 1);
        const at180 = calculateDriftPoints(180, 100, 1);
        expect(at180).toBe(at85);
    });

    it('clamps extreme speeds to 260 km/h', () => {
        const at260 = calculateDriftPoints(30, 260, 1);
        const at400 = calculateDriftPoints(30, 400, 1);
        expect(at400).toBe(at260);
    });

    it('never awards fewer than the minimum frame points while drifting', () => {
        expect(calculateDriftPoints(13, 21, 1)).toBeGreaterThanOrEqual(
            DRIFT_SCORING.MIN_FRAME_POINTS
        );
    });

    it('scales with combo multiplier', () => {
        const base = calculateDriftPoints(30, 100, 1);
        const boosted = calculateDriftPoints(30, 100, 3);
        expect(boosted).toBeGreaterThan(base);
    });
});

describe('DriftScoring - combo ramp', () => {
    it('does not ramp during the initial slide delay window', () => {
        expect(advanceCombo(1, 0.3, 0.016)).toBe(1);
    });

    it('ramps after the delay window', () => {
        const combo = advanceCombo(1, 0.6, 0.016);
        expect(combo).toBeCloseTo(1 + 0.016 * DRIFT_SCORING.COMBO_RAMP_RATE, 5);
    });

    it('caps the combo at 10x', () => {
        expect(advanceCombo(9.99, 2, 1)).toBe(DRIFT_SCORING.COMBO_MAX);
    });
});

describe('DriftScoring - transitions (manji)', () => {
    it('fires when the signed angle flips sign during a slide', () => {
        expect(isTransition(1, -20)).toBe(true);
        expect(isTransition(-1, 20)).toBe(true);
    });

    it('does not fire when the angle keeps the same sign', () => {
        expect(isTransition(1, 30)).toBe(false);
    });

    it('does not fire from a neutral start', () => {
        expect(isTransition(0, -25)).toBe(false);
    });

    it('does not fire for small wiggles below the angle floor', () => {
        expect(isTransition(1, -10)).toBe(false);
    });

    it('awards bonus scaled by the current combo', () => {
        const bonus = transitionBonus(2);
        expect(bonus.points).toBe(440);
        expect(bonus.comboBonus).toBe(DRIFT_SCORING.TRANSITION_COMBO_BONUS);
    });
});

describe('DriftRunManager - state machine', () => {
    it('accumulates run score during a sustained drift', () => {
        const mgr = new DriftRunManager();
        // 1 second of drifting at 60fps with steady scoring
        for (let i = 0; i < 60; i++) {
            mgr.update(30, 80, 1 / 60, (i + 1) * 10);
        }
        expect(mgr.state.runScore).toBe(590); // sum of deltas 10..600 minus first-frame 0
        expect(mgr.state.combo).toBeGreaterThan(1);
    });

    it('banks a good run and resets the combo when the drift ends', () => {
        const mgr = new DriftRunManager();
        for (let i = 0; i < 60; i++) {
            mgr.update(30, 80, 1 / 60, (i + 1) * 10);
        }
        const score = mgr.state.runScore;
        // Drift ends: hold angle below threshold past the bank timeout
        let banked = null;
        for (let i = 0; i < 200; i++) {
            const { events } = mgr.update(2, 60, 1 / 60, score);
            const bank = events.find(e => e.type === 'bank');
            if (bank) {
                banked = bank.runScore;
                break;
            }
        }
        expect(banked).toBe(score);
        expect(mgr.state.combo).toBe(1);
        expect(mgr.state.runScore).toBe(0);
    });

    it('does not bank tiny runs below the minimum score', () => {
        const mgr = new DriftRunManager();
        mgr.update(30, 80, 1 / 60, 100); // one small frame (100 pts)
        // Let the timer expire
        let banked = false;
        for (let i = 0; i < 300; i++) {
            const { events } = mgr.update(2, 60, 1 / 60, 100);
            if (events.some(e => e.type === 'bank')) {
                banked = true;
                break;
            }
        }
        expect(banked).toBe(false);
        expect(mgr.state.runScore).toBe(0);
    });

    it('emits a transition event on a manji flip', () => {
        const mgr = new DriftRunManager();
        // Establish right-hand drift
        mgr.update(30, 80, 1 / 60, 0);
        // Flip to left-hand drift
        const { events } = mgr.update(-30, 80, 1 / 60, 0);
        expect(events.some(e => e.type === 'transition')).toBe(true);
    });

    it('reset() clears all run state', () => {
        const mgr = new DriftRunManager();
        mgr.update(30, 80, 1 / 60, 500);
        mgr.reset();
        expect(mgr.state.combo).toBe(1);
        expect(mgr.state.runScore).toBe(0);
        expect(mgr.state.bestRun).toBe(0);
    });
});

describe('DriftRunManager - frame timing robustness', () => {
    it('handles irregular frame deltas without exploding the combo', () => {
        const mgr = new DriftRunManager();
        // Simulate stuttery frames: 3x long frames
        for (const delta of [0.05, 0.2, 0.05, 0.016, 0.033]) {
            mgr.update(40, 100, delta, 0);
        }
        expect(mgr.state.combo).toBeLessThanOrEqual(DRIFT_SCORING.COMBO_MAX);
    });

    it('treats non-increasing score as zero earned points', () => {
        const mgr = new DriftRunManager();
        mgr.update(30, 80, 1 / 60, 500);
        const before = mgr.state.runScore;
        mgr.update(30, 80, 1 / 60, 500); // score unchanged
        mgr.update(30, 80, 1 / 60, 400); // score went DOWN (reset?)
        expect(mgr.state.runScore).toBe(before);
    });
});
