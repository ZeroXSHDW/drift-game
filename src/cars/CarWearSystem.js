// Car Wear System - Mechanical wear simulation (tires, brakes, engine, suspension, drivetrain)
// Enhanced with visual feedback, maintenance notifications, and performance impact

export class CarWearSystem {
    constructor(carManager, options = {}) {
        this.carManager = carManager;
        this.options = {
            wearEnabled: true,
            tireWearRate: 1.0,
            brakeWearRate: 1.0,
            engineWearRate: 1.0,
            suspensionWearRate: 1.0,
            drivetrainWearRate: 1.0,
            maintenanceInterval: 1000, // km between maintenance
            wearPersistKey: 'driftGame_wear',
            ...options,
        };

        this._lastMaintenanceCheck = { km: 0, t: 0 };

        this.wear = {
            tires: {
                fl: { wear: 0, temperature: 20, pressure: 2.2, compound: 'medium' },
                fr: { wear: 0, temperature: 20, pressure: 2.2, compound: 'medium' },
                rl: { wear: 0, temperature: 20, pressure: 2.2, compound: 'medium' },
                rr: { wear: 0, temperature: 20, pressure: 2.2, compound: 'medium' },
                totalDistance: 0,
                lastChange: 0,
            },
            brakes: {
                front: { wear: 0, temperature: 20, fade: 0 },
                rear: { wear: 0, temperature: 20, fade: 0 },
                fluidLevel: 1.0,
                lastChange: 0,
            },
            engine: {
                wear: 0,
                oilLevel: 1.0,
                oilQuality: 1.0,
                oilTemp: 90,
                coolantTemp: 90,
                hours: 0,
                lastService: 0,
            },
            suspension: {
                fl: { wear: 0, bumpStops: 0, bushingWear: 0 },
                fr: { wear: 0, bumpStops: 0, bushingWear: 0 },
                rl: { wear: 0, bumpStops: 0, bushingWear: 0 },
                rr: { wear: 0, bumpStops: 0, bushingWear: 0 },
                alignment: { camber: 0, toe: 0, caster: 0 },
                lastService: 0,
            },
            drivetrain: {
                clutch: { wear: 0, slip: 0 },
                gearbox: { wear: 0, synchroWear: 0 },
                differential: { wear: 0, preloadLoss: 0 },
                driveshaft: { wear: 0, vibration: 0 },
                fluidLevel: 1.0,
                lastService: 0,
            },
            body: {
                rust: 0,
                chassisFlex: 0,
                aeroDamage: 0,
            },
        };

        this.sessionDistance = 0;
        this.sessionStartOdo = 0;
        this.isNewSession = true;
    }

    init(carId, specs) {
        this.carId = carId;
        this.specs = specs;
        this.loadWearData();

        if (this.isNewSession) {
            this.sessionStartOdo = this.getTotalDistance();
            this.isNewSession = false;
        }
    }

    getTotalDistance() {
        return this.wear.tires.totalDistance;
    }

    getSessionDistance() {
        return this.sessionDistance;
    }

    getCompoundWearMult(compound) {
        const mults = {
            soft: 1.8,
            medium: 1.0,
            hard: 0.6,
            drift: 1.2,
            street: 0.8,
            semislick: 1.5,
            slick: 2.0,
        };
        return mults[compound] || 1.0;
    }

    update(delta, vehicle, physics) {
        if (!this.options.wearEnabled) {
            return;
        }

        const speedKmh = vehicle.getSpeedKmh();
        const distanceKm = (speedKmh / 3600) * delta;
        this.sessionDistance += distanceKm;
        this.wear.tires.totalDistance += distanceKm;

        // Update tire temperatures from physics
        if (vehicle.getTireTemperatures) {
            const temps = vehicle.getTireTemperatures();
            this.wear.tires.fl.temperature = temps.fl || 20;
            this.wear.tires.fr.temperature = temps.fr || 20;
            this.wear.tires.rl.temperature = temps.rl || 20;
            this.wear.tires.rr.temperature = temps.rr || 20;
        }

        // Tire wear based on slip, temperature, compound
        this.updateTireWear(vehicle, delta, distanceKm);

        // Brake wear based on brake usage and temperature
        this.updateBrakeWear(vehicle, delta);

        // Engine wear based on RPM, temperature, load
        this.updateEngineWear(vehicle, delta);

        // Suspension wear based on vertical forces, bumps
        this.updateSuspensionWear(vehicle, physics, delta);

        // Drivetrain wear based on torque, gear shifts
        this.updateDrivetrainWear(vehicle, delta);

        // Body wear (rust, flex)
        this.updateBodyWear(delta);

        // Check maintenance intervals
        this.checkMaintenance();
    }

