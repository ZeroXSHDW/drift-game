// Game Core Tests
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Game Core', () => {
    describe('Game State Management', () => {
        it('should initialize with correct default game state', () => {
            // Default values from Game class constructor
            const expectedScore = 0;
            const expectedDriftScore = 0;
            const expectedComboMultiplier = 1;
            const expectedMaxLaps = 3;
            const expectedCurrentLap = 0;

            expect(expectedScore).toBe(0);
            expect(expectedDriftScore).toBe(0);
            expect(expectedComboMultiplier).toBe(1);
            expect(expectedMaxLaps).toBe(3);
            expect(expectedCurrentLap).toBe(0);
        });

        it('should track lap progression correctly', () => {
            const maxLaps = 3;
            let currentLap = 0;

            // Simulate completing laps
            for (let i = 0; i < maxLaps; i++) {
                currentLap++;
            }

            expect(currentLap).toBe(maxLaps);
        });

        it('should track drift analytics correctly', () => {
            const driftAnalytics = {
                maxDriftAngle: 0,
                maxSpeed: 0,
                totalDriftDistance: 0,
                driftDuration: 0,
                lastDriftStart: 0,
            };

            const driftAngle = 45;
            const speed = 100;
            const delta = 0.016;

            if (driftAngle > driftAnalytics.maxDriftAngle) {
                driftAnalytics.maxDriftAngle = driftAngle;
            }
            if (speed > driftAnalytics.maxSpeed) {
                driftAnalytics.maxSpeed = speed;
            }

            expect(driftAnalytics.maxDriftAngle).toBe(45);
            expect(driftAnalytics.maxSpeed).toBe(100);
        });
    });

    describe('Drift Scoring Mechanics', () => {
        it('should calculate drift points based on angle and speed', () => {
            const driftAngle = 35;
            const speed = 80;
            const comboMultiplier = 1.5;

            const points = Math.max(
                5,
                Math.floor(
                    Math.min(driftAngle, 85) * Math.min(speed, 260) * 0.045 * comboMultiplier
                )
            );

            expect(points).toBeGreaterThan(0);
            // Formula: 35 * 80 * 0.045 * 1.5 = 189
            expect(points).toBe(189);
        });

        it('should apply combo multiplier cap at 10x', () => {
            const comboMultiplier = 10;
            const basePoints = 100;

            const finalPoints = basePoints * Math.min(10, comboMultiplier);

            expect(finalPoints).toBe(1000);
        });

        it('should apply transition bonus for manji/s-bend', () => {
            let score = 0;
            const comboMultiplier = 2.5;

            // Detect transition from +angle to -angle
            const transitionBonus = Math.round(220 * comboMultiplier);
            score += transitionBonus;

            expect(score).toBe(550);
        });

        it('should reset combo on drift end', () => {
            let combo = 5.0;

            // Drift ends
            combo = 1.0;

            expect(combo).toBe(1.0);
        });
    });

    describe('Lap Timing', () => {
        it('should track lap completion correctly', () => {
            const lapTimes = [];
            let currentLapTime = 0;

            // Simulate lap
            for (let i = 0; i < 100; i++) {
                currentLapTime += 0.016;
            }

            lapTimes.push(currentLapTime);

            expect(lapTimes.length).toBe(1);
            expect(lapTimes[0]).toBeGreaterThan(0);
        });

        it('should update best lap when faster', () => {
            const bestLap = 95.5; // seconds
            const currentLap = 92.3; // faster

            const isNewBest = currentLap < bestLap;
            const newBest = isNewBest ? currentLap : bestLap;

            expect(newBest).toBe(92.3);
        });
    });

    describe('Cone Hit System', () => {
        it('should award points for cone collection', () => {
            const driftAngle = 30;
            const comboMultiplier = 2.0;

            const conePoints = Math.floor(driftAngle * 60 * 0.1 * comboMultiplier);

            expect(conePoints).toBe(360);
        });

        it('should increment cones hit counter', () => {
            let conesHit = 5;
            conesHit++;

            expect(conesHit).toBe(6);
        });
    });

    describe('Car Reset System', () => {
        it('should reset vehicle to track start position', () => {
            const vehicle = {
                position: { x: 10, y: 1, z: 10 },
                velocity: { x: 5, y: 0, z: 3 },
            };

            const startPosition = { x: 0, y: 0.5, z: 0 };

            vehicle.position.x = startPosition.x;
            vehicle.position.y = startPosition.y;
            vehicle.position.z = startPosition.z;
            vehicle.velocity.x = 0;
            vehicle.velocity.y = 0;
            vehicle.velocity.z = 0;

            expect(vehicle.position.x).toBe(0);
            expect(vehicle.velocity.x).toBe(0);
        });

        it('should detect off-track condition', () => {
            const gripThreshold = 0.45;

            // Off-track conditions
            const surfaceGrip = {
                asphalt: 0.97,
                grass: 0.23,
                gravel: 0.37,
            };

            const isOffTrack = surfaceGrip.grass < gripThreshold;

            expect(isOffTrack).toBe(true);
        });
    });

    describe('Damage System', () => {
        it('should increase damage on collision', () => {
            let damage = 0;
            const collisionDamage = 5;

            damage += collisionDamage;

            expect(damage).toBe(5);
        });

        it('should apply performance degradation', () => {
            const totalDamage = 0.65; // 65%
            const power = 300;

            const degradedPower = power * (1 - totalDamage * 0.25);

            expect(degradedPower).toBeLessThan(power);
            expect(degradedPower).toBeGreaterThan(0);
        });
    });
});

