// Tire Compound System - Different tire compounds with unique characteristics
export class TireCompoundManager {
    constructor() {
        this.compounds = {
            soft: {
                id: 'soft',
                name: 'Soft',
                color: 0xff3366,
                description: 'Maximum grip, rapid wear, fast warm-up',
                // Pacejka coefficients multipliers
                gripMultiplier: 1.25,
                peakGripSlipAngle: 0.18, // radians (~10 deg)
                peakGripSlipRatio: 0.12,
                wearRate: 2.5, // x base wear
                warmupRate: 3.0, // x base warmup
                optimalTempMin: 80,
                optimalTempMax: 110,
                overheatTemp: 125,
                gripFalloffOverheat: 0.6, // grip multiplier when overheated
                heatCapacity: 0.8, // heats up faster
                coolingRate: 1.2, // cools faster
                // Price/availability
                cost: 800,
                unlockLevel: 1,
            },
            medium: {
                id: 'medium',
                name: 'Medium',
                color: 0xffcc00,
                description: 'Balanced grip and longevity',
                gripMultiplier: 1.0,
                peakGripSlipAngle: 0.15,
                peakGripSlipRatio: 0.1,
                wearRate: 1.0,
                warmupRate: 1.0,
                optimalTempMin: 75,
                optimalTempMax: 115,
                overheatTemp: 135,
                gripFalloffOverheat: 0.75,
                heatCapacity: 1.0,
                coolingRate: 1.0,
                cost: 500,
                unlockLevel: 1,
            },
            hard: {
                id: 'hard',
                name: 'Hard',
                color: 0x888888,
                description: 'Low grip, very durable, slow warm-up',
                gripMultiplier: 0.75,
                peakGripSlipAngle: 0.12,
                peakGripSlipRatio: 0.08,
                wearRate: 0.35,
                warmupRate: 0.5,
                optimalTempMin: 70,
                optimalTempMax: 125,
                overheatTemp: 150,
                gripFalloffOverheat: 0.85,
                heatCapacity: 1.3,
                coolingRate: 0.8,
                cost: 300,
                unlockLevel: 1,
            },
            // Special compounds
            wet: {
                id: 'wet',
                name: 'Wet',
                color: 0x0088ff,
                description: 'Treaded for water displacement, low dry grip',
                gripMultiplier: 0.85,
                peakGripSlipAngle: 0.2,
                peakGripSlipRatio: 0.15,
                wearRate: 0.8,
                warmupRate: 0.7,
                optimalTempMin: 50,
                optimalTempMax: 90,
                overheatTemp: 110,
                gripFalloffOverheat: 0.5,
                heatCapacity: 1.1,
                coolingRate: 1.3,
                cost: 600,
                unlockLevel: 3,
                isWet: true,
            },
            drift: {
                id: 'drift',
                name: 'Drift Spec',
                color: 0xff6600,
                description: 'Engineered for sustained sliding, predictable breakaway',
                gripMultiplier: 0.95,
                peakGripSlipAngle: 0.35, // Very high slip angle for drifting
                peakGripSlipRatio: 0.18,
                wearRate: 1.8,
                warmupRate: 2.0,
                optimalTempMin: 90,
                optimalTempMax: 120,
                overheatTemp: 140,
                gripFalloffOverheat: 0.7,
                heatCapacity: 0.9,
                coolingRate: 1.1,
                // Drift-specific: more linear grip curve past peak
                driftGripRetention: 0.85, // % of peak grip maintained at high slip
                cost: 700,
                unlockLevel: 5,
            },
            semiSlick: {
                id: 'semiSlick',
                name: 'Semi-Slick',
                color: 0x00aa44,
                description: 'Track-focused, minimal tread, high dry grip',
                gripMultiplier: 1.15,
                peakGripSlipAngle: 0.14,
                peakGripSlipRatio: 0.09,
                wearRate: 1.8,
                warmupRate: 1.5,
                optimalTempMin: 85,
                optimalTempMax: 115,
                overheatTemp: 130,
                gripFalloffOverheat: 0.65,
                heatCapacity: 0.9,
                coolingRate: 1.1,
                cost: 900,
                unlockLevel: 8,
            },
            sport: {
                id: 'sport',
                name: 'sport',
                color: 0xff5500,
                description: 'High-performance street & drift compound',
                gripMultiplier: 1.1,
                peakGripSlipAngle: 0.25,
                peakGripSlipRatio: 0.14,
                wearRate: 1.2,
                warmupRate: 1.4,
                optimalTempMin: 75,
                optimalTempMax: 115,
                overheatTemp: 135,
                gripFalloffOverheat: 0.72,
                heatCapacity: 0.95,
                coolingRate: 1.0,
                cost: 650,
                unlockLevel: 1,
            },
            rain: {
                id: 'rain',
                name: 'rain',
                color: 0x0088ff,
                description: 'All-weather rain compound',
                gripMultiplier: 0.88,
                peakGripSlipAngle: 0.2,
                peakGripSlipRatio: 0.15,
                wearRate: 0.8,
                warmupRate: 0.8,
                optimalTempMin: 45,
                optimalTempMax: 90,
                overheatTemp: 110,
                gripFalloffOverheat: 0.55,
                heatCapacity: 1.1,
                coolingRate: 1.3,
                cost: 600,
                unlockLevel: 1,
                isWet: true,
            },
        };

        Object.values(this.compounds).forEach(c => {
            c.grip = c.gripMultiplier;
            c.wear = 0;
        });

        this.currentCompoundId = 'medium';
        this.compoundData = this.compounds[this.currentCompoundId];
        this.currentCompound = this.compoundData;
    }

