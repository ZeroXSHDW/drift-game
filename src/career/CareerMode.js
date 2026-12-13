// Career Mode - Progression, championships, economy, reputation
import { StorageUtils } from '../utils/Utils.js';

export class CareerMode {
    constructor(options = {}) {
        this.options = {
            saveKey: 'driftGameCareer',
            ...options,
        };

        this.data = this.load() || this.getDefaultData();
        // Sanitize any corrupted or runaway legacy career numbers stored in localStorage
        if (
            !Number.isFinite(this.data.money) ||
            this.data.money < 0 ||
            this.data.money > 50000000 ||
            !Number.isFinite(this.data.level) ||
            this.data.level < 1 ||
            this.data.level > 500 ||
            !Number.isFinite(this.data.experience) ||
            this.data.experience < 0 ||
            this.data.experience > 500000000
        ) {
            const fresh = this.getDefaultData();
            this.data.level = fresh.level;
            this.data.experience = fresh.experience;
            this.data.money = fresh.money;
            this.save();
        }

        // Championship definitions
        this.championships = this.getChampionshipDefinitions();

        // Event definitions
        this.events = this.getEventDefinitions();

        // Sponsor definitions
        this.sponsors = this.getSponsorDefinitions();

        // Daily challenges
        this.dailyChallenges = this.generateDailyChallenges();
        this.lastDailyReset = this.data.lastDailyReset || 0;
    }

