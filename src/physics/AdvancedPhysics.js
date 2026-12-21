// Advanced Pacejka MF 6.1 Tire Model Implementation
import * as THREE from 'three';

export class PacejkaTireModel {
    constructor(coefficients = {}) {
        // Pacejka MF 6.1 coefficients - realistic defaults for semi-slick
        this.coeff = {
            // Longitudinal
            pCx1: coefficients.pCx1 || 1.6,
            pDx1: coefficients.pDx1 || 1.2,
            pDx2: coefficients.pDx2 || -0.1,
            pEx1: coefficients.pEx1 || 0.4,
            pEx2: coefficients.pEx2 || 0.1,
            pKx1: coefficients.pKx1 || 21,
            pKx2: coefficients.pKx2 || 13,
            pKx3: coefficients.pKx3 || -0.5,
            pHx1: coefficients.pHx1 || 0.0,
            pHx2: coefficients.pHx2 || 0.0,
            pVx1: coefficients.pVx1 || 0.0,
            pVx2: coefficients.pVx2 || 0.0,

            // Lateral
            pCy1: coefficients.pCy1 || 1.0,
            pDy1: coefficients.pDy1 || 0.9,
            pDy2: coefficients.pDy2 || -0.1,
            pEy1: coefficients.pEy1 || 0.4,
            pEy2: coefficients.pEy2 || 0.1,
            pKy1: coefficients.pKy1 || -21,
            pKy2: coefficients.pKy2 || 15,
            pKy3: coefficients.pKy3 || -0.3,
            pHy1: coefficients.pHy1 || 0.0,
            pHy2: coefficients.pHy2 || 0.0,
            pVy1: coefficients.pVy1 || 0.0,
            pVy2: coefficients.pVy2 || 0.0,

            // Aligning moment
            pCz1: coefficients.pCz1 || 2.5,
            pDz1: coefficients.pDz1 || 0.08,
            pDz2: coefficients.pDz2 || -0.02,
            pEz1: coefficients.pEz1 || -0.5,
            pEz2: coefficients.pEz2 || 0.2,
            pKz1: coefficients.pKz1 || 15,
            pKz2: coefficients.pKz2 || 5,
            pKz3: coefficients.pKz3 || 0.1,
            pHz1: coefficients.pHz1 || 0.0,
            pHz2: coefficients.pHz2 || 0.0,
            pVz1: coefficients.pVz1 || 0.0,
            pVz2: coefficients.pVz2 || 0.0,

            // Combined slip
            rBx1: coefficients.rBx1 || 13,
            rBx2: coefficients.rBx2 || 8,
            rCx1: coefficients.rCx1 || 1.3,
            rEx1: coefficients.rEx1 || -0.5,
            rHx1: coefficients.rHx1 || 0.0,

            rBy1: coefficients.rBy1 || 8,
            rBy2: coefficients.rBy2 || 5,
            rCy1: coefficients.rCy1 || 1.2,
            rEy1: coefficients.rEy1 || -0.3,
            rHy1: coefficients.rHy1 || 0.0,

            // Load sensitivity
            qBz1: coefficients.qBz1 || 10,
            qBz2: coefficients.qBz2 || 5,
            qCz1: coefficients.qCz1 || 1.3,

            // Camber
            pKy4: coefficients.pKy4 || 2,
            pKy5: coefficients.pKy5 || 0.5,
            pKy6: coefficients.pKy6 || -0.2,
            pKy7: coefficients.pKy7 || 0.1,

            // Pressure
            qFz1: coefficients.qFz1 || 1.0,
            qFz2: coefficients.qFz2 || 0.0,
            qFz3: coefficients.qFz3 || 0.0,

            // Temperature
            tFz1: coefficients.tFz1 || 0.001,
            tFz2: coefficients.tFz2 || 0.001,
        };

        // Tire state
        this.temperature = 80; // Celsius
        this.pressure = 2.2; // bar
        this.wear = 0; // 0-1
        this.compound = 'soft'; // soft, medium, hard

        // Compound modifiers
        this.compoundModifiers = {
            soft: {
                grip: 1.15,
                wearRate: 1.5,
                tempOptimal: 85,
                stiffness: 1.0,
                warmupRate: 3.0,
                heatCapacity: 0.8,
                coolingRate: 1.2,
            },
            medium: {
                grip: 1.0,
                wearRate: 1.0,
                tempOptimal: 90,
                stiffness: 1.05,
                warmupRate: 1.0,
                heatCapacity: 1.0,
                coolingRate: 1.0,
            },
            hard: {
                grip: 0.88,
                wearRate: 0.6,
                tempOptimal: 95,
                stiffness: 1.15,
                warmupRate: 0.5,
                heatCapacity: 1.3,
                coolingRate: 0.8,
            },
            drift: {
                grip: 0.95,
                wearRate: 1.6, // Slightly less wear for longer sessions
                tempOptimal: 95, // Higher optimal temp for sustained drifting
                stiffness: 1.0,
                warmupRate: 2.5, // Faster warmup
                heatCapacity: 0.85,
                coolingRate: 1.15,
                driftGripRetention: 0.92, // Better grip retention at extreme slip angles
            },
        };

        // Relaxation length for transient response
        this.relaxationLength = 0.3; // meters
        this.slipAngleHistory = 0;
        this.slipRatioHistory = 0;
    }

    calculateForces(
        slipRatio,
        slipAngle,
        camberAngle,
        normalLoad,
        wheelSpeed,
        isDriven,
        deltaTime = 1 / 60
    ) {
        const mod = this.compoundModifiers[this.compound];
        const tempFactor =
            1 -
            this.coeff.tFz1 * Math.abs(this.temperature - mod.tempOptimal) -
            this.coeff.tFz2 * Math.pow(this.temperature - mod.tempOptimal, 2);

        const Fz = normalLoad * Math.max(0.1, tempFactor) * mod.grip;
        const Fz0 = 4000; // Nominal load
        const dfz = (Fz - Fz0) / Fz0;

        // Longitudinal force (pure slip)
        const Fx0 = this.calculateLongitudinal(slipRatio, Fz, dfz, isDriven);

        // Lateral force (pure slip)
        const Fy0 = this.calculateLateral(slipAngle, camberAngle, Fz, dfz);

        // Aligning moment
        const Mz0 = this.calculateAligningMoment(slipAngle, camberAngle, Fz, dfz);

        // Combined slip
        const { Fx, Fy } = this.combineSlip(slipRatio, slipAngle, Fx0, Fy0, Fz, dfz);

        // Wear calculation (with deltaTime)
        this.updateWear(Math.abs(slipRatio), Math.abs(slipAngle), Fz, wheelSpeed, deltaTime);

        // Temperature update (with deltaTime)
        this.updateTemperature(slipRatio, slipAngle, Fz, wheelSpeed, deltaTime);

        return {
            Fx: Fx,
            Fy: Fy,
            Mz: Mz0,
            temperature: this.temperature,
            wear: this.wear,
            gripLevel: mod.grip * Math.max(0.1, tempFactor) * (1 - this.wear * 0.6),
        };
    }

