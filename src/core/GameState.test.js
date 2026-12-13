// Tests for the extracted GameState module (session/countdown/positions)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
    Countdown,
    RacePositions,
    calculateTrackProgress,
    ordinal,
    SessionState,
    RACE_DEFAULTS,
} from './GameState.js';

describe('Countdown', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(0);
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('begins inactive and activates on begin()', () => {
        const cd = new Countdown();
        expect(cd.active).toBe(false);
        cd.begin();
        expect(cd.active).toBe(true);
        expect(cd.value).toBe(RACE_DEFAULTS.COUNTDOWN_START);
    });

    it('counts down 3-2-1-GO on wall clock', () => {
        const cd = new Countdown();
        cd.begin(0);
        // step is 0.38s per tick
        expect(cd.update(0)).toBe(3);
        expect(cd.update(380)).toBe(2);
        expect(cd.update(760)).toBe(1);
        expect(cd.update(1140)).toBe(0); // GO!
        expect(cd.update(1520)).toBe(-1); // finished
        expect(cd.active).toBe(false);
    });

    it('holds value between ticks', () => {
        const cd = new Countdown();
        cd.begin(0);
        expect(cd.update(100)).toBe(3);
        expect(cd.update(200)).toBe(3);
    });

    it('cancel() deactivates without transitioning', () => {
        const cd = new Countdown();
        cd.begin(0);
        cd.cancel();
        expect(cd.active).toBe(false);
        // update on inactive countdown is a no-op returning current value
        expect(cd.update(99999)).toBe(3);
    });

    it('supports custom step duration', () => {
        const cd = new Countdown({ start: 3, stepS: 1.0 });
        cd.begin(0);
        expect(cd.update(0)).toBe(3);
        expect(cd.update(500)).toBe(3);
        expect(cd.update(1000)).toBe(2);
    });
});

describe('RacePositions', () => {
    it('initializes player first with AI opponents after', () => {
        const rp = new RacePositions();
        rp.init('Player', [{ id: 'ai-0', name: 'Rival A' }, { id: 'ai-1' }]);
        expect(rp.entries).toHaveLength(3);
        expect(rp.entries[0].id).toBe('player');
        expect(rp.entries[1].name).toBe('Rival A');
        expect(rp.entries[2].name).toBe('AI 2'); // default name
    });

    it('ranks by lap + progress (lap always beats progress)', () => {
        const rp = new RacePositions();
        rp.init('Player', [{ id: 'ai-0' }]);
        // AI is on lap 2 at the start line; player mid-lap-1
        rp.update('player', 0.9, 1);
        rp.update('ai-0', 0.05, 2);
        const ranked = rp.rank(100);
        expect(ranked[0].id).toBe('ai-0');
        expect(ranked[0].position).toBe(1);
        expect(ranked[1].id).toBe('player');
        expect(ranked[1].position).toBe(2);
    });

    it('ranks higher progress first within the same lap', () => {
        const rp = new RacePositions();
        rp.init('Player', [{ id: 'ai-0' }]);
        rp.update('player', 0.5, 1);
        rp.update('ai-0', 0.3, 1);
        const ranked = rp.rank(100);
        expect(ranked[0].id).toBe('player');
    });

    it('exposes the player entry via .player getter', () => {
        const rp = new RacePositions();
        rp.init('Player', []);
        expect(rp.player.id).toBe('player');
    });
});

describe('calculateTrackProgress', () => {
    const cones = [
        { position: { x: 0, z: 0 } },
        { position: { x: 10, z: 0 } },
        { position: { x: 20, z: 0 } },
        { position: { x: 30, z: 0 } },
    ];

    it('returns 0 at the first cone', () => {
        expect(calculateTrackProgress({ x: 0, z: 0 }, cones)).toBe(0);
    });

    it('returns 1 at the last cone', () => {
        expect(calculateTrackProgress({ x: 30, z: 0 }, cones)).toBe(1);
    });

    it('returns the third cone at exactly index 2 of 4', () => {
        expect(calculateTrackProgress({ x: 20, z: 0 }, cones)).toBeCloseTo(2 / 3, 5);
    });

    it('uses squared distance (nearest cone wins regardless of magnitude)', () => {
        // Far offset should still snap to nearest cone index
        expect(calculateTrackProgress({ x: 9, z: 0 }, cones)).toBeCloseTo(1 / 3, 5);
    });

    it('handles empty cone arrays without NaN', () => {
        const p = calculateTrackProgress({ x: 0, z: 0 }, []);
        expect(Number.isFinite(p)).toBe(true);
    });

    it('skips malformed cones without crashing', () => {
        const messy = [{ position: { x: 0, z: 0 } }, null, {}, { position: { x: 10, z: 0 } }];
        const p = calculateTrackProgress({ x: 10, z: 0 }, messy);
        expect(Number.isFinite(p)).toBe(true);
    });
});

describe('ordinal', () => {
    it('formats 1st/2nd/3rd correctly', () => {
        expect(ordinal(1)).toBe('1st');
        expect(ordinal(2)).toBe('2nd');
        expect(ordinal(3)).toBe('3rd');
    });

    it('formats 4th-20th with "th"', () => {
        expect(ordinal(4)).toBe('4th');
        expect(ordinal(11)).toBe('11th');
        expect(ordinal(20)).toBe('20th');
    });

    it('handles the 21st/22nd/23rd edge cases', () => {
        expect(ordinal(21)).toBe('21st');
        expect(ordinal(22)).toBe('22nd');
        expect(ordinal(23)).toBe('23rd');
    });

    it('handles the 111th/112th/113th edge cases', () => {
        expect(ordinal(111)).toBe('111th');
        expect(ordinal(112)).toBe('112th');
        expect(ordinal(113)).toBe('113th');
    });
});

describe('SessionState', () => {
    it('starts in a clean pre-race state', () => {
        const s = new SessionState();
        expect(s.isPaused).toBe(false);
        expect(s.sessionActive).toBe(false);
        expect(s.raceComplete).toBe(false);
        expect(s.laps).toBe(RACE_DEFAULTS.LAPS);
        expect(s.lapsCompleted).toBe(0);
    });

    it('beginRace() activates session and countdown', () => {
        const s = new SessionState();
        s.beginRace();
        expect(s.sessionActive).toBe(true);
        expect(s.countdown.active).toBe(true);
        expect(s.lapsCompleted).toBe(0);
    });

    it('completeLap() tracks progress and reports the final lap', () => {
        const s = new SessionState();
        s.laps = 3;
        s.beginRace();
        expect(s.completeLap()).toBe(false); // lap 1
        expect(s.completeLap()).toBe(false); // lap 2
        expect(s.completeLap()).toBe(true); // lap 3 = done
        expect(s.lapsCompleted).toBe(3);
    });

    it('finishRace() ends the session', () => {
        const s = new SessionState();
        s.beginRace();
        s.finishRace();
        expect(s.raceComplete).toBe(true);
        expect(s.sessionActive).toBe(false);
    });

    it('returnToMenu() clears session and countdown', () => {
        const s = new SessionState();
        s.beginRace();
        s.returnToMenu();
        expect(s.sessionActive).toBe(false);
        expect(s.countdown.active).toBe(false);
    });
});
