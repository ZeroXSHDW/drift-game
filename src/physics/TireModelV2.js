// TireModelV2 - Thermomechanical Tire Model with Contact Patch Physics
// Features: Temperature-dependent grip, compound degradation, flat-spotting, graining/blistering, contact patch pressure distribution

export class TireModelV2 {
    constructor(config = {}) {
        this.config = {
            // Compound properties
            compound: config.compound || 'drift',
            
            // Tire dimensions
            radius: config.radius || 0.35,
            width: config.width || 0.27,
            rimRadius: config.rimRadius || 0.23,
            pressure: config.pressure || 2.1, // bar
            
            // Thermal properties
            ambientTemp: config.ambientTemp || 20,
            initialTemp: config.initialTemp || 80,
            optimalTempMin: config.optimalTempMin || 80,
            optimalTempMax: config.optimalTempMax || 110,
            overheatTemp: config.overheatTemp || 125,
            
            // Wear properties
            initialTreadDepth: config.initialTreadDepth || 8.0, // mm
            wearRate: config.wearRate || 1.0,
            
            // Deformation
            sidewallStiffness: config.sidewallStiffness || 180000, // N/m
            treadStiffness: config.treadStiffness || 350000,
            
            // Flat-spotting
            flatSpotThreshold: config.flatSpotThreshold || 0.85, // slip ratio
            flatSpotSeverity: config.flatSpotSeverity || 0.0,
            
            // Graining/Blistering
            grainingThreshold: config.grainingThreshold || 0.4, // slip angle
            blisteringThreshold: config.blisteringThreshold || 130, // temp
        };
        
        // State
        this.state = {
            // Thermal
            surfaceTemp: this.config.initialTemp,
            coreTemp: this.config.initialTemp,
            carcassTemp: this.config.initialTemp,
            
            // Wear
            treadDepth: this.config.initialTreadDepth,
            wearDistribution: [1.0, 1.0, 1.0, 1.0], // Inner, center, outer, shoulder
            
            // Deformation
            contactPatchLength: 0,
            contactPatchWidth: 0,
            contactPressure: [], // Pressure distribution across contact patch
            sidewallBulge: 0,
            deflection: 0,
            
            // Flat-spotting
            flatSpotAngle: 0,
            flatSpotDepth: 0,
            hasFlatSpot: false,
            
            // Graining/Blistering
            grainingLevel: 0,
            blisteringLevel: 0,
            
            // Slip
            slipRatio: 0,
            slipAngle: 0,
            combinedSlip: 0,
            
            // Forces
            Fx: 0, // Longitudinal
            Fy: 0, // Lateral
            Fz: 0, // Vertical
            Mz: 0, // Aligning moment
            
            // Grip multipliers
            gripMult: 1.0,
            longitudinalGripMult: 1.0,
            lateralGripMult: 1.0,
            wetGripMult: 1.0, // Wet weather grip multiplier (1.0 = dry)
        };
        
        // Compound definitions
        this.compounds = {
            soft: {
                name: 'Soft',
                baseGrip: 1.25,
                wearRate: 2.5,
                heatGen: 1.3,
                coolingRate: 1.2,
                optimalMin: 80,
                optimalMax: 110,
                overheatTemp: 125,
                overheatGripMult: 0.55,
                stiffness: 0.95,
                grainingResistance: 0.7,
                blisteringResistance: 0.6,
                flatSpotResistance: 0.65,
            },
            medium: {
                name: 'Medium',
                baseGrip: 1.0,
                wearRate: 1.0,
                heatGen: 1.0,
                coolingRate: 1.0,
                optimalMin: 85,
                optimalMax: 115,
                overheatTemp: 130,
                overheatGripMult: 0.7,
                stiffness: 1.0,
                grainingResistance: 0.85,
                blisteringResistance: 0.85,
                flatSpotResistance: 0.8,
            },
            hard: {
                name: 'Hard',
                baseGrip: 0.88,
                wearRate: 0.6,
                heatGen: 0.8,
                coolingRate: 0.8,
                optimalMin: 90,
                optimalMax: 120,
                overheatTemp: 135,
                overheatGripMult: 0.8,
                stiffness: 1.1,
                grainingResistance: 1.1,
                blisteringResistance: 1.1,
                flatSpotResistance: 1.0,
            },
            drift: {
                name: 'Drift Spec',
                baseGrip: 1.05,           // Higher base grip for confidence
                wearRate: 1.4,            // Slightly less wear for longer sessions
                heatGen: 1.05,            // Less heat generation for stability
                coolingRate: 1.25,        // Better cooling for sustained drifting
                optimalMin: 85,           // Wider optimal range (easier to get in window)
                optimalMax: 125,          // Higher max for high-speed tracks
                overheatTemp: 140,        // Higher overheat threshold
                overheatGripMult: 0.9,    // Gentler overheat cliff
                stiffness: 0.95,          // Slightly softer for more progressive breakaway
                grainingResistance: 1.4,  // Very resistant to graining
                blisteringResistance: 1.3,
                flatSpotResistance: 1.5,  // Very resistant to flat-spotting
                driftGripRetention: 0.95, // Excellent grip retention at high slip angles
            },
            semislick: {
                name: 'Semi-Slick',
                baseGrip: 1.15,
                wearRate: 1.8,
                heatGen: 1.2,
                coolingRate: 1.1,
                optimalMin: 85,
                optimalMax: 115,
                overheatTemp: 125,
                overheatGripMult: 0.6,
                stiffness: 1.05,
                grainingResistance: 0.75,
                blisteringResistance: 0.7,
                flatSpotResistance: 0.7,
            },
        };
        
        this.compoundData = this.compounds[this.config.compound] || this.compounds.drift;
        
        // Contact patch discretization (for pressure distribution)
        this.patchResolution = 8; // 8x8 grid
        this.contactPatchGrid = [];
        this.initContactPatchGrid();
        
        // History for smoothing
        this.tempHistory = [];
        this.forceHistory = [];
        this.maxHistory = 5;
    }
    
