// Car Setup Manager - Comprehensive vehicle tuning system
import * as THREE from 'three';

export class CarSetupManager {
    constructor() {
        this.setups = new Map();
        this.currentSetup = null;
        this.setupPresets = {};
    }

    init(carId, carSpecs) {
        if (!this.setups.has(carId)) {
            this.setups.set(carId, this.createDefaultSetup(carSpecs));
        }
        this.currentSetup = this.setups.get(carId);
        this.setupPresets = this.createPresets(carSpecs);
        return this.currentSetup;
    }

    createDefaultSetup(specs) {
        return {
            // Suspension
            frontSpringRate: specs.frontSpringRate || 45000,
            rearSpringRate: specs.rearSpringRate || 50000,
            frontDamperRate: specs.frontDamperRate || 3500,
            rearDamperRate: specs.rearDamperRate || 4000,
            frontDamperRebound: specs.frontDamperRateRebound || 5000,
            rearDamperRebound: specs.rearDamperRateRebound || 6000,
            frontARBRate: specs.frontARBRate || 25000,
            rearARBRate: specs.rearARBRate || 20000,
            frontRideHeight: 0.12,
            rearRideHeight: 0.12,
            frontCamber: -2.5,
            rearCamber: -1.5,
            frontToe: 0.1,
            rearToe: 0.15,
            casterAngle: specs.casterAngle || 7.5,

            // Differential
            diffType: specs.diffType || 'lsd',
            diffPreload: specs.diffPreload || 50,
            diffRampAccel: specs.diffRampAccel || 45,
            diffRampDecel: specs.diffRampDecel || 35,
            diffBiasRatio: specs.diffBiasRatio || 3.5,
            diffViscous: specs.diffViscous || 200,

            // Aero
            frontDownforce: specs.frontAero || 1.0,
            rearDownforce: specs.rearAero || 1.0,
            frontSplitter: 0,
            rearWingAngle: 0,
            dragReduction: 0,

            // Gearbox
            finalDrive: specs.finalDrive || 3.7,
            gearRatios: [...(specs.gearRatios || [3.5, 2.2, 1.5, 1.1, 0.8, 0.65])],

            // Brakes
            brakeBias: specs.brakeBias || 0.65,
            frontBrakeSize: 1.0,
            rearBrakeSize: 1.0,
            brakeDucting: 0.5,

            // Tires
            tireCompound: specs.tireCompound || 'medium', // soft, medium, hard, drift
            frontTirePressure: specs.frontTirePressure || 2.2, // bar
            rearTirePressure: specs.rearTirePressure || 2.2, // bar
            frontTireTempTarget: 95, // Celsius
            rearTireTempTarget: 95,

            // Drivetrain
            drivetrain: specs.drivetrain || 'rwd',
            awdSplit: specs.awdSplit || 0.5,
            tcsStrength: 0,
            absStrength: 0,

            // Weight distribution (ballast)
            ballastFront: 0,
            ballastRear: 0,
            ballastLeft: 0,
            ballastRight: 0,

            // Advanced
            steeringRatio: specs.steeringRatio || 14,
            steeringLock: THREE.MathUtils.radToDeg(specs.maxSteerAngle) || 38, // degrees
            ackermann: specs.ackermannPercentage || 0.3,
            antiSquat: 1.0,
            antiDive: 1.0,

            // Drift-specific
            counterSteerStrength: specs.counterSteerStrength || 0.45,
            counterSteerAssist: specs.counterSteerAssist !== false,
            weightTransferSensitivity: specs.weightTransferSensitivity || 1.15,
            lateralTransferFactor: specs.lateralTransferFactor || 1.25,

            // Alignment (degrees)
            frontCamber: specs.frontCamber || -2.5,
            rearCamber: specs.rearCamber || -1.5,
            frontToe: specs.frontToe || 0.1,
            rearToe: specs.rearToe || 0.15,
            casterAngle: specs.casterAngle || 7.5,
        };
    }