    calculateLongitudinal(kappa, Fz, dfz, _isDriven) {
        const c = this.coeff;
        const mod = this.compoundModifiers[this.compound];

        // Shape factor
        const Cx = c.pCx1;

        // Peak factor
        const Dx = (c.pDx1 + c.pDx2 * dfz) * Fz * mod.grip;

        // Curvature factor
        const Kx = Fz * (c.pKx1 + c.pKx2 * dfz) * Math.exp(c.pKx3 * dfz);

        // Slip ratio with offsets
        const Shx = c.pHx1 + c.pHx2 * dfz;
        const Svx = Fz * (c.pVx1 + c.pVx2 * dfz);
        const kappax = kappa + Shx;

        // Ex factor
        const Ex = c.pEx1 + c.pEx2 * dfz;

        // B factor
        const Bx = Kx / (Cx * Dx + 1e-6);

        // Magic formula
        const _E = Ex;
        const Bk = Bx * kappax;
        const ark = Math.atan(Bk);

        let Fx = Dx * Math.sin(Cx * ark) + Svx;

        // Maintain 85% forward drive bite at high wheelspin so drift cars power smoothly around long sweepers
        // Increased from 68% to 85% for better acceleration during drift
        if (Math.abs(kappa) > 0.45) {
            Fx *= Math.max(0.85, 1 - (Math.abs(kappa) - 0.45) * 0.35);
        }

        return Fx;
    }

    calculateLateral(alpha, gamma, Fz, dfz) {
        const c = this.coeff;
        const mod = this.compoundModifiers[this.compound];
        const isDriftCompound = this.compound === 'drift';

        // Shape factor - drift compound gets wider, more progressive peak (1.15 vs 1.32)
        const Cy = isDriftCompound ? 1.15 : 1.32;

        // Peak lateral grip force in Newtons - drift compound has slightly higher peak
        const peakMult = isDriftCompound ? 1.08 : 1.0;
        const Dy = Math.max(100, (c.pDy1 + 0.18 + c.pDy2 * dfz * 0.5) * Fz * mod.grip * peakMult);

        // Cornering stiffness - drift compound has lower initial stiffness for smoother breakaway
        const stiffnessMult = isDriftCompound ? 0.38 : 0.45;
        const Ky = Fz * Math.max(5.0, Math.abs(c.pKy1) * stiffnessMult);
        const By = Ky / (Cy * Dy + 1e-6);

        // Ey controls curve width - higher = wider peak, more gradual dropoff
        const Ey = isDriftCompound ? 0.18 : 0.25;
        const ark = By * alpha;
        // Negative sign: positive lateral slip velocity (+vRight) produces opposing (-wheelRight) restoring force
        const Fy = -Dy * Math.sin(Cy * Math.atan(ark - Ey * (ark - Math.atan(ark))));

        return Fy;
    }

    calculateAligningMoment(alpha, gamma, Fz, dfz) {
        const c = this.coeff;

        const Cz = c.pCz1;
        const Dz = (c.pDz1 + c.pDz2 * dfz) * Fz;
        const Ez = c.pEz1 + c.pEz2 * dfz;
        const Kz = Fz * (c.pKz1 + c.pKz2 * dfz);
        const Bz = Kz / (Cz * Dz + 1e-6);
        const Shz = c.pHz1 + c.pHz2 * dfz;
        const Svz = Fz * (c.pVz1 + c.pVz2 * dfz);
        const alphaz = alpha + Shz;

        const ark = Bz * alphaz;
        const Mz = Dz * Math.sin(Cz * Math.atan(ark - Ez * (ark - Math.atan(ark)))) + Svz;

        return Mz;
    }
    combineSlip(kappa, alpha, Fx0, Fy0, Fz, _dfz) {
        const _c = this.coeff;
        const mod = this.compoundModifiers[this.compound];

        // Slip magnitude
        const sigma = Math.sqrt(kappa * kappa + alpha * alpha);
        if (sigma < 1e-6) {
            return { Fx: Fx0, Fy: Fy0 };
        }

        // Drift compound gets special combined slip handling - retains more lateral grip at high slip
        const isDriftCompound = this.compound === 'drift';
        const driftRetention = isDriftCompound ? mod.driftGripRetention || 0.92 : 0.35;

        // MF 6.1 combined slip reduction factors - TUNED FOR DRIFTING
        // Gx: Lateral slip reduces longitudinal - drift compound maintains drive force better
        // Gy: Longitudinal slip reduces lateral - drift compound retains lateral grip at high slip
        const Gx = Math.max(
            isDriftCompound ? 0.5 : 0.35,
            1 - Math.abs(alpha) * (isDriftCompound ? 0.45 : 0.6)
        );
        const Gy = Math.max(driftRetention, 1 - Math.abs(kappa) * (isDriftCompound ? 0.4 : 0.55));

        // MF 6.1 combined slip: pure forces reduced by Gx, Gy directly
        const Fx_combined = Fx0 * Gx;
        const Fy_combined = Fy0 * Gy;

        // Elliptical friction circle normalization - drift compound gets higher limit
        const frictionLimit = Math.sqrt(Fx_combined * Fx_combined + Fy_combined * Fy_combined);
        const maxForce = Fz * (isDriftCompound ? 1.5 : 1.4);

        if (frictionLimit > maxForce) {
            const scale = maxForce / frictionLimit;
            return { Fx: Fx0 * scale, Fy: Fy0 * scale };
        }

        return { Fx: Fx_combined, Fy: Fy_combined };
    }

    updateWear(slipRatio, slipAngle, Fz, wheelSpeed, deltaTime = 1 / 60) {
        const mod = this.compoundModifiers[this.compound];
        // Normalized slip energy (matches TireCompoundManager)
        const slipMagnitude = Math.abs(slipRatio) * 2 + Math.abs(slipAngle);
        const speedFactor = wheelSpeed / 120;
        const slipEnergy = slipMagnitude * speedFactor;
        const wearRate = mod.wearRate * 1e-6 * slipEnergy * deltaTime;
        this.wear = Math.min(1, this.wear + wearRate);
    }

    updateTemperature(slipRatio, slipAngle, Fz, wheelSpeed, deltaTime = 1 / 60) {
        const mod = this.compoundModifiers[this.compound];

        // Normalized slip energy — matches TireCompoundManager approach
        const slipMagnitude = Math.abs(slipRatio) * 2 + Math.abs(slipAngle);
        const speedFactor = wheelSpeed / 120;
        const slipEnergy = slipMagnitude * speedFactor;

        // Heat generation: balanced so equilibrium temp ≈ compound optimal temp during drifting
        // soft (optimal 85°C): base 0.12 + slip 0.40*energy → equilibrium ~85°C at hard drift
        const baseHeatGen = 0.12;
        const slipHeatGen = 0.4 * slipEnergy;
        const heatGen = (baseHeatGen + slipHeatGen) * mod.warmupRate * mod.heatCapacity;

        // Newton cooling: slower, realistic cooling
        const coolingK = 0.004;
        const cooling = coolingK * Math.max(0, this.temperature - 20) * mod.coolingRate;

        this.temperature += (heatGen - cooling) * deltaTime;
        this.temperature = THREE.MathUtils.clamp(this.temperature, 20, 150);
    }
}

