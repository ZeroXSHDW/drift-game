// GameState - Centralized race/session state extracted from main.js.
// Owns: session flags, countdown, laps, race positions, score popups.

export const RACE_DEFAULTS = {
    LAPS: 3,
    COUNTDOWN_START: 3,
    COUNTDOWN_STEP_S: 0.38, // wall-clock seconds per countdown tick
    OFF_TRACK_GRIP: 0.45, // grip below which we're "off track"
    OFF_TRACK_RESET_S: 2.0, // seconds off-track before auto-reset
};

/**
 * Countdown controller - wall-clock based so it completes promptly
 * even on low-FPS software GL renderers.
 */
export class Countdown {
    constructor({
        start = RACE_DEFAULTS.COUNTDOWN_START,
        stepS = RACE_DEFAULTS.COUNTDOWN_STEP_S,
    } = {}) {
        this.start = start;
        this.stepS = stepS;
        this.active = false;
        this.value = start;
        this._wallStart = 0;
    }

    begin(nowMs = performance.now()) {
        this.active = true;
        this.value = this.start;
        this._wallStart = nowMs;
    }

    cancel() {
        this.active = false;
    }

    /**
     * Advance the countdown. Returns the remaining value, or -1 on the
     * frame the countdown finishes (transitions active -> false).
     * @param {number} nowMs - performance.now() timestamp
     */
    update(nowMs = performance.now()) {
        if (!this.active) {
            return this.value;
        }
        const elapsedS = (nowMs - this._wallStart) / 1000;
        // Small epsilon so exact tick boundaries (e.g. 1.14/0.38 in FP)
        // land on the intended tick instead of one early.
        const remaining = this.start - Math.floor(elapsedS / this.stepS + 1e-9);
        if (remaining !== this.value) {
            this.value = remaining;
            if (remaining < 0) {
                this.active = false;
                return -1;
            }
            return remaining;
        }
        return this.value;
    }
}

/**
 * Race position tracker - orders racers by lap + progress along the cone line.
 */
export class RacePositions {
    constructor() {
        this.entries = []; // {id, name, progress, lap, position}
    }

    /**
     * Initialize with a player plus optional AI ids/names.
     */
    init(playerName = 'Player', opponents = []) {
        this.entries = [{ id: 'player', name: playerName, progress: 0, lap: 1, position: 1 }];
        opponents.forEach((opp, i) => {
            this.entries.push({
                id: opp.id || `ai-${i}`,
                name: opp.name || `AI ${i + 1}`,
                progress: 0,
                lap: 1,
                position: i + 2,
            });
        });
        return this.entries;
    }

    /**
     * Update a racer's progress. Progress is a normalized cone index (0..1);
     * the lap carries it across wrap-around.
     */
    update(id, progress, lap) {
        const entry = this.entries.find(e => e.id === id);
        if (entry) {
            entry.progress = progress;
            if (lap !== undefined) {
                entry.lap = lap;
            }
        }
    }

    /**
     * Re-rank and assign position fields. Ranking key is
     * (lap - 1) + progress so crossing into a new lap always wins.
     */
    rank(_totalCones) {
        const key = e => (e.lap || 1) + e.progress;
        const sorted = [...this.entries].sort((a, b) => key(b) - key(a));
        sorted.forEach((entry, rank) => {
            entry.position = rank + 1;
        });
        return sorted;
    }

    get player() {
        return this.entries.find(e => e.id === 'player') || null;
    }
}

/**
 * Progress along a cone line: nearest-cone index normalized to 0..1.
 * O(n) but only called for live racers; acceptable at cone counts ~100.
 */
export function calculateTrackProgress(position, cones) {
    let nearestIndex = 0;
    let nearestDist = Infinity;
    for (let i = 0; i < cones.length; i++) {
        const cone = cones[i];
        if (!cone?.position) {
            continue;
        }
        const dx = position.x - cone.position.x;
        const dz = position.z - cone.position.z;
        const dist = dx * dx + dz * dz; // squared distance is enough for nearest
        if (dist < nearestDist) {
            nearestDist = dist;
            nearestIndex = i;
        }
    }
    return nearestIndex / Math.max(cones.length - 1, 1);
}

/**
 * Ordinal formatter used by the position HUD ("1st", "2nd", "3rd", "4th"...).
 */
export function ordinal(n) {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/**
 * Session state holder - the single source of truth for race flags that
 * main.js previously scattered across instance properties.
 */
export class SessionState {
    constructor() {
        this.isPaused = false;
        this.sessionActive = false;
        this.raceComplete = false;
        this.laps = RACE_DEFAULTS.LAPS;
        this.lapsCompleted = 0;
        this.countdown = new Countdown();
    }

    beginRace() {
        this.sessionActive = true;
        this.raceComplete = false;
        this.lapsCompleted = 0;
        this.isPaused = false;
        this.countdown.begin();
    }

    completeLap() {
        this.lapsCompleted++;
        return this.lapsCompleted >= this.laps;
    }

    finishRace() {
        this.raceComplete = true;
        this.sessionActive = false;
    }

    returnToMenu() {
        this.sessionActive = false;
        this.isPaused = false;
        this.countdown.cancel();
    }
}