    initContactPatchGrid() {
        this.contactPatchGrid = [];
        for (let i = 0; i < this.patchResolution; i++) {
            this.contactPatchGrid[i] = [];
            for (let j = 0; j < this.patchResolution; j++) {
                this.contactPatchGrid[i][j] = {
                    pressure: 0,
                    shearX: 0,
                    shearY: 0,
                    temp: this.config.ambientTemp,
                    slipX: 0,
                    slipY: 0,
                    wear: 0,
                };
            }
        }
    }
    
    // Main update - called each physics step
    update(deltaTime, inputs, vehicleState) {
        const { slipRatio, slipAngle, Fz, speed, steerAngle, throttle, brake, handbrake } = inputs;
        
        // Update state
        this.state.slipRatio = slipRatio;
        this.state.slipAngle = slipAngle;
        this.state.Fz = Fz;
        this.state.combinedSlip = Math.sqrt(slipRatio * slipRatio + slipAngle * slipAngle);
        
        // 1. Calculate contact patch geometry
        this.calculateContactPatch(Fz, speed);
        
        // 2. Calculate pressure distribution
        this.calculatePressureDistribution(Fz, slipRatio, slipAngle, speed);
        
        // 3. Update thermal model
        this.updateThermal(deltaTime, slipRatio, slipAngle, Fz, speed);
        
        // 4. Calculate grip multipliers from temperature
        this.updateGripFromTemperature();
        
        // 5. Calculate forces using Pacejka with contact patch integration
        this.calculateForces(slipRatio, slipAngle, Fz);
        
        // 6. Update wear
        this.updateWear(deltaTime, slipRatio, slipAngle, Fz);
        
        // 7. Update flat-spotting
        this.updateFlatSpot(deltaTime, slipRatio, Fz);
        
        // 8. Update graining/blistering
        this.updateGrainingBlistering(deltaTime, slipAngle, speed);
        
        // 9. Calculate sidewall deformation
        this.calculateSidewallDeformation(Fz, slipAngle, speed);
        
        // 10. Update history for smoothing
        this.updateHistory();
        
        return this.getOutputs();
    }
    
    // Contact patch geometry calculation
    calculateContactPatch(Fz, speed) {
        const compound = this.compoundData;
        const pressure = this.config.pressure * 100000; // Pa
        
        // Basic contact patch area from pressure and load
        const area = Fz / pressure;
        
        // Elliptical contact patch approximation
        // Length grows with load, width constrained by tire width
        const maxWidth = this.config.width * 0.95;
        let length = Math.sqrt(area / Math.PI * 4); // Rough approximation
        let width = Math.min(maxWidth, area / length);
        
        // Speed effect - centrifugal force reduces contact patch at high speed
        const speedFactor = Math.max(0.7, 1.0 - speed * 0.0005);
        length *= speedFactor;
        width *= speedFactor;
        
        // Camber effect - reduces effective width
        // (would need camber input)
        
        // Flat spot effect
        if (this.state.hasFlatSpot) {
            length *= (1.0 + this.state.flatSpotDepth * 0.3);
        }
        
        this.state.contactPatchLength = length;
        this.state.contactPatchWidth = width;
    }

