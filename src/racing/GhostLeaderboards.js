// Ghost Leaderboard System - Asynchronous multiplayer ghost racing
// Features: Global/regional leaderboards, ghost downloads, sector times, replay verification

export class GhostLeaderboards {
    constructor(options = {}) {
        this.options = {
            // Storage
            maxGhostsPerTrack: 100,
            maxGhostsPerCar: 50,
            ghostRetentionDays: 90,

            // Verification
            enableVerification: true,
            maxImpossibleTimeRatio: 0.85, // Reject times faster than 85% of physics limit

            // Regions
            regions: ['global', 'na', 'eu', 'asia', 'sa', 'oc', 'af'],

            // API (would connect to backend)
            apiEndpoint: '/api/ghosts',
            apiKey: null,

            // Offline mode
            offlineMode: false,
            localStoragePrefix: 'driftGame_ghosts_',

            ...options,
        };

        this.leaderboards = new Map(); // trackId -> { global, region, car, friends }
        this.ghostCache = new Map(); // ghostId -> ghostData
        this.pendingDownloads = new Map();
        this.userRegion = this.detectRegion();
        this.userId = this.getOrCreateUserId();
        this.friendsList = [];

        // Callbacks
        this.onLeaderboardUpdate = null;
        this.onGhostDownloaded = null;
        this.onError = null;
    }