// Enhanced Pacejka with transient response and relaxation length
export class EnhancedPacejkaTire {
    constructor(coefficients = {}) {
        this.pacejka = new PacejkaTireModel(coefficients);

        // Relaxation lengths (distance for force to build up)
        this.sigma_x = 0.3; // longitudinal relaxation length
        this.sigma_y = 0.3; // lateral relaxation length

        // Slip states for relaxation
        this.slipRatioFiltered = 0;
        this.slipAngleFiltered = 0;

        // Hysteresis state
        this.Fx_prev = 0;
        this.Fy_prev = 0;
    }

    calculateForces(
        slipRatio,
        slipAngle,
        camberAngle,
        normalLoad,
        wheelSpeed,
        isDriven,
        deltaTime
    ) {
        // Apply relaxation filtering for transient response
        if (wheelSpeed > 0.1) {
            const alpha_x = 1 - Math.exp((-wheelSpeed * deltaTime) / this.sigma_x);
            const alpha_y = 1 - Math.exp((-wheelSpeed * deltaTime) / this.sigma_y);

            this.slipRatioFiltered += (slipRatio - this.slipRatioFiltered) * alpha_x;
            this.slipAngleFiltered += (slipAngle - this.slipAngleFiltered) * alpha_y;
        } else {
            this.slipRatioFiltered = slipRatio;
            this.slipAngleFiltered = slipAngle;
        }

        // Calculate forces with filtered slips
        const forces = this.pacejka.calculateForces(
            this.slipRatioFiltered,
            this.slipAngleFiltered,
            camberAngle,
            normalLoad,
            wheelSpeed,
            isDriven,
            deltaTime
        );

        // Hysteresis - force doesn't instantly follow slip
        const hysteresisFactor = 0.95;
        forces.Fx = forces.Fx * (1 - hysteresisFactor) + this.Fx_prev * hysteresisFactor;
        forces.Fy = forces.Fy * (1 - hysteresisFactor) + this.Fy_prev * hysteresisFactor;

        this.Fx_prev = forces.Fx;
        this.Fy_prev = forces.Fy;

        return forces;
    }

    getPacejka() {
        return this.pacejka;
    }
}

