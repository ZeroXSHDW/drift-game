// DriftScoring - Pure drift scoring & combo logic extracted from main.js.
// All functions are side-effect free so they can be unit tested in isolation.

export const DRIFT_SCORING = {
    // Drift detection thresholds
    MIN_DRIFT_ANGLE_DEG: 12, // angle above which we're "drifting"
    MIN_DRIFT_SPEED_KMH: 20, // speed below which slides don't score
    SCORE_DRIFT_ANGLE_DEG: 14, // angle at which transition sign tracking starts
    COMBO_RAMP_DELAY_S: 0.5, // seconds of slide before combo starts ramping
    COMBO_RAMP_RATE: 0.38, // combo gain per second while holding a drift
    COMBO_MAX: 10, // hard cap on the combo multiplier
    COMBO_BANK_TIMEOUT_S: 2.2, // seconds of no-drift before the run banks/resets
    RUN_BANK_MIN_SCORE: 250, // minimum run score to be announced as banked

    // Point formula constants
    MAX_SCORING_ANGLE_DEG: 85,
    MAX_SCORING_SPEED_KMH: 260,
    POINTS_PER_UNIT: 0.045,
    MIN_FRAME_POINTS: 5,

    // Transition (manji / S-bend) bonus
    TRANSITION_BONUS_BASE: 220,
    TRANSITION_MIN_ANGLE_DEG: 15,
    TRANSITION_COMBO_BONUS: 0.5,
};

/**
 * Decide whether the vehicle is in a scoring drift state.
 * @param {number} driftAngleDeg - absolute drift angle in degrees
 * @param {number} speedKmh - vehicle speed in km/h
 * @returns {boolean}
 */
export function isDrifting(driftAngleDeg, speedKmh) {
    return (
        driftAngleDeg > DRIFT_SCORING.MIN_DRIFT_ANGLE_DEG &&
        speedKmh > DRIFT_SCORING.MIN_DRIFT_SPEED_KMH
    );
}

/**
 * Compute the frame's drift points from angle, speed and combo.
 * Mirrors the formula used in main.js updateDriftCombo().
 * @returns {number} whole points for this frame
 */
export function calculateDriftPoints(driftAngleDeg, speedKmh, comboMultiplier) {
    const angle = Math.min(driftAngleDeg, DRIFT_SCORING.MAX_SCORING_ANGLE_DEG);
    const speed = Math.min(speedKmh, DRIFT_SCORING.MAX_SCORING_SPEED_KMH);
    return Math.max(
        DRIFT_SCORING.MIN_FRAME_POINTS,
        Math.floor(angle * speed * DRIFT_SCORING.POINTS_PER_UNIT * comboMultiplier)
    );
}

/**
 * Advance the combo multiplier for a frame of sustained drift.
 * Combo only ramps after COMBO_RAMP_DELAY_S of continuous sliding.
 * @param {number} currentCombo - current multiplier
 * @param {number} slideDurationS - seconds the current slide has lasted
 * @param {number} delta - frame delta in seconds
 * @returns {number} new combo multiplier, capped at COMBO_MAX
 */
export function advanceCombo(currentCombo, slideDurationS, delta) {
    if (slideDurationS <= DRIFT_SCORING.COMBO_RAMP_DELAY_S) {
        return currentCombo;
    }
    return Math.min(DRIFT_SCORING.COMBO_MAX, currentCombo + delta * DRIFT_SCORING.COMBO_RAMP_RATE);
}

/**
 * Detect a manji / S-bend transition: the signed drift angle flipped sign
 * while the car is still carrying a meaningful slide.
 * @param {number} lastSign - previous frame's drift sign (-1/0/1)
 * @param {number} signedAngleDeg - current signed drift angle in degrees
 * @returns {boolean} true when a transition fires
 */
export function isTransition(lastSign, signedAngleDeg) {
    const sign = Math.sign(signedAngleDeg);
    return (
        lastSign !== 0 &&
        sign !== 0 &&
        sign !== lastSign &&
        Math.abs(signedAngleDeg) > DRIFT_SCORING.TRANSITION_MIN_ANGLE_DEG
    );
}

/**
 * Compute the transition bonus points for a manji.
 * @returns {{points: number, comboBonus: number}}
 */
export function transitionBonus(comboMultiplier) {
    return {
        comboBonus: DRIFT_SCORING.TRANSITION_COMBO_BONUS,
        points: Math.round(DRIFT_SCORING.TRANSITION_BONUS_BASE * comboMultiplier),
    };
}