    updateTireWear(vehicle, delta, distanceKm) {
        const slipThreshold = 0.05;
        const wheels = ['fl', 'fr', 'rl', 'rr'];

        wheels.forEach(key => {
            const wheel = vehicle.wheels[key];
            if (!wheel) {
                return;
            }

            const slipAngle = Math.abs(wheel.slipAngle || 0);
            const slipRatio = Math.abs(wheel.slipRatio || 0);
            const combinedSlip = Math.max(slipAngle, slipRatio);

            const temp = this.wear.tires[key].temperature;
            const pressure = this.wear.tires[key].pressure;
            const compound = this.wear.tires[key].compound;

            // Base wear rate (mm per km)
            let wearRate = 0.0001; // Very slow base wear

            // Slip multiplier - more slip = more wear
            if (combinedSlip > slipThreshold) {
                wearRate *= 1 + (combinedSlip - slipThreshold) * 50;
            }

            // Temperature multiplier - hot tires wear faster
            if (temp > 80) {
                wearRate *= 1 + (temp - 80) * 0.02;
            } else if (temp < 40) {
                wearRate *= 1.2; // Cold tires also wear (graining)
            }

            // Pressure multiplier
            if (pressure < 1.8 || pressure > 2.8) {
                wearRate *= 1.5;
            }

            // Compound multiplier (from TireCompounds)
            const compoundMult = this.getCompoundWearMult(compound);
            wearRate *= compoundMult;

            // Driving style multiplier (drifting wears rears faster)
            const isRear = key === 'rl' || key === 'rr';
            const driftAngle = Math.abs(vehicle.getDriftAngle?.() || 0);
            if (isRear && driftAngle > 20) {
                wearRate *= 1 + driftAngle * 0.02;
            }

            // Apply wear
            const wearAmount = wearRate * distanceKm * this.options.tireWearRate;
            this.wear.tires[key].wear = Math.min(1.0, this.wear.tires[key].wear + wearAmount);

            // Pressure loss over time (slow leak)
            this.wear.tires[key].pressure = Math.max(
                1.0,
                this.wear.tires[key].pressure - delta * 0.0001
            );
        });
    }

    getTireWearColor(wheelKey) {
        const tire = this.wear.tires[wheelKey];
        if (!tire) {
            return '#888';
        }
        const wear = tire.wear;
        // Color-coded wear: good -> worn -> need replacement
        if (wear < 0.3) {
            return '#39ff14'; // Excellent - green
        } else if (wear < 0.6) {
            return '#ffcc00'; // Good - amber
        } else if (wear < 0.8) {
            return '#ff8800'; // Worn - orange
        } else {
            return '#ff2a85'; // Replacement needed - red
        }
    }

    getTireCompoundLabel(wheelKey) {
        const tire = this.wear.tires[wheelKey];
        if (!tire) {
            return 'Unknown';
        }
        return tire.compound.charAt(0).toUpperCase() + tire.compound.slice(1);
    }

    updateBrakeWear(vehicle, delta) {
        const brakePressure = vehicle.brake || 0;
        const speedKmh = vehicle.getSpeedKmh();

        if (brakePressure > 0.1 && speedKmh > 10) {
            // Front brakes take 70% of braking force
            const frontWear = brakePressure * 0.00005 * delta * this.options.brakeWearRate;
            const rearWear = brakePressure * 0.00002 * delta * this.options.brakeWearRate;

            this.wear.brakes.front.wear = Math.min(1.0, this.wear.brakes.front.wear + frontWear);
            this.wear.brakes.rear.wear = Math.min(1.0, this.wear.brakes.rear.wear + rearWear);

            // Brake temperature
            this.wear.brakes.front.temperature = Math.min(
                600,
                this.wear.brakes.front.temperature + brakePressure * 50 * delta
            );
            this.wear.brakes.rear.temperature = Math.min(
                500,
                this.wear.brakes.rear.temperature + brakePressure * 30 * delta
            );
        } else {
            // Cool down
            this.wear.brakes.front.temperature = Math.max(
                20,
                this.wear.brakes.front.temperature - 30 * delta
            );
            this.wear.brakes.rear.temperature = Math.max(
                20,
                this.wear.brakes.rear.temperature - 30 * delta
            );
        }

        // Brake fade at high temperatures
        this.wear.brakes.front.fade = Math.min(
            1.0,
            Math.max(0, (this.wear.brakes.front.temperature - 300) / 300)
        );
        this.wear.brakes.rear.fade = Math.min(
            1.0,
            Math.max(0, (this.wear.brakes.rear.temperature - 250) / 250)
        );

        // Brake fluid degradation
        if (this.wear.brakes.front.temperature > 200) {
            this.wear.brakes.fluidLevel = Math.max(
                0,
                this.wear.brakes.fluidLevel - delta * 0.00001
            );
        }
    }

