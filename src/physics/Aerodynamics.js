// Aerodynamics System - Realistic aero modeling for drift cars
// Features: Downforce, drag, aero balance, DRS, active aero, undertray, diffuser, wing efficiency

export class Aerodynamics {
    constructor(options = {}) {
        this.options = {
            // Vehicle properties
            frontalArea: 2.2,            // m²
            dragCoefficient: 0.32,       // Cd
            liftCoefficient: 0.15,       // Cl (positive = lift, negative = downforce)
            
            // Front splitter
            hasFrontSplitter: true,
            splitterArea: 0.4,           // m²
            splitterEfficiency: 0.8,     // 0-1
            splitterSpan: 1.6,           // m
            splitterChord: 0.25,         // m
            splitterHeight: 0.05,        // m ground clearance
            
            // Rear wing
            hasRearWing: true,
            wingArea: 0.6,               // m²
            wingAspectRatio: 6.0,        // span²/area
            wingEfficiency: 0.85,        // 0-1 (accounts for endplate loss)
            wingAngle: 12,               // degrees (0 = flat, >0 = downforce)
            wingMaxAngle: 25,            // degrees
            wingMinAngle: -5,            // degrees
            wingSpan: 1.4,               // m
            wingChord: 0.4,              // m
            wingHeight: 0.8,             // m above ground
            
            // Diffuser
            hasDiffuser: true,
            diffuserArea: 0.5,           // m²
            diffuserEfficiency: 0.75,
            diffuserAngle: 10,           // degrees
            diffuserLength: 0.8,         // m
            diffuserHeight: 0.1,         // m exit height
            
            // Undertray
            hasUndertray: true,
            undertrayArea: 1.2,          // m²
            undertrayEfficiency: 0.7,
            undertrayRake: 0.02,         // m front-to-rear height difference
            
            // Side skirts
            hasSideSkirts: true,
            skirtHeight: 0.04,           // m ground clearance
            skirtLength: 2.5,            // m
            
            // Canards/dive planes
            hasCanards: false,
            canardArea: 0.08,            // m² each
            canardCount: 2,
            canardAngle: 25,             // degrees
            
            // Active aero
            activeAeroEnabled: false,
            drsEnabled: false,
            drsDragReduction: 0.4,       // 40% drag reduction
            drsDownforceReduction: 0.6,  // 60% downforce loss
            activeResponseRate: 10,      // deg/s wing angle change
            
            // Aero balance (front/rear distribution)
            staticBalance: 0.48,         // 0-1, front percentage
            dynamicBalanceShift: 0.05,   // max shift from static
            
            // Tire aero interaction
            tireDragCoefficient: 0.08,   // additional Cd from exposed tires
            tireLiftCoefficient: 0.02,   // additional Cl from tires
            
            // Environmental
            airDensity: 1.225,           // kg/m³ at sea level, 15°C
            
            ...options,
        };

        // State
        this.speed = 0;                  // m/s
        this.yawAngle = 0;               // rad - sideslip
        this.rideHeightFront = 0.09;     // m
        this.rideHeightRear = 0.11;      // m
        this.steeringAngle = 0;          // rad
        this.throttle = 0;
        this.brake = 0;
        this.drsActive = false;
        this.currentWingAngle = this.options.wingAngle;
        this.targetWingAngle = this.options.wingAngle;
        
        // Calculated forces
        this.dragForce = 0;              // N
        this.downforceFront = 0;         // N
        this.downforceRear = 0;          // N
        this.totalDownforce = 0;         // N
        this.aeroBalance = 0;            // 0-1 front %
        
        // Aero map (for setup tuning)
        this.aeroMap = this.generateAeroMap();
    }

    // Generate aero map for different ride heights and speeds
    generateAeroMap() {
        const map = [];
        for (let speed = 0; speed <= 100; speed += 5) { // m/s
            for (let rhf = 0.05; rhf <= 0.15; rhf += 0.01) {
                for (let rhr = 0.07; rhr <= 0.17; rhr += 0.01) {
                    const forces = this.calculateForcesAt(speed, 0, rhf, rhr, 0, 0, false);
                    map.push({
                        speed, rhf, rhr,
                        drag: forces.drag,
                        dfFront: forces.dfFront,
                        dfRear: forces.dfRear,
                        balance: forces.balance,
                    });
                }
            }
        }
        return map;
    }

