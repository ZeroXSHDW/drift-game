// Engine & Transmission System - Realistic powertrain modeling
// Features: Torque curves, turbo lag, rev matching, gear ratios, shift logic, engine braking

export class EngineTransmission {
    constructor(options = {}) {
        this.options = {
            // Engine
            engineType: 'turbo_i6',        // 'na_v8', 'turbo_i6', 'turbo_i4', 'rotary', 'na_i6'
            displacement: 3.0,             // liters
            maxRPM: 7500,
            redlineRPM: 7200,
            limiterRPM: 7500,
            idleRPM: 800,
            
            // Torque curve (RPM -> Nm)
            torqueCurve: null,             // Will use preset if null
            
            // Turbo
            turboEnabled: true,
            turboMaxBoost: 1.5,            // bar above atmospheric
            turboLag: 0.15,                // s - time to build boost
            turboSpoolRPM: 2500,           // RPM where turbo starts spooling
            turboFullBoostRPM: 4000,       // RPM for full boost
            wastegatePressure: 1.0,        // bar
            boostController: 'electronic', // 'manual', 'electronic', 'hybrid'
            
            // Anti-lag
            antiLagEnabled: false,
            antiLagBoostRetention: 0.8,    // boost retained on lift
            antiLagFuelMult: 1.5,          // extra fuel for anti-lag
            antiLagRetardDeg: 25,          // ignition retard degrees
            
            // Engine braking
            engineBrakeTorque: 80,         // Nm at redline (closed throttle)
            compressionBraking: true,
            
            // Rev matching (auto blip on downshift)
            revMatchEnabled: true,
            revMatchPrecision: 0.95,       // 0-1 accuracy
            revMatchSpeed: 2000,           // RPM/s blip rate
            
            // Transmission
            gearRatios: [3.5, 2.2, 1.5, 1.1, 0.85, 0.7], // 6-speed
            finalDrive: 3.7,
            shiftTime: 0.15,               // s - time for gear change
            clutchSlipOnShift: 0.1,        // s - clutch slip during shift
            
            // Differential (handled by AdvancedDifferential)
            diffType: 'clutch_1.5way',
            
            // Drivetrain inertia
            engineInertia: 0.15,           // kg·m²
            transmissionInertia: 0.05,     // kg·m²
            driveshaftInertia: 0.02,       // kg·m²
            
            // Launch control
            launchControlEnabled: true,
            launchRPM: 4500,
            launchBoostTarget: 1.0,        // bar
            
            // Flat shift
            flatShiftEnabled: true,
            flatShiftTorqueRetention: 0.7, // torque retained during flat shift
            
            // Damage/wear
            engineWearRate: 1e-9,
            maxEngineTemp: 120,            // °C
            optimalTemp: 95,               // °C
            
            ...options,
        };

        // State
        this.rpm = this.options.idleRPM;
        this.throttle = 0;                 // 0-1
        this.gear = 1;                     // 1-based
        this.clutchPosition = 0;           // 0 = engaged, 1 = disengaged
        this.boost = 0;                    // bar
        this.targetBoost = 0;
        this.engineTorque = 0;
        this.outputTorque = 0;
        this.engineLoad = 0;
        this.engineTemp = 90;
        this.oilTemp = 95;
        this.oilPressure = 4.0;            // bar
        this.fuelPressure = 4.0;           // bar
        
        // Shift state
        this.isShifting = false;
        this.shiftTimer = 0;
        this.shiftDirection = 0;           // 1 = up, -1 = down
        this.targetGear = 1;
        this.preShiftRPM = 0;
        this.revMatchActive = false;
        this.revMatchTargetRPM = 0;
        
        // Turbo state
        this.turboRPM = 0;
        this.compressorEfficiency = 0.75;
        this.turbineEfficiency = 0.80;
        
        // Anti-lag
        this.antiLagActive = false;
        this.antiLagTimer = 0;
        
        // Launch control
        this.launchActive = false;
        this.launchTimer = 0;
        
        // Flat shift
        this.flatShiftActive = false;
        this.flatShiftTimer = 0;
        
        // Damage
        this.engineWear = 0;
        this.engineHealth = 1.0;
        
        // Initialize torque curve
        if (!this.options.torqueCurve) {
            this.options.torqueCurve = this.generateTorqueCurve();
        }
        
        // History
        this.rpmHistory = [];
        this.torqueHistory = [];
        this.boostHistory = [];
    }

