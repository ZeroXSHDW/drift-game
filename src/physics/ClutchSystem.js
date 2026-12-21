import * as THREE from 'three';
// Clutch System - Realistic clutch modeling for clutch-kick initiations and gear changes
// Features: Torque capacity, slip, wear, temperature, engagement dynamics, pedal feel

export class ClutchSystem {
    constructor(options = {}) {
        this.options = {
            // Physical properties
            maxTorqueCapacity: 800, // Nm - maximum torque before slip
            frictionCoefficient: 0.35, // clutch friction coefficient
            clutchArea: 0.015, // m² - effective friction area
            pressurePlateForce: 6000, // N - clamp force at full engagement
            sprungHubStiffness: 500, // Nm/rad - damper spring stiffness
            sprungHubDamping: 5, // Nm/(rad/s) - damper damping
            inertia: 0.15, // kg·m² - clutch disc + hub inertia

            // Wear
            wearRate: 1e-8, // wear per Nm·s of slip
            minThickness: 0.003, // m - minimum disc thickness
            initialThickness: 0.008, // m - new disc thickness

            // Temperature
            heatCapacity: 500, // J/K - thermal mass
            coolingRate: 0.5, // W/K - cooling to ambient
            ambientTemp: 20, // °C
            maxTemp: 300, // °C - damage threshold
            fadeStartTemp: 200, // °C - torque capacity reduction starts
            fadeEndTemp: 280, // °C - severe fade

            // Engagement
            engagementRate: 50, // rad/s - max engagement speed
            releaseRate: 80, // rad/s - max release speed
            bitePoint: 0.3, // pedal position where engagement starts (0-1)
            bitePointRange: 0.2, // range of engagement
            // Progressive engagement - how quickly clutch engages near bite point
            progressiveEngagement: true, // enable smooth bite point curve
            engagementSmoothness: 0.3, // how smooth the bite point transition is (0-1)

            // Pedal feel
            pedalRatio: 5.0, // mechanical leverage
            masterCylinderArea: 0.0001, // m²
            slaveCylinderArea: 0.0004, // m²
            hydraulicCompliance: 1e-9, // m³/Pa - hydraulic compliance

            // Drift-specific
            clutchKickAggression: 1.5, // multiplier for clutch kick torque spike
            clutchKickDuration: 0.15, // s - duration of clutch kick engagement

            ...options,
        };

        // State
        this.pedalPosition = 0; // 0 = released (engaged), 1 = pressed (disengaged)
        this.targetPedalPosition = 0;
        this.clutchSlip = 0; // rad/s - speed difference
        this.clutchTorque = 0; // Nm - transmitted torque
        this.engagementState = 1; // 0 = fully disengaged, 1 = fully engaged
        this.discThickness = this.options.initialThickness;
        this.temperature = this.options.ambientTemp;
        this.heatEnergy = 0; // J - accumulated heat

        // Sprung hub (torsional damper)
        this.hubTwist = 0; // rad - angular deflection
        this.hubTwistVel = 0; // rad/s

        // Clutch kick state
        this.clutchKickActive = false;
        this.clutchKickTimer = 0;
        this.clutchKickTargetEngagement = 1;

        // Hydraulic pressure
        this.hydraulicPressure = 0; // Pa
        this.targetPressure = 0;

        // Input shaft speed (from engine)
        this.inputSpeed = 0; // rad/s
        this.outputSpeed = 0; // rad/s (transmission input)

        // History
        this.slipHistory = [];
        this.torqueHistory = [];
    }

    // Update pedal position (0-1, 0=released/engaged, 1=pressed/disengaged)
    setPedalPosition(position, isClutchKick = false) {
        this.targetPedalPosition = THREE.MathUtils.clamp(position, 0, 1);

        if (isClutchKick && position > 0.5 && this.engagementState > 0.5) {
            this.activateClutchKick();
        }
    }

    // Activate clutch kick - rapid disengage/engage for drift initiation
    activateClutchKick() {
        if (this.clutchKickActive) {
            return;
        }

        this.clutchKickActive = true;
        this.clutchKickTimer = 0;
        this.clutchKickTargetEngagement = this.engagementState;
    }