    // Pressure distribution across contact patch
    calculatePressureDistribution(Fz, slipRatio, slipAngle, speed) {
        const length = this.state.contactPatchLength;
        const width = this.state.contactPatchWidth;
        const res = this.patchResolution;
        
        // Elliptical pressure distribution (base) - using semi-axes a=length/2, b=width/2
        // p(x,y) = p0 * sqrt(1 - (x/a)^2 - (y/b)^2)
        // Total load Fz = integral(p dA) = p0 * pi * a * b * 2/3
        // So p0 = (3 * Fz) / (2 * pi * a * b) = (3 * Fz) / (2 * pi * (length/2) * (width/2))
        const p0 = (3.0 * Fz) / (2.0 * Math.PI * (length/2) * (width/2));
        
        let totalPressure = 0;
        
        for (let i = 0; i < res; i++) {
            for (let j = 0; j < res; j++) {
                // Normalized coordinates (-1 to 1)
                const xi = (i / (res - 1)) * 2.0 - 1.0; // Longitudinal
                const yj = (j / (res - 1)) * 2.0 - 1.0; // Lateral
                
                const ellipseTerm = 1.0 - xi*xi - yj*yj;
                
                if (ellipseTerm > 0) {
                    let pressure = p0 * Math.sqrt(ellipseTerm);
                    
                    // Slip effects on pressure distribution
                    // Braking/accel shifts pressure forward/backward
                    if (slipRatio !== 0) {
                        const shift = slipRatio * 0.3;
                        pressure *= 1.0 + shift * xi;
                    }
                    
                    // Lateral slip shifts pressure laterally
                    if (slipAngle !== 0) {
                        const shift = Math.sign(slipAngle) * Math.min(0.4, Math.abs(slipAngle) * 0.5);
                        pressure *= 1.0 + shift * yj;
                    }
                    
                    // Flat spot - pressure concentration
                    if (this.state.hasFlatSpot) {
                        const flatSpotPos = this.state.flatSpotAngle / (2 * Math.PI);
                        const dist = Math.abs(xi - flatSpotPos * 2);
                        if (dist < 0.3) {
                            pressure *= 1.0 + this.state.flatSpotDepth * (1.0 - dist / 0.3);
                        }
                    }
                    
                    // Graining reduces effective pressure
                    pressure *= (1.0 - this.state.grainingLevel * 0.3);
                    
                    // Blistering creates local high-pressure spots
                    if (this.state.blisteringLevel > 0) {
                        pressure *= 1.0 + this.state.blisteringLevel * 0.2 * Math.random();
                    }
                    
                    this.contactPatchGrid[i][j].pressure = Math.max(0, pressure);
                    totalPressure += pressure;
                } else {
                    this.contactPatchGrid[i][j].pressure = 0;
                }
                
                // Store slip at each patch element
                this.contactPatchGrid[i][j].slipX = slipRatio;
                this.contactPatchGrid[i][j].slipY = slipAngle;
            }
        }
        
        // Normalize to match Fz
        const scale = Fz / Math.max(0.001, totalPressure);
        for (let i = 0; i < res; i++) {
            for (let j = 0; j < res; j++) {
                this.contactPatchGrid[i][j].pressure *= scale;
            }
        }
        
        this.state.contactPressure = this.contactPatchGrid;
    }
    