    generateTorqueCurve() {
        // Generate realistic torque curve based on engine type
        const curve = [];
        const type = this.options.engineType;
        const maxRPM = this.options.maxRPM;
        const displacement = this.options.displacement;
        
        let peakTorque, peakTorqueRPM, peakPowerRPM, redlineTorque;
        
        switch (type) {
            case 'na_v8':
                peakTorque = 550 * (displacement / 5.0);
                peakTorqueRPM = 4800;
                peakPowerRPM = 6500;
                redlineTorque = peakTorque * 0.6;
                break;
            case 'turbo_i6':
                peakTorque = 650 * (displacement / 3.0);
                peakTorqueRPM = 3500;
                peakPowerRPM = 5800;
                redlineTorque = peakTorque * 0.75;
                break;
            case 'turbo_i4':
                peakTorque = 450 * (displacement / 2.0);
                peakTorqueRPM = 3200;
                peakPowerRPM = 5500;
                redlineTorque = peakTorque * 0.7;
                break;
            case 'rotary':
                peakTorque = 250 * (displacement / 1.3);
                peakTorqueRPM = 5000;
                peakPowerRPM = 8000;
                redlineTorque = peakTorque * 0.85;
                break;
            case 'na_i6':
                peakTorque = 380 * (displacement / 3.0);
                peakTorqueRPM = 4500;
                peakPowerRPM = 6200;
                redlineTorque = peakTorque * 0.65;
                break;
            default:
                peakTorque = 400;
                peakTorqueRPM = 4000;
                peakPowerRPM = 6000;
                redlineTorque = 250;
        }
        
        // Generate curve points
        for (let rpm = 0; rpm <= maxRPM; rpm += 100) {
            let torque;
            if (rpm < this.options.idleRPM) {
                torque = 0;
            } else if (rpm <= peakTorqueRPM) {
                // Rising torque
                const t = rpm / peakTorqueRPM;
                torque = peakTorque * (0.4 + 0.6 * t * t);
            } else if (rpm <= peakPowerRPM) {
                // Plateau to peak power
                const t = (rpm - peakTorqueRPM) / (peakPowerRPM - peakTorqueRPM);
                torque = peakTorque * (1 - t * 0.15);
            } else {
                // Falling torque after peak power
                const t = (rpm - peakPowerRPM) / (maxRPM - peakPowerRPM);
                torque = peakTorque * (0.85 - t * 0.4);
            }
            
            // Turbo boost effect
            if (this.options.turboEnabled && rpm > this.options.turboSpoolRPM) {
                const boostFactor = this.getBoostAtRPM(rpm);
                torque *= (1 + boostFactor * 0.4); // ~40% torque increase per bar
            }
            
            curve.push({ rpm, torque: Math.max(0, torque) });
        }
        
        return curve;
    }

    getBoostAtRPM(rpm) {
        if (!this.options.turboEnabled) return 0;
        if (rpm < this.options.turboSpoolRPM) return 0;
        if (rpm >= this.options.turboFullBoostRPM) return this.options.turboMaxBoost;
        
        const t = (rpm - this.options.turboSpoolRPM) / (this.options.turboFullBoostRPM - this.options.turboSpoolRPM);
        return this.options.turboMaxBoost * (t * t * (3 - 2 * t)); // Smoothstep
    }

