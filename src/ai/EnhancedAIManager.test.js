// Tests for the EnhancedAIOpponent off-track / stuck recovery.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { EnhancedAIOpponent } from './EnhancedAIManager.js';

function makeLine(n = 40) {
    const line = [];
    for (let i = 0; i < n; i++) line.push(new THREE.Vector3(0, 0, i * 4));
    return line;
}

function makeOpp() {
    const line = makeLine();
    const track = {
        startPosition: new THREE.Vector3(0, 0.5, 0),
        startRotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
        cones: [],
    };
    return new EnhancedAIOpponent(1, { power: 300, mass: 1600 }, track, 'rookie', {
        racingLine: line,
    });
}

describe('EnhancedAIOpponent recoverIfLost', () => {
    it('leaves an on-track moving car untouched', () => {
        const ai = makeOpp();
        ai.position.copy(ai.racingLines.optimal[0]);
        ai.velocity.set(0, 0, 20);
        ai.recoverIfLost(0.016);
        expect(ai.position.distanceTo(ai.racingLines.optimal[0])).toBeLessThan(0.5);
        expect(ai.recoveryCooldown).toBe(0);
    });

    it('snaps a far-off car back to the active racing line after grace period', () => {
        const ai = makeOpp();
        ai.position.set(500, 0.5, 0);
        ai.velocity.set(0, 0, 0);
        ai.racingLineIndex = 0;

        let reset = false;
        for (let i = 0; i < 60; i++) {
            ai.recoverIfLost(0.016);
            if (ai.recoveryCooldown > 0) {
                reset = true;
                break;
            }
        }
        expect(reset).toBe(true);
        expect(ai.position.x).toBeLessThan(50);
    });

    it('applies a recovery cooldown after a snap', () => {
        const ai = makeOpp();
        ai.position.set(500, 0.5, 0);
        ai.velocity.set(0, 0, 0);
        ai.racingLineIndex = 0;
        for (let i = 0; i < 60; i++) ai.recoverIfLost(0.016);
        expect(ai.recoveryCooldown).toBeGreaterThan(0);
    });
});