    // Thermal model - multi-node (surface, core, carcass)
    updateThermal(deltaTime, slipRatio, slipAngle, Fz, speed) {
        const compound = this.compoundData;
        
        // Heat generation from slip
        const slipPower = Math.abs(slipRatio) + Math.abs(slipAngle) * 0.5;
        const heatGen = slipPower * Fz * 0.001 * compound.heatGen * (1.0 + speed * 0.001);
        
        // Heat from hysteresis (rolling resistance)
        const hysteresisHeat = Fz * 0.015 * (1.0 + speed * 0.002) * compound.heatGen;
        
        // Brake heat transfer (simplified)
        const brakeHeat = 0; // Would come from brake system
        
        // Total heat input to surface
        const surfaceHeatIn = heatGen + hysteresisHeat + brakeHeat;
        
        // Conduction between layers
        const surfaceToCore = (this.state.surfaceTemp - this.state.coreTemp) * 0.5 * deltaTime;
        const coreToCarcass = (this.state.coreTemp - this.state.carcassTemp) * 0.3 * deltaTime;
        
        // Cooling to ambient (convection + radiation)
        const airSpeed = Math.max(speed, 5); // Minimum airflow
        const convectiveCooling = (this.state.surfaceTemp - this.config.ambientTemp) * 0.02 * airSpeed * 0.01 * compound.coolingRate;
        const radiativeCooling = (this.state.surfaceTemp - this.config.ambientTemp) * 0.0001 * deltaTime;
        
        // Update temperatures
        this.state.surfaceTemp += (surfaceHeatIn - surfaceToCore - convectiveCooling - radiativeCooling) * deltaTime;
        this.state.coreTemp += (surfaceToCore - coreToCarcass) * deltaTime;
        this.state.carcassTemp += coreToCarcass * deltaTime;
        
        // Clamp
        this.state.surfaceTemp = Math.max(this.config.ambientTemp, this.state.surfaceTemp);
        this.state.coreTemp = Math.max(this.config.ambientTemp, this.state.coreTemp);
        this.state.carcassTemp = Math.max(this.config.ambientTemp, this.state.carcassTemp);
        
        // Update contact patch temperatures
        for (let i = 0; i < this.patchResolution; i++) {
            for (let j = 0; j < this.patchResolution; j++) {
                const cell = this.contactPatchGrid[i][j];
                // Contact patch cools faster when not in contact
                if (cell.pressure > 0) {
                    cell.temp = this.state.surfaceTemp;
                } else {
                    cell.temp += (this.config.ambientTemp - cell.temp) * 0.1 * deltaTime;
                }
            }
        }
    }
    
    // Grip multipliers from temperature
    updateGripFromTemperature() {
        const compound = this.compoundData;
        const temp = this.state.surfaceTemp;
        const isDrift = this.config.compound === 'drift';
        
        let gripMult;
        
        if (temp < compound.optimalMin) {
            // Cold - reduced grip, increases as warms up
            // Drift tires: more forgiving cold grip (0.55 base vs 0.4)
            const coldFactor = (temp - this.config.ambientTemp) / (compound.optimalMin - this.config.ambientTemp);
            const baseColdGrip = isDrift ? 0.55 : 0.4;
            const coldRange = isDrift ? 0.45 : 0.6;
            gripMult = baseColdGrip + coldRange * Math.max(0, Math.min(1, coldFactor));
        } else if (temp <= compound.optimalMax) {
            // Optimal range
            gripMult = 1.0;
        } else if (temp < compound.overheatTemp) {
            // Overheating - gentler drop for drift tires
            const overheatFactor = (temp - compound.optimalMax) / (compound.overheatTemp - compound.optimalMax);
            const overheatSteepness = isDrift ? 0.7 : 1.0; // Drift tires lose grip more gradually
            gripMult = 1.0 - (1.0 - compound.overheatGripMult) * Math.pow(overheatFactor, overheatSteepness);
        } else {
            // Severe overheating - drift tires retain more grip
            const severeMult = isDrift ? 0.95 : 0.8;
            gripMult = compound.overheatGripMult * severeMult;
        }
        
        // Tread depth effect
        const treadFactor = Math.max(0.3, this.state.treadDepth / this.config.initialTreadDepth);
        gripMult *= treadFactor;
        
        // Flat spot effect
        if (this.state.hasFlatSpot) {
            gripMult *= (1.0 - this.state.flatSpotDepth * 0.4);
        }
        
        // Graining effect
        gripMult *= (1.0 - this.state.grainingLevel * 0.35);
        
        // Blistering effect
        gripMult *= (1.0 - this.state.blisteringLevel * 0.25);
        
        // Apply compound base grip
        gripMult *= compound.baseGrip;
        
        // Wet weather grip multiplier (set externally from WetWeatherPhysics)
        gripMult *= this.state.wetGripMult || 1.0;
        
        // Stiffness affects slip angle response
        const stiffnessMult = compound.stiffness;
        
        this.state.gripMult = gripMult;
        this.state.longitudinalGripMult = gripMult;
        this.state.lateralGripMult = gripMult * stiffnessMult;
    }
    