    // Main update
    update(deltaTime, inputs) {
        this.throttle = inputs.throttle || 0;
        const brake = inputs.brake || 0;
        const clutch = inputs.clutch || 0;
        const handbrake = inputs.handbrake || false;
        const shiftUp = inputs.shiftUp || false;
        const shiftDown = inputs.shiftDown || false;
        const vehicleSpeed = inputs.vehicleSpeed || 0; // m/s
        
        // Update clutch position
        this.clutchPosition = clutch;
        
        // Handle shifting
        this.handleShifting(deltaTime, shiftUp, shiftDown, vehicleSpeed);
        
        // Update rev matching
        this.updateRevMatching(deltaTime);
        
        // Calculate engine RPM from wheel speed (when clutch engaged)
        this.calculateRPM(vehicleSpeed, deltaTime);
        
        // Update turbo
        this.updateTurbo(deltaTime);
        
        // Calculate engine torque
        this.calculateEngineTorque();
        
        // Calculate output torque (after transmission)
        this.calculateOutputTorque();
        
        // Update temperatures
        this.updateTemperatures(deltaTime);
        
        // Update wear
        this.updateWear(deltaTime);
        
        // Store history
        this.rpmHistory.push(this.rpm);
        this.torqueHistory.push(this.engineTorque);
        this.boostHistory.push(this.boost);
        if (this.rpmHistory.length > 30) {
            this.rpmHistory.shift();
            this.torqueHistory.shift();
            this.boostHistory.shift();
        }
        
        return {
            rpm: this.rpm,
            gear: this.gear,
            engineTorque: this.engineTorque,
            outputTorque: this.outputTorque,
            boost: this.boost,
            throttle: this.throttle,
            clutchPosition: this.clutchPosition,
            isShifting: this.isShifting,
            shiftProgress: this.shiftTimer / this.options.shiftTime,
            engineTemp: this.engineTemp,
            oilTemp: this.oilTemp,
            oilPressure: this.oilPressure,
            power: this.engineTorque * this.rpm * Math.PI / 30000, // kW
            torqueCurve: this.options.torqueCurve,
        };
    }

    handleShifting(deltaTime, shiftUp, shiftDown, vehicleSpeed) {
        if (this.isShifting) {
            this.shiftTimer += deltaTime;
            const progress = this.shiftTimer / this.options.shiftTime;
            
            // Clutch slip during shift
            this.clutchPosition = Math.max(this.clutchPosition, 0.3 + progress * 0.5);
            
            if (progress >= 1.0) {
                // Shift complete
                this.gear = this.targetGear;
                this.isShifting = false;
                this.shiftTimer = 0;
                this.flatShiftActive = false;
                this.revMatchActive = false;
            }
            return;
        }
        
        // Check for shift request
        if (shiftUp && this.gear < this.options.gearRatios.length) {
            this.initiateShift(1, vehicleSpeed);
        } else if (shiftDown && this.gear > 1) {
            this.initiateShift(-1, vehicleSpeed);
        }
    }

    initiateShift(direction, vehicleSpeed) {
        const currentRatio = this.options.gearRatios[this.gear - 1] * this.options.finalDrive;
        const targetGear = this.gear + direction;
        const targetRatio = this.options.gearRatios[targetGear - 1] * this.options.finalDrive;
        
        // Calculate target RPM after shift
        const wheelSpeed = vehicleSpeed / (0.33 * currentRatio); // Approximate wheel radius
        this.revMatchTargetRPM = wheelSpeed * targetRatio * 60 / (2 * Math.PI);
        
        this.targetGear = targetGear;
        this.isShifting = true;
        this.shiftTimer = 0;
        this.shiftDirection = direction;
        this.preShiftRPM = this.rpm;
        
        // Flat shift detection (full throttle upshift without lifting)
        if (direction > 0 && this.throttle > 0.95 && this.options.flatShiftEnabled) {
            this.flatShiftActive = true;
            this.flatShiftTimer = 0;
        }
        
        // Rev match on downshift
        if (direction < 0 && this.options.revMatchEnabled) {
            this.revMatchActive = true;
        }
    }

    updateRevMatching(deltaTime) {
        if (!this.revMatchActive) return;
        
        const rpmDiff = this.revMatchTargetRPM - this.rpm;
        const maxChange = this.options.revMatchSpeed * deltaTime;
        
        if (Math.abs(rpmDiff) <= maxChange) {
            this.rpm = this.revMatchTargetRPM;
            this.revMatchActive = false;
        } else {
            this.rpm += Math.sign(rpmDiff) * maxChange;
        }
    }