    // Main update
    update(
        deltaTime,
        engineSpeed,
        transmissionInputSpeed,
        engineTorque,
        throttle,
        gear,
        isShifting
    ) {
        this.inputSpeed = engineSpeed;
        this.outputSpeed = transmissionInputSpeed;

        // Calculate speed difference (slip)
        this.clutchSlip = this.inputSpeed - this.outputSpeed;

        // Update hydraulic pressure based on pedal
        this.updateHydraulics(deltaTime);

        // Update engagement state
        this.updateEngagement(deltaTime, isShifting);

        // Calculate torque transmission
        this.calculateTorque(engineTorque, throttle);

        // Update sprung hub
        this.updateSprungHub(deltaTime, engineTorque);

        // Update temperature
        this.updateTemperature(deltaTime);

        // Update wear
        this.updateWear(deltaTime);

        // Update clutch kick
        this.updateClutchKick(deltaTime);

        // Store history
        this.slipHistory.push(this.clutchSlip);
        this.torqueHistory.push(this.clutchTorque);
        if (this.slipHistory.length > 20) {
            this.slipHistory.shift();
            this.torqueHistory.shift();
        }

        return {
            clutchTorque: this.clutchTorque,
            slip: this.clutchSlip,
            engagement: this.engagementState,
            temperature: this.temperature,
            wear: 1 - this.discThickness / this.options.initialThickness,
            pedalForce: this.getPedalForce(),
        };
    }

    updateHydraulics(deltaTime) {
        // Target pressure based on pedal position
        // Pedal at 0 (released) = full pressure (engaged)
        // Pedal at 1 (pressed) = zero pressure (disengaged)
        const pedalEffective = THREE.MathUtils.clamp(
            (this.targetPedalPosition - this.options.bitePoint) / this.options.bitePointRange,
            0,
            1
        );

        // Apply progressive engagement curve for smoother bite point
        // Non-linear curve: gradual take-up, then sharp engagement near full pedal
        if (this.options.progressiveEngagement) {
            // Cubic curve for smoother bite modulation
            const cubic = pedalEffective * pedalEffective * pedalEffective;
            const biteOffset = THREE.MathUtils.clamp(
                (this.targetPedalPosition - this.options.bitePoint) / this.options.bitePointRange * 0.3,
                -0.3,
                0.3
            );
            pedalEffective = cubic * 0.5 + (1 - 0.5) * (pedalEffective + biteOffset);
        }

        this.targetPressure =
            ((1 - pedalEffective) * this.options.pressurePlateForce) /
            this.options.slaveCylinderArea;

        // Rate-limited pressure change
        const maxPressureRate = 5e6; // Pa/s
        const pressureDiff = this.targetPressure - this.hydraulicPressure;
        const maxChange = maxPressureRate * deltaTime;

        if (Math.abs(pressureDiff) <= maxChange) {
            this.hydraulicPressure = this.targetPressure;
        } else {
            this.hydraulicPressure += Math.sign(pressureDiff) * maxChange;
        }
    }

    updateEngagement(deltaTime, isShifting) {
        // Target engagement from hydraulic pressure
        const maxPressure = this.options.pressurePlateForce / this.options.slaveCylinderArea;
        let targetEngagement = THREE.MathUtils.clamp(this.hydraulicPressure / maxPressure, 0, 1);

        // Clutch kick overrides
        if (this.clutchKickActive) {
            // Rapid disengage then engage
            if (this.clutchKickTimer < this.options.clutchKickDuration * 0.3) {
                // Disengage phase
                this.clutchKickTargetEngagement = 0;
            } else {
                // Re-engage phase with aggression
                this.clutchKickTargetEngagement = 1;
            }
            targetEngagement = this.clutchKickTargetEngagement;
        }

        // Rate-limited engagement change
        const maxRate = this.clutchKickActive
            ? this.options.engagementRate * this.options.clutchKickAggression
            : this.options.engagementRate;

        const engagementDiff = effectiveTargetEngagement - this.engagementState;
        const maxChange = maxRate * deltaTime;

        if (Math.abs(engagementDiff) <= maxChange) {
            this.engagementState = targetEngagement;
        } else {
            this.engagementState += Math.sign(engagementDiff) * maxChange;
        }

        this.engagementState = THREE.MathUtils.clamp(this.engagementState, 0, 1);
    }

