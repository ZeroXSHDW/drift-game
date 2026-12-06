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
            pEx1: coefficients.pEx1 || 0.3,
            pEx2: coefficients.pEx2 || 0.1,
            pKx1: coefficients.pKx1 || 21,
            pKx2: coefficients.pKx2 || 13,
            pKx3: coefficients.pKx3 || -0.5,
            pHx1: coefficients.pHx1 || 0.0,
            pHx2: coefficients.pHx2 || 0.0,
            pVx1: coefficients.pVx1 || 0.0,
            pVx2: coefficients.pVx2 || 0.0,
            
            // Lateral
            pCy1: coefficients.pCy1 || 1.3,
            pDy1: coefficients.pDy1 || 1.1,
            pDy2: coefficients.pDy2 || -0.1,
            pEy1: coefficients.pEy1 || 0.3,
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
            pKy3: coefficients.pKy3 || -0.3,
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
            soft: { grip: 1.15, wearRate: 1.5, tempOptimal: 85 },
            medium: { grip: 1.0, wearRate: 1.0, tempOptimal: 90 },
            hard: { grip: 0.88, wearRate: 0.6, tempOptimal: 95 }
        };
    }
    
    calculateForces(slipRatio, slipAngle, camberAngle, normalLoad, wheelSpeed, isDriven) {
        const mod = this.compoundModifiers[this.compound];
        const tempFactor = 1 - this.coeff.tFz1 * Math.abs(this.temperature - mod.tempOptimal) - 
                          this.coeff.tFz2 * Math.pow(this.temperature - mod.tempOptimal, 2);
        
        const Fz = normalLoad * tempFactor * mod.grip;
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
        
        // Wear calculation
        this.updateWear(Math.abs(slipRatio), Math.abs(slipAngle), Fz, wheelSpeed);
        
        // Temperature update
        this.updateTemperature(slipRatio, slipAngle, Fz, wheelSpeed);
        
        return {
            Fx: Fx,
            Fy: Fy,
            Mz: Mz0,
            temperature: this.temperature,
            wear: this.wear,
            gripLevel: mod.grip * tempFactor * (1 - this.wear * 0.6)
        };
    }
    
    calculateLongitudinal(kappa, Fz, dfz, isDriven) {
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
        const E = Ex;
        const Bk = Bx * kappax;
        const ark = Math.atan(Bk);
        
        let Fx = Dx * Math.sin(Cx * ark) + Svx;
        
        // Limit at high slip
        if (kappa > 0.5) Fx *= Math.max(0, 1 - (kappa - 0.5) * 2);
        
        return Fx;
    }
    
    calculateLateral(alpha, gamma, Fz, dfz) {
        const c = this.coeff;
        const mod = this.compoundModifiers[this.compound];
        
        // Shape factor
        const Cy = c.pCy1;
        
        // Peak factor with camber
        const Dy = (c.pDy1 + c.pDy2 * dfz) * Fz * mod.grip * (1 + c.pKy4 * gamma + c.pKy5 * gamma * gamma);
        
        // Curvature factor with camber
        const Ky = c.pKy1 + c.pKy2 * dfz + c.pKy3 * gamma;
        const By = Ky / (Cy * Dy + 1e-6);
        
        // Offsets
        const Shy = c.pHy1 + c.pHy2 * dfz + c.pKy6 * gamma + c.pKy7 * gamma * gamma;
        const Svy = Fz * (c.pVy1 + c.pVy2 * dfz);
        const alphay = alpha + Shy;
        
        // Ex factor
        const Ey = c.pEy1 + c.pEy2 * dfz;
        
        // Magic formula
        const ark = By * alphay;
        let Fy = Dy * Math.sin(Cy * Math.atan(ark - Ey * (ark - Math.atan(ark)))) + Svy;
        
        // Camber thrust
        const camberThrust = Fz * 0.1 * Math.sin(gamma * 3);
        
        return Fy + camberThrust;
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
        let Mz = Dz * Math.sin(Cz * Math.atan(ark - Ez * (ark - Math.atan(ark)))) + Svz;
        
        return Mz;
    }
    
    combineSlip(kappa, alpha, Fx0, Fy0, Fz, dfz) {
        const c = this.coeff;
        
        // Slip magnitude
        const slipMag = Math.sqrt(kappa * kappa + alpha * alpha);
        if (slipMag < 1e-6) return { Fx: Fx0, Fy: Fy0 };
        
        // Weighting factors
        const rho_x = kappa / slipMag;
        const rho_y = alpha / slipMag;
        
        // Combined factors
        const Bx = c.rBx1 * Math.cos(Math.atan(c.rBx2 * kappa));
        const By = c.rBy1 * Math.cos(Math.atan(c.rBy2 * alpha));
        
        const Ex = c.rEx1;
        const Ey = c.rEy1;
        
        // Reduction factors
        const Fx_denom = Math.max(Math.abs(Fx0), 1e-6);
        const Fy_denom = Math.max(Math.abs(Fy0), 1e-6);
        
        const Gx = Math.cos(c.rCx1 * Math.atan(Bx * Fx_denom * (1 - Ex) + Ex * Math.atan(Bx * Fx_denom)));
        const Gy = Math.cos(c.rCy1 * Math.atan(By * Fy_denom * (1 - Ey) + Ey * Math.atan(By * Fy_denom)));
        
        return {
            Fx: Fx0 * Gx * rho_x,
            Fy: Fy0 * Gy * rho_y
        };
    }
    
    updateWear(slipRatio, slipAngle, Fz, wheelSpeed) {
        const mod = this.compoundModifiers[this.compound];
        const slipEnergy = (slipRatio * slipRatio + slipAngle * slipAngle) * Fz * wheelSpeed;
        const wearRate = mod.wearRate * 1e-8 * slipEnergy;
        this.wear = Math.min(1, this.wear + wearRate);
    }
    
    updateTemperature(slipRatio, slipAngle, Fz, wheelSpeed) {
        const mod = this.compoundModifiers[this.compound];
        const heatGeneration = (slipRatio * slipRatio + slipAngle * slipAngle) * Fz * wheelSpeed * 0.001;
        const cooling = (this.temperature - 20) * 0.01;
        this.temperature += heatGeneration - cooling;
        this.temperature = THREE.MathUtils.clamp(this.temperature, 20, 150);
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
            antiRollBarRate: specs.frontARBRate || 25000,
            motionRatio: specs.frontMotionRatio || 0.9,
            camberGain: specs.frontCamberGain || -0.5, // deg per mm
            toeGain: specs.frontToeGain || 0.02,
            casterAngle: specs.casterAngle || 7.5, // degrees
            kingpinInclination: specs.kpi || 12,
            scrubRadius: specs.scrubRadius || 0.03,
            maxTravel: specs.frontMaxTravel || 0.1,
            bumpStopRate: specs.frontBumpStopRate || 500000,
            bumpStopPreload: specs.frontBumpStopPreload || 0.02
        };
        
        // Rear suspension
        this.rear = {
            type: 'multilink',
            springRate: specs.rearSpringRate || 50000,
            damperRate: specs.rearDamperRate || 4000,
            damperRateRebound: specs.rearDamperRateRebound || 6000,
            antiRollBarRate: specs.rearARBRate || 20000,
            motionRatio: specs.rearMotionRatio || 0.85,
            camberGain: specs.rearCamberGain || -0.3,
            toeGain: specs.rearToeGain || 0.015,
            maxTravel: specs.rearMaxTravel || 0.1,
            bumpStopRate: specs.rearBumpStopRate || 500000,
            bumpStopPreload: specs.rearBumpStopPreload || 0.02
        };
        
        // State
        this.frontTravel = [0, 0]; // FL, FR
        this.rearTravel = [0, 0];  // RL, RR
        this.frontVelocity = [0, 0];
        this.rearVelocity = [0, 0];
        this.rideHeight = [0.15, 0.15, 0.15, 0.15]; // FL, FR, RL, RR
        this.staticRideHeight = 0.15;
    }
    
    update(delta, vehicle) {
        const { position, velocity, quaternion, angularVelocity } = vehicle;
        const mass = vehicle.mass;
        const g = 9.81;
        
        // Calculate load on each corner
        const loads = this.calculateCornerLoads(vehicle);
        
        // Update each corner
        for (let i = 0; i < 4; i++) {
            const isFront = i < 2;
            const isLeft = i % 2 === 0;
            const susp = isFront ? this.front : this.rear;
            const travel = isFront ? this.frontTravel : this.rearTravel;
            const vel = isFront ? this.frontVelocity : this.rearVelocity;
            
            // Spring force
            const springForce = loads[i] - susp.springRate * travel[i] * susp.motionRatio;
            
            // Damper force
            const damperRate = vel[i] > 0 ? susp.damperRate : susp.damperRateRebound;
            const damperForce = damperRate * vel[i] * susp.motionRatio;
            
            // Anti-roll bar
            const rollAngle = vehicle.euler.z;
            const arbForce = susp.antiRollBarRate * rollAngle * (isLeft ? -1 : 1);
            
            // Bump stop
            let bumpForce = 0;
            const maxTravel = susp.maxTravel;
            if (Math.abs(travel[i]) > maxTravel - susp.bumpStopPreload) {
                const penetration = Math.abs(travel[i]) - (maxTravel - susp.bumpStopPreload);
                bumpForce = susp.bumpStopRate * penetration * Math.sign(travel[i]);
            }
            
            // Total force
            const totalForce = springForce + damperForce + arbForce + bumpForce;
            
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
        
        // Static distribution
        const frontWeightDist = 0.52; // 52% front
        const staticFront = weight * frontWeightDist / 2;
        const staticRear = weight * (1 - frontWeightDist) / 2;
        
        // Longitudinal weight transfer
        const accelLong = vehicle.forces ? vehicle.forces.z / mass : 0;
        const longTransfer = mass * accelLong * this.cgHeight / this.wheelbase;
        
        // Lateral weight transfer
        const accelLat = vehicle.forces ? vehicle.forces.x / mass : 0;
        const frontLatTransfer = mass * accelLat * this.cgHeight * 0.55 / this.trackWidth;
        const rearLatTransfer = mass * accelLat * this.cgHeight * 0.45 / this.trackWidth;
        
        // Aerodynamic load
        const speed = vehicle.velocity.length();
        const aeroLoad = speed * speed * 0.5 * 1.225 * vehicle.downforceCoefficient * vehicle.frontalArea;
        const frontAero = vehicle.aeroFrontLoad !== undefined ? vehicle.aeroFrontLoad : aeroLoad * 0.5;
        const rearAero = vehicle.aeroRearLoad !== undefined ? vehicle.aeroRearLoad : aeroLoad * 0.5;
        
        return [
            staticFront - longTransfer / 2 - frontLatTransfer + frontAero / 2, // FL
            staticFront - longTransfer / 2 + frontLatTransfer + frontAero / 2, // FR
            staticRear + longTransfer / 2 - rearLatTransfer + rearAero / 2,    // RL
            staticRear + longTransfer / 2 + rearLatTransfer + rearAero / 2     // RR
        ];
    }
    
    updateGeometry(vehicle) {
        // Calculate dynamic camber from suspension travel
        for (let i = 0; i < 4; i++) {
            const isFront = i < 2;
            const susp = isFront ? this.front : this.rear;
            const travel = isFront ? this.frontTravel[i] : this.rearTravel[i - 2];
            
            // Camber change
            const camberChange = susp.camberGain * travel * 1000; // deg
            
            // Toe change
            const toeChange = susp.toeGain * travel * 1000; // deg
            
            // Store for tire model
            if (!vehicle.wheelGeometry) vehicle.wheelGeometry = {};
            vehicle.wheelGeometry[i] = {
                camber: camberChange * Math.PI / 180,
                toe: toeChange * Math.PI / 180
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
            responseRate: specs.responseRate || 100
        };
        
        this.lockState = 0;
        this.temperature = 80;
    }
    
    calculateLock(engineTorque, wheelSpeedDiff, throttle, brake) {
        switch (this.type) {
            case 'lsd': return this.clutchLSD(engineTorque, wheelSpeedDiff, throttle, brake);
            case 'viscous': return this.viscousLSD(wheelSpeedDiff);
            case 'torsen': return this.torsenLSD(engineTorque, wheelSpeedDiff);
            case 'electronic': return this.electronicLSD(engineTorque, wheelSpeedDiff, throttle, brake);
            case 'open': return 0;
            case 'locked': return 1;
            default: return 0;
        }
    }
    
    clutchLSD(engineTorque, wheelSpeedDiff, throttle, brake) {
        const s = this.specs;
        
        // Ramp angles in radians
        const rampAccel = s.rampAngleAccel * Math.PI / 180;
        const rampDecel = s.rampAngleDecel * Math.PI / 180;
        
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
        this.temperature += Math.abs(diffTorque) * wheelSpeedDiff * 0.001 - (this.temperature - 80) * 0.01;
        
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
        const targetLock = throttle > 0.5 ? 0.8 : (brake > 0.5 ? 0.3 : 0.1);
        this.lockState += (targetLock - this.lockState) * 0.1;
        return this.lockState;
    }
}

// ============================================================================
// PHASE 2 PHYSICS: Advanced Improvements
// ============================================================================

/**
 * Enhanced Pacejka Tire Model with slip angle refinement
 * Implements lateral force generation based on slip angle (α)
 * and combined longitudinal/lateral slip effects
 */
export class EnhancedPacejkaTire {
    constructor() {
        // Phase 2 coefficients - slip angle sensitivity
        this.B = 10.0;  // Slip angle stiffness factor
        this.C = 1.4;     // Shape factor
        this.D = 1.0;     // Magnitude factor
        this.E = 0.1;     // Curvature factor
        
        // Combined slip parameters
        this.longitudinalFactor = 0.7;
        this.lateralFactor = 0.85;
    }
    
    /**
     * Calculate lateral force based on slip angle (in radians)
     * Fy = D * sin(C * arctan(B * α - E * (B * α - arctan(B * α))))
     */
    lateralForce(slipAngle, load, camber = 0) {
        const alpha = THREE.MathUtils.clamp(slipAngle, -Math.PI / 2, Math.PI / 2);
        
        // Camber thrust adjustment
        const camberEffect = camber * 150; // N per degree of camber
        
        // Pacejka magic formula for lateral force
        const fy = this.D * load * Math.sin(
            this.C * Math.atan(
                this.B * alpha - 
                this.E * (this.B * alpha - Math.atan(this.B * alpha))
            )
        );
        
        // Combined with camber effect
        return fy + camberEffect * load;
    }
    
    /**
     * Combined longitudinal and lateral slip force
     * Accounts for force coupling at high combined slip angles
     */
    combinedForce(slipLongitudinal, slipLateral, load) {
        // Calculate individual forces
        const fx = this.longitudinalForce(slipLongitudinal, load);
        const fy = this.lateralForce(slipLateral, load);
        
        // Combined effect - forces reduce each other at high slip
        const coupling = Math.sqrt(fx * fx + fy * fy);
        const reductionFactor = Math.cos(Math.atan2(fy, fx) * 0.15);
        
        return {
            fx: fx * reductionFactor,
            fy: fy * reductionFactor,
            total: coupling * reductionFactor
        };
    }
    
    longitudinalForce(slipRatio, load) {
        // Simplified longitudinal force model
        return this.D * load * Math.tanh(this.B * slipRatio);
    }
}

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
        
        // Pressure drop from temperature (ideal gas law approximation)
        const pressureChange = -(this.temperature - 30) * 0.002;
        this.pressure = Math.max(1.8, 2.2 + pressureChange);
        
        // Wear accumulation
        this.wear = Math.min(1.0, this.wear + Math.abs(slipRatio) * deltaTime * 0.0001);
    }
    
    /**
     * Returns tire grip modifier (1.0 = nominal, < 1.0 = degraded)
     */
    getGripModifier() {
        const tempEffect = 1.0 - Math.max(0, (this.temperature - 80)) * 0.005;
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
        this.damperRate = 1500;  // Ns/m
        this.travel = 0;
        this.velocity = 0;
        this rideHeight = 0.15; // m
        
        // Suspension geometry
        this.length = 1.2;      // Control arm length (m)
        this.rkane = 0.08;      // Roll center height (m)
        this.caster = 0.1;       // Caster angle (m)
    }
    
    update(roadInput, deltaTime) {
        // Spring force
        const springForce = -this.springRate * this.travel;
        
        // Damper force
        const damperForce = -this.damperRate * this.velocity;
        
        // Total suspension force
        const totalForce = springForce + damperForce;
        
        // Update travel and velocity
        this.velocity += totalForce / 50 * deltaTime; // 50 kg unsprung mass
        this.travel += this.velocity * deltaTime;
        
        // Clamp travel
        this.travel = THREE.MathUtils.clamp(this.travel, -0.1, 0.15);
    }
    
    getCamber() {
        // Simple camber gain from suspension travel
        return -this.travel * 1.2 * Math.PI / 180; // radians
    }
    
    getRideHeight() {
        return this.rideHeight + this.travel;
    }
}