    calculateRPM(vehicleSpeed, deltaTime) {
        if (this.isShifting) {
            // During shift, RPM drops/falls toward target
            if (this.flatShiftActive) {
                // Hold RPM during flat shift
                this.flatShiftTimer += deltaTime;
                if (this.flatShiftTimer > this.options.shiftTime * 0.5) {
                    this.rpm = this.revMatchTargetRPM;
                }
            } else if (this.revMatchActive) {
                // Rev matching handled separately
            } else {
                // Natural RPM drop during shift
                const targetRPM = this.revMatchTargetRPM;
                this.rpm += (targetRPM - this.rpm) * Math.min(1, deltaTime * 10);
            }
            return;
        }
        
        if (this.clutchPosition > 0.9) {
            // Clutch disengaged - engine revs freely
            this.calculateFreeRevRPM(deltaTime);
        } else {
            // Clutch engaged - RPM tied to wheel speed
            const ratio = this.options.gearRatios[this.gear - 1] * this.options.finalDrive;
            const wheelRadius = 0.33; // m
            const wheelSpeed = vehicleSpeed / wheelRadius; // rad/s
            const engineSpeed = wheelSpeed * ratio; // rad/s
            this.rpm = engineSpeed * 60 / (2 * Math.PI);
            
            // Clamp to idle
            this.rpm = Math.max(this.rpm, this.options.idleRPM);
        }
        
        // Rev limiter
        if (this.rpm > this.options.limiterRPM) {
            this.rpm = this.options.limiterRPM;
            // Cut ignition/fuel - torque goes to zero
            this.engineTorque = 0;
        }
    }

    calculateFreeRevRPM(deltaTime) {
        // Engine acceleration = (engineTorque - friction) / inertia
        const frictionTorque = this.getFrictionTorque(this.rpm);
        const netTorque = this.engineTorque - frictionTorque;
        const acceleration = netTorque / this.options.engineInertia;
        
        this.rpm += acceleration * deltaTime * 60 / (2 * Math.PI);
        this.rpm = THREE.MathUtils.clamp(this.rpm, this.options.idleRPM, this.options.limiterRPM + 500);
    }

    getFrictionTorque(rpm) {
        // Mechanical friction increases with RPM
        const baseFriction = 20; // Nm
        const viscousFriction = rpm * 0.005; // Nm per RPM
        const pumpingLoss = rpm * 0.002 * (1 - this.throttle); // Throttle plate restriction
        return baseFriction + viscousFriction + pumpingLoss;
    }

    updateTurbo(deltaTime) {
        if (!this.options.turboEnabled) {
            this.boost = 0;
            return;
        }
        
        // Target boost based on throttle and RPM
        if (this.throttle > 0.1 && this.rpm > this.options.turboSpoolRPM) {
            this.targetBoost = this.getBoostAtRPM(this.rpm) * this.throttle;
        } else {
            this.targetBoost = 0;
        }
        
        // Anti-lag modifies target boost
        if (this.antiLagActive && this.throttle < 0.1) {
            this.targetBoost = Math.max(this.targetBoost, this.boost * this.options.antiLagBoostRetention);
        }
        
        // Turbo lag - first order lag
        const boostDiff = this.targetBoost - this.boost;
        const lagTimeConstant = this.options.turboLag;
        this.boost += boostDiff * (1 - Math.exp(-deltaTime / lagTimeConstant));
        
        // Wastegate limit
        this.boost = Math.min(this.boost, this.options.wastegatePressure + 0.2);
    }

