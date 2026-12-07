// Career Mode - Progression, championships, economy, reputation
import { StorageUtils } from '../utils/Utils.js';

export class CareerMode {
    constructor(options = {}) {
        this.options = {
            saveKey: 'driftGameCareer',
            ...options
        };

        this.data = this.load() || {
            level: 1,
            experience: 0,
            money: 5000,
            reputation: 0,
            cars: ['toyota_gr86'],
            tracks: ['drift_course_1'],
            currentCar: 'toyota_gr86',
            currentTrack: 'drift_course_1',
            stats: {
                totalDriftDistance: 0,
                totalConesHit: 0,
                totalLaps: 0,
                bestScore: 0,
                totalDriftTime: 0,
                racesWon: 0
            },
            achievements: [],
            championships: {},
            garage: {}
        };
    }

    load() {
        return StorageUtils.load(this.options.saveKey);
    }

    save() {
        StorageUtils.save(this.options.saveKey, this.data);
    }

    addExperience(amount) {
        this.data.experience += amount;
        const newLevel = Math.floor(this.data.experience / 1000) + 1;
        if (newLevel > this.data.level) {
            this.data.level = newLevel;
            this.data.money += 500 * newLevel; // Level up bonus
            this.unlockAchievement(`level_${newLevel}`);
        }
        this.save();
        return this.data.level;
    }

    addMoney(amount) {
        this.data.money += amount;
        this.save();
    }

    spendMoney(amount) {
        if (this.data.money >= amount) {
            this.data.money -= amount;
            this.save();
            return true;
        }
        return false;
    }

    addReputation(amount) {
        this.data.reputation += amount;
        this.save();
    }

    unlockCar(carId, price = 0) {
        if (!this.data.cars.includes(carId)) {
            if (price > 0 && !this.spendMoney(price)) return false;
            this.data.cars.push(carId);
            this.save();
            this.unlockAchievement(`car_${carId}`);
            return true;
        }
        return true;
    }

    unlockTrack(trackId) {
        if (!this.data.tracks.includes(trackId)) {
            this.data.tracks.push(trackId);
            this.save();
            this.unlockAchievement(`track_${trackId}`);
            return true;
        }
        return true;
    }

    selectCar(carId) {
        if (this.data.cars.includes(carId)) {
            this.data.currentCar = carId;
            this.save();
            return true;
        }
        return false;
    }

    selectTrack(trackId) {
        if (this.data.tracks.includes(trackId)) {
            this.data.currentTrack = trackId;
            this.save();
            return true;
        }
        return false;
    }

    recordSession(score, driftDistance, conesHit, lapTime, driftTime) {
        this.data.stats.totalDriftDistance += driftDistance;
        this.data.stats.totalConesHit += conesHit;
        this.data.stats.totalLaps += 1;
        this.data.stats.totalDriftTime += driftTime;

        if (score > this.data.stats.bestScore) {
            this.data.stats.bestScore = score;
            this.unlockAchievement('high_scorer');
        }

        // Award experience and money
        const expGain = Math.floor(score / 100);
        const moneyGain = Math.floor(score / 50);
        this.addExperience(expGain);
        this.addMoney(moneyGain);

        // Save best lap per track
        const track = this.data.currentTrack;
        if (!this.data.championships[track]) {
            this.data.championships[track] = { bestLap: Infinity, wins: 0 };
        }
        if (lapTime < this.data.championships[track].bestLap) {
            this.data.championships[track].bestLap = lapTime;
        }

        this.save();
        return { expGain, moneyGain, leveledUp: false };
    }

    unlockAchievement(achId) {
        if (!this.data.achievements.includes(achId)) {
            this.data.achievements.push(achId);
            this.save();
            return true;
        }
        return false;
    }

    getData() {
        return this.data;
    }

    reset() {
        this.data = {
            level: 1,
            experience: 0,
            money: 5000,
            reputation: 0,
            cars: ['toyota_gr86'],
            tracks: ['drift_course_1'],
            currentCar: 'toyota_gr86',
            currentTrack: 'drift_course_1',
            stats: {
                totalDriftDistance: 0,
                totalConesHit: 0,
                totalLaps: 0,
                bestScore: 0,
                totalDriftTime: 0,
                racesWon: 0
            },
            achievements: [],
            championships: {},
            garage: {}
        };
        this.save();
    }
}