    getDefaultData() {
        return {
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
                racesWon: 0,
                perfectDrifts: 0,
                longestDrift: 0,
                highestSpeed: 0,
                totalSessions: 0,
            },
            achievements: [],
            championships: {},
            garage: {},
            sponsors: {
                current: null,
                history: [],
                reputation: {},
            },
            inventory: {
                parts: {},
                tires: {},
                liveries: [],
            },
            dailyChallenges: {
                completed: [],
                claimed: [],
                streak: 0,
            },
            lastDailyReset: 0,
            settings: {
                difficulty: 'normal',
                assists: {
                    tractionControl: false,
                    abs: true,
                    stabilityControl: false,
                    autoShift: false,
                },
            },
        };
    }

    getChampionshipDefinitions() {
        return {
            street_series: {
                id: 'street_series',
                name: 'Street Series',
                description: 'Entry-level street drifting championship',
                tiers: ['bronze', 'silver', 'gold'],
                tracks: ['drift_course_1', 'drift_course_2', 'mountain_pass'],
                requiredLevel: 1,
                entryFee: 0,
                rewards: {
                    bronze: { money: 2000, rep: 100, parts: ['street_tires'] },
                    silver: { money: 5000, rep: 250, parts: ['street_suspension'] },
                    gold: { money: 10000, rep: 500, cars: ['nissan_240sx'] },
                },
                events: 6,
                format: 'drift_score',
            },
            pro_am: {
                id: 'pro_am',
                name: 'Pro-Am Championship',
                description: 'Semi-professional drifting series',
                tiers: ['bronze', 'silver', 'gold'],
                tracks: ['mountain_pass', 'industrial_zone', 'harbor_drift'],
                requiredLevel: 10,
                entryFee: 5000,
                rewards: {
                    bronze: { money: 15000, rep: 500, parts: ['sport_tires'] },
                    silver: { money: 30000, rep: 1000, parts: ['coilovers'] },
                    gold: { money: 50000, rep: 2000, cars: ['bmw_m3_e36'] },
                },
                events: 8,
                format: 'drift_score',
            },
            formula_drift: {
                id: 'formula_drift',
                name: 'Formula Drift Pro',
                description: 'Top-tier professional drifting championship',
                tiers: ['bronze', 'silver', 'gold'],
                tracks: ['speedway_drift', 'touge_mountain', 'harbor_drift', 'industrial_zone'],
                requiredLevel: 25,
                entryFee: 25000,
                rewards: {
                    bronze: { money: 100000, rep: 2000, parts: ['racing_tires'] },
                    silver: { money: 250000, rep: 5000, parts: ['racing_suspension'] },
                    gold: {
                        money: 500000,
                        rep: 10000,
                        cars: ['toyota_supra_mk4', 'nissan_skyline_r34'],
                    },
                },
                events: 10,
                format: 'battle',
            },
            world_championship: {
                id: 'world_championship',
                name: 'World Drift Championship',
                description: 'The ultimate drifting championship',
                tiers: ['qualifier', 'quarter', 'semi', 'final'],
                tracks: ['all'],
                requiredLevel: 50,
                entryFee: 100000,
                rewards: {
                    qualifier: { money: 50000, rep: 1000 },
                    quarter: { money: 100000, rep: 2500 },
                    semi: { money: 250000, rep: 5000 },
                    final: { money: 1000000, rep: 20000, cars: ['secret_car_1', 'secret_car_2'] },
                },
                events: 12,
                format: 'battle',
            },
        };
    }

    getEventDefinitions() {
        return {
            practice: {
                id: 'practice',
                name: 'Free Practice',
                description: 'Practice drifting without pressure',
                type: 'practice',
                duration: 300, // 5 minutes
                rewards: { exp: 50, money: 100 },
                repeatable: true,
            },
            time_attack: {
                id: 'time_attack',
                name: 'Time Attack',
                description: 'Set the fastest lap time',
                type: 'time_attack',
                laps: 3,
                rewards: { exp: 200, money: 500 },
                repeatable: true,
            },
            drift_challenge: {
                id: 'drift_challenge',
                name: 'Drift Challenge',
                description: 'Achieve target drift score',
                type: 'drift_score',
                targetScore: 10000,
                timeLimit: 180,
                rewards: { exp: 300, money: 1000 },
                repeatable: true,
            },
            cone_challenge: {
                id: 'cone_challenge',
                name: 'Cone Challenge',
                description: 'Hit as many cones as possible while drifting',
                type: 'cones',
                targetCones: 50,
                timeLimit: 120,
                rewards: { exp: 250, money: 800 },
                repeatable: true,
            },
            tandem_battle: {
                id: 'tandem_battle',
                name: 'Tandem Battle',
                description: 'Drift against an AI opponent',
                type: 'battle',
                rounds: 3,
                rewards: { exp: 500, money: 2000 },
                repeatable: false,
            },
            endurance: {
                id: 'endurance',
                name: 'Endurance Drift',
                description: 'Drift for as long as possible',
                type: 'endurance',
                minTime: 600, // 10 minutes
                rewards: { exp: 1000, money: 5000 },
                repeatable: false,
            },
        };
    }

    getSponsorDefinitions() {
        return {
            tire_tech: {
                id: 'tire_tech',
                name: 'TireTech Industries',
                tier: 1,
                requirements: { level: 5, reputation: 500 },
                benefits: { tireDiscount: 0.15, freeTiresPerEvent: 1 },
                contractLength: 5,
                payoutPerEvent: 500,
            },
            suspension_pro: {
                id: 'suspension_pro',
                name: 'SuspensionPro Racing',
                tier: 1,
                requirements: { level: 10, reputation: 1000 },
                benefits: { suspensionDiscount: 0.2, freeAlignment: true },
                contractLength: 5,
                payoutPerEvent: 1000,
            },
            power_tune: {
                id: 'power_tune',
                name: 'PowerTune Performance',
                tier: 2,
                requirements: { level: 20, reputation: 3000 },
                benefits: { engineDiscount: 0.15, freeDyno: true },
                contractLength: 10,
                payoutPerEvent: 2500,
            },
            aero_dynamics: {
                id: 'aero_dynamics',
                name: 'AeroDynamics Ltd',
                tier: 2,
                requirements: { level: 25, reputation: 5000 },
                benefits: { aeroDiscount: 0.25, freeWindTunnel: true },
                contractLength: 10,
                payoutPerEvent: 3000,
            },
            nitro_fuel: {
                id: 'nitro_fuel',
                name: 'NitroFuel Racing',
                tier: 3,
                requirements: { level: 40, reputation: 15000 },
                benefits: { allDiscounts: 0.1, freeFuel: true, bonusRep: 1.2 },
                contractLength: 20,
                payoutPerEvent: 10000,
            },
            apex_motors: {
                id: 'apex_motors',
                name: 'Apex Motors',
                tier: 3,
                requirements: { level: 50, reputation: 25000 },
                benefits: { carDiscount: 0.2, exclusiveCars: true, bonusRep: 1.5 },
                contractLength: 20,
                payoutPerEvent: 15000,
            },
        };
    }

    generateDailyChallenges() {
        const challenges = [
            {
                id: 'daily_drift_1',
                name: 'Daily Drift',
                type: 'drift_score',
                target: 5000,
                reward: { exp: 200, money: 500 },
            },
            {
                id: 'daily_cones_1',
                name: 'Cone Hunter',
                type: 'cones',
                target: 20,
                reward: { exp: 150, money: 400 },
            },
            {
                id: 'daily_speed_1',
                name: 'Speed Demon',
                type: 'speed',
                target: 180,
                reward: { exp: 150, money: 400 },
            },
            {
                id: 'daily_distance_1',
                name: 'Long Haul',
                type: 'drift_distance',
                target: 2000,
                reward: { exp: 200, money: 500 },
            },
            {
                id: 'daily_perfect_1',
                name: 'Perfect Line',
                type: 'perfect_drift',
                target: 3,
                reward: { exp: 300, money: 800 },
            },
            {
                id: 'daily_tandem_1',
                name: 'Tandem Practice',
                type: 'battle',
                target: 1,
                reward: { exp: 250, money: 600 },
            },
        ];

        // Pick 3 random challenges for today
        const shuffled = [...challenges].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, 3);
    }

    checkDailyReset() {
        const now = Date.now();
        const dayMs = 24 * 60 * 60 * 1000;

        if (now - this.lastDailyReset > dayMs) {
            this.dailyChallenges = this.generateDailyChallenges();
            this.data.dailyChallenges.completed = [];
            this.data.dailyChallenges.claimed = [];
            this.lastDailyReset = now;
            this.data.lastDailyReset = now;
            this.save();
        }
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
        let leveledUp = false;
        if (newLevel > this.data.level) {
            this.data.level = newLevel;
            this.data.money += 500 * newLevel; // Level up bonus
            this.unlockAchievement(`level_${newLevel}`);
            leveledUp = true;

            // Check for new championship unlocks
            this.checkChampionshipUnlocks();

            // Check for new sponsor unlocks
            this.checkSponsorUnlocks();
        }
        this.save();
        return { level: this.data.level, leveledUp };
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
        // Apply sponsor reputation bonus
        if (this.data.sponsors.current) {
            const sponsor = this.sponsors[this.data.sponsors.current];
            if (sponsor && sponsor.benefits.bonusRep) {
                amount *= sponsor.benefits.bonusRep;
            }
        }
        this.data.reputation += amount;
        this.save();
    }

    unlockCar(carId, price = 0) {
        if (!this.data.cars.includes(carId)) {
            if (price > 0 && !this.spendMoney(price)) {
                return false;
            }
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

    recordSession(
        score,
        driftDistance,
        conesHit,
        lapTime,
        driftTime,
        perfectDrifts = 0,
        highestSpeed = 0
    ) {
        this.data.stats.totalDriftDistance += driftDistance;
        this.data.stats.totalConesHit += conesHit;
        this.data.stats.totalLaps += 1;
        this.data.stats.totalDriftTime += driftTime;
        this.data.stats.totalSessions += 1;
        this.data.stats.perfectDrifts += perfectDrifts;

        if (driftDistance > this.data.stats.longestDrift) {
            this.data.stats.longestDrift = driftDistance;
            this.unlockAchievement('long_drifter');
        }

        if (highestSpeed > this.data.stats.highestSpeed) {
            this.data.stats.highestSpeed = highestSpeed;
            this.unlockAchievement('speed_demon');
        }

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

        // Check daily challenges
        this.checkDailyChallenges(score, driftDistance, conesHit, highestSpeed, perfectDrifts);

        // Sponsor payout
        if (this.data.sponsors.current) {
            const sponsor = this.sponsors[this.data.sponsors.current];
            if (sponsor) {
                this.addMoney(sponsor.payoutPerEvent);
            }
        }

        this.save();
        return { expGain, moneyGain, leveledUp: false };
    }

    checkDailyChallenges(score, driftDistance, conesHit, highestSpeed, perfectDrifts) {
        this.checkDailyReset();

        for (const challenge of this.dailyChallenges) {
            if (this.data.dailyChallenges.completed.includes(challenge.id)) {
                continue;
            }

            let completed = false;
            switch (challenge.type) {
                case 'drift_score':
                    completed = score >= challenge.target;
                    break;
                case 'cones':
                    completed = conesHit >= challenge.target;
                    break;
                case 'speed':
                    completed = highestSpeed >= challenge.target;
                    break;
                case 'drift_distance':
                    completed = driftDistance >= challenge.target;
                    break;
                case 'perfect_drift':
                    completed = perfectDrifts >= challenge.target;
                    break;
                case 'battle':
                    // Would need battle win tracking
                    break;
            }

            if (completed) {
                this.data.dailyChallenges.completed.push(challenge.id);
                // Auto-claim for now
                this.claimDailyChallenge(challenge.id);
            }
        }

        // Update streak
        if (this.data.dailyChallenges.completed.length === this.dailyChallenges.length) {
            this.data.dailyChallenges.streak += 1;
            // Streak bonus
            this.addMoney(100 * this.data.dailyChallenges.streak);
            this.addExperience(50 * this.data.dailyChallenges.streak);
        }
    }

    claimDailyChallenge(challengeId) {
        if (this.data.dailyChallenges.claimed.includes(challengeId)) {
            return false;
        }

        const challenge = this.dailyChallenges.find(c => c.id === challengeId);
        if (!challenge) {
            return false;
        }

        if (!this.data.dailyChallenges.completed.includes(challengeId)) {
            return false;
        }

        this.data.dailyChallenges.claimed.push(challengeId);
        this.addExperience(challenge.reward.exp);
        this.addMoney(challenge.reward.money);
        this.save();
        return { exp: challenge.reward.exp, money: challenge.reward.money };
    }

    getDailyChallenges() {
        this.checkDailyReset();
        return this.dailyChallenges.map(c => ({
            ...c,
            completed: this.data.dailyChallenges.completed.includes(c.id),
            claimed: this.data.dailyChallenges.claimed.includes(c.id),
        }));
    }

    unlockAchievement(achId) {
        if (!this.data.achievements.includes(achId)) {
            this.data.achievements.push(achId);
            this.save();
            return true;
        }
        return false;
    }

    getAchievements() {
        const allAchievements = {
            level_5: { name: 'Rising Star', desc: 'Reach level 5', icon: '⭐' },
            level_10: { name: 'Getting Serious', desc: 'Reach level 10', icon: '🏁' },
            level_25: { name: 'Pro Drifter', desc: 'Reach level 25', icon: '🏆' },
            level_50: { name: 'Legend', desc: 'Reach level 50', icon: '👑' },
            car_nissan_240sx: { name: 'Silvia Owner', desc: 'Unlock Nissan 240SX', icon: '🚗' },
            car_bmw_m3_e36: { name: 'Bimmer Drifter', desc: 'Unlock BMW M3 E36', icon: '🚗' },
            car_toyota_supra_mk4: {
                name: 'Supra Legend',
                desc: 'Unlock Toyota Supra MK4',
                icon: '🚗',
            },
            car_nissan_skyline_r34: {
                name: 'Godzilla',
                desc: 'Unlock Nissan Skyline R34',
                icon: '🚗',
            },
            high_scorer: { name: 'High Scorer', desc: 'Achieve a new best score', icon: '📊' },
            long_drifter: {
                name: 'Long Drifter',
                desc: 'Drift over 1000m in one session',
                icon: '📏',
            },
            speed_demon: { name: 'Speed Demon', desc: 'Reach 200 km/h', icon: '⚡' },
            perfect_drift: {
                name: 'Perfect Line',
                desc: 'Achieve 5 perfect drifts in one session',
                icon: '🎯',
            },
            street_series_gold: { name: 'Street King', desc: 'Win Street Series Gold', icon: '🥇' },
            pro_am_gold: {
                name: 'Pro-Am Champion',
                desc: 'Win Pro-Am Championship Gold',
                icon: '🥇',
            },
            formula_drift_gold: {
                name: 'Formula Drift Champion',
                desc: 'Win Formula Drift Pro Gold',
                icon: '🥇',
            },
            world_champion: {
                name: 'World Champion',
                desc: 'Win World Drift Championship',
                icon: '🌍',
            },
            daily_streak_7: {
                name: 'Week Warrior',
                desc: 'Complete daily challenges 7 days in a row',
                icon: '📅',
            },
            daily_streak_30: {
                name: 'Monthly Master',
                desc: 'Complete daily challenges 30 days in a row',
                icon: '📅',
            },
            sponsor_1: { name: 'Sponsored', desc: 'Sign first sponsorship', icon: '🤝' },
            sponsor_3: { name: 'Brand Ambassador', desc: 'Have 3 active sponsors', icon: '🤝' },
            collector_10: { name: 'Garage Queen', desc: 'Own 10 cars', icon: '🏪' },
            collector_all: { name: 'Completionist', desc: 'Own all cars', icon: '🏪' },
        };

        return this.data.achievements.map(id => ({
            id,
            ...(allAchievements[id] || { name: id, desc: 'Unknown achievement', icon: '❓' }),
            unlocked: true,
        }));
    }

    checkChampionshipUnlocks() {
        for (const [id, champ] of Object.entries(this.championships)) {
            if (this.data.level >= champ.requiredLevel) {
                this.unlockAchievement(`${id}_unlocked`);
            }
        }
    }

    checkSponsorUnlocks() {
        for (const [id, sponsor] of Object.entries(this.sponsors)) {
            if (
                this.data.level >= sponsor.requirements.level &&
                this.data.reputation >= sponsor.requirements.reputation
            ) {
                this.unlockAchievement(`sponsor_${id}_available`);
            }
        }
    }

    getAvailableSponsors() {
        return Object.entries(this.sponsors)
            .filter(
                ([id, s]) =>
                    this.data.level >= s.requirements.level &&
                    this.data.reputation >= s.requirements.reputation &&
                    !this.data.sponsors.history.includes(id)
            )
            .map(([id, s]) => ({ id, ...s }));
    }

    signSponsor(sponsorId) {
        const sponsor = this.sponsors[sponsorId];
        if (!sponsor) {
            return false;
        }

        if (
            this.data.level < sponsor.requirements.level ||
            this.data.reputation < sponsor.requirements.reputation
        ) {
            return false;
        }

        if (this.data.sponsors.current) {
            // End current contract early
            this.data.sponsors.history.push(this.data.sponsors.current);
        }

        this.data.sponsors.current = sponsorId;
        this.data.sponsors.contractEventsLeft = sponsor.contractLength;
        this.unlockAchievement(`sponsor_${sponsorId}_signed`);
        this.save();
        return true;
    }

    getChampionshipProgress(championshipId) {
        const champ = this.championships[championshipId];
        if (!champ) {
            return null;
        }

        const progress = this.data.championships[championshipId] || {
            tier: 'bronze',
            eventsCompleted: 0,
            points: 0,
            bestLap: Infinity,
        };

        return {
            ...champ,
            progress,
            unlocked: this.data.level >= champ.requiredLevel,
        };
    }

    enterChampionship(championshipId) {
        const champ = this.championships[championshipId];
        if (!champ) {
            return false;
        }

        if (this.data.level < champ.requiredLevel) {
            return false;
        }
        if (this.data.money < champ.entryFee) {
            return false;
        }

        this.spendMoney(champ.entryFee);
        this.data.championships[championshipId] = {
            tier: 'bronze',
            eventsCompleted: 0,
            points: 0,
            bestLap: Infinity,
            active: true,
        };
        this.save();
        return true;
    }

    completeChampionshipEvent(championshipId, position, points, lapTime) {
        const champData = this.data.championships[championshipId];
        if (!champData || !champData.active) {
            return false;
        }

        champData.eventsCompleted += 1;
        champData.points += points;

        if (lapTime < champData.bestLap) {
            champData.bestLap = lapTime;
        }

        if (position === 1) {
            champData.wins = (champData.wins || 0) + 1;
        }

        const champ = this.championships[championshipId];
        if (champData.eventsCompleted >= champ.events) {
            // Championship complete
            const tier = this.calculateChampionshipTier(champData.points, champ);
            champData.tier = tier;
            champData.active = false;

            const rewards = champ.rewards[tier];
            if (rewards) {
                this.addMoney(rewards.money);
                this.addReputation(rewards.rep);
                if (rewards.parts) {
                    rewards.parts.forEach(p => this.addPart(p));
                }
                if (rewards.cars) {
                    rewards.cars.forEach(c => this.unlockCar(c));
                }
            }

            this.unlockAchievement(`${championshipId}_${tier}`);
        }

        this.save();
        return { tier: champData.tier, complete: champData.eventsCompleted >= champ.events };
    }

    calculateChampionshipTier(points, champ) {
        // Simplified tier calculation
        const maxPoints = champ.events * 25; // 25 points per event for 1st
        const ratio = points / maxPoints;
        if (ratio >= 0.8) {
            return 'gold';
        }
        if (ratio >= 0.5) {
            return 'silver';
        }
        return 'bronze';
    }

    addPart(partId) {
        if (!this.data.inventory.parts[partId]) {
            this.data.inventory.parts[partId] = 0;
        }
        this.data.inventory.parts[partId] += 1;
        this.save();
    }

    getData() {
        return this.data;
    }

    reset() {
        this.data = this.getDefaultData();
        this.dailyChallenges = this.generateDailyChallenges();
        this.lastDailyReset = 0;
        this.save();
    }
}