    calculateEngineTorque() {
        // Base torque from curve
        let torque = this.interpolateTorqueCurve(this.rpm);
        
        // Throttle modulation
        // At low throttle, torque drops non-linearly
        if (this.throttle < 1.0) {
            const throttleEffect = this.throttle * this.throttle * (3 - 2 * this.throttle); // Smoothstep
            torque *= throttleEffect;
        }
        
        // Boost multiplication
        if (this.boost > 0) {
            torque *= (1 + this.boost * 0.4); // ~40% per bar
        }
        
        // Anti-lag adds torque (from exploding fuel in exhaust)
        if (this.antiLagActive) {
            torque *= (1 + 0.15 * this.throttle); // Up to 15% more torque
        }
        
        // Engine braking (closed throttle)
        if (this.throttle < 0.05 && this.rpm > this.options.idleRPM + 500) {
            const brakeTorque = -this.options.engineBrakeTorque * (this.rpm / this.options.redlineRPM);
            torque = Math.max(torque, brakeTorque); // Engine brake torque is negative
        }
        
        // Temperature effects
        if (this.engineTemp > this.options.optimalTemp) {
            const tempFactor = 1 - (this.engineTemp - this.options.optimalTemp) * 0.002;
            torque *= Math.max(0.7, tempFactor);
        }
        
        // Wear effects
        torque *= (1 - this.engineWear * 0.3);
        
        this.engineTorque = torque;
        this.engineLoad = this.throttle > 0.05 ? THREE.MathUtils.clamp(torque / this.getMaxTorqueAtRPM(this.rpm), 0, 1) : 0;
    }

    interpolateTorqueCurve(rpm) {
        const curve = this.options.torqueCurve;
        if (!curve || curve.length === 0) return 0;
        
        // Find surrounding points
        for (let i = 0; i < curve.length - 1; i++) {
            if (rpm >= curve[i].rpm && rpm <= curve[i + 1].rpm) {
                const t = (rpm - curve[i].rpm) / (curve[i + 1].rpm - curve[i].rpm);
                return curve[i].torque + t * (curve[i + 1].torque - curve[i].torque);
            }
        }
        
        // Extrapolate
        if (rpm < curve[0].rpm) return curve[0].torque;
        return curve[curve.length - 1].torque;
    }

    getMaxTorqueAtRPM(rpm) {
        return this.interpolateTorqueCurve(rpm);
    }

    calculateOutputTorque() {
        if (this.clutchPosition > 0.95) {
            // Clutch disengaged - no output torque
            this.outputTorque = 0;
            return;
        }
        
        // Gear ratio multiplication
        const gearRatio = this.options.gearRatios[this.gear - 1] * this.options.finalDrive;
        
        // Clutch slip reduces torque
        const clutchEfficiency = 1 - this.clutchPosition * 0.5;
        
        // Transmission efficiency
        const transEfficiency = 0.95 - Math.abs(this.rpm - 4000) * 0.000002; // Slight loss at high RPM
        
        this.outputTorque = this.engineTorque * gearRatio * clutchEfficiency * transEfficiency;
        
        // Flat shift torque retention
        if (this.flatShiftActive) {
            this.outputTorque *= this.options.flatShiftTorqueRetention;
        }
    }

    updateTemperatures(deltaTime) {
        // Engine coolant temp
        const heatGen = Math.abs(this.engineTorque) * this.rpm * 0.0001; // Simplified
        const cooling = (this.engineTemp - 20) * 0.001 * (1 + this.throttle * 0.5);
        this.engineTemp += (heatGen - cooling) * deltaTime;
        this.engineTemp = THREE.MathUtils.clamp(this.engineTemp, 20, this.options.maxEngineTemp);
        
        // Oil temp (slower)
        const oilHeatGen = Math.abs(this.engineTorque) * 0.005;
        const oilCooling = (this.oilTemp - this.engineTemp) * 0.0005;
        this.oilTemp += (oilHeatGen - oilCooling) * deltaTime;
        this.oilTemp = THREE.MathUtils.clamp(this.oilTemp, 20, 150);
        
        // Oil pressure
        this.oilPressure = 1.0 + (this.rpm / this.options.redlineRPM) * 4.0;
        if (this.oilTemp > 120) this.oilPressure *= 0.8; // Thin oil at high temp
    }