    createPresets(specs) {
        const base = this.createDefaultSetup(specs);

        return {
            street: {
                ...base,
                name: 'Street',
                description: 'Comfortable daily driving setup',
                frontSpringRate: base.frontSpringRate * 0.8,
                rearSpringRate: base.rearSpringRate * 0.8,
                frontDamperRate: base.frontDamperRate * 0.7,
                rearDamperRate: base.rearDamperRate * 0.7,
                frontRideHeight: 0.15,
                rearRideHeight: 0.15,
                frontCamber: -1.0,
                rearCamber: -0.5,
                frontToe: 0.2,
                rearToe: 0.2,
                diffPreload: 20,
                diffRampAccel: 30,
                diffRampDecel: 25,
                tireCompound: 'hard',
                frontTirePressure: 2.4,
                rearTirePressure: 2.4,
                tcsStrength: 0.5,
                absStrength: 1.0,
            },
            drift: {
                ...base,
                name: 'Drift',
                description: 'Maximum angle, easy transitions',
                frontSpringRate: base.frontSpringRate * 1.1,
                rearSpringRate: base.rearSpringRate * 1.2,
                frontDamperRate: base.frontDamperRate * 1.2,
                rearDamperRate: base.rearDamperRate * 1.3,
                frontDamperRebound: base.frontDamperRebound * 1.3,
                rearDamperRebound: base.rearDamperRebound * 1.2,
                frontARBRate: base.frontARBRate * 1.4,
                rearARBRate: base.rearARBRate * 0.8,
                frontRideHeight: 0.1,
                rearRideHeight: 0.11,
                frontCamber: -4.5,
                rearCamber: -2.0,
                frontToe: 0.3,
                rearToe: -0.1, // Toe-out for rotation
                casterAngle: base.casterAngle + 2,
                diffPreload: 80,
                diffRampAccel: 60,
                diffRampDecel: 50,
                diffBiasRatio: 4.5,
                tireCompound: 'soft',
                frontTirePressure: 2.0,
                rearTirePressure: 1.9,
                steeringLock: 45,
                ackermann: 0.1,
                antiSquat: 1.2,
            },
            track: {
                ...base,
                name: 'Track',
                description: 'Maximum grip, consistent lap times',
                frontSpringRate: base.frontSpringRate * 1.3,
                rearSpringRate: base.rearSpringRate * 1.25,
                frontDamperRate: base.frontDamperRate * 1.4,
                rearDamperRate: base.rearDamperRate * 1.35,
                frontDamperRebound: base.frontDamperRebound * 1.3,
                rearDamperRebound: base.rearDamperRebound * 1.25,
                frontARBRate: base.frontARBRate * 1.3,
                rearARBRate: base.rearARBRate * 1.2,
                frontRideHeight: 0.08,
                rearRideHeight: 0.08,
                frontCamber: -3.5,
                rearCamber: -2.5,
                frontToe: 0.05,
                rearToe: 0.1,
                diffPreload: 60,
                diffRampAccel: 50,
                diffRampDecel: 40,
                diffBiasRatio: 3.8,
                tireCompound: 'medium',
                frontTirePressure: 2.1,
                rearTirePressure: 2.1,
                frontDownforce: 1.3,
                rearDownforce: 1.2,
                rearWingAngle: 8,
                tcsStrength: 0.1,
                absStrength: 0.3,
            },
            timeAttack: {
                ...base,
                name: 'Time Attack',
                description: 'Ultimate single-lap performance',
                frontSpringRate: base.frontSpringRate * 1.5,
                rearSpringRate: base.rearSpringRate * 1.4,
                frontDamperRate: base.frontDamperRate * 1.5,
                rearDamperRate: base.rearDamperRate * 1.45,
                frontARBRate: base.frontARBRate * 1.5,
                rearARBRate: base.rearARBRate * 1.4,
                frontRideHeight: 0.06,
                rearRideHeight: 0.06,
                frontCamber: -4.0,
                rearCamber: -3.0,
                frontToe: 0.0,
                rearToe: 0.05,
                casterAngle: base.casterAngle + 3,
                diffPreload: 100,
                diffRampAccel: 65,
                diffRampDecel: 55,
                diffBiasRatio: 5.0,
                tireCompound: 'soft',
                frontTirePressure: 1.9,
                rearTirePressure: 1.85,
                frontDownforce: 1.5,
                rearDownforce: 1.4,
                rearWingAngle: 12,
                frontSplitter: 1.0,
                dragReduction: 0.05,
                finalDrive: base.finalDrive * 1.05,
                steeringRatio: base.steeringRatio * 0.9,
                steeringLock: 35,
                tcsStrength: 0,
                absStrength: 0,
            },
            touge: {
                ...base,
                name: 'Touge/Mountain',
                description: 'Narrow roads, quick transitions, elevation changes',
                frontSpringRate: base.frontSpringRate * 1.05,
                rearSpringRate: base.rearSpringRate * 1.1,
                frontDamperRate: base.frontDamperRate * 1.15,
                rearDamperRate: base.rearDamperRate * 1.1,
                frontDamperRebound: base.frontDamperRebound * 1.2,
                rearDamperRebound: base.rearDamperRebound * 1.15,
                frontARBRate: base.frontARBRate * 1.1,
                rearARBRate: base.rearARBRate * 1.2,
                frontRideHeight: 0.11,
                rearRideHeight: 0.1,
                frontCamber: -3.0,
                rearCamber: -1.8,
                frontToe: 0.15,
                rearToe: 0.05,
                diffPreload: 40,
                diffRampAccel: 40,
                diffRampDecel: 30,
                diffBiasRatio: 3.2,
                tireCompound: 'medium',
                frontTirePressure: 2.15,
                rearTirePressure: 2.1,
                steeringLock: 40,
                ackermann: 0.25,
            },
        };
    }