    updateEngineWear(vehicle, delta) {
        const rpm = vehicle.engineRPM || 0;
        const redline = vehicle.redline || 7000;
        const throttle = vehicle.throttle || 0;
        const rpmRatio = rpm / redline;

        // Base wear per hour
        const baseWearPerHour = 0.00001;
        let wearMultiplier = 1.0;

        // High RPM wear
        if (rpmRatio > 0.8) {
            wearMultiplier *= 1 + (rpmRatio - 0.8) * 10;
        }
        if (rpmRatio > 1.0) {
            wearMultiplier *= 5; // Over-rev damage
        }

        // High load wear
        wearMultiplier *= 1 + throttle * 0.5;

        // Temperature wear
        const oilTemp = this.wear.engine.oilTemp;
        const coolantTemp = this.wear.engine.coolantTemp;
        if (oilTemp > 120) {
            wearMultiplier *= 2;
        }
        if (coolantTemp > 110) {
            wearMultiplier *= 1.5;
        }

        // Oil quality degradation
        if (oilTemp > 100) {
            this.wear.engine.oilQuality = Math.max(
                0,
                this.wear.engine.oilQuality - delta * 0.000001
            );
        }
        if (this.wear.engine.oilLevel < 0.5) {
            wearMultiplier *= 3; // Low oil = rapid wear
        }

        // Apply wear
        this.wear.engine.wear = Math.min(
            1.0,
            this.wear.engine.wear +
                ((baseWearPerHour * wearMultiplier * delta) / 3600) * this.options.engineWearRate
        );
        this.wear.engine.hours += delta / 3600;

        // Update temps (simplified)
        this.wear.engine.oilTemp = Math.min(150, 90 + rpmRatio * 30 + throttle * 20);
        this.wear.engine.coolantTemp = Math.min(120, 90 + rpmRatio * 20 + throttle * 15);

        // Oil consumption
        this.wear.engine.oilLevel = Math.max(
            0,
            this.wear.engine.oilLevel - delta * 0.0000005 * (1 + this.wear.engine.wear * 10)
        );
    }

    updateSuspensionWear(vehicle, physics, delta) {
        const wheels = ['fl', 'fr', 'rl', 'rr'];

        wheels.forEach(key => {
            const wheel = vehicle.wheels[key];
            if (!wheel) {
                return;
            }

            // Compression/extension cycles
            const compression = Math.abs(wheel.suspensionCompression || 0);
            const velocity = Math.abs(wheel.suspensionVelocity || 0);

            // Bump stops hit
            if (compression > 0.9) {
                this.wear.suspension[key].bumpStops = Math.min(
                    1.0,
                    this.wear.suspension[key].bumpStops + delta * 0.001
                );
            }

            // Bushing wear from lateral forces
            const lateralForce = Math.abs(wheel.lateralForce || 0);
            this.wear.suspension[key].bushingWear = Math.min(
                1.0,
                this.wear.suspension[key].bushingWear +
                    lateralForce * 0.000001 * delta * this.options.suspensionWearRate
            );

            // General suspension wear
            this.wear.suspension[key].wear = Math.min(
                1.0,
                this.wear.suspension[key].wear +
                    (compression + velocity) * 0.000001 * delta * this.options.suspensionWearRate
            );
        });

        // Alignment drift over time (deterministic via totalDistance for replay consistency)
        const driftSeed = this.wear.tires.totalDistance * 1000;
        this.wear.suspension.alignment.camber += Math.sin(driftSeed) * 0.0001 * delta;
        this.wear.suspension.alignment.toe += Math.sin(driftSeed + 1) * 0.0001 * delta;
    }