/**
 * Aerodynamic Model with downforce and drag
 */
export class AeroModel {
    constructor() {
        this.liftCoeff = 0.3;    // Downforce coefficient
        this.dragCoeff = 0.35;   // Drag coefficient
        this.area = 2.2;         // Frontal area (m²)
    }
    
    update(velocity, angleOfAttack = 0) {
        const v = velocity.length();
        const vSq = v * v;
        
        // Downforce (negative lift)
        this.downforce = -(this.liftCoeff * this.area * vSq) / (2 * 1.225);
        
        // Drag
        this.drag = -(this.dragCoeff * this.area * vSq) / (2 * 1.225) * (velocity.clone().normalize());
        
        // Total aerodynamic force
        return this.downforce + this.drag;
    }
}

/**
 * Phase 2 Differential with torque biasing and lock-up control
 */
export class AdvancedDifferential {
    constructor() {
        this.type = 'Torsen'; // 'Locker', 'Torsen', 'Viscous', 'Electronic'
        this.bias = 2.0;      // Torque bias ratio
        this.maxTorque = 0;
        this.state = 0;       // 0-1 lock state
    }
    
    update(engineTorque, wheelSlippage, throttle) {
        switch(this.type) {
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
        const bias = THREE.MathUtils.clamp(
            this.bias + Math.abs(wheelSlippage) * 5,
            this.bias,
            4.0
        );
        
        const torquePerWheel = engineTorque / 2 * (1 + (wheelSlippage > 0 ? 1 : -1) * (bias - 1));
        return torquePerWheel;
    }
    
    electronicControl(engineTorque, wheelSlippage, throttle) {
        // Adaptive locking based on throttle input
        const targetLock = THREE.MathUtils.clamp(throttle * 0.9 + 0.1, 0.1, 0.8);
        this.state += (targetLock - this.state) * 0.1;
        
        const bias = this.bias * (1 + this.state);
        const torquePerWheel = engineTorque / 2 * (1 + Math.sign(wheelSlippage) * (bias - 1));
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

// Export all Phase 2 physics
export const Phase2Physics = {
    EnhancedPacejkaTire,
    TirePressureThermalModel,
    AdvancedSuspension,
    AeroModel,
    AdvancedDifferential
};

// Export all
export const AdvancedPhysics = {
    PacejkaTireModel,
    SuspensionSystem,
    Differential
};