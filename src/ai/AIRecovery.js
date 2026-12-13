// Shared AI Recovery Module - Self-rescue logic for off-track/stuck opponents
// Used by both AIOpponent and EnhancedAIOpponent to avoid code duplication

import * as THREE from 'three';

/**
 * Creates a recovery object with state and methods for AI off-track recovery.
 * @param {Object} options - Configuration options
 * @param {number} options.maxOffTrackDistance - Distance threshold to trigger recovery (default: 40m)
 * @param {number} options.stuckSpeedThreshold - Max speed for "stuck" state (default: 3 m/s = 10.8 km/h)
 * @param {number} options.stuckDistanceThreshold - Distance threshold for "stuck" state (default: 8m)
 * @param {number} options.farOffTrackGrace - Grace time before hard reset for far-off-track (default: 0.8s)
 * @param {number} options.stuckGrace - Grace time for stuck vehicle (default: 2.0s)
 * @param {number} options.cooldown - Recovery cooldown after snap (default: 3s)
 * @returns {Object} Recovery object with update, snapToLine methods and state flags
 */
export function createAIRecovery(options = {}) {
    const {
        maxOffTrackDistance = 40,
        stuckSpeedThreshold = 3,
        stuckDistanceThreshold = 8,
        farOffTrackGrace = 0.8,
        stuckGrace = 2.0,
        cooldown = 3,
    } = options;

    let offTrackTime = 0;
    let recoveryCooldown = 0;

    return {
        // State
        get offTrackTime() {
            return offTrackTime;
        },
        set offTrackTime(value) {
            offTrackTime = value;
        },
        get recoveryCooldown() {
            return recoveryCooldown;
        },
        set recoveryCooldown(value) {
            recoveryCooldown = value;
        },

        // Update recovery state and snap if needed
        update(delta, position, velocity, racingLine) {
            if (recoveryCooldown > 0) {
                recoveryCooldown -= delta;
                return null;
            }

            if (!racingLine || racingLine.length < 3) {
                return null;
            }

            const speed = velocity?.length() || 0;

            // Full-line nearest-point scan
            let nearestIdx = 0;
            let nearestDist = Infinity;
            for (let i = 0; i < racingLine.length; i++) {
                const linePos = racingLine[i];
                if (!linePos) {
                    continue;
                }
                const d = position.clone().sub(linePos).length();
                if (d < nearestDist) {
                    nearestDist = d;
                    nearestIdx = i;
                }
            }

            const distToLine = nearestDist;
            const farOffTrack = distToLine > maxOffTrackDistance;
            const stuck = speed < stuckSpeedThreshold && distToLine > stuckDistanceThreshold;

            if (!farOffTrack && !stuck) {
                offTrackTime = 0;
                return null;
            }

            offTrackTime += delta;
            if (farOffTrack ? offTrackTime < farOffTrackGrace : offTrackTime < stuckGrace) {
                return null;
            }

            // Recovery triggered
            const point = racingLine[nearestIdx];
            const nextIdx = (nearestIdx + 2) % racingLine.length;
            const next = racingLine[nextIdx];

            // Set recovery cooldown
            recoveryCooldown = cooldown;

            return {
                position: point.clone(),
                quaternion: new THREE.Quaternion().setFromUnitVectors(
                    new THREE.Vector3(0, 0, 1),
                    next.clone().sub(point).normalize()
                ),
                velocity: new THREE.Vector3(0, 0, 8),
                angularVelocity: new THREE.Vector3(0, 0, 0),
            };
        },

        snapToLine(racingLine, racingLineIndex, initialY = 0.5) {
            if (!racingLine || racingLine.length < 3) {
                return;
            }

            const idx = (racingLineIndex ?? 0) % racingLine.length;
            const point = racingLine[idx];
            const nextIdx = (idx + 2) % racingLine.length;
            const next = racingLine[nextIdx];

            offTrackTime = 0;
            recoveryCooldown = cooldown;

            return {
                position: point.clone(),
                positionY: initialY,
                quaternion: new THREE.Quaternion().setFromUnitVectors(
                    new THREE.Vector3(0, 0, 1),
                    next.clone().sub(point).normalize()
                ),
            };
        },
    };
}
