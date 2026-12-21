// Drift Tuning Configuration - Centralized tuning for drift physics feel
// Modify these values to adjust drift handling characteristics

export const DriftTuning = {
    // TIRE MODEL TUNING
    tire: {
        // Drift compound specific
        drift: {
            // Grip retention at high slip angles (0-1)
            // Higher = more grip at extreme angles, easier to hold drift
            gripRetention: 0.95,

            // Peak grip slip angle (radians) - wider peak for more controllable drift
            peakSlipAngle: 0.38, // ~22 degrees - quicker drift initiation

            // Grip curve sharpness at peak
            // Lower = wider peak, more forgiving, easier to hold angle
            curveSharpness: 0.70, // Wider, more forgiving grip peak

            // Temperature sensitivity
            // How much grip changes with temperature deviation from optimal
            tempSensitivity: 0.0012,

            // Combined slip behavior
            // How much lateral slip reduces longitudinal force (and vice versa)
            // Drift tires: keep MORE longitudinal grip when sideways (for throttle steering)
            combinedSlipGx: 0.65, // Longitudinal reduction from lateral slip (0.5 -> 0.65) - better throttle control during slides
            combinedSlipGy: 0.93, // Lateral retention from longitudinal slip (0.92 -> 0.93) - slightly tighter slide retention

            // Friction circle limit multiplier
            frictionCircleLimit: 1.6,

            // Progressive grip curve - easier initiation, controllable hold
            // Rear grip progression: at 0°=1.0, 15°=0.9, 30°=0.75, 45°=0.6, 60°=0.5
            rearGripProgression: {
                enabled: true,
                points: [
                    { angle: 0, mult: 1.0 },
                    { angle: 0.26, mult: 0.9 }, // 15 deg
                    { angle: 0.52, mult: 0.75 }, // 30 deg
                    { angle: 0.78, mult: 0.6 }, // 45 deg
                    { angle: 1.05, mult: 0.5 }, // 60 deg
                ],
            },
        },

        // Semi-slick compound
        semiSlick: {
            gripRetention: 0.65,
            peakSlipAngle: 0.14,
            curveSharpness: 1.2,
            tempSensitivity: 0.001,
            combinedSlipGx: 0.35,
            combinedSlipGy: 0.35,
            frictionCircleLimit: 1.4,
        },

        // Street/sport compound
        sport: {
            gripRetention: 0.72,
            peakSlipAngle: 0.25,
            curveSharpness: 1.0,
            tempSensitivity: 0.001,
            combinedSlipGx: 0.4,
            combinedSlipGy: 0.4,
            frictionCircleLimit: 1.4,
        },
    },

    // SUSPENSION TUNING FOR DRIFT
    suspension: {
        // Front spring rate (N/m) - stiffer front = more responsive turn-in, less body roll
        frontSpringRate: {
            soft: 35000,
            medium: 45000,
            stiff: 55000,
            drift: 48000, // Stiff front for precise turn-in
        },

        // Rear spring rate (N/m) - softer rear = more traction, easier rotation
        rearSpringRate: {
            soft: 40000,
            medium: 50000,
            stiff: 60000,
            drift: 40000, // Softer rear for easier rotation and initiation
        },

        // Anti-roll bar rates (Nm/rad)
        // Stiffer front ARB = less front roll = more turn-in, less mid-corner understeer
        // Softer rear ARB = more rear roll = more rear traction
        frontARBRate: {
            soft: 15000,
            medium: 25000,
            stiff: 35000,
            drift: 28000,
        },

        rearARBRate: {
            soft: 12000,
            medium: 20000,
            stiff: 28000,
            drift: 16000,
        },

        // Damper rates (N·s/m)
        // Front: Stiffer rebound = faster weight transfer off front = more rotation
        // Rear: Softer compression = more rear squat = more rear traction
        frontDamperRate: {
            soft: 2500,
            medium: 3500,
            stiff: 5000,
            drift: { bump: 2800, rebound: 4500 }, // Softer rebound for smoother weight transfer
        },

        rearDamperRate: {
            soft: 3000,
            medium: 4000,
            stiff: 6000,
            drift: { bump: 2200, rebound: 4000 }, // Softer bump for better traction maintenance
        },

        // Camber (degrees) - negative = top of tire leans inward
        frontCamber: {
            street: -1.5,
            track: -2.5,
            drift: -4.0, // More negative for drift - increased from -3.5
        },

        rearCamber: {
            street: -1.0,
            track: -1.5,
            drift: -2.5, // More negative rear for increased drift grip - decreased from -2.0
        },

        // Toe (degrees per wheel)
        frontToe: {
            street: 0.05,
            track: 0.1,
            drift: 0.1, // Slight toe-out for turn-in
        },

        rearToe: {
            street: 0.1,
            track: 0.15,
            drift: 0.3, // Increased toe-in for stability during drift slides
        },

        // Caster angle (degrees)
        casterAngle: {
            street: 5.0,
            track: 7.5,
            drift: 8.5, // Increased for better self-aligning torque and feedback during drift
        },

        // Ackermann percentage (0-1)
        // Lower = more parallel steering = better for drift transitions
        ackermannPercentage: {
            street: 1.0,
            track: 0.9,
            drift: 0.7, // Less Ackermann for drift
        },
    },

    // DIFFERENTIAL TUNING
    differential: {
        // LSD preload (Nm) - base locking force
        preload: {
            street: 30,
            track: 60,
            drift: 70, // Slightly reduced preload for more progressive diff behavior
        },

        // Ramp angles (degrees) - how quickly diff locks under torque
        // Lower angle = more aggressive locking
        rampAngleAccel: {
            street: 50,
            track: 45,
            drift: 40, // Less aggressive on accel for smoother power delivery
        },

        rampAngleDecel: {
            street: 40,
            track: 35,
            drift: 35, // Less aggressive on decel for smoother engine braking rotation
        },

        // Bias ratio - max torque split
        biasRatio: {
            street: 2.0,
            track: 3.0,
            drift: 3.5, // Slightly reduced bias for more predictable power split
        },

        // Viscous coupling coefficient (for viscous LSD)
        viscousCoeff: {
            street: 100,
            track: 200,
            drift: 300,
        },
    },

    // STEERING TUNING
    steering: {
        // Max steering angle (radians)
        maxSteerAngle: {
            street: 0.6, // ~34 deg
            track: 0.75, // ~43 deg
            drift: 0.96, // ~55 deg (Wisefab spec)
        },

        // Steering ratio (steering wheel deg : wheel deg)
        steeringRatio: {
            street: 16.0,
            track: 14.0,
            drift: 13.0, // Quicker ratio for drift
        },

        // Speed-sensitive steering
        steerSpeedMin: 6.0, // At high speed
        steerSpeedMax: 16.0, // At low speed

        // Steering angle vs speed
        steerAngleMin: 0.55, // ~31 deg at 200 km/h
        steerAngleMax: 0.96, // ~55 deg at low speed

        // Counter-steer assist
        // Helps catch the slide but reduces "on rails" feel
        counterSteerAssist: true,
        counterSteerStrength: 0.4, // 0-1, lower = less assist
        counterSteerSpeedFactor: 0.8, // Less assist at high speed
    },

    // WEIGHT TRANSFER TUNING
    weightTransfer: {
        // Sensitivity multiplier
        weightTransferSensitivity: 1.15,

        // Brake dive factor
        brakeDiveFactor: 1.1,

        // Accel squat factor
        accelSquatFactor: 1.1,

        // Lateral transfer factor
        lateralTransferFactor: 1.25,
    },

    // HANDBRAKE TUNING
    handbrake: {
        // Pressure buildup rate (per second) - faster for more responsive initiation
        buildRate: 13.0, // Slightly slower buildup for more controlled initiation

        // Pressure release rate (per second) - slower for more control
        releaseRate: 20.0, // Slightly slower release for more control

        // Max locking force (N) - slightly reduced for more controllable lockup
        maxForce: 6500,

        // Lateral grip multiplier at full pressure - lower = more slide
        lateralGripMult: 0.18,

        // Yaw kick strength - slightly reduced for less snappy initiation
        yawKickStrength: 75, // Nm per km/h

        // Yaw kick taper start angle (radians) - earlier taper for control
        yawKickTaperAngle: 0.75, // ~43 deg - earlier taper for better control

        // Minimum speed for handbrake to be effective
        minSpeed: 5, // Slightly increased for more stable initiation speeds

        // Progressive lockup curve
        progressiveLockup: true,
    },

    // CLUTCH KICK TUNING
    clutchKick: {
        // Minimum speed for kick (km/h) - lower for more opportunities
        minSpeed: 6, // Lower for more kick opportunities

        // Throttle delta threshold - more sensitive
        throttleRate: 0.20,

        // Kick window duration (seconds) - longer window
        windowDuration: 0.6,

        // Cooldown duration (seconds) - shorter for more frequent use
        cooldownDuration: 0.5,

        // Flare RPM multiplier
        flareRPM: 0.92, // Lower RPM for quicker kick

        // Torque shock multiplier - stronger kick
        torqueShock: 1.5, // Slightly reduced for less violent kick
    },

    // POWER-OVER TUNING
    powerOver: {
        // Minimum throttle for power-over - more sensitive
        minThrottle: 0.18,

        // Minimum speed (km/h) - lower for earlier initiation
        minSpeed: 10,

        // Minimum steering angle - more sensitive
        minSteering: 0.02,

        // Rear lateral grip reduction at full throttle - stronger reduction
        gripReduction: 0.45,

        // Boost threshold for turbo cars
        boostThreshold: 0.3,
    },

    // COUNTER-STEER ASSIST - Curve-based for natural feel
    counterSteer: {
        enabled: true,
        baseStrength: 0.4,
        speedReduction: 0.8, // Reduce assist at high speed
        maxAngle: 0.75, // Radians, max angle for full assist

        // Assist curve: helps at 15-30°, tapers at 45°+
        // Formula: strength = baseStrength * curve(angle) * (1 - speedFactor)
        assistCurve: {
            // angle (rad) -> assist multiplier
            points: [
                { angle: 0.0, mult: 0.0 },
                { angle: 0.26, mult: 0.5 }, // 15 deg
                { angle: 0.52, mult: 1.0 }, // 30 deg
                { angle: 0.78, mult: 0.7 }, // 45 deg
                { angle: 1.05, mult: 0.3 }, // 60 deg
                { angle: 1.3, mult: 0.0 }, // 75 deg
            ],
        },

        // Taper assist when counter-steering (player is correcting)
        counterSteerTaper: 0.6,
    },

    // SCANDINAVIAN FLICK TUNING
    scandinavianFlick: {
        enabled: true,
        // Minimum speed for flick to work
        minSpeed: 30,
        // Steering reversal threshold
        steerReversalThreshold: 0.15,
        // Time window for flick detection
        timeWindow: 0.35,
        // Yaw torque multiplier during flick
        yawTorqueMult: 1.3,
        // Weight transfer enhancement
        weightTransferBoost: 1.4,
    },

    // LIFT-OFF OVERSTEER TUNING
    liftOffOversteer: {
        enabled: true,
        // Throttle delta threshold to trigger
        throttleDeltaThreshold: -0.08, // Slightly less sensitive
        // Minimum speed
        minSpeed: 25, // Increased for more stable high-speed drift
        // Minimum steering angle
        minSteering: 0.05, // Slightly increased for more stable trigger
        // Yaw torque multiplier
        yawTorqueMult: 0.30, // Slightly reduced for less abrupt lift-off oversteer
        // Engine braking contribution
        engineBrakingMult: 1.0, // Reduced for smoother braking transition
    },

    // BRAKING DRIFT TUNING
    brakingDrift: {
        enabled: true,
        // Brake pressure threshold
        brakeThreshold: 0.22, // Slightly increased for more stable initiation
        // Minimum speed
        minSpeed: 18, // Increased for more stable high-speed braking drift
        // Minimum steering angle
        minSteering: 0.05, // Slightly increased for more stable trigger
        // Yaw torque from trail braking
        yawTorqueMult: 0.5, // Reduced for more controlled trail braking
        // Front weight transfer multiplier
        weightTransferMult: 1.2, // Slightly reduced for more balanced weight flow
    },

    // YAW DAMPING - Prevents tank-slappers, stabilizes high-angle drift
    yawDamping: {
        enabled: true,
        baseDamping: 1.6, // Slightly reduced base damping for more natural drift motion
        angleMultiplier: 1.3, // Slightly reduced angle multiplier
        speedReduction: 0.7, // Keep same - reduce damping at high speed
        maxDamping: 3.8, // Slightly reduced cap
    },

    // AERO TUNING
    aero: {
        // Downforce at speed
        downforceCoefficient: 0.1,
        dragCoefficient: 0.32,
        frontalArea: 2.4,
        aeroBalance: 0.5,

        // Ground effect
        groundEffectEnabled: false,
        groundEffectPeak: 0.15,
        groundEffectRange: 0.1,
    },

    // DRS TUNING
    drs: {
        enabled: false,
        activationSpeed: 80, // km/h
        dragReduction: 0.3,
        downforceReduction: 0.5,
    },
};