    getCompound(id) {
        if (id && typeof id === 'object' && id.id) {
            return id;
        }
        return this.compounds[id] || this.compounds.medium;
    }

    getCurrentCompound() {
        return this.compoundData;
    }

    getCompoundData() {
        return {
            ...this.compoundData,
            grip: this.compoundData.gripMultiplier,
            wear: this.compoundData.wear || 0,
        };
    }

    setCompound(id) {
        if (this.compounds[id]) {
            this.currentCompoundId = id;
            this.compoundData = this.compounds[id];
            this.currentCompound = this.compoundData;
            return true;
        }
        return false;
    }

    switchCompound(id) {
        return this.setCompound(id);
    }

    updateWear(dtMs = 16) {
        if (this.compoundData) {
            this.compoundData.wear = Math.min(
                1,
                (this.compoundData.wear || 0) + dtMs * 0.00005 * (this.compoundData.wearRate || 1)
            );
        }
        return this.compoundData?.wear || 0;
    }

    getAllCompounds() {
        return Object.values(this.compounds);
    }

    // Calculate effective grip based on compound, temperature, wear, and surface
    calculateEffectiveGrip(compoundId, temperature, wear, surfaceGrip = 1.0, isWet = false) {
        const compound = this.compounds[compoundId] || this.compounds.medium;

        // Base grip from compound
        let grip = compound.gripMultiplier * surfaceGrip;

        // Temperature factor
        if (temperature < compound.optimalTempMin) {
            // Cold tires - reduced grip
            const coldFactor = Math.max(0.4, 1 - (compound.optimalTempMin - temperature) / 40);
            grip *= coldFactor;
        } else if (temperature > compound.overheatTemp) {
            // Overheated - significant grip loss
            const overheatFactor =
                compound.gripFalloffOverheat *
                (1 - Math.min(0.5, (temperature - compound.overheatTemp) / 50));
            grip *= overheatFactor;
        } else if (temperature > compound.optimalTempMax) {
            // Above optimal but not overheating
            const hotFactor =
                1 -
                ((temperature - compound.optimalTempMax) /
                    (compound.overheatTemp - compound.optimalTempMax)) *
                    0.3;
            grip *= hotFactor;
        }
        // In optimal range = 100% grip

        // Wear factor
        const wearFactor = Math.max(0.5, 1 - wear * 0.5);
        grip *= wearFactor;

        // Wet surface with wrong tires
        if (isWet && !compound.isWet) {
            grip *= 0.4; // Severe penalty for slicks in wet
        } else if (!isWet && compound.isWet) {
            grip *= 0.7; // Wet tires on dry
        }

        return grip;
    }

    // Calculate tire temperature change rate (°C/s)
    calculateTempChange(compoundId, slipAngle, slipRatio, speed, ambientTemp, currentTemp) {
        const compound = this.compounds[compoundId] || this.compounds.medium;

        // Heat generation from slip energy (physically realistic)
        // slipEnergy ≈ (|slipAngle|×2 + |slipRatio|) × (speed/120kmh reference)
        const slipMagnitude = Math.abs(slipAngle) * 2 + Math.abs(slipRatio);
        const speedFactor = speed / 120; // reference = 120 km/h
        const slipEnergy = slipMagnitude * speedFactor;

        // Heat generation: small baseline rolling friction + slip-driven heat
        // Coefficients tuned so: drifting warms tires to optimal range (~80-85°C),
        // gentle driving maintains near-optimal temp (doesn't catastrophically cool)
        const baseHeatGen = 0.03; // Rolling friction baseline
        const slipHeatGen = 0.2 * slipEnergy; // Slip-driven heat

        const heatGen = (baseHeatGen + slipHeatGen) * compound.warmupRate * compound.heatCapacity;

        // Newton cooling: slower, realistic cooling rate
        // Time constant ≈ 1/coolingK ≈ 250s, so tires warm/cool gradually
        const coolingK = 0.004;
        const cooling = coolingK * Math.max(0, currentTemp - ambientTemp) * compound.coolingRate;

        return heatGen - cooling;
    }