    updateDrivetrainWear(vehicle, delta) {
        const rpm = vehicle.engineRPM || 0;
        const throttle = vehicle.throttle || 0;
        const gear = vehicle.getGear?.() || 1;
        const prevGear = this._prevGear || gear;

        // Clutch wear from slipping
        const clutchSlip = Math.max(0, vehicle.clutchSlip || 0);
        this.wear.drivetrain.clutch.wear = Math.min(
            1.0,
            this.wear.drivetrain.clutch.wear +
                clutchSlip * 0.0001 * delta * this.options.drivetrainWearRate
        );
        this.wear.drivetrain.clutch.slip = clutchSlip;

        // Gearbox wear from shifts
        if (gear !== prevGear && gear > 0) {
            const shiftForce = (throttle * rpm) / 7000;
            this.wear.drivetrain.gearbox.wear = Math.min(
                1.0,
                this.wear.drivetrain.gearbox.wear +
                    shiftForce * 0.0001 * this.options.drivetrainWearRate
            );
            this.wear.drivetrain.gearbox.synchroWear = Math.min(
                1.0,
                this.wear.drivetrain.gearbox.synchroWear + 0.00005
            );
        }
        this._prevGear = gear;

        // Differential wear
        const diffLock = vehicle.differentialLock || 0;
        this.wear.drivetrain.differential.wear = Math.min(
            1.0,
            this.wear.drivetrain.differential.wear +
                diffLock * throttle * 0.000001 * delta * this.options.drivetrainWearRate
        );
        this.wear.drivetrain.differential.preloadLoss =
            this.wear.drivetrain.differential.wear * 0.5;

        // Driveshaft vibration from imbalance
        this.wear.drivetrain.driveshaft.vibration = this.wear.drivetrain.driveshaft.wear * 0.1;
        this.wear.drivetrain.driveshaft.wear = Math.min(
            1.0,
            this.wear.drivetrain.driveshaft.wear + rpm * 0.00000001 * delta
        );

        // Fluid degradation
        if (this.wear.drivetrain.gearbox.wear > 0.5) {
            this.wear.drivetrain.fluidLevel = Math.max(
                0,
                this.wear.drivetrain.fluidLevel - delta * 0.000001
            );
        }
    }

    updateBodyWear(delta) {
        // Chassis flex increases with mileage
        const totalKm = this.wear.tires.totalDistance;
        this.wear.body.chassisFlex = Math.min(1.0, totalKm / 50000);

        // Rust (very slow)
        this.wear.body.rust = Math.min(1.0, this.wear.body.rust + delta * 0.00000001);
    }

    checkMaintenance() {
        // Throttle maintenance checks: only run once per 1000km or once per 60 seconds,
        // whichever comes first, to avoid unnecessary CPU overhead at 60fps.
        const totalKm = this.wear.tires.totalDistance;
        const now = performance.now() / 1000; // seconds
        const lastCheck = this._lastMaintenanceCheck || { km: 0, t: 0 };

        // Check if enough distance or time has passed since last maintenance check
        const kmSinceLast = totalKm - lastCheck.km;
        const timeSinceLast = now - lastCheck.t;
        const MIN_KM_BETWEEN_CHECKS = 1000;
        const MIN_TIME_BETWEEN_CHECKS = 60; // seconds

        if (kmSinceLast < MIN_KM_BETWEEN_CHECKS && timeSinceLast < MIN_TIME_BETWEEN_CHECKS) {
            return; // Skip check - not enough distance or time passed
        }

        this._lastMaintenanceCheck = { km: totalKm, t: now };

        // Oil change interval (every 5000km, configurable)
        if (totalKm - this.wear.engine.lastService > 5000) {
            this.needsOilChange = true;
        }

        // Brake service (check wear thresholds)
        if (this.wear.brakes.front.wear > 0.7 || this.wear.brakes.rear.wear > 0.7) {
            this.needsBrakeService = true;
        }

        // Tire change (check average wear)
        const avgTireWear =
            (this.wear.tires.fl.wear +
                this.wear.tires.fr.wear +
                this.wear.tires.rl.wear +
                this.wear.tires.rr.wear) /
            4;
        if (avgTireWear > 0.8) {
            this.needsTireChange = true;
        }

        // Suspension service (every 50000km)
        if (totalKm - this.wear.suspension.lastService > 50000) {
            this.needsSuspensionService = true;
        }
    }