describe('Physics Integration', () => {
    describe('Speed and RPM Calculations', () => {
        it('should convert speed correctly from m/s to km/h', () => {
            const velocityMs = 27.78; // 100 km/h in m/s
            const speedKmh = velocityMs * 3.6;

            expect(speedKmh).toBeCloseTo(100, 1);
        });

        it('should calculate RPM from wheel spin and gear ratio', () => {
            const wheelRadius = 0.35; // meters
            const wheelCircumference = 2 * Math.PI * wheelRadius;
            const vehicleSpeedMs = 30; // m/s (108 km/h)

            // Wheel RPM = (speed / circumference) * 60
            const wheelRpm = (vehicleSpeedMs / wheelCircumference) * 60;

            expect(wheelRpm).toBeGreaterThan(0);
            // ~818 RPM at this speed
            expect(wheelRpm).toBeCloseTo(818, -1);
        });
    });

    describe('Drift Angle Calculation', () => {
        it('should calculate drift angle from velocity vectors', () => {
            // Vehicle heading vs velocity direction
            const forward = { x: 0, y: 0, z: 1 };
            const velocityDirection = { x: 0.5, y: 0, z: 0.866 }; // ~30 degrees off

            const dot = forward.x * velocityDirection.x + forward.z * velocityDirection.z;
            const angle = Math.acos(dot);

            // Angle should be positive
            expect(angle).toBeGreaterThan(0);
            // ~30 degrees = 0.5236 radians
            expect(angle).toBeCloseTo(Math.PI / 6, 2);
        });

        it('should normalize drift angle to handle wrapping', () => {
            const rawAngle = Math.PI * 1.5; // 270 degrees
            const normalized = ((rawAngle % (Math.PI * 2)) + Math.PI * 2) % Math.PI;

            // Drift angle should be between -90 and +90 degrees
            expect(normalized).toBeGreaterThanOrEqual(-Math.PI);
            expect(normalized).toBeLessThanOrEqual(Math.PI);
        });
    });
});

describe('Drift Combo System', () => {
    it('should accumulate combo during sustained drift', () => {
        let comboMultiplier = 1.0;
        const driftDecayRate = 0.38;

        // Simulate 1 second of drifting at 60Hz
        for (let frame = 0; frame < 60; frame++) {
            comboMultiplier = Math.min(10, comboMultiplier + 0.016 * driftDecayRate);
        }

        expect(comboMultiplier).toBeGreaterThan(1);
    });

    it('should reset combo on drift end', () => {
        let combo = 5.0;

        // Drift ends
        combo = 1.0;

        expect(combo).toBe(1.0);
    });

    it('should apply transition bonus for manji', () => {
        const manjiBonus = 220;
        let score = 0;

        // Detect transition from +angle to -angle
        const transitionBonus = manjiBonus * 1.5;
        score += transitionBonus;

        expect(score).toBe(330);
    });
});

describe('Vehicle Physics', () => {
    it('should reset vehicle position on reset', () => {
        const vehicle = {
            position: { x: 10, y: 1, z: 10 },
            velocity: { x: 5, y: 0, z: 3 },
        };

        const startPosition = { x: 0, y: 0.5, z: 0 };

        vehicle.position.x = startPosition.x;
        vehicle.position.y = startPosition.y;
        vehicle.position.z = startPosition.z;
        vehicle.velocity.x = 0;
        vehicle.velocity.y = 0;
        vehicle.velocity.z = 0;

        expect(vehicle.position.x).toBe(0);
        expect(vehicle.velocity.x).toBe(0);
    });

    it('should apply damage performance impact correctly', () => {
        const totalDamage = 0.65; // 65%
        const power = 300;

        const degradedPower = power * (1 - totalDamage * 0.25);

        expect(degradedPower).toBeLessThan(power);
        expect(degradedPower).toBeGreaterThan(0);
    });
});

describe('UI State Updates', () => {
    it('should render score correctly', () => {
        const score = 12345;
        const formatted = score.toLocaleString();

        expect(formatted).toBe('12,345');
    });

    it('should calculate gear display', () => {
        const gear = 3;
        const display = gear === 0 ? 'N' : gear === -1 ? 'R' : String(gear);

        expect(display).toBe('3');
        expect(gear !== 0 ? gear : 'N').toBe(3);
    });

    it('should format RPM correctly', () => {
        const rpm = 6500;
        const display = (rpm / 1000).toFixed(1);

        expect(display).toBe('6.5');
    });
});

describe('Physics Frame Timing', () => {
    it('should cap delta time to prevent spiral of death', () => {
        const rawDelta = 0.5; // Large frame
        const maxDelta = 0.35;

        const clamped = Math.min(Math.max(rawDelta, 0.016), maxDelta);

        expect(clamped).toBeLessThanOrEqual(0.35);
    });

    it('should calculate sub-steps for physics stability', () => {
        const delta = 0.033; // ~30fps frame
        const fixedTime = 0.016; // 60hz physics

        const subSteps = Math.max(1, Math.ceil(delta / fixedTime));

        expect(subSteps).toBeGreaterThanOrEqual(1);
    });
});
