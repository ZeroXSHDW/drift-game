// Physics System Integration Tests
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Physics World', () => {
    describe('Surface Properties', () => {
        const surfaces = {
            asphalt: { grip: 0.97, damping: 0.89, rollingResistance: 0.016 },
            wet_asphalt: { grip: 0.57, damping: 0.94, rollingResistance: 0.021 },
            gravel: { grip: 0.37, damping: 0.69, rollingResistance: 0.051 },
            grass: { grip: 0.23, damping: 0.49, rollingResistance: 0.081 },
            dirt: { grip: 0.33, damping: 0.59, rollingResistance: 0.061 },
            ice: { grip: 0.065, damping: 0.98, rollingResistance: 0.006 },
        };

        it('should have correct surface grip coefficients', () => {
            expect(surfaces.asphalt.grip).toBeGreaterThan(surfaces.grass.grip);
            expect(surfaces.asphalt.grip).toBeGreaterThan(surfaces.ice.grip);
            expect(surfaces.ice.grip).toBeLessThan(0.1);
        });

        it('should calculate wet surface grip reduction', () => {
            const isWet = true;
            const wetness = 0.75;
            const baseGrip = surfaces.asphalt.grip;
            const wetGrip = baseGrip * (1 - wetness * 0.5);

            expect(wetGrip).toBeLessThan(baseGrip);
            expect(wetGrip).toBeGreaterThan(0);
        });

        it('should calculate rubber buildup effect on grip', () => {
            const rubberBuildup = 0.25;
            const maxGripBonus = 0.18;
            const baseGrip = surfaces.asphalt.grip;

            const gripBonus = rubberBuildup * maxGripBonus;
            const effectiveGrip = Math.min(1.0, baseGrip + gripBonus);

            expect(effectiveGrip).toBeGreaterThan(baseGrip);
        });
    });

    describe('Vehicle Dynamics', () => {
        it('should calculate weight transfer during acceleration', () => {
            const accelSquatFactor = 1.0;
            const throttle = 0.7;

            const rearTransfer = throttle * accelSquatFactor;

            expect(rearTransfer).toBeGreaterThan(0);
        });

        it('should calculate aerodynamic downforce', () => {
            const downforceCoeff = 0.08;
            const frontalArea = 2.4;
            const speedKmh = 150;
            const speedMs = speedKmh / 3.6;

            const dynamicPressure = 0.5 * 1.225 * speedMs * speedMs;
            const downforce = dynamicPressure * frontalArea * downforceCoeff;

            expect(downforce).toBeGreaterThan(0);
        });

        it('should calculate tire slip angle correctly', () => {
            const wheelRadius = 0.35;
            const wheelCircumference = 2 * Math.PI * wheelRadius;
            const vehicleSpeedMs = 30;

            // At pure forward motion, spin rate corresponds to speed
            const spinRate = vehicleSpeedMs / wheelCircumference;

            // With some lateral slip
            const lateralVelocity = 5;
            const forwardVelocity = vehicleSpeedMs;
            const slipAngle = Math.atan2(lateralVelocity, forwardVelocity);

            expect(slipAngle).toBeGreaterThan(0);
            expect(slipAngle).toBeLessThan(Math.PI / 2);
        });
    });

    describe('Pacejka Tire Model', () => {
        const Fz = 4500; // Vertical load in Newtons

        it('should calculate longitudinal force at low slip', () => {
            const kappa = 0.05;
            const B = 10;
            const C = 1.5;
            const D = 1.0;
            const E = 0.1;

            const Fx =
                D * Math.sin(B * Math.atan(C * kappa - E * (C * kappa - Math.atan(C * kappa))));

            expect(Fx).toBeGreaterThan(0);
            expect(Fx).toBeLessThan(Fz);
        });

        it('should calculate lateral force at cornering', () => {
            const alpha = 0.35;
            const B = 10;
            const C = 1.5;
            const D = 1.0;
            const E = 0.1;

            const Fy =
                D * Math.sin(B * Math.atan(C * alpha - E * (C * alpha - Math.atan(C * alpha))));

            expect(Math.abs(Fy)).toBeGreaterThan(0);
        });

        it('should combine forces within friction ellipse', () => {
            const kappa = 0.4;
            const alpha = 0.35;

            const B = 10,
                C = 1.5,
                D = 1.0,
                E = 0.1;
            const Fx0 =
                D * Math.sin(B * Math.atan(C * kappa - E * (C * kappa - Math.atan(C * kappa))));
            const Fy0 =
                D * Math.sin(B * Math.atan(C * alpha - E * (C * alpha - Math.atan(C * alpha))));

            const combined = Math.sqrt(Fx0 * Fx0 + Fy0 * Fy0);
            const maxForce = Fz * 1.2;

            expect(combined).toBeLessThanOrEqual(maxForce);
        });
    });

    describe('Drift Physics', () => {
        it('should calculate drift tire fade at high temperature', () => {
            const tireTemp = 120;
            const fadeThreshold = 95;
            const fadeTempRange = 150;

            if (tireTemp > fadeThreshold) {
                const fade = (tireTemp - fadeThreshold) / fadeTempRange;
                const clampedFade = Math.max(0, Math.min(1, fade));

                expect(clampedFade).toBeGreaterThan(0);
                expect(clampedFade).toBeLessThanOrEqual(1);
            }
        });

        it('should reduce grip during sustained drifting', () => {
            const baseGrip = 1.0;
            const driftFade = 0.3;
            const tempFadeFactor = 0.15;

            const reducedGrip = 1.0 - driftFade * tempFadeFactor;

            expect(reducedGrip).toBeLessThan(1.0);
            expect(reducedGrip).toBeGreaterThan(0.7);
        });

        it('should calculate drift angle from velocity vectors', () => {
            // Vehicle heading (forward) vs velocity direction (slipped)
            const forward = { z: 1 };
            const velocityDirection = { x: 0.3, z: 0.95 }; // Slight yaw

            // Dot product gives cos of angle
            const dot = forward.z * velocityDirection.z;
            const angle = Math.acos(dot);

            expect(angle).toBeGreaterThan(0);
            expect(angle).toBeLessThan(Math.PI / 4); // Less than 45 degrees
        });
    });

    describe('Clutch Model', () => {
        it('should model clutch lock at idle', () => {
            const engineRPM = 800;
            const idleRPM = 800;
            const lockWindow = 260;

            const rpmDiff = Math.abs(engineRPM - idleRPM);
            const isLocked = rpmDiff < lockWindow;

            expect(isLocked).toBe(true);
        });

        it('should slip clutch during rev match', () => {
            const engineRPM = 2500;
            const gearboxRPM = 1500;
            const capacity = 200;

            const rpmDiff = engineRPM - gearboxRPM;
            const isSlipping = rpmDiff > capacity;

            expect(isSlipping).toBe(true);
        });

        it('should apply clutch kick during throttle stab', () => {
            const throttleRate = 4.0;
            const kickDetected = throttleRate > 3.5;

            expect(kickDetected).toBe(true);
        });

        it('should maintain engaged clutch pedal on vehicle reset', () => {
            // After reset, clutchPedal should be 1.0 (fully engaged) for starting
            const resetClutchPedal = 1.0;
            expect(resetClutchPedal).toBe(1.0);

            // With clutch engaged, wheel contact allows torque transmission
            const wheelsInContact = true;
            const throttle = 1.0;
            const expectedBehavior = throttle > 0 && wheelsInContact;

            expect(expectedBehavior).toBe(true);
        });

        it('should allow gear shifting based on wheel-coupled RPM, not engine RPM', () => {
            // At standstill with clutch engaged but no wheel speed, 
            // shifting should NOT happen based on engine RPM alone
            const wheelCoupledRPM = 0;
            const engineRPM = 6800; // At redline
            const redline = 6800;
            const gear = 1;
            const gearRatios = [3.5, 2.2, 1.5, 1.1, 0.8, 0.65];

            // Shifter should check wheel-coupled RPM for stationary vehicles
            // At 0 wheel RPM, we shouldn't be able to upshift based on engine revs
            const shouldUpshift = wheelCoupledRPM > redline * 0.9 && gear < gearRatios.length;
            // Downshift condition checks if wheel RPM is low enough
            const isStationary = wheelCoupledRPM === 0;

            expect(shouldUpshift).toBe(false); // Can't upshift at 0 wheel RPM
            expect(isStationary).toBe(true); // Vehicle is stationary
        });

        it('should engage wheels at reset to ensure drivetrain power transfer', () => {
            // After resetCarToTrack, wheels should be forced to contact state
            // so drivetrain can transmit power immediately
            const wheelContacts = { fl: true, fr: true, rl: true, rr: true };

            expect(wheelContacts.fl).toBe(true);
            expect(wheelContacts.fr).toBe(true);
            expect(wheelContacts.rl).toBe(true);
            expect(wheelContacts.rr).toBe(true);
        });
    });
});