    // Main update
    update(deltaTime, vehicleState) {
        this.speed = vehicleState.speed || 0;
        this.yawAngle = vehicleState.yawAngle || 0;
        this.rideHeightFront = vehicleState.rideHeightFront || this.rideHeightFront;
        this.rideHeightRear = vehicleState.rideHeightRear || this.rideHeightRear;
        this.steeringAngle = vehicleState.steeringAngle || 0;
        this.throttle = vehicleState.throttle || 0;
        this.brake = vehicleState.brake || 0;
        
        // Update active aero
        this.updateActiveAero(deltaTime, vehicleState);
        
        // Calculate forces
        const forces = this.calculateForces();
        
        this.dragForce = forces.drag;
        this.downforceFront = forces.dfFront;
        this.downforceRear = forces.dfRear;
        this.totalDownforce = forces.total;
        this.aeroBalance = forces.balance;
        
        return {
            drag: this.dragForce,
            downforceFront: this.downforceFront,
            downforceRear: this.downforceRear,
            totalDownforce: this.totalDownforce,
            balance: this.aeroBalance,
            wingAngle: this.currentWingAngle,
            drsActive: this.drsActive,
            liftCoefficient: this.getLiftCoefficient(),
            dragCoefficient: this.getDragCoefficient(),
        };
    }

    updateActiveAero(deltaTime, vehicleState) {
        if (!this.options.activeAeroEnabled) return;
        
        // DRS logic
        if (this.options.drsEnabled) {
            const speedKmh = this.speed * 3.6;
            const throttleThreshold = 0.9;
            const brakeThreshold = 0.1;
            
            // DRS activates on straights (low steering, high throttle, no brake)
            const straightCondition = Math.abs(this.steeringAngle) < 0.1 && 
                                     this.throttle > throttleThreshold && 
                                     this.brake < brakeThreshold &&
                                     speedKmh > 120;
            
            this.drsActive = straightCondition;
            
            if (this.drsActive) {
                this.targetWingAngle = this.options.wingMinAngle; // Flat for low drag
            } else {
                this.targetWingAngle = this.options.wingAngle; // Normal downforce
            }
        }
        
        // Active wing angle adjustment for cornering
        if (this.options.activeAeroEnabled && !this.drsActive) {
            // Increase rear downforce under braking for stability
            if (this.brake > 0.3) {
                this.targetWingAngle = Math.min(
                    this.options.wingAngle + 5,
                    this.options.wingMaxAngle
                );
            } else if (Math.abs(this.yawAngle) > 0.2) { // Drifting
                // Slightly reduce rear downforce for rotation
                this.targetWingAngle = Math.max(
                    this.options.wingAngle - 3,
                    this.options.wingMinAngle
                );
            } else {
                this.targetWingAngle = this.options.wingAngle;
            }
        }
        
        // Rate-limited wing movement
        const angleDiff = this.targetWingAngle - this.currentWingAngle;
        const maxChange = this.options.activeResponseRate * deltaTime;
        
        if (Math.abs(angleDiff) <= maxChange) {
            this.currentWingAngle = this.targetWingAngle;
        } else {
            this.currentWingAngle += Math.sign(angleDiff) * maxChange;
        }
    }

    calculateForces() {
        return this.calculateForcesAt(
            this.speed,
            this.yawAngle,
            this.rideHeightFront,
            this.rideHeightRear,
            this.currentWingAngle,
            this.steeringAngle,
            this.drsActive
        );
    }

