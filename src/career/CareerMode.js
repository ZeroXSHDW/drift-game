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
            cars: ['toyota_gr86', 'mazda_mx5'],
            tracks: ['drift_course_1', 'ebisu_drift_land'],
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
                totalMistakes: 0,
                totalOvertakes: 0,
                highestAngle: 0,
                longestTandemGap: 0,
            },
            achievements: [],
            championships: {},
            garage: {},
            sponsors: {
                current: null,
                history: [],
                reputation: {},
                offers: [],
            },
            team: {
                name: 'Player Racing',
                mechanics: 1, // Number of mechanics (affects repair speed)
                engineers: 0, // Number of engineers (affects setup optimization)
                reputation: 0,
                budget: 0,
                facilityLevel: 1, // Workshop level
            },
            inventory: {
                parts: {},
                tires: {},
                liveries: [],
                setups: [],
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
                description: 'Entry-level street drifting championship - perfect for beginners',
                tiers: ['bronze', 'silver', 'gold'],
                tracks: [
                    'ebisu_drift_land',
                    'drift_course_1',
                    'drift_course_2',
                    'mountain_pass',
                    'harbor_drift',
                ],
                requiredLevel: 1,
                entryFee: 0,
                rewards: {
                    bronze: {
                        money: 5000,
                        rep: 200,
                        parts: ['street_tires'],
                        liveries: ['street_style_1'],
                    },
                    silver: {
                        money: 12000,
                        rep: 500,
                        parts: ['street_suspension', 'street_brakes'],
                        liveries: ['street_style_2'],
                    },
                    gold: {
                        money: 25000,
                        rep: 1000,
                        cars: ['nissan_240sx', 'mazda_mx5_na'],
                        liveries: ['street_champion'],
                    },
                },
                events: 8,
                format: 'drift_score',
            },
            pro_am: {
                id: 'pro_am',
                name: 'Pro-Am Championship',
                description: 'Semi-professional drifting series - stepping stone to pro',
                tiers: ['bronze', 'silver', 'gold'],
                tracks: [
                    'ebisu_minami',
                    'ebisu_kita',
                    'meihan',
                    'nikko',
                    'mountain_pass',
                    'industrial_zone',
                    'harbor_drift',
                ],
                requiredLevel: 10,
                entryFee: 5000,
                rewards: {
                    bronze: {
                        money: 30000,
                        rep: 1000,
                        parts: ['sport_tires', 'coilovers'],
                        liveries: ['pro_am_bronze'],
                    },
                    silver: {
                        money: 75000,
                        rep: 2500,
                        parts: ['lsd', 'racing_brakes'],
                        liveries: ['pro_am_silver'],
                    },
                    gold: {
                        money: 150000,
                        rep: 5000,
                        cars: ['bmw_m3_e36', 'toyota_ae86'],
                        liveries: ['pro_am_gold'],
                        title: 'Pro-Am Champion',
                    },
                },
                events: 10,
                format: 'drift_score',
            },
            formula_drift: {
                id: 'formula_drift',
                name: 'Formula Drift Pro',
                description: 'Top-tier professional drifting championship - the big leagues',
                tiers: ['bronze', 'silver', 'gold'],
                tracks: [
                    'ebisu_higashi',
                    'tsukuba',
                    'autopolis',
                    'sendai_hipland',
                    'okayama',
                    'fuji_speedway',
                    'suzuka',
                ],
                requiredLevel: 25,
                entryFee: 25000,
                rewards: {
                    bronze: {
                        money: 200000,
                        rep: 5000,
                        parts: ['racing_tires', 'racing_suspension', 'turbo_kit'],
                        liveries: ['fd_bronze'],
                    },
                    silver: {
                        money: 500000,
                        rep: 12000,
                        parts: ['sequential_trans', 'carbon_body'],
                        liveries: ['fd_silver'],
                    },
                    gold: {
                        money: 1000000,
                        rep: 25000,
                        cars: ['toyota_supra_mk4', 'nissan_skyline_r34', 'mazda_rx7_fd'],
                        liveries: ['fd_champion'],
                        title: 'Formula Drift Champion',
                    },
                },
                events: 12,
                format: 'battle',
            },
            world_championship: {
                id: 'world_championship',
                name: 'World Drift Championship',
                description: 'The ultimate drifting championship - only the best compete here',
                tiers: ['qualifier', 'quarter', 'semi', 'final'],
                tracks: ['all'],
                requiredLevel: 50,
                entryFee: 100000,
                rewards: {
                    qualifier: { money: 100000, rep: 2000, parts: ['titanium_exhaust'] },
                    quarter: { money: 250000, rep: 5000, parts: ['carbon_ceramic_brakes'] },
                    semi: { money: 500000, rep: 10000, cars: ['secret_car_1'] },
                    final: {
                        money: 2000000,
                        rep: 50000,
                        cars: ['secret_car_1', 'secret_car_2', 'secret_car_3'],
                        liveries: ['world_champion'],
                        title: 'World Drift Champion',
                    },
                },
                events: 16,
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
            // Tier 1 - Entry level
            tire_tech: {
                id: 'tire_tech',
                name: 'TireTech Industries',
                category: 'tires',
                tier: 1,
                requirements: { level: 5, reputation: 500, championships: 0 },
                benefits: { tireDiscount: 0.15, freeTiresPerEvent: 1, tireWearReduction: 0.1 },
                contractLength: 5,
                payoutPerEvent: 500,
                bonusPerWin: 200,
                logoColor: 0xff6600,
            },
            suspension_pro: {
                id: 'suspension_pro',
                name: 'SuspensionPro Racing',
                category: 'suspension',
                tier: 1,
                requirements: { level: 10, reputation: 1000, championships: 0 },
                benefits: { suspensionDiscount: 0.2, freeAlignment: true, setupOptimization: 0.1 },
                contractLength: 5,
                payoutPerEvent: 1000,
                bonusPerWin: 300,
                logoColor: 0x00aaff,
            },
            brake_force: {
                id: 'brake_force',
                name: 'BrakeForce Systems',
                category: 'brakes',
                tier: 1,
                requirements: { level: 8, reputation: 800, championships: 0 },
                benefits: { brakeDiscount: 0.2, freePads: 2, brakeBiasOptimization: 0.1 },
                contractLength: 5,
                payoutPerEvent: 800,
                bonusPerWin: 250,
                logoColor: 0xff3300,
            },
            drift_line: {
                id: 'drift_line',
                name: 'DriftLine Apparel',
                category: 'apparel',
                tier: 1,
                requirements: { level: 3, reputation: 300, championships: 0 },
                benefits: { liveryDiscount: 0.3, freeLivery: 1, repBonus: 1.1 },
                contractLength: 3,
                payoutPerEvent: 400,
                bonusPerWin: 150,
                logoColor: 0xaa00ff,
            },

            // Tier 2 - Professional
            power_tune: {
                id: 'power_tune',
                name: 'PowerTune Performance',
                category: 'engine',
                tier: 2,
                requirements: { level: 20, reputation: 3000, championships: 1 },
                benefits: { engineDiscount: 0.15, freeDyno: true, powerBoost: 0.05 },
                contractLength: 10,
                payoutPerEvent: 2500,
                bonusPerWin: 800,
                logoColor: 0xffcc00,
            },
            aero_dynamics: {
                id: 'aero_dynamics',
                name: 'AeroDynamics Ltd',
                category: 'aero',
                tier: 2,
                requirements: { level: 25, reputation: 5000, championships: 1 },
                benefits: { aeroDiscount: 0.25, freeWindTunnel: true, downforceEfficiency: 0.1 },
                contractLength: 10,
                payoutPerEvent: 3000,
                bonusPerWin: 1000,
                logoColor: 0x00ff88,
            },
            fuel_tech: {
                id: 'fuel_tech',
                name: 'FuelTech Racing',
                category: 'fuel',
                tier: 2,
                requirements: { level: 22, reputation: 4000, championships: 1 },
                benefits: { fuelDiscount: 0.3, freeFuel: true, engineEfficiency: 0.05 },
                contractLength: 10,
                payoutPerEvent: 2200,
                bonusPerWin: 700,
                logoColor: 0x00ff44,
            },
            data_logix: {
                id: 'data_logix',
                name: 'DataLogix Analytics',
                category: 'data',
                tier: 2,
                requirements: { level: 18, reputation: 2500, championships: 1 },
                benefits: { telemetryDetail: 2, setupSuggestions: true, driverCoaching: 0.15 },
                contractLength: 10,
                payoutPerEvent: 1800,
                bonusPerWin: 600,
                logoColor: 0xff00aa,
            },

            // Tier 3 - Elite
            nitro_fuel: {
                id: 'nitro_fuel',
                name: 'NitroFuel Racing',
                category: 'fuel',
                tier: 3,
                requirements: { level: 40, reputation: 15000, championships: 3 },
                benefits: {
                    allDiscounts: 0.1,
                    freeFuel: true,
                    bonusRep: 1.2,
                    engineReliability: 0.2,
                },
                contractLength: 20,
                payoutPerEvent: 10000,
                bonusPerWin: 3000,
                logoColor: 0xff6600,
            },
            apex_motors: {
                id: 'apex_motors',
                name: 'Apex Motors',
                category: 'manufacturer',
                tier: 3,
                requirements: { level: 50, reputation: 25000, championships: 5 },
                benefits: { carDiscount: 0.2, exclusiveCars: true, bonusRep: 1.5, rndAccess: true },
                contractLength: 20,
                payoutPerEvent: 15000,
                bonusPerWin: 5000,
                logoColor: 0x00ffff,
            },
            carbon_works: {
                id: 'carbon_works',
                name: 'CarbonWorks Composites',
                category: 'chassis',
                tier: 3,
                requirements: { level: 45, reputation: 20000, championships: 4 },
                benefits: { weightReduction: 0.08, chassisStiffness: 0.15, carDiscount: 0.15 },
                contractLength: 15,
                payoutPerEvent: 12000,
                bonusPerWin: 4000,
                logoColor: 0x888888,
            },
            electron_motors: {
                id: 'electron_motors',
                name: 'Electron Motors EV',
                category: 'electric',
                tier: 3,
                requirements: { level: 55, reputation: 30000, championships: 6 },
                benefits: {
                    exclusiveEVCars: true,
                    instantTorque: 0.2,
                    regenEfficiency: 0.3,
                    bonusRep: 2.0,
                },
                contractLength: 25,
                payoutPerEvent: 20000,
                bonusPerWin: 8000,
                logoColor: 0x00ff00,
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
        // Apply sponsor money bonus
        if (this.data.sponsors.current) {
            const sponsor = this.sponsors[this.data.sponsors.current];
            if (sponsor && sponsor.benefits.moneyBonus) {
                amount *= 1 + sponsor.benefits.moneyBonus;
            }
        }
        this.data.money += amount;

        // Team budget gets a percentage
        if (this.data.team) {
            this.data.team.budget = (this.data.team.budget || 0) + amount * 0.1;
        }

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

    // Team management
    hireMechanic() {
        const cost = 5000 * (this.data.team.mechanics + 1);
        if (this.spendMoney(cost)) {
            this.data.team.mechanics++;
            this.save();
            return true;
        }
        return false;
    }

    hireEngineer() {
        const cost = 10000 * (this.data.team.engineers + 1);
        if (this.spendMoney(cost)) {
            this.data.team.engineers++;
            this.save();
            return true;
        }
        return false;
    }

    upgradeFacility() {
        const cost = 25000 * this.data.team.facilityLevel;
        if (this.spendMoney(cost)) {
            this.data.team.facilityLevel++;
            this.save();
            return true;
        }
        return false;
    }

    // Car upgrade system
    upgradeCarPart(carId, partCategory, partLevel) {
        const partKey = `${carId}_${partCategory}`;
        const currentLevel = this.data.inventory.parts[partKey] || 0;
        const upgradeCost = this.getPartUpgradeCost(partCategory, currentLevel + 1);

        if (this.spendMoney(upgradeCost)) {
            this.data.inventory.parts[partKey] = currentLevel + 1;
            this.save();
            return { success: true, newLevel: currentLevel + 1 };
        }
        return { success: false, cost: upgradeCost };
    }

    getPartUpgradeCost(category, level) {
        const baseCosts = {
            engine: 5000,
            turbo: 8000,
            suspension: 4000,
            brakes: 3000,
            differential: 3500,
            transmission: 4500,
            aero: 6000,
            tires: 2000,
            electronics: 2500,
        };
        const base = baseCosts[category] || 5000;
        return Math.floor(base * Math.pow(1.5, level - 1));
    }

    getCarStats(carId) {
        const car = this.data.inventory.parts;
        const upgrades = {};
        Object.entries(car).forEach(([key, level]) => {
            if (key.startsWith(carId + '_')) {
                const category = key.replace(carId + '_', '');
                upgrades[category] = level;
            }
        });
        return upgrades;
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