    updateWear(deltaTime) {
        // Wear from high RPM, high load, high temp
        if (this.rpm > this.options.redlineRPM * 0.9) {
            const wearRate = this.options.engineWearRate * (this.rpm / this.options.redlineRPM) * (1 + this.engineLoad);
            this.engineWear += wearRate * deltaTime;
        }
        
        if (this.engineTemp > this.options.maxEngineTemp * 0.9) {
            this.engineWear += this.options.engineWearRate * 10 * deltaTime;
        }
        
        this.engineWear = Math.min(this.engineWear, 1.0);
        this.engineHealth = 1 - this.engineWear;
    }

    // Launch control activation
    activateLaunchControl() {
        if (!this.options.launchControlEnabled) return false;
        if (this.gear !== 1) return false;
        if (this.vehicleSpeed > 1) return false;
        
        this.launchActive = true;
        this.launchTimer = 0;
        return true;
    }

    updateLaunchControl(deltaTime, vehicleSpeed) {
        if (!this.launchActive) return;
        
        this.launchTimer += deltaTime;
        
        // Hold RPM at launch RPM
        this.rpm = this.options.launchRPM;
        
        // Build boost
        this.targetBoost = this.options.launchBoostTarget;
        
        // Release after timeout or speed threshold
        if (this.launchTimer > 2.0 || vehicleSpeed > 5) {
            this.launchActive = false;
        }
    }

    // Anti-lag activation
    setAntiLag(enabled) {
        this.antiLagActive = enabled && this.options.antiLagEnabled;
    }

    // Get state for telemetry
    getState() {
        return {
            rpm: this.rpm,
            gear: this.gear,
            maxRPM: this.options.maxRPM,
            redlineRPM: this.options.redlineRPM,
            limiterRPM: this.options.limiterRPM,
            engineTorque: this.engineTorque,
            outputTorque: this.outputTorque,
            boost: this.boost,
            targetBoost: this.targetBoost,
            throttle: this.throttle,
            engineLoad: this.engineLoad,
            engineTemp: this.engineTemp,
            oilTemp: this.oilTemp,
            oilPressure: this.oilPressure,
            fuelPressure: this.fuelPressure,
            isShifting: this.isShifting,
            shiftProgress: this.isShifting ? this.shiftTimer / this.options.shiftTime : 0,
            launchActive: this.launchActive,
            antiLagActive: this.antiLagActive,
            flatShiftActive: this.flatShiftActive,
            engineHealth: this.engineHealth,
            wear: this.engineWear,
            power: this.engineTorque * this.rpm * Math.PI / 30000, // kW
            gearRatios: this.options.gearRatios,
            finalDrive: this.options.finalDrive,
            currentRatio: this.options.gearRatios[this.gear - 1] * this.options.finalDrive,
        };
    }

    reset() {
        this.rpm = this.options.idleRPM;
        this.throttle = 0;
        this.gear = 1;
        this.clutchPosition = 0;
        this.boost = 0;
        this.targetBoost = 0;
        this.engineTorque = 0;
        this.outputTorque = 0;
        this.isShifting = false;
        this.shiftTimer = 0;
        this.revMatchActive = false;
        this.antiLagActive = false;
        this.launchActive = false;
        this.flatShiftActive = false;
        this.engineTemp = 90;
        this.oilTemp = 95;
        this.oilPressure = 4.0;
        this.engineWear = 0;
        this.engineHealth = 1.0;
        this.rpmHistory = [];
        this.torqueHistory = [];
        this.boostHistory = [];
    }