    applyPreset(carId, presetName) {
        const presets = this.setupPresets;
        if (!presets[presetName]) {
            return false;
        }

        const preset = presets[presetName];
        const setup = this.setups.get(carId);
        if (!setup) {
            return false;
        }

        // Merge preset into current setup (only override defined values)
        Object.keys(preset).forEach(key => {
            if (key !== 'name' && key !== 'description' && preset[key] !== undefined) {
                setup[key] = preset[key];
            }
        });

        this.currentSetup = setup;
        return true;
    }

    getSetup(carId) {
        return this.setups.get(carId) || this.currentSetup || this.createDefaultSetup({});
    }

    updateSetup(carId, updates) {
        const setup = this.setups.get(carId);
        if (!setup) {
            return false;
        }

        Object.keys(updates).forEach(key => {
            if (setup[key] !== undefined) {
                setup[key] = updates[key];
            }
        });

        return true;
    }

    // Apply setup to physics vehicle
    applyToVehicle(vehicle) {
        if (!vehicle || !this.currentSetup) {
            return;
        }

        const s = this.currentSetup;

        // Suspension
        const susp = vehicle.suspension || vehicle.suspensionSystem;
        if (susp) {
            const frontSpring = s.frontSpringRate ?? s.suspension?.frontSpringRate;
            if (frontSpring !== undefined && frontSpring !== null) {
                susp.frontSpringRate = frontSpring;
            }
            const rearSpring = s.rearSpringRate ?? s.suspension?.rearSpringRate;
            if (rearSpring !== undefined && rearSpring !== null) {
                susp.rearSpringRate = rearSpring;
            }
            const frontDamper = s.frontDamperRate ?? s.suspension?.frontDamperRate;
            if (frontDamper !== undefined && frontDamper !== null) {
                susp.frontDamperRate = frontDamper;
            }
            const rearDamper = s.rearDamperRate ?? s.suspension?.rearDamperRate;
            if (rearDamper !== undefined && rearDamper !== null) {
                susp.rearDamperRate = rearDamper;
            }
            if (s.frontDamperRebound !== null) {
                susp.frontDamperRateRebound = s.frontDamperRebound;
            }
            if (s.rearDamperRebound !== null) {
                susp.rearDamperRateRebound = s.rearDamperRebound;
            }
            if (s.frontARBRate !== null) {
                susp.frontARBRate = s.frontARBRate;
            }
            if (s.rearARBRate !== null) {
                susp.rearARBRate = s.rearARBRate;
            }
            susp.rideHeight = [
                s.frontRideHeight ?? 0.12,
                s.frontRideHeight ?? 0.12,
                s.rearRideHeight ?? 0.12,
                s.rearRideHeight ?? 0.12,
            ];
            if (s.frontCamber !== null) {
                susp.frontCamberGain = s.frontCamber / 90;
            }
            if (s.rearCamber !== null) {
                susp.rearCamberGain = s.rearCamber / 90;
            }
            if (s.casterAngle !== null) {
                susp.casterAngle = s.casterAngle;
            }
        }

        // Differential
        const diff = vehicle.differential || vehicle.differentialSystem;
        if (diff) {
            if (s.diffPreload !== null) {
                diff.preload = s.diffPreload;
            }
            if (s.diffRampAccel !== null) {
                diff.rampAngleAccel = s.diffRampAccel;
            }
            if (s.diffRampDecel !== null) {
                diff.rampAngleDecel = s.diffRampDecel;
            }
            if (s.diffBiasRatio !== null) {
                diff.biasRatio = s.diffBiasRatio;
            }
            if (s.diffViscous !== null) {
                diff.viscousCoeff = s.diffViscous;
            }
        }

        // Aero
        const totalDownforce = (s.frontDownforce ?? 1.0) + (s.rearDownforce ?? 1.0);
        vehicle.aeroBalance = totalDownforce > 0 ? (s.frontDownforce ?? 1.0) / totalDownforce : 0.5;
        vehicle.downforceCoefficient =
            ((vehicle.specs.downforceCoefficient || 0.1) * totalDownforce) / 2;
        vehicle.dragCoefficient =
            (vehicle.specs.dragCoefficient || 0.32) * (1 - (s.dragReduction ?? 0));

        // Gearbox
        if (s.finalDrive !== null) {
            vehicle.finalDrive = s.finalDrive;
        }
        if (s.gearRatios) {
            vehicle.gearRatios = [...s.gearRatios];
        }

        // Brakes
        vehicle.brakeBias = s.brakeBias;

        // Tires - handled by tire compound system
        vehicle.currentTireCompound = s.tireCompound;
        vehicle.frontTirePressure = s.frontTirePressure;
        vehicle.rearTirePressure = s.rearTirePressure;

        // Steering
        vehicle.steeringRatio = s.steeringRatio;
        vehicle.maxSteerAngle = THREE.MathUtils.degToRad(s.steeringLock);
        if (s.ackermann !== undefined && vehicle.steeringSystem) {
            vehicle.steeringSystem.ackermannPercentage = s.ackermann;
        }

        // Counter-steer assist
        if (s.counterSteerStrength !== undefined) {
            vehicle.counterSteerStrength = s.counterSteerStrength;
        }
        if (s.counterSteerAssist !== undefined) {
            vehicle.counterSteerAssist = s.counterSteerAssist;
        }

        // Weight transfer
        if (s.weightTransferSensitivity !== undefined) {
            vehicle.weightTransferSensitivity = s.weightTransferSensitivity;
        }
        if (s.lateralTransferFactor !== undefined) {
            vehicle.lateralTransferFactor = s.lateralTransferFactor;
        }
    }

