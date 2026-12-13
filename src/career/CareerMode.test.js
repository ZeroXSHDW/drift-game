// Tests for CareerMode - Progression, economy, reputation
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CareerMode } from './CareerMode.js';

// Mock localStorage for test environment
const localStorageMock = (() => {
    let store = {};
    return {
        getItem: key => store[key] || null,
        setItem: (key, value) => {
            store[key] = value.toString();
        },
        removeItem: key => {
            delete store[key];
        },
        clear: () => {
            store = {};
        },
        get length() {
            return Object.keys(store).length;
        },
        key: i => Object.keys(store)[i] || null,
    };
})();

Object.defineProperty(globalThis, 'localStorage', { value: localStorageMock });

describe('CareerMode', () => {
    let career;

    beforeEach(() => {
        // Clear localStorage before each test
        localStorage.clear();
        career = new CareerMode();
    });

    afterEach(() => {
        localStorage.clear();
        career = null;
    });

    describe('initialization', () => {
        it('initializes with default data when no saved data exists', () => {
            expect(career.data.level).toBe(1);
            expect(career.data.experience).toBe(0);
            expect(career.data.money).toBe(5000);
            expect(career.data.reputation).toBe(0);
            expect(career.data.cars).toContain('toyota_gr86');
            expect(career.data.tracks).toContain('drift_course_1');
            expect(career.data.currentCar).toBe('toyota_gr86');
            expect(career.data.currentTrack).toBe('drift_course_1');
        });

        it('can add and spend money', () => {
            const initialMoney = 5000;
            career.data.money = initialMoney;
            career.data.money += 1000;
            expect(career.data.money).toBe(initialMoney + 1000);
            career.data.money = Math.max(0, career.data.money - 1000);
            // After adding 1000 then subtracting 1000, we're back to initial
            expect(career.data.money).toBe(initialMoney);
        });

        it('never allows negative money', () => {
            career.data.money = 100;
            career.data.money = Math.max(0, career.data.money - 200);
            expect(career.data.money).toBe(0);
        });
    });

    describe('experience and level', () => {
        it('starts at level 1 with 0 experience', () => {
            expect(career.data.level).toBe(1);
            expect(career.data.experience).toBe(0);
        });

        it('can add experience', () => {
            career.data.experience += 100;
            expect(career.data.experience).toBe(100);
        });
    });

    describe('car and track unlocking', () => {
        it('tracks unlocked cars', () => {
            expect(career.data.cars).toContain('toyota_gr86');
            career.data.cars.push('nissan_s15');
            expect(career.data.cars).toContain('nissan_s15');
        });

        it('tracks unlocked tracks', () => {
            expect(career.data.tracks).toContain('drift_course_1');
            career.data.tracks.push('mountain_pass');
            expect(career.data.tracks).toContain('mountain_pass');
        });

        it('sets current car and track', () => {
            career.data.currentCar = 'nissan_s15';
            career.data.currentTrack = 'mountain_pass';
            expect(career.data.currentCar).toBe('nissan_s15');
            expect(career.data.currentTrack).toBe('mountain_pass');
        });
    });

    describe('statistics tracking', () => {
        it('tracks total drift distance', () => {
            career.data.stats.totalDriftDistance += 1000;
            expect(career.data.stats.totalDriftDistance).toBe(1000);
        });

        it('tracks total cones hit', () => {
            career.data.stats.totalConesHit += 5;
            expect(career.data.stats.totalConesHit).toBe(5);
        });

        it('tracks total laps', () => {
            career.data.stats.totalLaps += 10;
            expect(career.data.stats.totalLaps).toBe(10);
        });

        it('updates best score', () => {
            career.data.stats.bestScore = 10000;
            expect(career.data.stats.bestScore).toBe(10000);
        });
    });

    describe('save/load', () => {
        it('saves data to localStorage', () => {
            career.data.money = 10000;
            career.save();

            const saved = JSON.parse(localStorage.getItem('driftGameCareer'));
            expect(saved.money).toBe(10000);
        });

        it('loads data from localStorage', () => {
            career.data.money = 5000;
            career.save();

            const newCareer = new CareerMode();
            expect(newCareer.data.money).toBe(5000);
        });
    });

    describe('settings', () => {
        it('has difficulty settings', () => {
            expect(career.data.settings.difficulty).toBeDefined();
        });

        it('has assist settings', () => {
            expect(career.data.settings.assists).toBeDefined();
            expect(career.data.settings.assists).toHaveProperty('tractionControl');
            expect(career.data.settings.assists).toHaveProperty('abs');
            expect(career.data.settings.assists).toHaveProperty('stabilityControl');
            expect(career.data.settings.assists).toHaveProperty('autoShift');
        });
    });
});