    // Pacejka-based force calculation with contact patch integration
    calculateForces(slipRatio, slipAngle, Fz) {
        const compound = this.compoundData;
        const res = this.patchResolution;
        
        let totalFx = 0;
        let totalFy = 0;
        let totalMz = 0;
        
        // Pacejka coefficients (simplified for integration)
        const Bx = 10.0 * compound.baseGrip;
        const Cx = 1.6;
        const Dx = Fz * 1.2 * this.state.gripMult;
        const Ex = 0.4;
        
        const By = 12.0 * compound.baseGrip * compound.stiffness;
        const Cy = 1.3;
        const Dy = Fz * 1.1 * this.state.lateralGripMult;
        const Ey = 0.5;
        
        // Temperature effect on Pacejka coefficients
        const temp = this.state.surfaceTemp;
        const tempEffect = Math.max(0.5, 1.0 + (temp - this.config.optimalTempMin) * 0.002);
        
        // Pressure effect on stiffness
        const pressureEffect = Math.max(0.7, 1.0 + (this.config.pressure - 2.2) * 0.15);
        
        // Integrate across contact patch
        for (let i = 0; i < res; i++) {
            for (let j = 0; j < res; j++) {
                const cell = this.contactPatchGrid[i][j];
                if (cell.pressure <= 0) continue;
                
                const cellFz = cell.pressure / res / res;
                const kappa = cell.slipX;
                const alpha = cell.slipY;
                
                // Combined slip reduction
                const sigma = Math.sqrt(kappa*kappa + alpha*alpha);
                if (sigma < 1e-6) continue;
                
                // Drift compound special handling - MUCH better grip retention at high slip angles
                const isDrift = this.config.compound === 'drift';
                const driftRetention = isDrift ? compound.driftGripRetention : 0.35;
                
                // Gx: Longitudinal grip retention under lateral slip
                // Drift tires keep MORE longitudinal grip when sideways (for throttle steering)
                // Smooth transition - no sudden drop-off
                const Gx = Math.max(isDrift ? 0.75 : 0.4, 1 - Math.abs(alpha) * (isDrift ? 0.2 : 0.5));
                
                // Gy: Lateral grip retention under longitudinal slip  
                // Drift tires keep lateral grip even under power (controllable slides)
                // More progressive: less abrupt breakaway
                const Gy = Math.max(driftRetention, 1 - Math.abs(kappa) * (isDrift ? 0.15 : 0.55));
                
                // Smooth combined slip reduction - prevents sudden grip loss
                const combinedSlipReduction = 1.0 / (1.0 + sigma * (isDrift ? 0.3 : 0.8));
                // Apply to both axes for smooth combined slip behavior
                const GxCombined = Gx * combinedSlipReduction;
                const GyCombined = Gy * combinedSlipReduction;
                
                // Temperature and pressure effects
                const tempMult = tempEffect * pressureEffect;
                
                // Longitudinal force with temperature/pressure effects
                const BxEff = Bx * GxCombined * tempMult;
                const DxEff = Dx * GxCombined * tempMult;
                const arkX = BxEff * (kappa + 0);
                const FxCell = DxEff * Math.sin(Cx * Math.atan(arkX - Ex * (arkX - Math.atan(arkX))));
                
                // Lateral force with temperature/pressure effects
                const ByEff = By * GyCombined * tempMult;
                const DyEff = Dy * GyCombined * tempMult;
                const arkY = ByEff * (alpha + 0);
                const FyCell = DyEff * Math.sin(Cy * Math.atan(arkY - Ey * (arkY - Math.atan(arkY))));
                
                // Aligning moment (simplified) - pneumatic trail effect
                const pneumaticTrail = this.state.contactPatchLength * 0.5 * (1.0 - Math.abs(kappa) * 0.3) * (1.0 - Math.abs(alpha) * 0.2);
                const MzCell = FyCell * pneumaticTrail * (1.0 - 2.0 * j / (res - 1)) * 0.5;
                
                totalFx += FxCell;
                totalFy += FyCell;
                totalMz += MzCell;
                
                // Store for visualization
                cell.shearX = FxCell;
                cell.shearY = FyCell;
            }
        }
        
        // Flat spot vibration force
        if (this.state.hasFlatSpot) {
            const vibrationFreq = 50; // Hz
            const vibrationAmp = this.state.flatSpotDepth * 500;
            totalFx += Math.sin(Date.now() * 0.001 * vibrationFreq) * vibrationAmp;
        }
        
        this.state.Fx = totalFx;
        this.state.Fy = totalFy;
        this.state.Mz = totalMz;
    }
    