    // Export setup as JSON
    exportSetup(carId) {
        const setup = this.setups.get(carId);
        if (!setup) {
            return null;
        }
        return JSON.stringify(setup, null, 2);
    }

    // Import setup from JSON
    importSetup(carId, jsonString) {
        try {
            const setup = JSON.parse(jsonString);
            // Validate setup has required fields
            const required = [
                'frontSpringRate',
                'rearSpringRate',
                'frontDamperRate',
                'rearDamperRate',
            ];
            if (!required.every(k => setup[k] !== undefined)) {
                return false;
            }

            this.setups.set(carId, { ...this.createDefaultSetup({}), ...setup });
            this.currentSetup = this.setups.get(carId);
            return true;
        } catch (e) {
            console.error('Failed to import setup:', e);
            return false;
        }
    }

    // Get all available presets
    getPresets() {
        return Object.entries(this.setupPresets).map(([key, value]) => ({
            id: key,
            name: value.name,
            description: value.description,
        }));
    }

    // Calculate setup balance score (0-100)
    calculateBalanceScore(setup = this.currentSetup) {
        if (!setup) {
            return 0;
        }

        let score = 50; // Base

        const frontSpring = setup.frontSpringRate ?? setup.suspension?.frontSpringRate ?? 45000;
        const rearSpring = setup.rearSpringRate ?? setup.suspension?.rearSpringRate ?? 50000;
        const springRatio = frontSpring / rearSpring;
        if (springRatio > 0.85 && springRatio < 1.1) {
            score += 10;
        }

        // Damper balance
        const damperRatio = setup.frontDamperRate / setup.rearDamperRate;
        if (damperRatio > 0.8 && damperRatio < 1.2) {
            score += 10;
        }

        // ARB balance
        const arbRatio = setup.frontARBRate / setup.rearARBRate;
        if (arbRatio > 0.8 && arbRatio < 1.5) {
            score += 10;
        }

        // Ride height balance
        const rideHeightDiff = Math.abs(setup.frontRideHeight - setup.rearRideHeight);
        if (rideHeightDiff < 0.02) {
            score += 10;
        }

        // Camber balance
        const camberDiff = Math.abs(setup.frontCamber - setup.rearCamber);
        if (camberDiff < 2.0) {
            score += 10;
        }

        return Math.min(100, score);
    }

    // Get setup recommendations based on track type
    getRecommendations(trackType) {
        const recommendations = {
            drift: ['drift', 'touge'],
            track: ['track', 'timeAttack'],
            street: ['street'],
            mountain: ['touge', 'drift'],
            highway: ['track', 'street'],
            autocross: ['timeAttack', 'track'],
        };
        return recommendations[trackType] || ['track'];
    }
}