    calculateTorque(engineTorque, throttle) {
        // Maximum transmissible torque based on engagement, friction, and temperature
        let maxTorque = this.options.maxTorqueCapacity * this.engagementState;

        // Temperature fade
        if (this.temperature > this.options.fadeStartTemp) {
            const fadeProgress = THREE.MathUtils.clamp(
                (this.temperature - this.options.fadeStartTemp) /
                    (this.options.fadeEndTemp - this.options.fadeStartTemp),
                0,
                1
            );
            maxTorque *= 1 - fadeProgress * 0.7; // Up to 70% reduction
        }

        // Wear reduces capacity
        const wearFactor = this.discThickness / this.options.initialThickness;
        maxTorque *= THREE.MathUtils.clamp(wearFactor, 0.3, 1.0);

        // Actual transmitted torque
        // If slipping, torque decreases with slip magnitude (not full max)
        // Slip threshold: 0.5 rad/s ≈ 5 RPM - gradual transition
        const slipThreshold = 0.5;
        const slipRatio = THREE.MathUtils.clamp(Math.abs(this.clutchSlip) / slipThreshold, 0, 1);

        if (Math.abs(this.clutchSlip) > 0.1) {
            // Slipping - torque reduces as slip increases
            // Using hyperbolic decay for smooth taper
            const slipTaper = 1.0 / (1.0 + slipRatio * slipRatio);
            this.clutchTorque = maxTorque * Math.sign(this.clutchSlip) * slipTaper;
        } else {
            // Locked or near-locked - transmit engine torque up to capacity
            this.clutchTorque = THREE.MathUtils.clamp(engineTorque, -maxTorque, maxTorque);
        }

        // Apply sprung hub twist effect
        this.clutchTorque += this.hubTwist * this.options.sprungHubStiffness;
    }

    updateSprungHub(deltaTime, engineTorque) {
        // Torsional damper between clutch hub and disc
        // Spring-damper system: J * θ'' + c * θ' + k * θ = T_engine - T_transmission

        const torqueDiff = engineTorque - this.clutchTorque;
        const acceleration =
            (torqueDiff -
                this.options.sprungHubDamping * this.hubTwistVel -
                this.options.sprungHubStiffness * this.hubTwist) /
            this.options.inertia;

        this.hubTwistVel += acceleration * deltaTime;
        this.hubTwist += this.hubTwistVel * deltaTime;

        // Limit twist
        const maxTwist = 0.5; // rad (~30 degrees)
        this.hubTwist = THREE.MathUtils.clamp(this.hubTwist, -maxTwist, maxTwist);
    }

    updateTemperature(deltaTime) {
        // Heat generated from slip power
        const slipPower = Math.abs(this.clutchTorque * this.clutchSlip); // Watts
        this.heatEnergy += slipPower * deltaTime;

        // Cooling to ambient
        const coolingPower =
            this.options.coolingRate * (this.temperature - this.options.ambientTemp);
        this.heatEnergy -= coolingPower * deltaTime;
        this.heatEnergy = Math.max(0, this.heatEnergy);

        // Temperature from heat energy
        this.temperature = this.options.ambientTemp + this.heatEnergy / this.options.heatCapacity;
        this.temperature = THREE.MathUtils.clamp(
            this.temperature,
            this.options.ambientTemp,
            this.options.maxTemp
        );
    }

    updateWear(deltaTime) {
        // Wear proportional to slip work (torque × slip × time)
        if (Math.abs(this.clutchSlip) > 0.5) {
            const slipWork = Math.abs(this.clutchTorque * this.clutchSlip) * deltaTime; // J
            const wear = slipWork * this.options.wearRate;
            this.discThickness -= wear;
            this.discThickness = Math.max(this.discThickness, this.options.minThickness);
        }
    }

    updateClutchKick(deltaTime) {
        if (!this.clutchKickActive) {
            return;
        }

        this.clutchKickTimer += deltaTime;

        if (this.clutchKickTimer >= this.options.clutchKickDuration) {
            this.clutchKickActive = false;
            this.clutchKickTimer = 0;
        }
    }