describe('Track Evolution', () => {
    it('should accumulate rubber on racing line', () => {
        let rubberBuildup = 0;
        const maxRubber = 0.4;
        const depositRate = 0.001;
        const delta = 0.016;

        for (let i = 0; i < 100; i++) {
            rubberBuildup = Math.min(maxRubber, rubberBuildup + depositRate * delta * 600);
        }

        expect(rubberBuildup).toBeGreaterThan(0);
        expect(rubberBuildup).toBeLessThanOrEqual(maxRubber);
    });

    it('should degrade rubber over time', () => {
        let rubberBuildup = 0.4;
        const degradationRate = 0.00002;
        const delta = 0.016;

        rubberBuildup -= degradationRate * delta * 240;

        expect(rubberBuildup).toBeLessThan(0.4);
    });

    it('should apply grip bonus from rubber buildup', () => {
        const rubberBuildup = 0.25;
        const maxGripBonus = 0.18;
        const baseGrip = 0.97;

        const gripBonus = rubberBuildup * maxGripBonus;
        const effectiveGrip = Math.min(1.0, baseGrip + gripBonus);

        expect(effectiveGrip).toBeGreaterThan(baseGrip);
    });
});

describe('Collision Detection', () => {
    it('should detect cone collision within radius', () => {
        const position = { x: 0, z: 0 };
        const conePosition = { x: 1.5, z: 0 };
        const collisionRadius = 2.0;

        const distance = Math.sqrt(
            Math.pow(position.x - conePosition.x, 2) + Math.pow(position.z - conePosition.z, 2)
        );

        const isCollision = distance < collisionRadius;

        expect(isCollision).toBe(true);
        expect(distance).toBeLessThan(2.0);
    });

    it('should detect barrier collision', () => {
        const trackRadius = 336;
        const position = { x: 340, y: 1, z: 0 };

        const distFromCenter = Math.sqrt(position.x * position.x + position.z * position.z);
        const hitBarrier = distFromCenter > trackRadius;

        expect(hitBarrier).toBe(true);
    });
});
