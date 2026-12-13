// Tests for the shared AI Recovery module
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createAIRecovery } from './AIRecovery.js';

function makeRacingLine(n = 40) {
    const line = [];
    for (let i = 0; i < n; i++) {
        line.push(new THREE.Vector3(0, 0, i * 4));
    }
    return line;
}

describe('createAIRecovery', () => {
    it('returns an object with recovery state methods', () => {
        const recovery = createAIRecovery();
        expect(typeof recovery.update).toBe('function');
        expect(typeof recovery.snapToLine).toBe('function');
        expect(typeof recovery.offTrackTime).toBe('number');
        expect(typeof recovery.recoveryCooldown).toBe('number');
    });

    it('does nothing when not off track', () => {
        const recovery = createAIRecovery();
        const line = makeRacingLine();
        const pos = new THREE.Vector3(0, 0.5, 0);
        const vel = new THREE.Vector3(0, 0, 20);

        const result = recovery.update(0.016, pos, vel, line);
        expect(result).toBeNull();
        expect(recovery.offTrackTime).toBe(0);
    });

    it('snaps back when far off track after grace period', () => {
        const recovery = createAIRecovery({ farOffTrackGrace: 0 });
        const line = makeRacingLine();
        const pos = new THREE.Vector3(500, 0.5, 0);
        const vel = new THREE.Vector3(0, 0, 0);

        const result = recovery.update(0.01, pos, vel, line);
        expect(result).not.toBeNull();
        expect(result.position.x).toBeLessThan(50);
    });

    it('applies cooldown after snap', () => {
        const recovery = createAIRecovery({ farOffTrackGrace: 0 });
        const line = makeRacingLine();
        const pos = new THREE.Vector3(500, 0.5, 0);
        const vel = new THREE.Vector3(0, 0, 0);

        recovery.update(0.01, pos, vel, line);
        expect(recovery.recoveryCooldown).toBeGreaterThan(0);
    });

    it('respects custom thresholds', () => {
        const recovery = createAIRecovery({
            maxOffTrackDistance: 10,
            stuckSpeedThreshold: 5,
            stuckGrace: 0.5,
        });
        const line = makeRacingLine(); // points at (0,0,0), (0,0,4), ..., (0,0,156)
        const pos = new THREE.Vector3(15, 0.5, 0); // 15m off the line (x-axis distance)
        const vel = new THREE.Vector3(0, 0, 1); // slow movement

        // Need to run enough to exceed grace period
        let result = null;
        for (let i = 0; i < 100; i++) {
            result = recovery.update(0.01, pos, vel, line);
            if (result) break;
        }
        expect(result).not.toBeNull();
    });

    it('snapToLine returns correct position', () => {
        const recovery = createAIRecovery();
        const line = makeRacingLine();

        const result = recovery.snapToLine(line, 10);
        expect(result).not.toBeNull();
        expect(result.position).toBeInstanceOf(THREE.Vector3);
        expect(result.quaternion).toBeInstanceOf(THREE.Quaternion);
        expect(recovery.recoveryCooldown).toBeGreaterThan(0);
    });

    it('returns null when racingLine is empty', () => {
        const recovery = createAIRecovery();

        const result = recovery.update(0.016, new THREE.Vector3(), new THREE.Vector3(), []);
        expect(result).toBeNull();

        const snapResult = recovery.snapToLine([], 0);
        expect(snapResult).toBeUndefined();
    });
});