    // Get pedal force for FFB
    getPedalForce() {
        // Force = pressure × master cylinder area × pedal ratio
        return this.hydraulicPressure * this.options.masterCylinderArea * this.options.pedalRatio;
    }

    // Get bite point for UI
    getBitePoint() {
        return this.options.bitePoint;
    }

    // Check if clutch is slipping significantly
    isSlipping() {
        return Math.abs(this.clutchSlip) > 5.0; // ~50 RPM
    }

    // Check if clutch is fully engaged
    isEngaged() {
        return this.engagementState > 0.95 && Math.abs(this.clutchSlip) < 1.0;
    }

    // Check if clutch is fully disengaged
    isDisengaged() {
        return this.engagementState < 0.05;
    }

    // Get state for telemetry
    getState() {
        return {
            pedalPosition: this.targetPedalPosition,
            engagement: this.engagementState,
            slip: this.clutchSlip,
            torque: this.clutchTorque,
            temperature: this.temperature,
            wear: 1 - this.discThickness / this.options.initialThickness,
            discThickness: this.discThickness,
            pedalForce: this.getPedalForce(),
            clutchKickActive: this.clutchKickActive,
            hubTwist: this.hubTwist,
            heatEnergy: this.heatEnergy,
        };
    }

    // Reset for new session
    reset() {
        this.pedalPosition = 0;
        this.targetPedalPosition = 0;
        this.clutchSlip = 0;
        this.clutchTorque = 0;
        this.engagementState = 1;
        this.discThickness = this.options.initialThickness;
        this.temperature = this.options.ambientTemp;
        this.heatEnergy = 0;
        this.hubTwist = 0;
        this.hubTwistVel = 0;
        this.clutchKickActive = false;
        this.clutchKickTimer = 0;
        this.hydraulicPressure = this.options.pressurePlateForce / this.options.slaveCylinderArea;
        this.targetPressure = this.hydraulicPressure;
        this.inputSpeed = 0;
        this.outputSpeed = 0;
        this.slipHistory = [];
        this.torqueHistory = [];
    }

    // Preset configurations
    static getPresets() {
        return {
            // Street organic clutch
            street_organic: {
                maxTorqueCapacity: 500,
                frictionCoefficient: 0.3,
                pressurePlateForce: 4500,
                wearRate: 1e-8,
                engagementRate: 30,
                bitePoint: 0.35,
                bitePointRange: 0.25,
            },

            // Performance organic (street/track)
            performance_organic: {
                maxTorqueCapacity: 700,
                frictionCoefficient: 0.35,
                pressurePlateForce: 6000,
                wearRate: 1.5e-8,
                engagementRate: 45,
                bitePoint: 0.3,
                bitePointRange: 0.2,
            },

            // Ceramic/paddle clutch (race/drift)
            ceramic_paddle: {
                maxTorqueCapacity: 1000,
                frictionCoefficient: 0.45,
                pressurePlateForce: 8000,
                wearRate: 3e-8,
                engagementRate: 80,
                bitePoint: 0.2,
                bitePointRange: 0.1,
                clutchKickAggression: 2.0,
            },

            // Carbon-carbon (pro drift)
            carbon_carbon: {
                maxTorqueCapacity: 1200,
                frictionCoefficient: 0.4,
                pressurePlateForce: 9000,
                wearRate: 5e-9, // Very low wear when hot
                engagementRate: 100,
                bitePoint: 0.15,
                bitePointRange: 0.08,
                clutchKickAggression: 2.5,
                coolingRate: 1.0, // Better cooling
            },

            // Twin plate (high torque drift)
            twin_plate: {
                maxTorqueCapacity: 1500,
                frictionCoefficient: 0.38,
                pressurePlateForce: 10000,
                wearRate: 2e-8,
                engagementRate: 60,
                bitePoint: 0.25,
                bitePointRange: 0.15,
                clutchKickAggression: 1.8,
            },
        };
    }
}

// Factory
export function createClutchSystem(presetName, customOptions = {}) {
    const presets = ClutchSystem.getPresets();
    const preset = presets[presetName] || presets.performance_organic;
    const options = { ...preset, ...customOptions };
    return new ClutchSystem(options);
}