    calculateForcesAt(speed, yawAngle, rhFront, rhRear, wingAngle, steeringAngle, drsActive) {
        const opts = this.options;
        const q = 0.5 * opts.airDensity * speed * speed; // Dynamic pressure
        
        if (speed < 1) {
            return { drag: 0, dfFront: 0, dfRear: 0, total: 0, balance: opts.staticBalance };
        }
        
        // === BASE BODY ===
        const baseDrag = q * opts.frontalArea * opts.dragCoefficient;
        const baseLift = q * opts.frontalArea * opts.liftCoefficient; // Positive = lift
        const baseDownforce = -baseLift; // Convert to downforce (negative lift)
        
        // Yaw sensitivity - body generates side force and yaw moment
        const yawFactor = 1 + Math.abs(yawAngle) * 0.5;
        
        // === FRONT SPLITTER ===
        let splitterDownforce = 0;
        let splitterDrag = 0;
        if (opts.hasFrontSplitter) {
            // Ground effect - downforce increases as ride height decreases
            const heightRatio = opts.splitterHeight / Math.max(0.02, rhFront);
            const groundEffect = Math.min(heightRatio * heightRatio, 4.0); // Quadratic, capped
            
            const splitterCl = 1.2 * opts.splitterEfficiency * groundEffect;
            splitterDownforce = q * opts.splitterArea * splitterCl;
            
            // Splitter drag
            const splitterCd = 0.15 * opts.splitterEfficiency * groundEffect;
            splitterDrag = q * opts.splitterArea * splitterCd;
        }
        
        // === REAR WING ===
        let wingDownforce = 0;
        let wingDrag = 0;
        if (opts.hasRearWing) {
            // Wing lift curve slope (per radian)
            const clAlpha = 2 * Math.PI * opts.wingEfficiency * (opts.wingAspectRatio / (opts.wingAspectRatio + 2));
            
            // Angle of attack
            const aoa = (wingAngle + yawAngle * 180 / Math.PI * 0.3) * Math.PI / 180;
            
            // DRS effect
            let drsMult = 1.0;
            if (drsActive) {
                drsMult = 1 - opts.drsDownforceReduction;
            }
            
            const wingCl = clAlpha * aoa * drsMult;
            wingDownforce = q * opts.wingArea * wingCl * drsMult;
            
            // Induced drag
            const inducedDrag = (wingCl * wingCl) / (Math.PI * opts.wingAspectRatio * opts.wingEfficiency);
            const profileDrag = 0.02; // Profile drag coefficient
            const wingCd = (inducedDrag + profileDrag) * drsMult * (1 - (drsActive ? opts.drsDragReduction : 0));
            wingDrag = q * opts.wingArea * wingCd;
        }
        
        // === DIFFUSER ===
        let diffuserDownforce = 0;
        let diffuserDrag = 0;
        if (opts.hasDiffuser) {
            // Diffuser expansion ratio
            const expansionRatio = (opts.diffuserHeight + rhRear) / Math.max(0.03, rhRear);
            const diffuserCl = 0.8 * opts.diffuserEfficiency * Math.min(expansionRatio, 3.0);
            
            // Yaw sensitivity - diffuser loses effectiveness at high yaw
            const yawLoss = 1 - Math.min(Math.abs(yawAngle) * 2, 0.5);
            
            diffuserDownforce = q * opts.diffuserArea * diffuserCl * yawLoss;
            
            // Diffuser adds some drag
            diffuserDrag = q * opts.diffuserArea * 0.05 * opts.diffuserEfficiency;
        }
        
        // === UNDERTRAY ===
        let undertrayDownforce = 0;
        let undertrayDrag = 0;
        if (opts.hasUndertray) {
            // Venturi effect - average ride height
            const avgHeight = (rhFront + rhRear) * 0.5;
            const rakeEffect = 1 + (rhRear - rhFront) * 10; // Positive rake helps
            
            const undertrayCl = 0.6 * opts.undertrayEfficiency * (0.1 / Math.max(0.03, avgHeight)) * rakeEffect;
            undertrayDownforce = q * opts.undertrayArea * undertrayCl;
            
            undertrayDrag = q * opts.undertrayArea * 0.02;
        }
        
        // === SIDE SKIRTS ===
        let skirtDownforce = 0;
        if (opts.hasSideSkirts) {
            // Seals the undertray/diffuser - improves their efficiency
            const sealFactor = Math.min(opts.skirtHeight / Math.max(0.02, (rhFront + rhRear) * 0.5), 1.0);
            skirtDownforce = (splitterDownforce + diffuserDownforce + undertrayDownforce) * sealFactor * 0.15;
        }
        
        // === CANARDS ===
        let canardDownforce = 0;
        let canardDrag = 0;
        if (opts.hasCanards) {
            const canardCl = 2 * Math.PI * (opts.canardAngle * Math.PI / 180) * 0.8;
            canardDownforce = q * opts.canardArea * opts.canardCount * canardCl;
            canardDrag = q * opts.canardArea * opts.canardCount * 0.15;
        }
        
        // === TIRE AERO ===
        const tireDrag = q * 4 * 0.3 * opts.tireDragCoefficient; // 4 tires, ~0.3m² each
        const tireLift = q * 4 * 0.3 * opts.tireLiftCoefficient;
        
        // === STEERING DRAG ===
        const steeringDrag = q * opts.frontalArea * Math.abs(steeringAngle) * 0.1;
        
        // === TOTALS ===
        const totalDrag = baseDrag + splitterDrag + wingDrag + diffuserDrag + 
                         undertrayDrag + canardDrag + tireDrag + steeringDrag;
        
        const totalDownforceFront = baseDownforce * opts.staticBalance + 
                                   splitterDownforce + 
                                   canardDownforce + 
                                   skirtDownforce * 0.5;
        
        const totalDownforceRear = baseDownforce * (1 - opts.staticBalance) + 
                                  wingDownforce + 
                                  diffuserDownforce + 
                                  undertrayDownforce * 0.6 + 
                                  skirtDownforce * 0.5;
        
        const totalDownforce = totalDownforceFront + totalDownforceRear - tireLift;
        const balance = totalDownforce > 0 ? totalDownforceFront / totalDownforce : opts.staticBalance;
        
        return {
            drag: totalDrag,
            dfFront: Math.max(0, totalDownforceFront),
            dfRear: Math.max(0, totalDownforceRear),
            total: Math.max(0, totalDownforce),
            balance: THREE.MathUtils.clamp(balance, 0.3, 0.7),
        };
    }

