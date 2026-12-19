// Suspension Kinematics System - Realistic suspension geometry with camber/toe/caster curves
// Features: Double wishbone, MacPherson, multi-link, anti-dive/squat, roll center migration

export class SuspensionKinematics {
    constructor(options = {}) {
        this.options = {
            // Suspension type
            frontType: 'double_wishbone',    // 'double_wishbone', 'macpherson', 'multi_link'
            rearType: 'multi_link',          // 'multi_link', 'double_wishbone', 'trailing_arm', 'semi_trailing'
            
            // Geometry points (relative to wheel center at static ride height)
            // Front Double Wishbone
            frontUpperArm: {
                innerFront: new THREE.Vector3(-0.15, 0.05, 0.25),
                innerRear: new THREE.Vector3(-0.15, 0.05, -0.25),
                outer: new THREE.Vector3(-0.05, 0.12, 0),
            },
            frontLowerArm: {
                innerFront: new THREE.Vector3(-0.18, -0.02, 0.28),
                innerRear: new THREE.Vector3(-0.18, -0.02, -0.28),
                outer: new THREE.Vector3(-0.05, -0.1, 0),
            },
            
            // Rear Multi-Link (5-link)
            rearUpperArm: {
                inner: new THREE.Vector3(-0.12, 0.08, -0.15),
                outer: new THREE.Vector3(-0.04, 0.1, 0),
            },
            rearLowerArm: {
                innerFront: new THREE.Vector3(-0.16, -0.02, -0.1),
                innerRear: new THREE.Vector3(-0.16, -0.02, -0.3),
                outer: new THREE.Vector3(-0.04, -0.08, -0.05),
            },
            rearToeLink: {
                inner: new THREE.Vector3(-0.1, 0.0, 0.1),
                outer: new THREE.Vector3(-0.04, 0.0, -0.05),
            },
            rearTrailingArm: {
                inner: new THREE.Vector3(-0.2, -0.02, 0.0),
                outer: new THREE.Vector3(-0.04, -0.05, -0.1),
            },
            
            // Steering
            steeringArm: {
                inner: new THREE.Vector3(-0.05, 0.02, 0),
                outer: new THREE.Vector3(0.1, 0.02, 0),
            },
            
            // Wheel specs
            wheelRadius: 0.33,
            trackWidth: 1.55,
            wheelbase: 2.65,
            
            // Anti-geometry
            frontAntiDive: 0.25,      // 0-1, % of braking force reacted by suspension geometry
            frontAntiLift: 0.05,      // acceleration anti-lift
            rearAntiSquat: 0.30,      // acceleration anti-squat
            rearAntiLift: 0.10,       // braking anti-lift
            
            // Compliance (bush deflection under load)
            bushingCompliance: {
                frontUpper: 0.0005,   // m/N
                frontLower: 0.0003,
                rearUpper: 0.0004,
                rearLower: 0.0003,
                rearToe: 0.0002,
                rearTrailing: 0.0004,
            },
            
            // Roll center
            frontRollCenterHeight: 0.05,  // m above ground
            rearRollCenterHeight: 0.08,
            
            ...options,
        };

        // State
        this.frontRideHeight = 0.09;
        this.rearRideHeight = 0.11;
        this.steeringAngle = 0;
        this.chassisRoll = 0;
        this.chassisPitch = 0;
        this.lateralAccel = 0;
        this.longitudinalAccel = 0;
        
        // Calculated geometry
        this.frontCamber = 0;
        this.frontToe = 0;
        this.frontCaster = 0;
        this.frontKPI = 0;          // Kingpin inclination
        self.rearCamber = 0;
        self.rearToe = 0;
        
        // Roll centers
        this.frontRollCenter = new THREE.Vector3(0, 0.05, 0);
        this.rearRollCenter = new THREE.Vector3(0, 0.08, 0);
        
        // Instant centers
        this.frontInstantCenter = new THREE.Vector3();
        this.rearInstantCenter = new THREE.Vector3();
        
        // Force application points
        this.frontForcePoint = new THREE.Vector3();
        this.rearForcePoint = new THREE.Vector3();
    }