    detectRegion() {
        // Simple region detection based on timezone
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz.includes('America')) {
            return 'na';
        }
        if (tz.includes('Europe') || tz.includes('Africa')) {
            return 'eu';
        }
        if (tz.includes('Asia')) {
            return 'asia';
        }
        if (tz.includes('Australia') || tz.includes('Pacific')) {
            return 'oc';
        }
        return 'global';
    }

    getOrCreateUserId() {
        let id = localStorage.getItem('driftGame_userId');
        if (!id) {
            id = 'user_' + Math.random().toString(36).substr(2, 16);
            localStorage.setItem('driftGame_userId', id);
        }
        return id;
    }

    // Initialize leaderboards for a track
    async initializeTrack(trackId, trackConfig) {
        if (this.leaderboards.has(trackId)) {
            return;
        }

        const structure = {
            trackId,
            trackName: trackConfig?.name || trackId,
            global: [],
            regional: {},
            byCar: {},
            friends: [],
            weekly: [],
            monthly: [],
            allTime: [],
            lastUpdated: Date.now(),
        };

        this.options.regions.forEach(region => {
            structure.regional[region] = [];
        });

        // Load from localStorage (offline mode)
        if (this.options.offlineMode) {
            this.loadFromLocalStorage(trackId);
        }

        this.leaderboards.set(trackId, structure);

        // Fetch from server if online
        if (!this.options.offlineMode) {
            await this.fetchLeaderboard(trackId);
        }

        return structure;
    }

    // Submit a ghost time
    async submitGhost(ghostData) {
        const {
            trackId,
            carId,
            driverName,
            time,
            driftScore,
            frames,
            sectorTimes,
            carSetup,
            metadata = {},
        } = ghostData;

        // Verify the ghost
        if (this.options.enableVerification) {
            const verification = this.verifyGhost(ghostData);
            if (!verification.valid) {
                return { success: false, error: verification.reason, code: 'VERIFICATION_FAILED' };
            }
        }

        const ghost = {
            ghostId: 'ghost_' + Math.random().toString(36).substr(2, 16),
            trackId,
            carId,
            driverName: driverName || 'Anonymous',
            userId: this.userId,
            time,
            driftScore: driftScore || 0,
            sectorTimes: sectorTimes || [],
            frames: frames || [], // Compressed replay frames
            carSetup: carSetup || {},
            metadata: {
                ...metadata,
                submittedAt: Date.now(),
                region: this.userRegion,
                gameVersion: '1.0.0',
            },
            verified: true,
            downloads: 0,
            rating: 0,
        };

        // Store locally first
        this.cacheGhost(ghost);
        this.addToLeaderboard(trackId, ghost);

        // Save to localStorage
        this.saveToLocalStorage();

        // Submit to server if online
        if (!this.options.offlineMode) {
            try {
                await this.submitToServer(ghost);
            } catch (e) {
                console.warn('Failed to submit to server, stored locally:', e);
            }
        }

        return { success: true, ghostId: ghost.ghostId, ghost };
    }

    // Verify ghost data for cheating
    verifyGhost(ghostData) {
        const { trackId, time, frames, sectorTimes, carId } = ghostData;

        // Basic sanity checks
        if (!time || time < 1000) {
            // Less than 1 second
            return { valid: false, reason: 'Time too fast' };
        }

        if (!frames || frames.length < 60) {
            // Less than 1 second of frames
            return { valid: false, reason: 'Insufficient frame data' };
        }

        // Check for impossible speeds
        let maxSpeed = 0;
        for (const frame of frames) {
            if (frame.speed && frame.speed > maxSpeed) {
                maxSpeed = frame.speed;
            }
        }
        if (maxSpeed > 400) {
            // 400 km/h unrealistic for drift
            return { valid: false, reason: 'Impossible speed detected' };
        }

        // Check sector times consistency
        if (sectorTimes && sectorTimes.length > 0) {
            const totalSectorTime = sectorTimes.reduce((a, b) => a + b, 0);
            const diff = Math.abs(totalSectorTime - time);
            if (diff > time * 0.05) {
                // 5% tolerance
                return { valid: false, reason: 'Sector times inconsistent' };
            }
        }

        // Check for teleportation (position jumps)
        for (let i = 1; i < frames.length; i++) {
            const prev = frames[i - 1];
            const curr = frames[i];
            if (prev.pos && curr.pos) {
                const dx = curr.pos[0] - prev.pos[0];
                const dy = curr.pos[1] - prev.pos[1];
                const dz = curr.pos[2] - prev.pos[2];
                const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
                const maxDistPerFrame = 50; // meters per frame at 60fps = 3000 m/s
                if (dist > maxDistPerFrame) {
                    return { valid: false, reason: 'Position teleportation detected' };
                }
            }
        }

        // Check drift angle consistency
        let totalDriftAngle = 0;
        let driftFrames = 0;
        for (const frame of frames) {
            if (frame.driftAngle && Math.abs(frame.driftAngle) > 0.1) {
                totalDriftAngle += Math.abs(frame.driftAngle);
                driftFrames++;
            }
        }
        if (driftFrames === 0 && frames.length > 100) {
            return { valid: false, reason: 'No drift detected in replay' };
        }

        return { valid: true };
    }

    // Add ghost to leaderboard
    addToLeaderboard(trackId, ghost) {
        const lb = this.leaderboards.get(trackId);
        if (!lb) {
            return;
        }

        // Global leaderboard
        this.insertSorted(lb.global, ghost, 'time');
        lb.global = lb.global.slice(0, this.options.maxGhostsPerTrack);

        // Regional
        const region = ghost.metadata.region || this.userRegion;
        if (!lb.regional[region]) {
            lb.regional[region] = [];
        }
        this.insertSorted(lb.regional[region], ghost, 'time');
        lb.regional[region] = lb.regional[region].slice(0, 50);

        // By car
        if (!lb.byCar[ghost.carId]) {
            lb.byCar[ghost.carId] = [];
        }
        this.insertSorted(lb.byCar[ghost.carId], ghost, 'time');
        lb.byCar[ghost.carId] = lb.byCar[ghost.carId].slice(0, this.options.maxGhostsPerCar);

        // Weekly/Monthly/All-time (based on submission date)
        const now = Date.now();
        const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
        const monthAgo = now - 30 * 24 * 60 * 60 * 1000;

        if (ghost.metadata.submittedAt > weekAgo) {
            this.insertSorted(lb.weekly, ghost, 'time');
            lb.weekly = lb.weekly.slice(0, 50);
        }
        if (ghost.metadata.submittedAt > monthAgo) {
            this.insertSorted(lb.monthly, ghost, 'time');
            lb.monthly = lb.monthly.slice(0, 50);
        }
        this.insertSorted(lb.allTime, ghost, 'time');
        lb.allTime = lb.allTime.slice(0, 100);

        lb.lastUpdated = Date.now();

        if (this.onLeaderboardUpdate) {
            this.onLeaderboardUpdate(trackId, lb);
        }
    }

    insertSorted(array, item, key) {
        const value = item[key];
        let left = 0,
            right = array.length;
        while (left < right) {
            const mid = (left + right) >> 1;
            if (array[mid][key] < value) {
                left = mid + 1;
            } else {
                right = mid;
            }
        }
        array.splice(left, 0, item);
    }

    cacheGhost(ghost) {
        this.ghostCache.set(ghost.ghostId, ghost);
    }

    // Get ghost for racing
    getGhost(ghostId) {
        return this.ghostCache.get(ghostId) || null;
    }

    // Download ghost from server
    async downloadGhost(ghostId) {
        if (this.ghostCache.has(ghostId)) {
            return this.ghostCache.get(ghostId);
        }

        if (this.pendingDownloads.has(ghostId)) {
            return this.pendingDownloads.get(ghostId);
        }

        const promise = this.fetchGhostFromServer(ghostId);
        this.pendingDownloads.set(ghostId, promise);

        try {
            const ghost = await promise;
            this.cacheGhost(ghost);
            if (this.onGhostDownloaded) {
                this.onGhostDownloaded(ghost);
            }
            return ghost;
        } finally {
            this.pendingDownloads.delete(ghostId);
        }
    }

    // Get leaderboard for track
    getLeaderboard(trackId, options = {}) {
        const lb = this.leaderboards.get(trackId);
        if (!lb) {
            return null;
        }

        const {
            type = 'global', // 'global', 'regional', 'car', 'weekly', 'monthly', 'allTime', 'friends'
            region = this.userRegion,
            carId = null,
            limit = 50,
            offset = 0,
        } = options;

        let source;
        switch (type) {
            case 'regional':
                source = lb.regional[region] || [];
                break;
            case 'car':
                source = lb.byCar[carId] || [];
                break;
            case 'weekly':
                source = lb.weekly;
                break;
            case 'monthly':
                source = lb.monthly;
                break;
            case 'allTime':
                source = lb.allTime;
                break;
            case 'friends':
                source = lb.friends;
                break;
            default:
                source = lb.global;
        }

        return {
            trackId,
            type,
            region,
            carId,
            entries: source.slice(offset, offset + limit).map((ghost, index) => ({
                rank: offset + index + 1,
                ghostId: ghost.ghostId,
                driverName: ghost.driverName,
                time: ghost.time,
                driftScore: ghost.driftScore,
                carId: ghost.carId,
                sectorTimes: ghost.sectorTimes,
                metadata: ghost.metadata,
                verified: ghost.verified,
                isOwn: ghost.userId === this.userId,
            })),
            total: source.length,
            lastUpdated: lb.lastUpdated,
        };
    }

    // Get ghost for racing against
    async getGhostForRace(trackId, options = {}) {
        const {
            type = 'global',
            rank = 1, // 1 = WR, 2 = 2nd, etc.
            carId = null,
            region = this.userRegion,
        } = options;

        const lb = this.getLeaderboard(trackId, { type, region, carId, limit: rank });
        if (!lb || lb.entries.length < rank) {
            return null;
        }

        const ghostEntry = lb.entries[rank - 1];
        return await this.downloadGhost(ghostEntry.ghostId);
    }

    // Sector comparison
    compareSectors(ghostId1, ghostId2) {
        const g1 = this.ghostCache.get(ghostId1);
        const g2 = this.ghostCache.get(ghostId2);
        if (!g1 || !g2) {
            return null;
        }

        const sectors1 = g1.sectorTimes || [];
        const sectors2 = g2.sectorTimes || [];
        const count = Math.min(sectors1.length, sectors2.length);

        const comparison = [];
        for (let i = 0; i < count; i++) {
            const t1 = sectors1[i];
            const t2 = sectors2[i];
            const diff = t1 - t2;
            comparison.push({
                sector: i + 1,
                time1: t1,
                time2: t2,
                diff,
                faster: diff < 0 ? 1 : diff > 0 ? 2 : 0,
            });
        }

        return {
            ghost1: { id: ghostId1, total: g1.time },
            ghost2: { id: ghostId2, total: g2.time },
            totalDiff: g1.time - g2.time,
            sectors: comparison,
        };
    }

    // Friends system
    addFriend(userId, name) {
        if (!this.friendsList.some(f => f.userId === userId)) {
            this.friendsList.push({ userId, name, addedAt: Date.now() });
            this.saveFriends();
        }
    }

    removeFriend(userId) {
        this.friendsList = this.friendsList.filter(f => f.userId !== userId);
        this.saveFriends();
    }

    getFriends() {
        return this.friendsList;
    }

    // Get friend ghosts for a track
    async getFriendGhosts(trackId) {
        const lb = this.leaderboards.get(trackId);
        if (!lb) {
            return [];
        }

        const friendIds = this.friendsList.map(f => f.userId);
        return lb.global
            .filter(g => friendIds.includes(g.userId))
            .slice(0, 20)
            .map(g => ({
                ...g,
                friendName: this.friendsList.find(f => f.userId === g.userId)?.name || g.driverName,
            }));
    }

    // Server communication (stubs)
    async submitToServer(ghost) {
        if (this.options.offlineMode) {
            return;
        }

        // In production, this would POST to API
        console.log('Submitting ghost to server:', ghost.ghostId);
        return { success: true };
    }

    async fetchLeaderboard(trackId) {
        if (this.options.offlineMode) {
            return;
        }

        // In production, this would GET from API
        console.log('Fetching leaderboard for', trackId);
    }

    async fetchGhostFromServer(ghostId) {
        // In production, this would GET from API
        console.log('Fetching ghost from server:', ghostId);
        return null;
    }

    // LocalStorage persistence
    saveToLocalStorage() {
        try {
            const data = {
                leaderboards: Object.fromEntries(this.leaderboards),
                ghostCache: Object.fromEntries(this.ghostCache),
                userId: this.userId,
                userRegion: this.userRegion,
                friendsList: this.friendsList,
            };
            localStorage.setItem(this.options.localStoragePrefix + 'data', JSON.stringify(data));
        } catch (e) {
            console.warn('Failed to save leaderboards:', e);
        }
    }

    loadFromLocalStorage(trackId) {
        try {
            const data = JSON.parse(
                localStorage.getItem(this.options.localStoragePrefix + 'data') || '{}'
            );
            if (data.leaderboards && data.leaderboards[trackId]) {
                this.leaderboards.set(trackId, data.leaderboards[trackId]);
            }
            if (data.ghostCache) {
                this.ghostCache = new Map(Object.entries(data.ghostCache));
            }
            if (data.friendsList) {
                this.friendsList = data.friendsList;
            }
        } catch (e) {
            console.warn('Failed to load leaderboards:', e);
        }
    }

    saveFriends() {
        localStorage.setItem(
            this.options.localStoragePrefix + 'friends',
            JSON.stringify(this.friendsList)
        );
    }

    // Cleanup old ghosts
    cleanup() {
        const cutoff = Date.now() - this.options.ghostRetentionDays * 24 * 60 * 60 * 1000;

        for (const [trackId, lb] of this.leaderboards) {
            const filter = arr => arr.filter(g => g.metadata.submittedAt > cutoff);

            lb.global = filter(lb.global);
            for (const region of Object.keys(lb.regional)) {
                lb.regional[region] = filter(lb.regional[region]);
            }
            for (const carId of Object.keys(lb.byCar)) {
                lb.byCar[carId] = filter(lb.byCar[carId]);
            }
            lb.weekly = filter(lb.weekly);
            lb.monthly = filter(lb.monthly);
            lb.allTime = filter(lb.allTime);
        }

        // Clean ghost cache
        for (const [id, ghost] of this.ghostCache) {
            if (ghost.metadata.submittedAt < cutoff) {
                this.ghostCache.delete(id);
            }
        }

        this.saveToLocalStorage();
    }

    // Get stats
    getStats() {
        let totalGhosts = 0;
        const totalTracks = this.leaderboards.size;

        for (const lb of this.leaderboards.values()) {
            totalGhosts += lb.global.length;
        }

        return {
            totalTracks,
            totalGhosts,
            userRegion: this.userRegion,
            userId: this.userId,
            friendsCount: this.friendsList.length,
            cachedGhosts: this.ghostCache.size,
        };
    }
}