// Car-specific drift tuning overrides
export const CarDriftTuning = {
    // Nissan Silvia S15 - The drift king
    nissan_silvia: {
        suspension: {
            frontSpringRate: 45000,
            rearSpringRate: 48000,
            frontARBRate: 26000,
            rearARBRate: 22000,
            frontDamperRate: { bump: 3800, rebound: 4200 },
            rearDamperRate: { bump: 3200, rebound: 4000 },
            frontCamber: -3.5,
            rearCamber: -2.5,
            rearToe: 0.15,
            casterAngle: 8.0,
            ackermannPercentage: 0.8,
        },
        differential: {
            preload: 80,
            rampAngleAccel: 45,
            rampAngleDecel: 35,
            biasRatio: 3.8,
        },
        steering: {
            maxSteerAngle: 0.96,
            steeringRatio: 13.5,
            counterSteerStrength: 0.4,
        },
        handbrake: {
            maxForce: 4500,
            yawKickStrength: 70,
        },
    },

    // Toyota GR86 - Balanced drift car
    toyota_gr86: {
        suspension: {
            frontSpringRate: 38000,
            rearSpringRate: 42000,
            frontARBRate: 22000,
            rearARBRate: 18000,
            frontDamperRate: { bump: 3200, rebound: 3800 },
            rearDamperRate: { bump: 2800, rebound: 3500 },
            frontCamber: -3.5,
            rearCamber: -2.5,
            rearToe: 0.15,
            casterAngle: 8.0,
            ackermannPercentage: 0.9,
        },
        differential: {
            preload: 50,
            rampAngleAccel: 45,
            rampAngleDecel: 30,
            biasRatio: 3.2,
        },
        steering: {
            maxSteerAngle: 0.96,
            steeringRatio: 13.5,
            counterSteerStrength: 0.35,
        },
        handbrake: {
            maxForce: 4200,
        },
    },

    // Mazda RX-7 FD - Rotary lightweight
    mazda_rx7: {
        suspension: {
            frontSpringRate: 42000,
            rearSpringRate: 46000,
            frontARBRate: 24000,
            rearARBRate: 20000,
            frontDamperRate: { bump: 3500, rebound: 4000 },
            rearDamperRate: { bump: 3000, rebound: 3800 },
            frontCamber: -3.5,
            rearCamber: -2.5,
            rearToe: 0.15,
            casterAngle: 8.0,
            ackermannPercentage: 0.9,
        },
        differential: {
            preload: 70,
            rampAngleAccel: 50,
            rampAngleDecel: 40,
            biasRatio: 3.5,
        },
        steering: {
            maxSteerAngle: 0.96,
            steeringRatio: 13.0,
            counterSteerStrength: 0.35,
        },
        handbrake: {
            maxForce: 4200,
        },
    },

    // Toyota AE86 - Momentum drift legend
    toyota_ae86: {
        suspension: {
            frontSpringRate: 28000,
            rearSpringRate: 32000,
            frontARBRate: 15000,
            rearARBRate: 12000,
            frontDamperRate: { bump: 2200, rebound: 2800 },
            rearDamperRate: { bump: 2000, rebound: 2500 },
            frontCamber: -4.0,
            rearCamber: -3.0,
            rearToe: 0.2,
            casterAngle: 5.0,
            ackermannPercentage: 0.7,
        },
        differential: {
            preload: 30,
            rampAngleAccel: 60,
            rampAngleDecel: 45,
            biasRatio: 2.5,
        },
        steering: {
            maxSteerAngle: 0.92,
            steeringRatio: 15.0,
            counterSteerAssist: false, // Pure skill!
            counterSteerStrength: 0.0,
        },
        handbrake: {
            maxForce: 3800,
        },
    },

    // Nissan 370Z - Short wheelbase quick rotation
    nissan_370z: {
        suspension: {
            frontSpringRate: 48000,
            rearSpringRate: 52000,
            frontARBRate: 25000,
            rearARBRate: 22000,
            frontDamperRate: { bump: 3800, rebound: 4200 },
            rearDamperRate: { bump: 3200, rebound: 4000 },
            frontCamber: -3.0,
            rearCamber: -2.0,
            rearToe: 0.12,
            casterAngle: 7.5,
            ackermannPercentage: 0.9,
        },
        differential: {
            preload: 80,
            rampAngleAccel: 45,
            rampAngleDecel: 35,
            biasRatio: 3.5,
        },
        steering: {
            maxSteerAngle: 0.92,
            steeringRatio: 14.5,
            counterSteerStrength: 0.45,
        },
    },

    // BMW M3 E92 - German precision
    bmw_m3: {
        suspension: {
            frontSpringRate: 50000,
            rearSpringRate: 55000,
            frontARBRate: 28000,
            rearARBRate: 24000,
            frontDamperRate: { bump: 4000, rebound: 4500 },
            rearDamperRate: { bump: 3500, rebound: 4200 },
            frontCamber: -3.0,
            rearCamber: -2.0,
            rearToe: 0.12,
            casterAngle: 7.0,
            ackermannPercentage: 0.85,
        },
        differential: {
            preload: 90,
            rampAngleAccel: 40,
            rampAngleDecel: 30,
            biasRatio: 3.2,
        },
        steering: {
            maxSteerAngle: 0.82,
            steeringRatio: 15.0,
            counterSteerStrength: 0.5,
        },
    },

    // Dodge Charger - American muscle
    charger: {
        suspension: {
            frontSpringRate: 40000,
            rearSpringRate: 48000,
            frontARBRate: 20000,
            rearARBRate: 18000,
            frontDamperRate: { bump: 3000, rebound: 3500 },
            rearDamperRate: { bump: 2800, rebound: 3200 },
            frontCamber: -2.5,
            rearCamber: -1.5,
            rearToe: 0.15,
            casterAngle: 6.0,
            ackermannPercentage: 0.8,
        },
        differential: {
            preload: 60,
            rampAngleAccel: 50,
            rampAngleDecel: 40,
            biasRatio: 3.0,
        },
        steering: {
            maxSteerAngle: 0.87,
            steeringRatio: 16.0,
            counterSteerStrength: 0.4,
        },
    },

    // Default fallback
    default: {
        suspension: {
            frontSpringRate: 45000,
            rearSpringRate: 50000,
            frontARBRate: 25000,
            rearARBRate: 20000,
            frontDamperRate: { bump: 3500, rebound: 4000 },
            rearDamperRate: { bump: 3000, rebound: 3800 },
            frontCamber: -2.5,
            rearCamber: -1.5,
            rearToe: 0.15,
            casterAngle: 7.5,
            ackermannPercentage: 0.9,
        },
        differential: {
            preload: 50,
            rampAngleAccel: 45,
            rampAngleDecel: 35,
            biasRatio: 3.5,
        },
        steering: {
            maxSteerAngle: 0.87,
            steeringRatio: 14.0,
            counterSteerStrength: 0.45,
        },
    },
};