    getPerformanceImpact() {
        if (!this.options.wearEnabled) {
            return {
                power: 1.0,
                torque: 1.0,
                grip: 1.0,
                handling: 1.0,
                braking: 1.0,
                reliability: 1.0,
            };
        }

        const tireWear =
            (this.wear.tires.fl.wear +
                this.wear.tires.fr.wear +
                this.wear.tires.rl.wear +
                this.wear.tires.rr.wear) /
            4;
        const brakeWear = (this.wear.brakes.front.wear + this.wear.brakes.rear.wear) / 2;
        const engineWear = this.wear.engine.wear;
        const suspensionWear =
            (this.wear.suspension.fl.wear +
                this.wear.suspension.fr.wear +
                this.wear.suspension.rl.wear +
                this.wear.suspension.rr.wear) /
            4;
        const drivetrainWear =
            (this.wear.drivetrain.clutch.wear +
                this.wear.drivetrain.gearbox.wear +
                this.wear.drivetrain.differential.wear) /
            3;

        return {
            power: 1.0 - engineWear * 0.25 - (1 - this.wear.engine.oilQuality) * 0.15,
            torque: 1.0 - engineWear * 0.2 - drivetrainWear * 0.1,
            grip: 1.0 - tireWear * 0.4 - suspensionWear * 0.1,
            handling:
                1.0 -
                tireWear * 0.3 -
                suspensionWear * 0.3 -
                Math.abs(this.wear.suspension.alignment.toe) * 10,
            braking:
                1.0 -
                brakeWear * 0.5 -
                this.wear.brakes.front.fade * 0.3 -
                (1 - this.wear.brakes.fluidLevel) * 0.2,
            reliability: 1.0 - engineWear * 0.5 - (1 - this.wear.engine.oilLevel) * 0.5,
        };
    }

    getTireGripMultiplier(wheelKey) {
        const tire = this.wear.tires[wheelKey];
        if (!tire) {
            return 1.0;
        }

        let mult = 1.0 - tire.wear * 0.5;

        // Temperature window
        if (tire.temperature < 40) {
            mult *= 0.7;
        } else if (tire.temperature > 100) {
            mult *= 0.8;
        }

        // Pressure window
        if (tire.pressure < 1.8) {
            mult *= 0.9;
        } else if (tire.pressure > 2.8) {
            mult *= 0.95;
        }

        return Math.max(0.1, mult);
    }

    getBrakeForceMultiplier() {
        const frontFade = this.wear.brakes.front.fade;
        const rearFade = this.wear.brakes.rear.fade;
        const fluidLevel = this.wear.brakes.fluidLevel;

        return 1.0 - frontFade * 0.4 - rearFade * 0.2 - (1 - fluidLevel) * 0.3;
    }

    getEnginePowerMultiplier() {
        return 1.0 - this.wear.engine.wear * 0.2 - (1 - this.wear.engine.oilQuality) * 0.15;
    }

    applyToVehicle(vehicle) {
        const impact = this.getPerformanceImpact();

        // Apply to vehicle without mutating baseline car specs cumulatively every frame
        if (vehicle.specs) {
            if (vehicle._basePower === undefined) {
                vehicle._basePower = vehicle.specs.power;
            }
            if (vehicle._baseTorque === undefined) {
                vehicle._baseTorque = vehicle.specs.torque;
            }
            vehicle.maxPower = vehicle._basePower * impact.power;
            vehicle.maxTorque = vehicle._baseTorque * impact.torque;
        }

        // Apply tire grip multipliers per wheel
        const wheels = ['fl', 'fr', 'rl', 'rr'];
        wheels.forEach(key => {
            if (vehicle.wheels[key]) {
                vehicle.wheels[key].gripMultiplier = this.getTireGripMultiplier(key);
            }
        });

        // Brake force
        if (vehicle.brakeForce) {
            vehicle.brakeForce *= this.getBrakeForceMultiplier();
        }
    }

    // Maintenance actions
    changeTires(compound = 'medium') {
        const wheels = ['fl', 'fr', 'rl', 'rr'];
        wheels.forEach(key => {
            this.wear.tires[key].wear = 0;
            this.wear.tires[key].temperature = 20;
            this.wear.tires[key].pressure = 2.2;
            this.wear.tires[key].compound = compound;
        });
        this.wear.tires.lastChange = this.wear.tires.totalDistance;
        this.needsTireChange = false;
        this.saveWearData();
    }