    // Wear model
    updateWear(deltaTime, slipRatio, slipAngle, Fz, camber = 0, toe = 0) {
        const compound = this.compoundData;
        const slipMag = Math.sqrt(slipRatio * slipRatio + slipAngle * slipAngle);
        
        // Base wear rate
        const baseWear = slipMag * Fz * 0.000001 * compound.wearRate * deltaTime;
        
        // Temperature accelerated wear - exponential increase above optimal
        const tempRatio = this.state.surfaceTemp / compound.optimalMax;
        const tempFactor = tempRatio < 1.0 ? 1.0 : Math.pow(tempRatio, 2.5);
        
        // Pressure distribution wear
        for (let i = 0; i < this.patchResolution; i++) {
            for (let j = 0; j < this.patchResolution; j++) {
                const cell = this.contactPatchGrid[i][j];
                if (cell.pressure > 0) {
                    const cellSlip = Math.sqrt(cell.slipX * cell.slipX + cell.slipY * cell.slipY);
                    // Wear proportional to slip * pressure * temperature factor
                    cell.wear += cellSlip * cell.pressure * 0.0000001 * compound.wearRate * tempFactor * deltaTime;
                }
            }
        }
        
        // Average wear across contact patch
        let totalWear = 0;
        let count = 0;
        for (let i = 0; i < this.patchResolution; i++) {
            for (let j = 0; j < this.patchResolution; j++) {
                totalWear += this.contactPatchGrid[i][j].wear;
                count++;
            }
        }
        
        this.state.treadDepth = Math.max(0, this.config.initialTreadDepth - totalWear / count * 1000);
        
        // Wear distribution (inner, center, outer, shoulder) - affected by camber
        const camberAbs = Math.abs(camber);
        const innerWear = 1.0 + camberAbs * 0.3 * (camber < 0 ? 1 : 0);
        const outerWear = 1.0 + camberAbs * 0.3 * (camber > 0 ? 1 : 0);
        const centerWear = 1.0 + toe * 0.2;
        const shoulderWear = 1.0 + slipAngle * 0.1;
        
        this.state.wearDistribution = [
            (this.state.treadDepth / this.config.initialTreadDepth) * innerWear,
            (this.state.treadDepth / this.config.initialTreadDepth) * centerWear,
            (this.state.treadDepth / this.config.initialTreadDepth) * outerWear,
            (this.state.treadDepth / this.config.initialTreadDepth) * shoulderWear,
        ];
        
        // Pressure monitoring
        this.state.currentPressure = this.config.pressure * (1.0 + (this.state.carcassTemp - this.config.ambientTemp) * 0.001);
        
        // Tread depth affects aquaplaning resistance
        this.state.aquaplaningResistance = THREE.MathUtils.clamp(this.state.treadDepth / this.config.initialTreadDepth, 0.1, 1.0);
    }
    
    // Flat-spotting from lockups
    updateFlatSpot(deltaTime, slipRatio, Fz, speed) {
        const absSlip = Math.abs(slipRatio);
        
        if (absSlip > this.config.flatSpotThreshold && Fz > 1000) {
            // Lockup detected - create flat spot
            const severity = (absSlip - this.config.flatSpotThreshold) * 2.0;
            const wearRate = severity * Fz * 0.00001 * deltaTime;
            
            this.state.flatSpotDepth = Math.min(1.0, this.state.flatSpotDepth + wearRate);
            this.state.flatSpotAngle = (this.state.flatSpotAngle + Math.random() * 0.1) % (2 * Math.PI);
            this.state.hasFlatSpot = this.state.flatSpotDepth > 0.05;
            
            // Vibration frequency from flat spot
            this.state.flatSpotFrequency = speed / (this.config.radius * 2 * Math.PI) * 60; // RPM
        }
        
        // Flat spots gradually "round out" with driving (heat helps)
        if (this.state.hasFlatSpot && absSlip < 0.2 && Fz > 500) {
            const healRate = 0.001 + (this.state.surfaceTemp - this.config.ambientTemp) * 0.00001;
            this.state.flatSpotDepth = Math.max(0, this.state.flatSpotDepth - healRate * deltaTime);
            if (this.state.flatSpotDepth < 0.05) {
                this.state.hasFlatSpot = false;
                this.state.flatSpotFrequency = 0;
            }
        }
        
        // Temperature affects flat spot formation
        if (this.state.surfaceTemp > this.compoundData.overheatTemp) {
            // Overheated tires more prone to flat spots
            this.config.flatSpotThreshold = 0.75;
        } else {
            this.config.flatSpotThreshold = 0.85;
        }
    }
    
