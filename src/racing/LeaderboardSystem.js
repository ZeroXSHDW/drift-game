// Leaderboard System - Persistent time trials and drift scores
export class LeaderboardSystem {
    constructor() {
        this.storagePrefix = 'driftGame_lb_';
        this.maxEntriesPerTrack = 50;
        this.categories = {
            timeTrial: 'timeTrial',
            driftScore: 'driftScore',
            driftCombo: 'driftCombo',
            topSpeed: 'topSpeed',
            maxDriftAngle: 'maxDriftAngle',
        };
    }

    // Generate storage key for track+car+category
    getKey(trackId, carId, category) {
        return `${this.storagePrefix}${trackId}_${carId}_${category}`;
    }

    getGlobalKey(category) {
        return `${this.storagePrefix}global_${category}`;
    }

    // Save a leaderboard entry
    saveEntry(trackId, carId, category, entry) {
        if (!this.categories[category]) {
            return false;
        }

        const key = this.getKey(trackId, carId, category);
        let leaderboard = this.loadLeaderboard(key);

        // Check if this car/driver already has an entry
        const existingIndex = leaderboard.findIndex(
            e => e.driverName === entry.driverName && e.carId === carId
        );

        const newEntry = {
            ...entry,
            trackId,
            carId,
            category,
            timestamp: Date.now(),
            date: new Date().toISOString(),
        };

        if (existingIndex >= 0) {
            // Update if better
            const isBetter = this.isBetterScore(
                category,
                newEntry.score,
                leaderboard[existingIndex].score
            );
            if (isBetter) {
                leaderboard[existingIndex] = newEntry;
            }
        } else {
            leaderboard.push(newEntry);
        }

        // Sort by best score
        leaderboard.sort((a, b) => this.compareScores(category, a.score, b.score));

        // Trim to max entries
        if (leaderboard.length > this.maxEntriesPerTrack) {
            leaderboard = leaderboard.slice(0, this.maxEntriesPerTrack);
        }

        try {
            localStorage.setItem(key, JSON.stringify(leaderboard));
            this.updateGlobalLeaderboard(category, newEntry);
            return true;
        } catch (e) {
            console.error('Failed to save leaderboard entry:', e);
            return false;
        }
    }