    // Calculate wear rate
    calculateWearRate(compoundId, slipAngle, slipRatio, speed, load, temperature) {
        const compound = this.compounds[compoundId] || this.compounds.medium;

        // Base wear from slip and load
        const slipWear = (Math.abs(slipAngle) * 3 + Math.abs(slipRatio) * 2) * load * 0.0001;
        const speedWear = speed * 0.00005;

        // Temperature affects wear (hotter = more wear for most compounds)
        let tempWearFactor = 1.0;
        if (temperature > compound.optimalTempMax) {
            tempWearFactor = 1 + (temperature - compound.optimalTempMax) / 50;
        }

        return (slipWear + speedWear) * compound.wearRate * tempWearFactor;
    }

    // Get compound recommendation for conditions
    getRecommendation(trackTemp, isWet, sessionType) {
        if (isWet) {
            return this.compounds.wet;
        }

        if (sessionType === 'drift') {
            return this.compounds.drift;
        }
        if (sessionType === 'timeAttack' && trackTemp > 25) {
            return this.compounds.semiSlick;
        }
        if (sessionType === 'endurance') {
            return this.compounds.hard;
        }
        if (trackTemp > 30) {
            return this.compounds.medium;
        }
        if (trackTemp < 15) {
            return this.compounds.soft;
        }

        return this.compounds.medium;
    }

    // Visual tire wear representation (for rendering)
    getVisualWear(wear) {
        // Returns 0-1 wear visual state
        return Math.min(1, wear);
    }

    getTreadDepth(compoundId, wear) {
        const compound = this.compounds[compoundId] || this.compounds.medium;
        const baseDepth = compound.isWet ? 8 : compound.id === 'semiSlick' ? 1.5 : 3;
        return Math.max(0.5, baseDepth * (1 - wear));
    }
}

// Tire Pressure Model
export class TirePressureModel {
    constructor(basePressure = 2.2) {
        // Default 2.2 bar (≈32 PSI) - use bar for consistency
        this.ambientPressure = 1.01325; // bar
        this.basePressure = basePressure;
        this.temperature = 20;
        this.wear = 0;
    }

    calculatePressure(temperature = this.temperature) {
        const base = this.basePressure || 2.2;
        const tempFactor = (temperature + 273.15) / 293.15;
        const wearPenalty = (this.wear / 100) * 0.55;
        return Math.max(0.5, base * tempFactor * (1 - wearPenalty));
    }

    updateTemperature(temperature) {
        this.temperature = temperature;
        return this.temperature;
    }

    updateWear(wearPercent) {
        this.wear = Math.max(0, Math.min(100, wearPercent));
        return this.wear;
    }

    getPressure() {
        return this.calculatePressure(this.temperature);
    }

    // Calculate effective pressure at temperature
    getEffectivePressure(coldPressure, temperature, ambientTemp = 20) {
        // Ideal gas law approximation: P1/T1 = P2/T2 (in Kelvin)
        const coldTempK = ambientTemp + 273.15;
        const hotTempK = temperature + 273.15;
        return coldPressure * (hotTempK / coldTempK);
    }

    // Calculate contact patch size based on pressure and load
    getContactPatchArea(pressure, load, compound) {
        // Simplified: area = load / pressure (with compound stiffness factor)
        const stiffness = (compound?.gripMultiplier || 1.0) * 100000;
        return load / (pressure * 100000 + stiffness);
    }

    // Calculate optimal pressure for given conditions
    // compound: compound object from TireCompoundManager (not ID string)
    getOptimalPressure(compound, expectedTemp, _loadDistribution) {
        const targetHotPressure = compound?.optimalPressure || 2.3; // bar hot
        const coldPressure = targetHotPressure * (293.15 / (expectedTemp + 273.15));
        return Math.max(1.5, Math.min(3.0, coldPressure));
    }
}