    // Graining (surface tearing from sliding) and blistering (overheating)
    updateGrainingBlistering(deltaTime, slipAngle, speed, Fz) {
        const compound = this.compoundData;
        
        // Graining - from excessive slip angle at low temps
        const absSlipAngle = Math.abs(slipAngle);
        if (absSlipAngle > this.config.grainingThreshold && this.state.surfaceTemp < compound.optimalMin + 15) {
            const grainingRate = (absSlipAngle - this.config.grainingThreshold) * 0.15 * deltaTime;
            // Higher load = more graining
            const loadFactor = Math.min(2.0, Fz / 3000);
            this.state.grainingLevel = Math.min(1.0, this.state.grainingLevel + grainingRate * loadFactor / compound.grainingResistance);
        } else {
            // Graining heals slowly at optimal temp
            if (this.state.surfaceTemp > compound.optimalMin && this.state.surfaceTemp < compound.optimalMax) {
                this.state.grainingLevel = Math.max(0, this.state.grainingLevel - 0.015 * deltaTime);
            }
        }
        
        // Blistering - from overheating
        if (this.state.surfaceTemp > this.config.blisteringThreshold) {
            const blisterRate = (this.state.surfaceTemp - this.config.blisteringThreshold) * 0.008 * deltaTime;
            // Higher pressure = more blistering risk
            const pressureFactor = this.config.pressure / 2.2;
            this.state.blisteringLevel = Math.min(1.0, this.state.blisteringLevel + blisterRate * pressureFactor / compound.blisteringResistance);
        } else {
            // Blisters heal very slowly (permanent-ish damage)
            this.state.blisteringLevel = Math.max(0, this.state.blisteringLevel - 0.0005 * deltaTime);
        }
        
        // Pick-up (rubber pickup from track) - adds grip but wears faster
        if (this.state.grainingLevel > 0.5) {
            this.state.pickupLevel = Math.min(1.0, (this.state.pickupLevel || 0) + 0.01 * deltaTime);
        } else {
            this.state.pickupLevel = Math.max(0, (this.state.pickupLevel || 0) - 0.005 * deltaTime);
        }
    }
    
    // Sidewall deformation calculation
    calculateSidewallDeformation(Fz, slipAngle, speed, camber = 0) {
        // Vertical deflection from load
        const verticalDeflection = Fz / (this.config.sidewallStiffness + this.config.treadStiffness);
        
        // Lateral deflection from cornering
        const lateralForce = Math.abs(this.state.Fy);
        const lateralDeflection = lateralForce / this.config.sidewallStiffness;
        
        // Camber effect on sidewall
        const camberDeflection = Math.abs(camber) * 0.02;
        
        // Speed effect (centrifugal)
        const speedDeflection = Math.max(0, (speed - 150) * 0.00001);
        
        // Combined
        this.state.deflection = verticalDeflection + lateralDeflection * 0.3 + camberDeflection + speedDeflection;
        
        // Sidewall bulge (visible at contact patch edges)
        this.state.sidewallBulge = verticalDeflection * 0.5 + lateralDeflection * 0.8;
        
        // Inner vs outer sidewall (camber effect)
        this.state.innerSidewallBulge = this.state.sidewallBulge * (1.0 + Math.max(0, -camber) * 0.5);
        this.state.outerSidewallBulge = this.state.sidewallBulge * (1.0 + Math.max(0, camber) * 0.5);
        
        // Limit
        this.state.sidewallBulge = Math.min(this.state.sidewallBulge, this.config.radius * 0.15);
        this.state.innerSidewallBulge = Math.min(this.state.innerSidewallBulge, this.config.radius * 0.15);
        this.state.outerSidewallBulge = Math.min(this.state.outerSidewallBulge, this.config.radius * 0.15);
    }
    
    updateHistory() {
        this.tempHistory.push(this.state.surfaceTemp);
        this.forceHistory.push({ Fx: this.state.Fx, Fy: this.state.Fy });
        
        if (this.tempHistory.length > this.maxHistory) {
            this.tempHistory.shift();
            this.forceHistory.shift();
        }
    }
    