    // Load leaderboard for specific track/car/category
    loadLeaderboard(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : [];
        } catch (_e) {
            return [];
        }
    }

    // Get leaderboard for track/car/category
    getLeaderboard(trackId, carId, category, limit = 10) {
        const key = this.getKey(trackId, carId, category);
        const leaderboard = this.loadLeaderboard(key);
        return leaderboard.slice(0, limit);
    }

    // Get global leaderboard (all tracks/cars)
    getGlobalLeaderboard(category, limit = 20) {
        const key = this.getGlobalKey(category);
        const leaderboard = this.loadLeaderboard(key);
        return leaderboard.slice(0, limit);
    }

    // Update global leaderboard
    updateGlobalLeaderboard(category, entry) {
        const key = this.getGlobalKey(category);
        let leaderboard = this.loadLeaderboard(key);

        const existingIndex = leaderboard.findIndex(
            e =>
                e.driverName === entry.driverName &&
                e.carId === entry.carId &&
                e.trackId === entry.trackId
        );

        if (existingIndex >= 0) {
            const isBetter = this.isBetterScore(
                category,
                entry.score,
                leaderboard[existingIndex].score
            );
            if (isBetter) {
                leaderboard[existingIndex] = entry;
            }
        } else {
            leaderboard.push(entry);
        }

        leaderboard.sort((a, b) => this.compareScores(category, a.score, b.score));

        if (leaderboard.length > 100) {
            leaderboard = leaderboard.slice(0, 100);
        }

        try {
            localStorage.setItem(key, JSON.stringify(leaderboard));
        } catch (e) {
            console.error('Failed to update global leaderboard:', e);
        }
    }

    // Compare scores (lower is better for time, higher for drift)
    compareScores(category, a, b) {
        if (category === 'timeTrial') {
            return a - b; // Lower time is better
        }
        return b - a; // Higher score is better
    }

    isBetterScore(category, newScore, oldScore) {
        if (category === 'timeTrial') {
            return newScore < oldScore;
        }
        return newScore > oldScore;
    }

    // Format time for display
    formatTime(ms) {
        if (!ms || ms === Infinity) {
            return '--:--.---';
        }
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        const millis = Math.floor((ms % 1000) / 10);
        return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(2, '0')}`;
    }

    // Format score for display
    formatScore(category, score) {
        switch (category) {
            case 'timeTrial':
                return this.formatTime(score);
            case 'driftScore':
            case 'driftCombo':
            case 'topSpeed':
                return Math.round(score).toLocaleString();
            case 'maxDriftAngle':
                return Math.round(score) + '°';
            default:
                return score.toString();
        }
    }

    // Get category display name
    getCategoryName(category) {
        const names = {
            timeTrial: 'Time Trial',
            driftScore: 'Drift Score',
            driftCombo: 'Best Combo',
            topSpeed: 'Top Speed',
            maxDriftAngle: 'Max Drift Angle',
        };
        return names[category] || category;
    }

    // Get all leaderboards for a track (across all cars and categories)
    getTrackLeaderboards(trackId) {
        const results = {};
        for (const category of Object.keys(this.categories)) {
            const key = `${this.storagePrefix}${trackId}_`;
            // Find all keys matching this track
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith(key) && k.includes(`_${category}`)) {
                    const lb = this.loadLeaderboard(k);
                    if (lb.length > 0) {
                        if (!results[category]) {
                            results[category] = [];
                        }
                        results[category].push(...lb.map(e => ({ ...e, carId: e.carId })));
                    }
                }
            }
            // Sort each category
            if (results[category]) {
                results[category].sort((a, b) => this.compareScores(category, a.score, b.score));
                results[category] = results[category].slice(0, 10);
            }
        }
        return results;
    }

    // Save time trial result
    saveTimeTrial(trackId, carId, lapTime, driverName = 'Player', extra = {}) {
        return this.saveEntry(trackId, carId, 'timeTrial', {
            driverName,
            score: lapTime,
            ...extra,
        });
    }

    // Save drift score
    saveDriftScore(trackId, carId, score, driverName = 'Player', extra = {}) {
        return this.saveEntry(trackId, carId, 'driftScore', {
            driverName,
            score,
            ...extra,
        });
    }

    // Save drift combo
    saveDriftCombo(trackId, carId, combo, driverName = 'Player', extra = {}) {
        return this.saveEntry(trackId, carId, 'driftCombo', {
            driverName,
            score: combo,
            ...extra,
        });
    }

    // Save top speed
    saveTopSpeed(trackId, carId, speed, driverName = 'Player', extra = {}) {
        return this.saveEntry(trackId, carId, 'topSpeed', {
            driverName,
            score: speed,
            ...extra,
        });
    }

    // Save max drift angle
    saveMaxDriftAngle(trackId, carId, angle, driverName = 'Player', extra = {}) {
        return this.saveEntry(trackId, carId, 'maxDriftAngle', {
            driverName,
            score: angle,
            ...extra,
        });
    }

    // Clear leaderboard for track/car/category
    clearLeaderboard(trackId, carId, category) {
        const key = this.getKey(trackId, carId, category);
        localStorage.removeItem(key);
    }

    // Clear all leaderboards
    clearAll() {
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(this.storagePrefix)) {
                keysToRemove.push(key);
            }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
    }

    // Export leaderboard data
    exportData() {
        const data = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(this.storagePrefix)) {
                data[key] = localStorage.getItem(key);
            }
        }
        return JSON.stringify(data, null, 2);
    }

    // Import leaderboard data
    importData(jsonString) {
        try {
            const data = JSON.parse(jsonString);
            Object.entries(data).forEach(([key, value]) => {
                if (key.startsWith(this.storagePrefix)) {
                    localStorage.setItem(key, value);
                }
            });
            return true;
        } catch (e) {
            console.error('Failed to import leaderboard data:', e);
            return false;
        }
    }

    // Get player's personal bests across all tracks
    getPersonalBests(driverName = 'Player') {
        const bests = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && key.startsWith(this.storagePrefix)) {
                const lb = this.loadLeaderboard(key);
                const entry = lb.find(e => e.driverName === driverName);
                if (entry) {
                    const catKey = entry.category;
                    if (
                        !bests[catKey] ||
                        this.isBetterScore(catKey, entry.score, bests[catKey].score)
                    ) {
                        bests[catKey] = entry;
                    }
                }
            }
        }
        return bests;
    }
}