    changeBrakePads(position = 'all') {
        if (position === 'front' || position === 'all') {
            this.wear.brakes.front.wear = 0;
            this.wear.brakes.front.temperature = 20;
            this.wear.brakes.front.fade = 0;
        }
        if (position === 'rear' || position === 'all') {
            this.wear.brakes.rear.wear = 0;
            this.wear.brakes.rear.temperature = 20;
            this.wear.brakes.rear.fade = 0;
        }
        this.wear.brakes.fluidLevel = 1.0;
        this.wear.brakes.lastChange = this.wear.tires.totalDistance;
        this.needsBrakeService = false;
        this.saveWearData();
    }

    changeOil() {
        this.wear.engine.oilLevel = 1.0;
        this.wear.engine.oilQuality = 1.0;
        this.wear.engine.lastService = this.wear.tires.totalDistance;
        this.needsOilChange = false;
        this.saveWearData();
    }

    serviceSuspension() {
        const wheels = ['fl', 'fr', 'rl', 'rr'];
        wheels.forEach(key => {
            this.wear.suspension[key].wear = 0;
            this.wear.suspension[key].bumpStops = 0;
            this.wear.suspension[key].bushingWear = 0;
        });
        this.wear.suspension.alignment = { camber: 0, toe: 0, caster: 0 };
        this.wear.suspension.lastService = this.wear.tires.totalDistance;
        this.needsSuspensionService = false;
        this.saveWearData();
    }

    serviceDrivetrain() {
        this.wear.drivetrain.clutch.wear = 0;
        this.wear.drivetrain.gearbox.wear = 0;
        this.wear.drivetrain.differential.wear = 0;
        this.wear.drivetrain.driveshaft.wear = 0;
        this.wear.drivetrain.fluidLevel = 1.0;
        this.wear.drivetrain.lastService = this.wear.tires.totalDistance;
        this.saveWearData();
    }

    fullService() {
        this.changeTires();
        this.changeBrakePads('all');
        this.changeOil();
        this.serviceSuspension();
        this.serviceDrivetrain();
        this.saveWearData();
    }

    getWearReport() {
        const tireWear =
            (this.wear.tires.fl.wear +
                this.wear.tires.fr.wear +
                this.wear.tires.rl.wear +
                this.wear.tires.rr.wear) /
            4;
        const brakeWear = (this.wear.brakes.front.wear + this.wear.brakes.rear.wear) / 2;
        const suspensionWear =
            (this.wear.suspension.fl.wear +
                this.wear.suspension.fr.wear +
                this.wear.suspension.rl.wear +
                this.wear.suspension.rr.wear) /
            4;
        const drivetrainWear =
            (this.wear.drivetrain.clutch.wear +
                this.wear.drivetrain.gearbox.wear +
                this.wear.drivetrain.differential.wear) /
            3;

        return {
            tires: {
                fl: this.wear.tires.fl.wear,
                fr: this.wear.tires.fr.wear,
                rl: this.wear.tires.rl.wear,
                rr: this.wear.tires.rr.wear,
                average: tireWear,
                temps: {
                    fl: this.wear.tires.fl.temperature,
                    fr: this.wear.tires.fr.temperature,
                    rl: this.wear.tires.rl.temperature,
                    rr: this.wear.tires.rr.temperature,
                },
                pressures: {
                    fl: this.wear.tires.fl.pressure,
                    fr: this.wear.tires.fr.pressure,
                    rl: this.wear.tires.rl.pressure,
                    rr: this.wear.tires.rr.pressure,
                },
                compounds: {
                    fl: this.wear.tires.fl.compound,
                    fr: this.wear.tires.fr.compound,
                    rl: this.wear.tires.rl.compound,
                    rr: this.wear.tires.rr.compound,
                },
                totalDistance: this.wear.tires.totalDistance,
            },
            brakes: {
                front: this.wear.brakes.front.wear,
                rear: this.wear.brakes.rear.wear,
                average: brakeWear,
                temps: {
                    front: this.wear.brakes.front.temperature,
                    rear: this.wear.brakes.rear.temperature,
                },
                fade: {
                    front: this.wear.brakes.front.fade,
                    rear: this.wear.brakes.rear.fade,
                },
                fluidLevel: this.wear.brakes.fluidLevel,
            },
            engine: {
                wear: this.wear.engine.wear,
                oilLevel: this.wear.engine.oilLevel,
                oilQuality: this.wear.engine.oilQuality,
                oilTemp: this.wear.engine.oilTemp,
                coolantTemp: this.wear.engine.coolantTemp,
                hours: this.wear.engine.hours,
            },
            suspension: {
                average: suspensionWear,
                alignment: this.wear.suspension.alignment,
            },
            drivetrain: {
                average: drivetrainWear,
                clutch: this.wear.drivetrain.clutch.wear,
                gearbox: this.wear.drivetrain.gearbox.wear,
                differential: this.wear.drivetrain.differential.wear,
                fluidLevel: this.wear.drivetrain.fluidLevel,
            },
            body: {
                rust: this.wear.body.rust,
                chassisFlex: this.wear.body.chassisFlex,
            },
            performanceImpact: this.getPerformanceImpact(),
            maintenanceNeeded: {
                oil: this.needsOilChange,
                brakes: this.needsBrakeService,
                tires: this.needsTireChange,
                suspension: this.needsSuspensionService,
            },
            sessionDistance: this.sessionDistance,
        };
    }