// Suspension System
export class SuspensionSystem {
    constructor(specs = {}) {
        // Geometry
        this.wheelbase = specs.wheelbase || 2.8;
        this.trackWidth = specs.trackWidth || 1.6;
        this.cgHeight = specs.cgHeight || 0.5;

        // Front suspension (double wishbone typical)
        this.front = {
            type: 'double_wishbone',
            springRate: specs.frontSpringRate || 45000, // N/m
            damperRate: specs.frontDamperRate || 3500, // Ns/m
            damperRateRebound: specs.frontDamperRateRebound || 5000,
            damperRateLowSpeed: specs.frontDamperRateLowSpeed || 1500, // Low speed compression
            antiRollBarRate: specs.frontARBRate || 25000,
            motionRatio: specs.frontMotionRatio || 0.9,
            camberGain: specs.frontCamberGain || -0.5, // deg per mm
            toeGain: specs.frontToeGain || 0.02,
            casterAngle: specs.casterAngle || 7.5, // degrees
            kingpinInclination: specs.kpi || 12,
            scrubRadius: specs.scrubRadius || 0.03,
            maxTravel: specs.frontMaxTravel || 0.1,
            bumpStopRate: specs.frontBumpStopRate || 500000,
            bumpStopPreload: specs.frontBumpStopPreload || 0.02,
            reboundStopRate: specs.frontReboundStopRate || 300000,
            reboundStopPreload: specs.frontReboundStopPreload || 0.015,
        };

        // Flat property aliases for backward compatibility with UI/setup code
        Object.defineProperty(this, 'frontSpringRate', {
            get: () => this.front.springRate,
            set: v => {
                this.front.springRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontDamperRate', {
            get: () => this.front.damperRate,
            set: v => {
                this.front.damperRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontDamperRateRebound', {
            get: () => this.front.damperRateRebound,
            set: v => {
                this.front.damperRateRebound = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontDamperRateLowSpeed', {
            get: () => this.front.damperRateLowSpeed,
            set: v => {
                this.front.damperRateLowSpeed = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontARBRate', {
            get: () => this.front.antiRollBarRate,
            set: v => {
                this.front.antiRollBarRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontMotionRatio', {
            get: () => this.front.motionRatio,
            set: v => {
                this.front.motionRatio = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontCamberGain', {
            get: () => this.front.camberGain,
            set: v => {
                this.front.camberGain = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontToeGain', {
            get: () => this.front.toeGain,
            set: v => {
                this.front.toeGain = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontMaxTravel', {
            get: () => this.front.maxTravel,
            set: v => {
                this.front.maxTravel = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontBumpStopRate', {
            get: () => this.front.bumpStopRate,
            set: v => {
                this.front.bumpStopRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontBumpStopPreload', {
            get: () => this.front.bumpStopPreload,
            set: v => {
                this.front.bumpStopPreload = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontReboundStopRate', {
            get: () => this.front.reboundStopRate,
            set: v => {
                this.front.reboundStopRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontReboundStopPreload', {
            get: () => this.front.reboundStopPreload,
            set: v => {
                this.front.reboundStopPreload = v;
            },
            enumerable: true,
            configurable: true,
        });

        // Rear suspension
        this.rear = {
            type: 'multilink',
            springRate: specs.rearSpringRate || 50000,
            damperRate: specs.rearDamperRate || 4000,
            damperRateRebound: specs.rearDamperRateRebound || 6000,
            damperRateLowSpeed: specs.rearDamperRateLowSpeed || 2000,
            antiRollBarRate: specs.rearARBRate || 20000,
            motionRatio: specs.rearMotionRatio || 0.85,
            camberGain: specs.rearCamberGain || -0.3,
            toeGain: specs.rearToeGain || 0.015,
            maxTravel: specs.rearMaxTravel || 0.1,
            bumpStopRate: specs.rearBumpStopRate || 500000,
            bumpStopPreload: specs.rearBumpStopPreload || 0.02,
            reboundStopRate: specs.rearReboundStopRate || 300000,
            reboundStopPreload: specs.rearReboundStopPreload || 0.015,
        };

        // Rear flat property aliases
        Object.defineProperty(this, 'rearSpringRate', {
            get: () => this.rear.springRate,
            set: v => {
                this.rear.springRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearDamperRate', {
            get: () => this.rear.damperRate,
            set: v => {
                this.rear.damperRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearDamperRateRebound', {
            get: () => this.rear.damperRateRebound,
            set: v => {
                this.rear.damperRateRebound = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearDamperRateLowSpeed', {
            get: () => this.rear.damperRateLowSpeed,
            set: v => {
                this.rear.damperRateLowSpeed = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearARBRate', {
            get: () => this.rear.antiRollBarRate,
            set: v => {
                this.rear.antiRollBarRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearMotionRatio', {
            get: () => this.rear.motionRatio,
            set: v => {
                this.rear.motionRatio = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearCamberGain', {
            get: () => this.rear.camberGain,
            set: v => {
                this.rear.camberGain = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearToeGain', {
            get: () => this.rear.toeGain,
            set: v => {
                this.rear.toeGain = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearMaxTravel', {
            get: () => this.rear.maxTravel,
            set: v => {
                this.rear.maxTravel = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearBumpStopRate', {
            get: () => this.rear.bumpStopRate,
            set: v => {
                this.rear.bumpStopRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearBumpStopPreload', {
            get: () => this.rear.bumpStopPreload,
            set: v => {
                this.rear.bumpStopPreload = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearReboundStopRate', {
            get: () => this.rear.reboundStopRate,
            set: v => {
                this.rear.reboundStopRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearReboundStopPreload', {
            get: () => this.rear.reboundStopPreload,
            set: v => {
                this.rear.reboundStopPreload = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'casterAngle', {
            get: () => this.front.casterAngle,
            set: v => {
                this.front.casterAngle = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'kpi', {
            get: () => this.front.kingpinInclination,
            set: v => {
                this.front.kingpinInclination = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontRollStiffness', {
            get: () => this.front.rollStiffness,
            set: v => {
                this.front.rollStiffness = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearRollStiffness', {
            get: () => this.rear.rollStiffness,
            set: v => {
                this.rear.rollStiffness = v;
            },
            enumerable: true,
            configurable: true,
        });
        // Alternative property names used by CarSetupUI
        Object.defineProperty(this, 'frontDamperBump', {
            get: () => this.front.damperRate,
            set: v => {
                this.front.damperRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearDamperBump', {
            get: () => this.rear.damperRate,
            set: v => {
                this.rear.damperRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontDamperRebound', {
            get: () => this.front.damperRateRebound,
            set: v => {
                this.front.damperRateRebound = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearDamperRebound', {
            get: () => this.rear.damperRateRebound,
            set: v => {
                this.rear.damperRateRebound = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'frontAntiRollBar', {
            get: () => this.front.antiRollBarRate,
            set: v => {
                this.front.antiRollBarRate = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rearAntiRollBar', {
            get: () => this.rear.antiRollBarRate,
            set: v => {
                this.rear.antiRollBarRate = v;
            },
            enumerable: true,
            configurable: true,
        });

        // State
        this.frontTravel = [0, 0]; // FL, FR
        this.rearTravel = [0, 0]; // RL, RR
        this.frontVelocity = [0, 0];
        this.rearVelocity = [0, 0];
        this.rideHeight = [0.15, 0.15, 0.15, 0.15]; // FL, FR, RL, RR
        this.staticRideHeight = 0.15;

        // Roll stiffness (used in calculateCornerLoads for anti-roll bar effect)
        this.front.rollStiffness = specs.frontRollStiffness || 40000; // Nm/deg
        this.rear.rollStiffness = specs.rearRollStiffness || 30000; // Nm/deg

        // Dynamic spring rates (progressive)
        this.useProgressiveSprings = specs.progressiveSprings !== false;
    }

    update(delta, vehicle) {
        const { _position, _velocity, _quaternion, _angularVelocity } = vehicle;
        const mass = vehicle.mass;
        const _g = 9.81;

        // Calculate load on each corner
        const loads = this.calculateCornerLoads(vehicle);

        // Update each corner
        for (let i = 0; i < 4; i++) {
            const isFront = i < 2;
            const isLeft = i % 2 === 0;
            const susp = isFront ? this.front : this.rear;
            const travel = isFront ? this.frontTravel : this.rearTravel;
            const vel = isFront ? this.frontVelocity : this.rearVelocity;

            // Progressive spring rate
            let springRate = susp.springRate;
            if (this.useProgressiveSprings) {
                const travelRatio = Math.abs(travel[i]) / susp.maxTravel;
                springRate *= 1 + travelRatio * 0.5; // 50% stiffer at full compression
            }

            // Spring force
            const springForce = loads[i] - springRate * travel[i] * susp.motionRatio;

            // Damper force - digressive with low-speed / high-speed split
            let damperRate;
            const velAbs = Math.abs(vel[i]);
            if (vel[i] > 0) {
                // Compression - digressive
                if (velAbs < 0.05) {
                    damperRate = susp.damperRateLowSpeed;
                } else {
                    damperRate = susp.damperRate * Math.pow(velAbs / 0.05, 0.3); // Digressive
                }
            } else {
                // Rebound
                damperRate = susp.damperRateRebound;
            }
            const damperForce = damperRate * vel[i] * susp.motionRatio;

            // Anti-roll bar
            const rollAngle = vehicle.euler.z;
            const arbForce = susp.antiRollBarRate * rollAngle * (isLeft ? -1 : 1);

            // Bump stop
            let bumpForce = 0;
            const maxTravel = susp.maxTravel;
            if (travel[i] > maxTravel - susp.bumpStopPreload) {
                const penetration = travel[i] - (maxTravel - susp.bumpStopPreload);
                bumpForce = susp.bumpStopRate * penetration;
            }

            // Rebound stop
            let reboundForce = 0;
            if (travel[i] < -maxTravel + susp.reboundStopPreload) {
                const penetration = -travel[i] - (maxTravel - susp.reboundStopPreload);
                reboundForce = -susp.reboundStopRate * penetration;
            }

            // Total force
            const totalForce = springForce + damperForce + arbForce + bumpForce + reboundForce;

            // Update travel (simplified - in reality this comes from wheel position)
            const accel = totalForce / (mass / 4);
            vel[i] += accel * delta;
            travel[i] += vel[i] * delta;

            // Damping
            vel[i] *= 0.98;

            // Clamp travel
            travel[i] = THREE.MathUtils.clamp(travel[i], -maxTravel, maxTravel);

            // Update ride height
            this.rideHeight[i] = this.staticRideHeight + travel[i];
        }

        // Calculate dynamic camber/toe
        this.updateGeometry(vehicle);

        return loads;
    }

    calculateCornerLoads(vehicle) {
        const mass = vehicle.mass;
        const g = 9.81;
        const weight = mass * g;

        // Transform forces from world space to car frame
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(vehicle.quaternion);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(vehicle.quaternion);
        const worldForce = vehicle.forces;

        const accelLong = worldForce.dot(fwd) / mass;
        const accelLat = worldForce.dot(right) / mass;

        // Static distribution
        const frontWeightDist = 0.52; // 52% front
        const staticFront = (weight * frontWeightDist) / 2;
        const staticRear = (weight * (1 - frontWeightDist)) / 2;

        // Longitudinal weight transfer
        const longTransfer = (mass * accelLong * this.cgHeight) / this.wheelbase;

        // Lateral weight transfer with anti-roll bar effect
        // Anti-roll bars limit lateral weight transfer at extreme cornering, preventing complete unloading
        const rollStiffnessFront = this.front.rollStiffness || 40000; // Nm/deg
        const rollStiffnessRear = this.rear.rollStiffness || 30000; // Nm/deg
        const totalRollStiffness = rollStiffnessFront + rollStiffnessRear;

        // Roll moment
        const _rollMoment = mass * accelLat * this.cgHeight;

        // Front/rear roll distribution (with anti-roll bars)
        const frontRollDist = rollStiffnessFront / totalRollStiffness;
        const rearRollDist = rollStiffnessRear / totalRollStiffness;

        // Progressive anti-roll bar limiting factor - only limits at extreme cornering
        // At low-mid cornering (up to ~1.5g), behaves normally
        // At extreme cornering (2g+), limits transfer to prevent negative loads
        const latAccelG = Math.abs(accelLat) / 9.81;
        const antiRollThreshold = 1.5; // Start limiting above 1.5g
        const antiRollMaxLimit = 0.85; // Max 85% of theoretical transfer at extreme

        let antiRollFactorFront = 1;
        let antiRollFactorRear = 1;

        if (latAccelG > antiRollThreshold) {
            const excessG = latAccelG - antiRollThreshold;
            const limitProgress = Math.min(1, excessG / 1.0); // Full limit by 2.5g
            const frontLimit =
                antiRollMaxLimit +
                (1 - antiRollMaxLimit) * (rollStiffnessFront / (rollStiffnessFront + 50000));
            const rearLimit =
                antiRollMaxLimit +
                (1 - antiRollMaxLimit) * (rollStiffnessRear / (rollStiffnessRear + 50000));
            antiRollFactorFront = 1 - limitProgress * (1 - frontLimit);
            antiRollFactorRear = 1 - limitProgress * (1 - rearLimit);
        }

        // Use roll distribution instead of fixed 0.55/0.45 to maintain total transfer
        const frontLatTransfer =
            (mass * accelLat * this.cgHeight * frontRollDist * antiRollFactorFront) /
            this.trackWidth;
        const rearLatTransfer =
            (mass * accelLat * this.cgHeight * rearRollDist * antiRollFactorRear) / this.trackWidth;

        // Aerodynamic load
        const speed = vehicle.velocity.length();
        const aeroLoad =
            speed * speed * 0.5 * 1.225 * vehicle.downforceCoefficient * vehicle.frontalArea;
        const frontAero =
            vehicle.aeroFrontLoad !== undefined ? vehicle.aeroFrontLoad : aeroLoad * 0.5;
        const rearAero = vehicle.aeroRearLoad !== undefined ? vehicle.aeroRearLoad : aeroLoad * 0.5;

        const FL = Math.max(0, staticFront - longTransfer / 2 - frontLatTransfer + frontAero / 2);
        const FR = Math.max(0, staticFront - longTransfer / 2 + frontLatTransfer + frontAero / 2);
        const RL = Math.max(0, staticRear + longTransfer / 2 - rearLatTransfer + rearAero / 2);
        const RR = Math.max(0, staticRear + longTransfer / 2 + rearLatTransfer + rearAero / 2);

        return [FL, FR, RL, RR];
    }

    updateGeometry(vehicle) {
        // Calculate dynamic camber from suspension travel
        for (let i = 0; i < 4; i++) {
            const isFront = i < 2;
            const susp = isFront ? this.front : this.rear;
            const travel = isFront ? this.frontTravel[i] : this.rearTravel[i - 2];

            // Camber change (clamped to realistic motorsport range instead of -50°!)
            const camberChange = THREE.MathUtils.clamp(susp.camberGain * travel * 1000, -8, 4); // deg

            // Toe change
            const toeChange = THREE.MathUtils.clamp(susp.toeGain * travel * 1000, -1.5, 1.5); // deg

            // Store for tire model
            if (!vehicle.wheelGeometry) {
                vehicle.wheelGeometry = {};
            }
            vehicle.wheelGeometry[i] = {
                camber: (camberChange * Math.PI) / 180,
                toe: (toeChange * Math.PI) / 180,
            };
        }
    }

    getCornerData(index) {
        const isFront = index < 2;
        const travel = isFront ? this.frontTravel[index] : this.rearTravel[index - 2];
        const velocity = isFront ? this.frontVelocity[index] : this.rearVelocity[index - 2];
        const rideHeight = this.rideHeight[index];

        return { travel, velocity, rideHeight };
    }
}

// Differential Models
export class Differential {
    constructor(type = 'lsd', specs = {}) {
        this.type = type;
        this.specs = {
            // Clutch-type LSD
            preload: specs.preload || 50, // Nm
            rampAngleAccel: specs.rampAngleAccel || 45, // degrees
            rampAngleDecel: specs.rampAngleDecel || 35,
            clutchFriction: specs.clutchFriction || 0.12,
            numClutches: specs.numClutches || 8,

            // Viscous
            viscousCoeff: specs.viscousCoeff || 200,

            // Torsen
            biasRatio: specs.biasRatio || 3.5,

            // Electronic
            maxLock: specs.maxLock || 1.0,
            responseRate: specs.responseRate || 100,
        };

        // Flat property aliases for backward compatibility with setup code
        Object.defineProperty(this, 'preload', {
            get: () => this.specs.preload,
            set: v => {
                this.specs.preload = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rampAngleAccel', {
            get: () => this.specs.rampAngleAccel,
            set: v => {
                this.specs.rampAngleAccel = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'rampAngleDecel', {
            get: () => this.specs.rampAngleDecel,
            set: v => {
                this.specs.rampAngleDecel = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'viscousCoeff', {
            get: () => this.specs.viscousCoeff,
            set: v => {
                this.specs.viscousCoeff = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'biasRatio', {
            get: () => this.specs.biasRatio,
            set: v => {
                this.specs.biasRatio = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'clutchFriction', {
            get: () => this.specs.clutchFriction,
            set: v => {
                this.specs.clutchFriction = v;
            },
            enumerable: true,
            configurable: true,
        });
        Object.defineProperty(this, 'numClutches', {
            get: () => this.specs.numClutches,
            set: v => {
                this.specs.numClutches = v;
            },
            enumerable: true,
            configurable: true,
        });

        this.lockState = 0;
        this.temperature = 80;
        this.wear = 0;
    }

    calculateLock(engineTorque, wheelSpeedDiff, throttle, brake) {
        switch (this.type) {
            case 'lsd':
                return this.clutchLSD(engineTorque, wheelSpeedDiff, throttle, brake);
            case 'viscous':
                return this.viscousLSD(wheelSpeedDiff);
            case 'torsen':
                return this.torsenLSD(engineTorque, wheelSpeedDiff);
            case 'electronic':
                return this.electronicLSD(engineTorque, wheelSpeedDiff, throttle, brake);
            case 'open':
                return 0;
            case 'locked':
                return 1;
            default:
                return 0;
        }
    }

    clutchLSD(engineTorque, wheelSpeedDiff, throttle, _brake) {
        const s = this.specs;

        // Ramp angles in radians
        const rampAccel = (s.rampAngleAccel * Math.PI) / 180;
        const rampDecel = (s.rampAngleDecel * Math.PI) / 180;

        // Determine if accelerating or decelerating
        const isAccel = engineTorque > 0 && throttle > 0.1;
        const rampAngle = isAccel ? rampAccel : rampDecel;

        // Ramp force from engine torque
        const rampForce = Math.abs(engineTorque) * Math.tan(rampAngle);

        // Clutch force
        const clutchForce = s.preload + rampForce * s.clutchFriction * s.numClutches;

        // Locking torque
        const maxLockTorque = clutchForce * 0.1; // Effective radius

        // Speed difference torque
        const diffTorque = s.viscousCoeff * wheelSpeedDiff;

        // Actual lock
        const lock = THREE.MathUtils.clamp(Math.abs(diffTorque) / (maxLockTorque + 1e-6), 0, 1);

        // Thermal model
        this.temperature +=
            Math.abs(diffTorque) * wheelSpeedDiff * 0.001 - (this.temperature - 80) * 0.01;
        this.wear += Math.abs(diffTorque) * wheelSpeedDiff * 1e-6;

        return lock;
    }

    viscousLSD(wheelSpeedDiff) {
        const torque = this.specs.viscousCoeff * wheelSpeedDiff;
        return THREE.MathUtils.clamp(Math.abs(torque) / 1000, 0, 1);
    }

    torsenLSD(engineTorque, wheelSpeedDiff) {
        const bias = this.specs.biasRatio;
        // Torsen multiplies torque to slower wheel
        const ratio = Math.min(bias, 1 + Math.abs(wheelSpeedDiff) * 10);
        return (ratio - 1) / (bias - 1);
    }

    electronicLSD(engineTorque, wheelSpeedDiff, throttle, brake) {
        // Simulated electronic control
        const targetLock = throttle > 0.5 ? 0.8 : brake > 0.5 ? 0.3 : 0.1;
        this.lockState += (targetLock - this.lockState) * 0.1;
        return this.lockState;
    }
}

// ============================================================================
// PHASE 2 PHYSICS: Advanced Improvements
// ============================================================================

/**
 * Tire Pressure and Temperature Effects Model
 * Implements temperature-dependent tire performance degradation
 */
export class TirePressureThermalModel {
    constructor() {
        this.pressure = 2.2; // bar (nominal)
        this.temperature = 30; // Celsius
        this.wear = 0; // 0-1 scale
    }

    update(deltaTime, slipRatio, lateralAcceleration) {
        // Temperature rise from slip
        const slipHeat = Math.abs(slipRatio) * 150;
        const lateralHeat = Math.abs(lateralAcceleration) * 200;

        this.temperature += (slipHeat + lateralHeat) * deltaTime * 0.01;

        // Pressure increase from temperature (ideal gas law approximation: P ∝ T)
        const pressureChange = (this.temperature - 30) * 0.002;
        this.pressure = Math.max(1.8, 2.2 + pressureChange);

        // Wear accumulation
        this.wear = Math.min(1.0, this.wear + Math.abs(slipRatio) * deltaTime * 0.0001);
    }

    /**
     * Returns tire grip modifier (1.0 = nominal, < 1.0 = degraded)
     */
    getGripModifier() {
        const tempEffect = 1.0 - Math.max(0, this.temperature - 80) * 0.005;
        const pressureEffect = this.pressure / 2.2;
        const wearEffect = 1.0 - this.wear * 0.3;

        return tempEffect * pressureEffect * wearEffect;
    }

    reset() {
        this.pressure = 2.2;
        this.temperature = 30;
        this.wear = 0;
    }
}

/**
 * Advanced Suspension Model with kinematics and damper dynamics
 */
export class AdvancedSuspension {
    constructor() {
        this.springRate = 20000; // N/m
        this.damperRate = 1500; // Ns/m
        this.travel = 0;
        this.velocity = 0;
        this.rideHeight = 0.15; // m

        // Suspension geometry
        this.length = 1.2; // Control arm length (m)
        this.rkane = 0.08; // Roll center height (m)
        this.caster = 0.1; // Caster angle (m)
    }

    update(roadInput, deltaTime) {
        // Spring force
        const springForce = -this.springRate * this.travel;

        // Damper force
        const damperForce = -this.damperRate * this.velocity;

        // Total suspension force
        const totalForce = springForce + damperForce;

        // Update travel and velocity
        this.velocity += (totalForce / 50) * deltaTime; // 50 kg unsprung mass
        this.travel += this.velocity * deltaTime;

        // Clamp travel
        this.travel = THREE.MathUtils.clamp(this.travel, -0.1, 0.15);
    }

    getCamber() {
        // Simple camber gain from suspension travel
        return (-this.travel * 1.2 * Math.PI) / 180; // radians
    }

    getRideHeight() {
        return this.rideHeight + this.travel;
    }
}

/**
 * Aerodynamic Model with downforce and drag
 */
export class AeroModel {
    constructor(specs = {}) {
        this.liftCoeff = specs.liftCoeff || 0.3; // Downforce coefficient
        this.dragCoeff = specs.dragCoeff || 0.35; // Drag coefficient
        this.area = specs.area || 2.2; // Frontal area (m²)

        // Aero balance
        this.frontDownforceRatio = specs.frontDownforceRatio || 0.5;
        this.rearDownforceRatio = 1 - this.frontDownforceRatio;

        // DRS
        this.drsEnabled = specs.drsEnabled || false;
        this.drsDragReduction = specs.drsDragReduction || 0.3;
        this.drsDownforceReduction = specs.drsDownforceReduction || 0.5;
        this.drsActive = false;

        // Ground effect
        this.groundEffectEnabled = specs.groundEffectEnabled || false;
        this.groundEffectPeak = specs.groundEffectPeak || 0.15; // Ride height for max downforce
        this.groundEffectRange = specs.groundEffectRange || 0.1;

        // Aero map
        this.aeroMap = specs.aeroMap || null; // Optional lookup table

        // State
        this.downforce = 0;
        this.drag = new THREE.Vector3();
        this.lift = new THREE.Vector3();
    }

    update(velocity, _angleOfAttack = 0, rideHeight = 0.15, drsZone = false) {
        const v = velocity.length();
        const vSq = v * v;
        const rho = 1.225; // Air density

        // DRS logic
        if (this.drsEnabled && drsZone && v > 22) {
            // ~80 km/h
            this.drsActive = true;
        } else {
            this.drsActive = false;
        }

        const dragCoeff = this.drsActive
            ? this.dragCoeff * (1 - this.drsDragReduction)
            : this.dragCoeff;
        const liftCoeff = this.drsActive
            ? this.liftCoeff * (1 - this.drsDownforceReduction)
            : this.liftCoeff;

        // Downforce (negative lift): F = 0.5 * rho * Cl * A * v^2
        let downforce = -0.5 * rho * liftCoeff * this.area * vSq;

        // Ground effect
        if (this.groundEffectEnabled) {
            const heightFactor =
                1 - Math.abs(rideHeight - this.groundEffectPeak) / this.groundEffectRange;
            if (heightFactor > 0) {
                downforce *= 1 + heightFactor * 0.5; // Up to 50% more downforce
            }
        }

        this.downforce = downforce;

        // Drag: F_d = 0.5 * rho * Cd * A * v^2
        const dragMagnitude = 0.5 * rho * dragCoeff * this.area * vSq;
        if (v > 0.001) {
            this.drag.copy(velocity).normalize().multiplyScalar(-dragMagnitude);
        } else {
            this.drag.set(0, 0, 0);
        }

        // Split downforce front/rear
        const frontDownforce = downforce * this.frontDownforceRatio;
        const rearDownforce = downforce * this.rearDownforceRatio;

        // Total aerodynamic force vector (applied at aero center)
        this.lift.set(0, downforce, 0);

        return {
            downforce: this.downforce,
            drag: this.drag.clone(),
            frontDownforce,
            rearDownforce,
            drsActive: this.drsActive,
        };
    }
}

/**
 * Phase 2 Differential with torque biasing and lock-up control
 */
export class AdvancedDifferential {
    constructor(specs = {}) {
        this.type = specs.type || 'Torsen'; // 'Locker', 'Torsen', 'Viscous', 'Electronic'
        this.bias = specs.bias || 2.0; // Torque bias ratio
        this.maxTorque = 0;
        this.state = 0; // 0-1 lock state
        this.preload = specs.preload || 50;
        this.rampAngle = specs.rampAngle || 45;
    }

    update(engineTorque, wheelSlippage, throttle) {
        switch (this.type) {
            case 'Torsen':
                return this.torsenBias(engineTorque, wheelSlippage);
            case 'Electronic':
                return this.electronicControl(engineTorque, wheelSlippage, throttle);
            case 'Locker':
                return this.lockerBias(engineTorque, wheelSlippage);
            default:
                return this.viscousBias(wheelSlippage);
        }
    }

    torsenBias(engineTorque, wheelSlippage) {
        const bias = THREE.MathUtils.clamp(this.bias + Math.abs(wheelSlippage) * 5, this.bias, 4.0);

        const torquePerWheel = (engineTorque / 2) * (1 + (wheelSlippage > 0 ? 1 : -1) * (bias - 1));
        return torquePerWheel;
    }

    electronicControl(engineTorque, wheelSlippage, throttle) {
        // Adaptive locking based on throttle input
        const targetLock = THREE.MathUtils.clamp(throttle * 0.9 + 0.1, 0.1, 0.8);
        this.state += (targetLock - this.state) * 0.1;

        const bias = this.bias * (1 + this.state);
        const torquePerWheel = (engineTorque / 2) * (1 + Math.sign(wheelSlippage) * (bias - 1));
        return torquePerWheel;
    }

    lockerBias(engineTorque, wheelSlippage) {
        // Full lock when slippage detected
        if (Math.abs(wheelSlippage) > 0.1) {
            this.state = 1.0;
        } else {
            this.state = Math.max(0, this.state - 0.01);
        }

        return engineTorque / 2; // Equal torque distribution
    }

    viscousBias(wheelSlippage) {
        const viscousTorque = Math.tanh(wheelSlippage * 20) * 1000;
        this.state = THREE.MathUtils.clamp(this.state + viscousTorque * 0.001, 0, 1);
        return this.state;
    }
}

/**
 * Chassis Flex Model - Torsional and bending flexibility
 */
export class ChassisFlexModel {
    constructor(specs = {}) {
        this.torsionalRigidity = specs.torsionalRigidity || 20000; // Nm/deg
        this.bendingRigidity = specs.bendingRigidity || 15000; // Nm/m
        this.maxTwist = specs.maxTwist || 2.0; // degrees

        this.twistAngle = 0;
        this.bendDisplacement = 0;
    }

    update(torque, lateralAccel, deltaTime) {
        // Torsional flex from engine torque and differential lock
        const targetTwist = THREE.MathUtils.clamp(
            (torque / this.torsionalRigidity) * (180 / Math.PI),
            -this.maxTwist,
            this.maxTwist
        );
        this.twistAngle += (targetTwist - this.twistAngle) * deltaTime * 10;

        // Bending flex from lateral loads
        const targetBend = THREE.MathUtils.clamp(lateralAccel * 0.1, -0.05, 0.05);
        this.bendDisplacement += (targetBend - this.bendDisplacement) * deltaTime * 5;

        return {
            twistAngle: (this.twistAngle * Math.PI) / 180,
            bendDisplacement: this.bendDisplacement,
        };
    }
}

/**
 * Driveline Compliance Model - Torsional compliance in driveshaft, diff, halfshafts
 */
export class DrivelineComplianceModel {
    constructor(specs = {}) {
        this.stiffness = specs.stiffness || 5000; // Nm/rad
        this.damping = specs.damping || 50; // Nms/rad
        this.inertia = specs.inertia || 0.5; // kg*m^2

        this.twistAngle = 0;
        this.twistVelocity = 0;
    }

    update(inputTorque, outputTorque, deltaTime) {
        // Torsional spring-damper
        const netTorque =
            inputTorque -
            outputTorque -
            this.damping * this.twistVelocity -
            this.stiffness * this.twistAngle;

        this.twistVelocity += (netTorque / this.inertia) * deltaTime;
        this.twistAngle += this.twistVelocity * deltaTime;

        // Limit twist
        this.twistAngle = THREE.MathUtils.clamp(this.twistAngle, -0.5, 0.5);

        // Output torque transmitted through compliant shaft
        const transmittedTorque =
            this.stiffness * this.twistAngle + this.damping * this.twistVelocity;

        return {
            twistAngle: this.twistAngle,
            transmittedTorque,
            twistVelocity: this.twistVelocity,
        };
    }
}

/**
 * Brake System with ABS, brake bias, and thermal fade
 */
export class BrakeSystem {
    constructor(specs = {}) {
        this.maxPressure = specs.maxPressure || 100; // bar
        this.brakeBias = specs.brakeBias || 0.65; // Front bias
        this.frontRotorDiameter = specs.frontRotorDiameter || 0.34;
        this.rearRotorDiameter = specs.rearRotorDiameter || 0.3;
        this.frontPadArea = specs.frontPadArea || 0.004;
        this.rearPadArea = specs.rearPadArea || 0.003;
        this.padFriction = specs.padFriction || 0.4;

        // ABS
        this.absEnabled = specs.absEnabled !== false;
        this.absSlipThreshold = specs.absSlipThreshold || 0.15;
        this.absReleaseRate = specs.absReleaseRate || 0.8;
        this.absReapplyRate = specs.absReapplyRate || 1.2;

        // Thermal
        this.frontTemp = [20, 20];
        this.rearTemp = [20, 20];
        this.fadeFactor = 1.0;

        // Pressure state
        this.targetPressure = [0, 0, 0, 0];
        this.currentPressure = [0, 0, 0, 0];
    }

    update(deltaTime, throttle, brakeInput, wheelSpeeds, vehicleSpeed) {
        // Target pressure from driver input
        const targetPressure = brakeInput * this.maxPressure;
        this.targetPressure[0] = targetPressure * this.brakeBias;
        this.targetPressure[1] = targetPressure * this.brakeBias;
        this.targetPressure[2] = targetPressure * (1 - this.brakeBias);
        this.targetPressure[3] = targetPressure * (1 - this.brakeBias);

        // ABS logic
        if (this.absEnabled && brakeInput > 0.1) {
            for (let i = 0; i < 4; i++) {
                const slip = this.calculateSlip(wheelSpeeds[i], vehicleSpeed);
                if (slip > this.absSlipThreshold) {
                    // Release pressure
                    this.targetPressure[i] *= this.absReleaseRate;
                } else if (slip < this.absSlipThreshold * 0.5) {
                    // Reapply
                    this.targetPressure[i] *= this.absReapplyRate;
                    this.targetPressure[i] = Math.min(
                        this.targetPressure[i],
                        brakeInput *
                            this.maxPressure *
                            (i < 2 ? this.brakeBias : 1 - this.brakeBias)
                    );
                }
            }
        }

        // Pressure dynamics (hydraulic lag)
        for (let i = 0; i < 4; i++) {
            this.currentPressure[i] +=
                (this.targetPressure[i] - this.currentPressure[i]) * deltaTime * 30;
        }

        // Calculate brake torque
        const brakeTorques = [];
        for (let i = 0; i < 4; i++) {
            const isFront = i < 2;
            const rotorDiameter = isFront ? this.frontRotorDiameter : this.rearRotorDiameter;
            const padArea = isFront ? this.frontPadArea : this.rearPadArea;

            // Clamping force from hydraulic pressure
            const clampForce = this.currentPressure[i] * 1e5 * padArea; // Pa * m^2 = N

            // Brake torque = clampForce * friction * effective radius
            const effectiveRadius = rotorDiameter / 2 - 0.02; // Pad center
            const torque = clampForce * this.padFriction * effectiveRadius;

            // Apply fade
            const temp = isFront ? this.frontTemp[i] : this.rearTemp[i];
            const fade = this.getFadeFactor(temp);

            brakeTorques.push(torque * fade);
        }

        // Update temperatures
        for (let i = 0; i < 4; i++) {
            const isFront = i < 2;
            const power = brakeTorques[i] * Math.abs(wheelSpeeds[i]);

            if (isFront) {
                this.frontTemp[i] +=
                    power * deltaTime * 0.0001 - (this.frontTemp[i] - 20) * deltaTime * 0.05;
            } else {
                this.rearTemp[i] +=
                    power * deltaTime * 0.0001 - (this.rearTemp[i] - 20) * deltaTime * 0.05;
            }
        }

        return brakeTorques;
    }

    calculateSlip(wheelSpeed, vehicleSpeed) {
        if (vehicleSpeed < 0.5) {
            return 0;
        }
        return 1 - wheelSpeed / vehicleSpeed;
    }

    getFadeFactor(temp) {
        if (temp < 100) {
            return 1.0;
        }
        if (temp < 300) {
            return 1.0 - ((temp - 100) / 200) * 0.3;
        }
        if (temp < 500) {
            return 0.7 - ((temp - 300) / 200) * 0.4;
        }
        return 0.3;
    }
}

/**
 * Steering System with Ackermann, speed sensitivity, and force feedback
 */
export class SteeringSystem {
    constructor(specs = {}) {
        this.maxAngle = specs.maxAngle || Math.PI / 3; // ~60 degrees
        this.steeringRatio = specs.steeringRatio || 14;
        this.ackermannPercentage = specs.ackermannPercentage || 1.0;

        // Speed sensitivity
        this.speedSensitivity = specs.speedSensitivity !== false;
        this.minRatio = specs.minRatio || 10;
        this.maxRatio = specs.maxRatio || 20;
        this.speedFactor = specs.speedFactor || 100; // km/h for full ratio change

        // Power assist
        this.powerAssist = specs.powerAssist !== false;
        this.assistCurve = specs.assistCurve || 'linear';

        // Force feedback
        this.ffbEnabled = specs.ffbEnabled !== false;
        this.ffbStrength = specs.ffbStrength || 1.0;
        this.ffbDamping = specs.ffbDamping || 0.1;
        this.ffbFriction = specs.ffbFriction || 0.05;

        // Drift mode settings (easier control during slides)
        this.driftModeAssist = specs.driftModeAssist !== false; // Counter-steer assist during drift
        this.driftAssistStrength = specs.driftAssistStrength || 0.35; // How much assist kicks in

        // State
        this.currentAngle = 0;
        this.targetAngle = 0;
        this.steeringVelocity = 0;
        this.prevAngle = 0;
        this.isDrifting = false;
        this.driftAngle = 0;
    }

    update(
        deltaTime,
        inputAngle,
        vehicleSpeed,
        aligningTorque,
        isDrifting = false,
        driftAngle = 0
    ) {
        this.isDrifting = isDrifting;
        this.driftAngle = driftAngle;

        // Speed-sensitive steering ratio
        let ratio = this.steeringRatio;
        if (this.speedSensitivity) {
            const speedKmh = vehicleSpeed * 3.6;
            const factor = THREE.MathUtils.clamp(speedKmh / this.speedFactor, 0, 1);
            ratio = THREE.MathUtils.lerp(this.minRatio, this.maxRatio, factor);
        }

        // Drift mode: reduce steering ratio for easier counter-steering
        if (this.isDrifting && this.driftModeAssist) {
            ratio *= 0.7; // Quicker steering response during drift
        }

        // Target wheel angle
        this.targetAngle = inputAngle * ratio * (Math.PI / 180); // Convert from degrees
        this.targetAngle = THREE.MathUtils.clamp(this.targetAngle, -this.maxAngle, this.maxAngle);

        // Drift assist: add subtle counter-steer when drifting
        if (this.isDrifting && this.driftModeAssist) {
            // Add assist in direction of drift to help catch the slide
            const assistAngle = this.driftAngle * this.driftAssistStrength;
            this.targetAngle += assistAngle;
            this.targetAngle = THREE.MathUtils.clamp(
                this.targetAngle,
                -this.maxAngle,
                this.maxAngle
            );
        }

        // Steering dynamics (first order lag) - faster response during drift
        const steerSpeed = this.isDrifting ? 30 : 20;
        this.currentAngle += (this.targetAngle - this.currentAngle) * deltaTime * steerSpeed;

        // Calculate Ackermann angles for each wheel
        const wheelbase = 2.8;
        const trackWidth = 1.6;
        const turnRadius = wheelbase / Math.tan(Math.abs(this.currentAngle) + 1e-6);

        const ackermannFactor = this.ackermannPercentage;
        const innerAngle = Math.atan(wheelbase / (turnRadius - trackWidth / 2)) * ackermannFactor;
        const outerAngle = Math.atan(wheelbase / (turnRadius + trackWidth / 2)) * ackermannFactor;

        const sign = Math.sign(this.currentAngle) || 1;
        const flAngle = sign > 0 ? innerAngle : outerAngle;
        const frAngle = sign > 0 ? outerAngle : innerAngle;

        // Force feedback torque
        let ffbTorque = 0;
        if (this.ffbEnabled) {
            // Aligning torque from tires
            ffbTorque = aligningTorque * this.ffbStrength;

            // Damping - reduced during drift for easier wheel spin
            const damping = this.isDrifting ? this.ffbDamping * 0.5 : this.ffbDamping;
            ffbTorque -= this.steeringVelocity * damping;

            // Friction
            if (this.steeringVelocity !== 0) {
                ffbTorque -= Math.sign(this.steeringVelocity) * this.ffbFriction;
            }

            // Self-aligning torque at high speed - reduced during drift
            const speedKmh = vehicleSpeed * 3.6;
            if (speedKmh > 50 && !this.isDrifting) {
                ffbTorque += this.currentAngle * speedKmh * 0.001;
            }
        }

        this.steeringVelocity = (this.currentAngle - this.prevAngle) / deltaTime;
        this.prevAngle = this.currentAngle;

        return {
            flAngle: flAngle * sign,
            frAngle: frAngle * sign,
            rlAngle: 0,
            rrAngle: 0,
            currentAngle: this.currentAngle,
            ffbTorque,
        };
    }
}

// Export all Phase 2 physics
export const Phase2Physics = {
    EnhancedPacejkaTire,
    TirePressureThermalModel,
    AdvancedSuspension,
    AeroModel,
    AdvancedDifferential,
    ChassisFlexModel,
    DrivelineComplianceModel,
    BrakeSystem,
    SteeringSystem,
};

// Export all
export const AdvancedPhysics = {
    PacejkaTireModel,
    EnhancedPacejkaTire,
    SuspensionSystem,
    Differential,
    TirePressureThermalModel,
    AdvancedSuspension,
    AeroModel,
    AdvancedDifferential,
    ChassisFlexModel,
    DrivelineComplianceModel,
    BrakeSystem,
    SteeringSystem,
};