    // Main update - call with current vehicle state
    update(deltaTime, vehicleState) {
        this.frontRideHeight = vehicleState.rideHeightFront || this.frontRideHeight;
        this.rearRideHeight = vehicleState.rideHeightRear || this.rearRideHeight;
        this.steeringAngle = vehicleState.steeringAngle || 0;
        this.chassisRoll = vehicleState.chassisRoll || 0;
        this.chassisPitch = vehicleState.chassisPitch || 0;
        this.lateralAccel = vehicleState.lateralAccel || 0;
        this.longitudinalAccel = vehicleState.longitudinalAccel || 0;
        
        // Update front suspension
        this.updateFrontSuspension();
        
        // Update rear suspension
        this.updateRearSuspension();
        
        // Calculate instant centers and roll centers
        this.calculateInstantCenters();
        this.calculateRollCenters();
        
        // Calculate force application points
        this.calculateForceApplicationPoints();
        
        return {
            front: {
                camber: this.frontCamber,
                toe: this.frontToe,
                caster: this.frontCaster,
                kpi: this.frontKPI,
                rollCenter: this.frontRollCenter.clone(),
                instantCenter: this.frontInstantCenter.clone(),
                forcePoint: this.frontForcePoint.clone(),
            },
            rear: {
                camber: this.rearCamber,
                toe: this.rearToe,
                rollCenter: this.rearRollCenter.clone(),
                instantCenter: this.rearInstantCenter.clone(),
                forcePoint: this.rearForcePoint.clone(),
            },
        };
    }