    // Presets
    static getPresets() {
        return {
            // 2JZ-GTE (Supra MK4)
            '2jz_gte': {
                engineType: 'turbo_i6',
                displacement: 3.0,
                maxRPM: 7500,
                redlineRPM: 7200,
                turboEnabled: true,
                turboMaxBoost: 1.2,
                turboLag: 0.2,
                turboSpoolRPM: 2800,
                turboFullBoostRPM: 4200,
                gearRatios: [3.8, 2.35, 1.5, 1.15, 0.9, 0.75],
                finalDrive: 4.1,
                antiLagEnabled: true,
            },

            // RB26DETT (R34 GT-R)
            'rb26dett': {
                engineType: 'turbo_i6',
                displacement: 2.6,
                maxRPM: 8000,
                redlineRPM: 7600,
                turboEnabled: true,
                turboMaxBoost: 1.0,
                turboLag: 0.18,
                turboSpoolRPM: 3000,
                turboFullBoostRPM: 4500,
                gearRatios: [3.6, 2.3, 1.55, 1.15, 0.92, 0.75],
                finalDrive: 4.11,
                antiLagEnabled: true,
            },

            // 1JZ-GTE (Chaser/Mark II)
            '1jz_gte': {
                engineType: 'turbo_i6',
                displacement: 2.5,
                maxRPM: 8000,
                redlineRPM: 7500,
                turboEnabled: true,
                turboMaxBoost: 1.3,
                turboLag: 0.15,
                turboSpoolRPM: 2500,
                turboFullBoostRPM: 4000,
                gearRatios: [3.5, 2.2, 1.5, 1.15, 0.9, 0.7],
                finalDrive: 4.3,
            },

            // 13B-REW (FD RX-7)
            '13b_rew': {
                engineType: 'rotary',
                displacement: 1.3,
                maxRPM: 9000,
                redlineRPM: 8500,
                limiterRPM: 9000,
                idleRPM: 1000,
                turboEnabled: true,
                turboMaxBoost: 0.85,
                turboLag: 0.1,
                turboSpoolRPM: 3500,
                turboFullBoostRPM: 5000,
                gearRatios: [3.4, 2.1, 1.45, 1.1, 0.85, 0.7],
                finalDrive: 4.44,
                antiLagEnabled: false,
            },

            // SR20DET (S13/S14/S15 Silvia)
            'sr20det': {
                engineType: 'turbo_i4',
                displacement: 2.0,
                maxRPM: 8000,
                redlineRPM: 7500,
                turboEnabled: true,
                turboMaxBoost: 1.1,
                turboLag: 0.12,
                turboSpoolRPM: 2800,
                turboFullBoostRPM: 4200,
                gearRatios: [3.3, 2.0, 1.4, 1.05, 0.82, 0.68],
                finalDrive: 4.08,
            },

            // S54 (E46 M3)
            's54': {
                engineType: 'na_i6',
                displacement: 3.2,
                maxRPM: 8000,
                redlineRPM: 7800,
                idleRPM: 850,
                turboEnabled: false,
                gearRatios: [4.2, 2.5, 1.65, 1.2, 0.95, 0.8],
                finalDrive: 3.64,
            },

            // LS3 (V8 swap)
            'ls3': {
                engineType: 'na_v8',
                displacement: 6.2,
                maxRPM: 6600,
                redlineRPM: 6300,
                idleRPM: 600,
                turboEnabled: false,
                gearRatios: [3.0, 1.9, 1.35, 1.0, 0.78, 0.65],
                finalDrive: 3.42,
            },

            // FA20 (GR86/BRZ)
            'fa20': {
                engineType: 'na_i6', // Actually boxer but similar character
                displacement: 2.0,
                maxRPM: 7500,
                redlineRPM: 7200,
                idleRPM: 700,
                turboEnabled: false,
                gearRatios: [3.6, 2.2, 1.5, 1.15, 0.9, 0.7],
                finalDrive: 4.1,
            },

            // 4G63 (Evo)
            '4g63': {
                engineType: 'turbo_i4',
                displacement: 2.0,
                maxRPM: 7500,
                redlineRPM: 7200,
                turboEnabled: true,
                turboMaxBoost: 1.4,
                turboLag: 0.18,
                turboSpoolRPM: 3000,
                turboFullBoostRPM: 4500,
                gearRatios: [3.0, 1.9, 1.35, 1.0, 0.8, 0.68],
                finalDrive: 4.53,
                antiLagEnabled: true,
            },
        };
    }
}

// Factory
export function createEngineTransmission(presetName, customOptions = {}) {
    const presets = EngineTransmission.getPresets();
    const preset = presets[presetName] || presets['2jz_gte'];
    const options = { ...preset, ...customOptions };
    return new EngineTransmission(options);
}