    loadWearData() {
        const key = `${this.options.wearPersistKey}_${this.carId}`;
        const saved = localStorage.getItem(key);
        if (saved) {
            try {
                const data = JSON.parse(saved);
                // Deep merge to preserve nested objects (tires, brakes, engine, suspension, etc.)
                this.wear = this.deepMerge({}, this.wear, data);
            } catch (e) {
                console.warn('Failed to load wear data:', e);
            }
        }
    }

    /**
     * Deep merge target, source, and override objects.
     * Nested objects are merged recursively; arrays are replaced.
     */
    deepMerge(target, ...sources) {
        if (sources.length === 0) return target;

        const source = sources.shift();

        if (isObject(target) && isObject(source)) {
            Object.keys(source).forEach(key => {
                if (isObject(source[key]) && !Array.isArray(source[key]) && target[key] && !Array.isArray(target[key])) {
                    // Recursively merge nested objects
                    Object.assign(target[key], this.deepMerge({}, source[key]));
                } else {
                    // Replace value (arrays and primitives replace)
                    target[key] = source[key];
                }
            });
        }

        return this.deepMerge(target, ...sources);
    }

    saveWearData() {
        const key = `${this.options.wearPersistKey}_${this.carId}`;
        localStorage.setItem(key, JSON.stringify(this.wear));
    }

    reset() {
        this.wear = {
            tires: {
                fl: { wear: 0, temperature: 20, pressure: 2.2, compound: 'medium' },
                fr: { wear: 0, temperature: 20, pressure: 2.2, compound: 'medium' },
                rl: { wear: 0, temperature: 20, pressure: 2.2, compound: 'medium' },
                rr: { wear: 0, temperature: 20, pressure: 2.2, compound: 'medium' },
                totalDistance: 0,
                lastChange: 0,
            },
            brakes: {
                front: { wear: 0, temperature: 20, fade: 0 },
                rear: { wear: 0, temperature: 20, fade: 0 },
                fluidLevel: 1.0,
                lastChange: 0,
            },
            engine: {
                wear: 0,
                oilLevel: 1.0,
                oilQuality: 1.0,
                oilTemp: 90,
                coolantTemp: 90,
                hours: 0,
                lastService: 0,
            },
            suspension: {
                fl: { wear: 0, bumpStops: 0, bushingWear: 0 },
                fr: { wear: 0, bumpStops: 0, bushingWear: 0 },
                rl: { wear: 0, bumpStops: 0, bushingWear: 0 },
                rr: { wear: 0, bumpStops: 0, bushingWear: 0 },
                alignment: { camber: 0, toe: 0, caster: 0 },
                lastService: 0,
            },
            drivetrain: {
                clutch: { wear: 0, slip: 0 },
                gearbox: { wear: 0, synchroWear: 0 },
                differential: { wear: 0, preloadLoss: 0 },
                driveshaft: { wear: 0, vibration: 0 },
                fluidLevel: 1.0,
                lastService: 0,
            },
            body: {
                rust: 0,
                chassisFlex: 0,
                aeroDamage: 0,
            },
        };
        this.sessionDistance = 0;
        this.isNewSession = true;
        this.saveWearData();
    }

    dispose() {
        this.saveWearData();
    }
}