    updateFrontSuspension() {
        const opts = this.options;
        const rh = this.frontRideHeight;
        const roll = this.chassisRoll;
        const steer = this.steeringAngle;
        
        // Wheel center position relative to chassis
        const wheelCenter = new THREE.Vector3(
            opts.trackWidth * 0.5,
            rh,
            opts.wheelbase * 0.5
        );
        
        // Apply chassis roll - wheel center moves laterally
        const rollOffset = Math.sin(roll) * (opts.trackWidth * 0.5);
        wheelCenter.x -= rollOffset * Math.sign(roll);
        
        // Apply chassis pitch
        wheelCenter.z += Math.sin(this.chassisPitch) * (opts.wheelbase * 0.5);
        
        // Calculate arm positions with ride height
        const upperOuter = wheelCenter.clone().add(opts.frontUpperArm.outer);
        const lowerOuter = wheelCenter.clone().add(opts.frontLowerArm.outer);
        
        // Steering rotates upper and lower arm outer points
        if (Math.abs(steer) > 0.001) {
            const steerQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), steer);
            const upperRel = upperOuter.clone().sub(wheelCenter);
            const lowerRel = lowerOuter.clone().sub(wheelCenter);
            upperRel.applyQuaternion(steerQuat);
            lowerRel.applyQuaternion(steerQuat);
            upperOuter.copy(wheelCenter).add(upperRel);
            lowerOuter.copy(wheelCenter).add(lowerRel);
        }
        
        // === CAMBER CALCULATION ===
        // Camber = angle of wheel plane from vertical
        const upperToLower = new THREE.Vector3().subVectors(upperOuter, lowerOuter);
        const wheelPlaneNormal = upperToLower.clone().normalize();
        
        // Project to front view (X-Z plane)
        const camberRad = Math.atan2(wheelPlaneNormal.x, wheelPlaneNormal.y);
        this.frontCamber = camberRad;
        
        // === CASTER CALCULATION ===
        // Caster = angle of steering axis from vertical in side view
        const upperInnerMid = new THREE.Vector3().addVectors(
            opts.frontUpperArm.innerFront,
            opts.frontUpperArm.innerRear
        ).multiplyScalar(0.5);
        const lowerInnerMid = new THREE.Vector3().addVectors(
            opts.frontLowerArm.innerFront,
            opts.frontLowerArm.innerRear
        ).multiplyScalar(0.5);
        
        const steeringAxis = new THREE.Vector3().subVectors(upperInnerMid, lowerInnerMid).normalize();
        this.frontCaster = Math.atan2(steeringAxis.z, steeringAxis.y);
        
        // === KPI (Kingpin Inclination) ===
        // Angle of steering axis from vertical in front view
        this.frontKPI = Math.atan2(steeringAxis.x, steeringAxis.y);
        
        // === TOE CALCULATION ===
        // Toe from steering arm geometry + compliance steer
        const steerArmLength = opts.steeringArm.outer.distanceTo(opts.steeringArm.inner);
        const idealToe = steer * 0.5; // Ackermann approximation
        
        // Compliance steer from lateral force
        const latForce = Math.abs(this.lateralAccel) * 1500; // N per G (approx)
        const complianceSteer = latForce * opts.bushingCompliance.frontLower * 0.1;
        
        this.frontToe = idealToe + complianceSteer * Math.sign(this.lateralAccel);
        
        // === ANTI-DIVE/LIFT ===
        // Calculated from instant center position
    }

    updateRearSuspension() {
        const opts = this.options;
        const rh = this.rearRideHeight;
        const roll = this.chassisRoll;
        
        // Wheel center
        const wheelCenter = new THREE.Vector3(
            opts.trackWidth * 0.5,
            rh,
            -opts.wheelbase * 0.5
        );
        
        // Roll offset
        const rollOffset = Math.sin(roll) * (opts.trackWidth * 0.5);
        wheelCenter.x -= rollOffset * Math.sign(roll);
        
        // Pitch
        wheelCenter.z += Math.sin(this.chassisPitch) * (opts.wheelbase * 0.5);
        
        // Arm outer points
        const upperOuter = wheelCenter.clone().add(opts.rearUpperArm.outer);
        const lowerOuter = wheelCenter.clone().add(opts.rearLowerArm.outer);
        const toeOuter = wheelCenter.clone().add(opts.rearToeLink.outer);
        const trailingOuter = wheelCenter.clone().add(opts.rearTrailingArm.outer);
        
        // === REAR CAMBER ===
        const upperToLower = new THREE.Vector3().subVectors(upperOuter, lowerOuter);
        const wheelPlaneNormal = upperToLower.clone().normalize();
        this.rearCamber = Math.atan2(wheelPlaneNormal.x, wheelPlaneNormal.y);
        
        // === REAR TOE ===
        // Toe link controls toe - changes with suspension travel
        const toeLinkVector = new THREE.Vector3().subVectors(
            opts.rearToeLink.inner,
            toeOuter
        ).normalize();
        
        // Toe angle from toe link orientation
        const toeAngle = Math.atan2(toeLinkVector.x, toeLinkVector.z);
        this.rearToe = toeAngle;
        
        // Compliance steer
        const latForce = Math.abs(this.lateralAccel) * 1500;
        const complianceSteer = latForce * opts.bushingCompliance.rearToe * 0.1;
        this.rearToe += complianceSteer * Math.sign(this.lateralAccel);
        
        // === ANTI-SQUAT/LIFT ===
        // From trailing arm and lower arm instant center
    }

    calculateInstantCenters() {
        const opts = this.options;
        
        // Front instant center - intersection of upper and lower arm lines (side view)
        const upperInner = new THREE.Vector3().addVectors(
            opts.frontUpperArm.innerFront,
            opts.frontUpperArm.innerRear
        ).multiplyScalar(0.5);
        const lowerInner = new THREE.Vector3().addVectors(
            opts.frontLowerArm.innerFront,
            opts.frontLowerArm.innerRear
        ).multiplyScalar(0.5);
        
        // Wheel center at current ride height
        const wheelCenter = new THREE.Vector3(
            opts.trackWidth * 0.5,
            this.frontRideHeight,
            opts.wheelbase * 0.5
        );
        const upperOuter = wheelCenter.clone().add(opts.frontUpperArm.outer);
        const lowerOuter = wheelCenter.clone().add(opts.frontLowerArm.outer);
        
        // Line intersection in Y-Z plane (side view)
        // Upper arm line: upperInner -> upperOuter
        // Lower arm line: lowerInner -> lowerOuter
        this.frontInstantCenter = this.lineLineIntersectionYZ(
            upperInner, upperOuter,
            lowerInner, lowerOuter
        );
        
        // Rear instant center
        const rearWheelCenter = new THREE.Vector3(
            opts.trackWidth * 0.5,
            this.rearRideHeight,
            -opts.wheelbase * 0.5
        );
        const rearUpperOuter = rearWheelCenter.clone().add(opts.rearUpperArm.outer);
        const rearLowerOuter = rearWheelCenter.clone().add(opts.rearLowerArm.outer);
        const rearTrailingOuter = rearWheelCenter.clone().add(opts.rearTrailingArm.outer);
        
        // Intersection of upper arm and trailing arm (side view)
        const rearUpperInner = opts.rearUpperArm.inner;
        const rearTrailingInner = opts.rearTrailingArm.inner;
        
        this.rearInstantCenter = this.lineLineIntersectionYZ(
            rearUpperInner, rearUpperOuter,
            rearTrailingInner, rearTrailingOuter
        );
    }

    lineLineIntersectionYZ(p1, p2, p3, p4) {
        // Line 1: p1 -> p2
        // Line 2: p3 -> p4
        // Intersection in Y-Z plane
        
        const y1 = p1.y, z1 = p1.z;
        const y2 = p2.y, z2 = p2.z;
        const y3 = p3.y, z3 = p3.z;
        const y4 = p4.y, z4 = p4.z;
        
        const denom = (y1 - y2) * (z3 - z4) - (z1 - z2) * (y3 - y4);
        if (Math.abs(denom) < 0.0001) {
            return new THREE.Vector3(0, 0, 0); // Parallel
        }
        
        const intersectY = ((y1 * z2 - z1 * y2) * (y3 - y4) - (y1 - y2) * (y3 * z4 - z3 * y4)) / denom;
        const intersectZ = ((y1 * z2 - z1 * y2) * (z3 - z4) - (z1 - z2) * (y3 * z4 - z3 * y4)) / denom;
        
        return new THREE.Vector3(0, intersectY, intersectZ);
    }

    calculateRollCenters() {
        const opts = this.options;
        
        // Front roll center - intersection of line from contact patch to instant center
        // with centerline of car
        const contactPatch = new THREE.Vector3(opts.trackWidth * 0.5, 0, opts.wheelbase * 0.5);
        
        if (this.frontInstantCenter.y > 0) {
            // Line from contact patch to instant center
            const t = -contactPatch.y / (this.frontInstantCenter.y - contactPatch.y);
            this.frontRollCenter.y = contactPatch.y + t * (this.frontInstantCenter.y - contactPatch.y);
            this.frontRollCenter.z = contactPatch.z + t * (this.frontInstantCenter.z - contactPatch.z);
        } else {
            this.frontRollCenter.set(0, opts.frontRollCenterHeight, opts.wheelbase * 0.5);
        }
        
        // Rear roll center
        const rearContactPatch = new THREE.Vector3(opts.trackWidth * 0.5, 0, -opts.wheelbase * 0.5);
        
        if (this.rearInstantCenter.y > 0) {
            const t = -rearContactPatch.y / (this.rearInstantCenter.y - rearContactPatch.y);
            this.rearRollCenter.y = rearContactPatch.y + t * (this.rearInstantCenter.y - rearContactPatch.y);
            this.rearRollCenter.z = rearContactPatch.z + t * (this.rearInstantCenter.z - rearContactPatch.z);
        } else {
            this.rearRollCenter.set(0, opts.rearRollCenterHeight, -opts.wheelbase * 0.5);
        }
    }

    calculateForceApplicationPoints() {
        const opts = this.options;
        
        // Force application point = intersection of line from contact patch through instant center
        // with vertical line through wheel center
        const frontContact = new THREE.Vector3(opts.trackWidth * 0.5, 0, opts.wheelbase * 0.5);
        const rearContact = new THREE.Vector3(opts.trackWidth * 0.5, 0, -opts.wheelbase * 0.5);
        
        if (this.frontInstantCenter.y > 0) {
            const t = (opts.trackWidth * 0.5 - frontContact.x) / (this.frontInstantCenter.x - frontContact.x);
            this.frontForcePoint.x = opts.trackWidth * 0.5;
            this.frontForcePoint.y = frontContact.y + t * (this.frontInstantCenter.y - frontContact.y);
            this.frontForcePoint.z = frontContact.z + t * (this.frontInstantCenter.z - frontContact.z);
        }
        
        if (this.rearInstantCenter.y > 0) {
            const t = (opts.trackWidth * 0.5 - rearContact.x) / (this.rearInstantCenter.x - rearContact.x);
            this.rearForcePoint.x = opts.trackWidth * 0.5;
            this.rearForcePoint.y = rearContact.y + t * (this.rearInstantCenter.y - rearContact.y);
            this.rearForcePoint.z = rearContact.z + t * (this.rearInstantCenter.z - rearContact.z);
        }
    }

    // Get anti-dive/squat percentages
    getAntiGeometry() {
        const opts = this.options;
        
        // Anti-dive = (instant center height / CG height) * 100
        // Approximate CG height
        const cgHeight = 0.45;
        
        const frontAntiDive = this.frontInstantCenter.y > 0 ? 
            (this.frontInstantCenter.y / cgHeight) * 100 : opts.frontAntiDive * 100;
        
        const rearAntiSquat = this.rearInstantCenter.y > 0 ? 
            (this.rearInstantCenter.y / cgHeight) * 100 : opts.rearAntiSquat * 100;
        
        return {
            frontAntiDive: THREE.MathUtils.clamp(frontAntiDive, 0, 100),
            frontAntiLift: opts.frontAntiLift * 100,
            rearAntiSquat: THREE.MathUtils.clamp(rearAntiSquat, 0, 100),
            rearAntiLift: opts.rearAntiLift * 100,
        };
    }

    // Get suspension frequency and damping targets
    getSuspensionSpecs() {
        return {
            front: {
                camber: this.frontCamber,
                toe: this.frontToe,
                caster: this.frontCaster,
                kpi: this.frontKPI,
                rollCenterHeight: this.frontRollCenter.y,
                motionRatio: 0.9, // Wheel travel / spring travel
            },
            rear: {
                camber: this.rearCamber,
                toe: this.rearToe,
                rollCenterHeight: this.rearRollCenter.y,
                motionRatio: 0.85,
            },
            anti: this.getAntiGeometry(),
        };
    }

    // Presets for different car types
    static getPresets() {
        return {
            // Front-engine RWD drift car (S-chassis, JZ-chassis)
            fr_drift: {
                frontType: 'double_wishbone',
                rearType: 'multi_link',
                frontAntiDive: 0.25,
                frontAntiLift: 0.05,
                rearAntiSquat: 0.30,
                rearAntiLift: 0.10,
            },

            // Front-engine RWD track car
            fr_track: {
                frontType: 'double_wishbone',
                rearType: 'multi_link',
                frontAntiDive: 0.30,
                frontAntiLift: 0.10,
                rearAntiSquat: 0.25,
                rearAntiLift: 0.15,
            },

            // Mid-engine RWD
            mr_car: {
                frontType: 'double_wishbone',
                rearType: 'double_wishbone',
                frontAntiDive: 0.20,
                frontAntiLift: 0.10,
                rearAntiSquat: 0.20,
                rearAntiLift: 0.10,
            },

            // Front-engine AWD
            awd_rally: {
                frontType: 'macpherson',
                rearType: 'multi_link',
                frontAntiDive: 0.35,
                frontAntiLift: 0.15,
                rearAntiSquat: 0.35,
                rearAntiLift: 0.20,
            },

            // Classic MacPherson front / Trailing arm rear (AE86 style)
            classic_fr: {
                frontType: 'macpherson',
                rearType: 'trailing_arm',
                frontAntiDive: 0.20,
                frontAntiLift: 0.05,
                rearAntiSquat: 0.15,
                rearAntiLift: 0.05,
            },
        };
    }
}

// Factory
export function createSuspensionKinematics(presetName, customOptions = {}) {
    const presets = SuspensionKinematics.getPresets();
    const preset = presets[presetName] || presets.fr_drift;
    const options = { ...preset, ...customOptions };
    return new SuspensionKinematics(options);
}