    getLiftCoefficient() {
        if (this.speed < 1) return 0;
        const q = 0.5 * this.options.airDensity * this.speed * this.speed;
        return -this.totalDownforce / (q * this.options.frontalArea);
    }

    getDragCoefficient() {
        if (this.speed < 1) return this.options.dragCoefficient;
        const q = 0.5 * this.options.airDensity * this.speed * this.speed;
        return this.dragForce / (q * this.options.frontalArea);
    }

    // Get aero efficiency (L/D ratio)
    getEfficiency() {
        if (this.dragForce < 1) return 0;
        return this.totalDownforce / this.dragForce;
    }

    // Set ride heights (from suspension)
    setRideHeights(front, rear) {
        this.rideHeightFront = front;
        this.rideHeightRear = rear;
    }

    // Set wing angle (from setup)
    setWingAngle(angle) {
        this.options.wingAngle = THREE.MathUtils.clamp(angle, this.options.wingMinAngle, this.options.wingMaxAngle);
        this.targetWingAngle = this.options.wingAngle;
    }

    // Enable/disable DRS
    setDrsEnabled(enabled) {
        this.options.drsEnabled = enabled;
    }

    // Get state for telemetry/setup
    getState() {
        return {
            speed: this.speed * 3.6, // km/h
            drag: this.dragForce,
            downforceFront: this.downforceFront,
            downforceRear: this.downforceRear,
            totalDownforce: this.totalDownforce,
            balance: this.aeroBalance,
            liftCoefficient: this.getLiftCoefficient(),
            dragCoefficient: this.getDragCoefficient(),
            efficiency: this.getEfficiency(),
            wingAngle: this.currentWingAngle,
            targetWingAngle: this.targetWingAngle,
            drsActive: this.drsActive,
            rideHeightFront: this.rideHeightFront,
            rideHeightRear: this.rideHeightRear,
            yawAngle: this.yawAngle,
        };
    }

    // Setup presets
    static getPresets() {
        return {
            // Street car (minimal aero)
            street: {
                dragCoefficient: 0.32,
                liftCoefficient: 0.15,
                hasFrontSplitter: false,
                hasRearWing: false,
                hasDiffuser: false,
                hasUndertray: false,
                hasSideSkirts: false,
            },

            // Track day car
            trackday: {
                dragCoefficient: 0.34,
                liftCoefficient: -0.1,
                hasFrontSplitter: true,
                splitterEfficiency: 0.7,
                hasRearWing: true,
                wingArea: 0.5,
                wingAngle: 8,
                wingEfficiency: 0.8,
                hasDiffuser: true,
                diffuserEfficiency: 0.6,
                hasUndertray: true,
                undertrayEfficiency: 0.6,
                hasSideSkirts: true,
            },

            // Drift car (balanced for sideways aero)
            drift: {
                dragCoefficient: 0.38,
                liftCoefficient: -0.3,
                hasFrontSplitter: true,
                splitterEfficiency: 0.85,
                splitterHeight: 0.04,
                hasRearWing: true,
                wingArea: 0.7,
                wingAngle: 15,
                wingEfficiency: 0.9,
                hasDiffuser: true,
                diffuserEfficiency: 0.8,
                diffuserAngle: 12,
                hasUndertray: true,
                undertrayEfficiency: 0.75,
                hasSideSkirts: true,
                skirtHeight: 0.03,
                hasCanards: true,
                canardAngle: 20,
            },

            // Time attack (max downforce)
            timeattack: {
                dragCoefficient: 0.45,
                liftCoefficient: -0.8,
                hasFrontSplitter: true,
                splitterEfficiency: 0.95,
                splitterHeight: 0.03,
                hasRearWing: true,
                wingArea: 0.9,
                wingAngle: 22,
                wingEfficiency: 0.95,
                hasDiffuser: true,
                diffuserEfficiency: 0.9,
                diffuserAngle: 14,
                hasUndertray: true,
                undertrayEfficiency: 0.85,
                undertrayRake: 0.03,
                hasSideSkirts: true,
                skirtHeight: 0.02,
                hasCanards: true,
                canardCount: 4,
                canardAngle: 25,
                activeAeroEnabled: true,
            },

            // Drift missile (minimal aero, max weight reduction)
            drift_missile: {
                dragCoefficient: 0.35,
                liftCoefficient: 0.05,
                hasFrontSplitter: false,
                hasRearWing: false,
                hasDiffuser: false,
                hasUndertray: false,
                hasSideSkirts: false,
            },
        };
    }
}

// Factory
export function createAerodynamics(presetName, customOptions = {}) {
    const presets = Aerodynamics.getPresets();
    const preset = presets[presetName] || presets.drift;
    const options = { ...preset, ...customOptions };
    return new Aerodynamics(options);
}