    getOutputs() {
        // Smoothed outputs
        let smoothFx = this.state.Fx;
        let smoothFy = this.state.Fy;
        let smoothTemp = this.state.surfaceTemp;
        
        if (this.forceHistory.length > 1) {
            smoothFx = this.forceHistory.reduce((a, b) => a + b.Fx, 0) / this.forceHistory.length;
            smoothFy = this.forceHistory.reduce((a, b) => a + b.Fy, 0) / this.forceHistory.length;
        }
        if (this.tempHistory.length > 1) {
            smoothTemp = this.tempHistory.reduce((a, b) => a + b, 0) / this.tempHistory.length;
        }
        
        return {
            // Forces
            Fx: smoothFx,
            Fy: smoothFy,
            Fz: this.state.Fz,
            Mz: this.state.Mz,
            
            // Slip
            slipRatio: this.state.slipRatio,
            slipAngle: this.state.slipAngle,
            combinedSlip: this.state.combinedSlip,
            
            // Thermal
            surfaceTemp: smoothTemp,
            coreTemp: this.state.coreTemp,
            carcassTemp: this.state.carcassTemp,
            
            // Grip
            gripMult: this.state.gripMult,
            longitudinalGripMult: this.state.longitudinalGripMult,
            lateralGripMult: this.state.lateralGripMult,
            
            // Contact patch
            contactPatchLength: this.state.contactPatchLength,
            contactPatchWidth: this.state.contactPatchWidth,
            contactPressure: this.state.contactPressure,
            
            // Deformation
            deflection: this.state.deflection,
            sidewallBulge: this.state.sidewallBulge,
            
            // Wear
            treadDepth: this.state.treadDepth,
            wearDistribution: this.state.wearDistribution,
            
            // Damage
            hasFlatSpot: this.state.hasFlatSpot,
            flatSpotDepth: this.state.flatSpotDepth,
            flatSpotAngle: this.state.flatSpotAngle,
            grainingLevel: this.state.grainingLevel,
            blisteringLevel: this.state.blisteringLevel,
            
            // Compound
            compound: this.config.compound,
            compoundName: this.compoundData.name,
        };
    }
    
    // Set wet weather grip multiplier (0.0 - 1.0)
    setWetGripMult(mult) {
        this.state.wetGripMult = THREE.MathUtils.clamp(mult, 0.05, 1.0);
    }

    // Reset tire (for new session)
    reset() {
        this.state.surfaceTemp = this.config.initialTemp;
        this.state.coreTemp = this.config.initialTemp;
        this.state.carcassTemp = this.config.initialTemp;
        this.state.treadDepth = this.config.initialTreadDepth;
        this.state.flatSpotDepth = 0;
        this.state.hasFlatSpot = false;
        this.state.grainingLevel = 0;
        this.state.blisteringLevel = 0;
        this.state.wearDistribution = [1.0, 1.0, 1.0, 1.0];
        this.tempHistory = [];
        this.forceHistory = [];
        this.initContactPatchGrid();
    }
    
    // Set compound (for pit stops)
    setCompound(compound) {
        if (this.compounds[compound]) {
            this.config.compound = compound;
            this.compoundData = this.compounds[compound];
            this.reset();
        }
    }
    
    // Set pressure
    setPressure(pressure) {
        this.config.pressure = pressure;
    }
    
    // Get telemetry data
    getTelemetry() {
        return {
            temps: {
                surface: this.state.surfaceTemp,
                core: this.state.coreTemp,
                carcass: this.state.carcassTemp,
            },
            pressures: {
                pressure: this.config.pressure,
            },
            wear: {
                treadDepth: this.state.treadDepth,
                distribution: this.state.wearDistribution,
            },
            damage: {
                flatSpot: this.state.hasFlatSpot ? this.state.flatSpotDepth : 0,
                graining: this.state.grainingLevel,
                blistering: this.state.blisteringLevel,
            },
            contactPatch: {
                length: this.state.contactPatchLength,
                width: this.state.contactPatchWidth,
                pressure: this.state.contactPressure,
            },
            deformation: {
                deflection: this.state.deflection,
                sidewallBulge: this.state.sidewallBulge,
            },
            grip: {
                total: this.state.gripMult,
                longitudinal: this.state.longitudinalGripMult,
                lateral: this.state.lateralGripMult,
            },
        };
    }
}

// Factory for creating tire models per wheel
export function createTireSet(config) {
    return {
        fl: new TireModelV2({ ...config, position: 'fl' }),
        fr: new TireModelV2({ ...config, position: 'fr' }),
        rl: new TireModelV2({ ...config, position: 'rl' }),
        rr: new TireModelV2({ ...config, position: 'rr' }),
    };
}

export function updateTireSet(tireSet, deltaTime, inputs, vehicleState) {
    const outputs = {};
    for (const [key, tire] of Object.entries(tireSet)) {
        outputs[key] = tire.update(deltaTime, inputs[key], vehicleState);
    }
    return outputs;
}