// Apply tuning to car specs
export function applyDriftTuning(carId, specs) {
    const tuning = CarDriftTuning[carId] || CarDriftTuning.default;

    // Apply suspension tuning
    if (tuning.suspension) {
        Object.assign(specs, tuning.suspension);
    }

    // Apply differential tuning
    if (tuning.differential) {
        Object.assign(specs, tuning.differential);
    }

    // Apply steering tuning
    if (tuning.steering) {
        Object.assign(specs, tuning.steering);
    }

    // Apply handbrake tuning
    if (tuning.handbrake) {
        Object.assign(specs, tuning.handbrake);
    }

    // Apply clutch kick tuning
    if (tuning.clutchKick) {
        Object.assign(specs, tuning.clutchKick);
    }

    // Apply power-over tuning
    if (tuning.powerOver) {
        Object.assign(specs, tuning.powerOver);
    }

    // Apply counter-steer tuning
    if (tuning.counterSteer) {
        Object.assign(specs, tuning.counterSteer);
    }

    // Apply aero tuning
    if (tuning.aero) {
        Object.assign(specs, tuning.aero);
    }

    // Apply DRS tuning
    if (tuning.drs) {
        Object.assign(specs, tuning.drs);
    }

    return specs;
}

// Export tire compound tuning for easy adjustment
export const TireCompoundTuning = DriftTuning.tire;