/**
 * Update the drift run state machine for one frame.
 * Encapsulates: drift detection, combo ramp, run score accumulation,
 * transition bonuses, banking, and combo reset.
 *
 * @param {object} state  persistent run state (mutated in place and returned)
 * @param {object} frame  this frame's vehicle reading
 * @returns {{state: object, events: Array<{type: string, points?: number, runScore?: number}>}}
 */
export function updateDriftRun(state, frame) {
    const s = state;
    const events = [];

    const driftAngleDeg = Math.abs(frame.signedDriftAngleDeg);
    const drifting = isDrifting(driftAngleDeg, frame.speedKmh);

    if (drifting) {
        // Keep the run alive
        s.comboTimer = DRIFT_SCORING.COMBO_BANK_TIMEOUT_S;
        s.slideDuration = (s.slideDuration || 0) + frame.delta;

        // Combo ramp
        const comboBefore = s.combo;
        s.combo = advanceCombo(comboBefore, s.slideDuration, frame.delta);

        // Manji / S-bend transition detection
        if (isTransition(s.lastSign, frame.signedDriftAngleDeg)) {
            s.combo = Math.min(
                DRIFT_SCORING.COMBO_MAX,
                s.combo + transitionBonus(s.combo).comboBonus
            );
            const bonus = transitionBonus(s.combo).points;
            s.runScore += bonus;
            events.push({ type: 'transition', points: bonus });
        }
        if (driftAngleDeg > DRIFT_SCORING.SCORE_DRIFT_ANGLE_DEG) {
            s.lastSign = Math.sign(frame.signedDriftAngleDeg);
        }

        // Score accumulation (frame points computed by caller from game.score delta)
        if (frame.earnedPoints > 0) {
            s.runScore += frame.earnedPoints;
            if (s.runScore > (s.bestRun || 0)) {
                s.bestRun = s.runScore;
            }
        }

        if (s.combo !== comboBefore && s.combo > comboBefore) {
            events.push({ type: 'combo', combo: s.combo });
        }
    } else {
        // Not drifting: decay the bank timer
        s.slideDuration = 0;
        s.comboTimer = Math.max(0, (s.comboTimer || 0) - frame.delta);
        if (s.comboTimer <= 0 && s.runScore > 0) {
            if (s.runScore >= DRIFT_SCORING.RUN_BANK_MIN_SCORE) {
                events.push({ type: 'bank', runScore: Math.floor(s.runScore) });
                if (Math.floor(s.runScore) > (s.bestRun || 0)) {
                    s.bestRun = Math.floor(s.runScore);
                }
            }
            s.runScore = 0;
            s.combo = 1;
            s.lastSign = 0;
            events.push({ type: 'reset' });
        }
    }

    return { state: s, events };
}

/**
 * Create a fresh drift run state object.
 */
export function createDriftRunState() {
    return {
        combo: 1,
        comboTimer: 0,
        slideDuration: 0,
        runScore: 0,
        bestRun: 0,
        lastSign: 0,
    };
}

/**
 * DriftRunManager - stateful wrapper used by the game loop.
 * Tracks per-frame game score deltas internally.
 */
export class DriftRunManager {
    constructor() {
        this.state = createDriftRunState();
    }

    /**
     * Process one frame.
     * @param {number} signedDriftAngleDeg
     * @param {number} speedKmh
     * @param {number} delta
     * @param {number} totalScore - the game's cumulative score (to derive frame deltas)
     * @returns {{events: Array, combo: number, runScore: number}}
     */
    update(signedDriftAngleDeg, speedKmh, delta, totalScore) {
        const earned = totalScore > this._lastScore ? totalScore - this._lastScore : 0;
        this._lastScore = totalScore;

        const { state, events } = updateDriftRun(this.state, {
            signedDriftAngleDeg,
            speedKmh,
            delta,
            earnedPoints: earned,
        });
        this.state = state;
        return { events, combo: state.combo, runScore: state.runScore };
    }

    /** Force-reset the run (e.g. on race restart). */
    reset() {
        this.state = createDriftRunState();
        this._lastScore = 0;
    }

    /**
     * Award bonus points (cone hits, wall taps, clipping zones) into the
     * current run. Adjusts the internal score baseline so the bonus is not
     * double-counted as drift-earned on the following frame.
     */
    awardBonus(points) {
        this.state.runScore += points;
        if (this.state.runScore > this.state.bestRun) {
            this.state.bestRun = this.state.runScore;
        }
        this._lastScore += points;
    }

    /**
     * Notify the manager that `points` were added to the game score outside
     * drift frame scoring (e.g. transition bonuses emitted as events), so
     * the next earned-delta calculation does not recount them.
     */
    adjustBaseline(points) {
        this._lastScore += points;
    }
}
