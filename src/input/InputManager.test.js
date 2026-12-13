// Input Manager Tests
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock navigator for jsdom environment
global.navigator = {
    getGamepads: () => [],
    gamepad: null,
};

describe('InputManager', () => {
    let InputManager;
    let input;

    beforeEach(async () => {
        // Clear module cache to get fresh instances
        vi.resetModules();
        const module = await import('./InputManager.js');
        InputManager = module.InputManager;
        input = new InputManager();
    });

    describe('Initialization', () => {
        it('should initialize with correct default values', () => {
            expect(input.axes.throttle).toBe(0);
            expect(input.axes.brake).toBe(0);
            expect(input.axes.steer).toBe(0);
            expect(input.steerInput).toBe(0);
            expect(input.throttleInput).toBe(0);
            expect(input.brakeInput).toBe(0);
        });

        it('should have correct key mappings for driving controls', () => {
            expect(input.keyMap['KeyW']).toBe('throttle');
            expect(input.keyMap['ArrowUp']).toBe('throttle');
            expect(input.keyMap['KeyS']).toBe('brake');
            expect(input.keyMap['ArrowDown']).toBe('brake');
            expect(input.keyMap['KeyA']).toBe('steer_left');
            expect(input.keyMap['KeyD']).toBe('steer_right');
            expect(input.keyMap['Space']).toBe('handbrake');
            expect(input.keyMap['ShiftLeft']).toBe('boost');
            expect(input.keyMap['KeyC']).toBe('camera');
            expect(input.keyMap['KeyR']).toBe('reset');
        });

        it('should have gamepad mappings configured', () => {
            expect(input.gamepadMap.axes.throttle).toBe(5);
            expect(input.gamepadMap.axes.brake).toBe(2);
            expect(input.gamepadMap.axes.steer).toBe(0);
            expect(input.gamepadMap.buttons.handbrake).toBe(1);
            expect(input.gamepadMap.buttons.boost).toBe(5);
        });
    });

    describe('Keyboard Input', () => {
        it('should register key press', () => {
            const mockEvent = { code: 'KeyW', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);
            expect(input.isPressed('throttle')).toBe(true);
            expect(mockEvent.preventDefault).toHaveBeenCalled();
        });

        it('should register key release', () => {
            const mockEvent = { code: 'KeyW', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);
            input.onKeyUp(mockEvent);
            expect(input.isPressed('throttle')).toBe(false);
        });

        it('should update axes on key events', () => {
            const mockEvent = { code: 'KeyW', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);
            expect(input.axes.throttle).toBe(1);
            expect(input.throttleTarget).toBe(1);
        });

        it('should handle steering input - combined steering', () => {
            const leftEvent = { code: 'KeyA', preventDefault: vi.fn() };
            const rightEvent = { code: 'KeyD', preventDefault: vi.fn() };

            // Left steer
            input.onKeyDown(leftEvent);
            input.updateAxes();
            expect(input.steerTarget).toBe(-1);

            // Reset
            input.onKeyUp(leftEvent);
            input.updateAxes();
            expect(input.steerTarget).toBe(0);

            // Right steer
            input.onKeyDown(rightEvent);
            input.updateAxes();
            expect(input.steerTarget).toBe(1);
        });
    });

    describe('Axis Updates', () => {
        it('should update throttle axis from keyboard', () => {
            const mockEvent = { code: 'KeyW', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);
            input.updateAxes();
            expect(input.axes.throttle).toBe(1);
        });

        it('should update brake axis from keyboard', () => {
            const mockEvent = { code: 'KeyS', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);
            input.updateAxes();
            expect(input.axes.brake).toBe(1);
        });

        it('should reset axes when keys are released', () => {
            const throttleEvent = { code: 'KeyW', preventDefault: vi.fn() };
            input.onKeyDown(throttleEvent);
            input.onKeyUp(throttleEvent);
            input.updateAxes();
            expect(input.axes.throttle).toBe(0);
        });
    });

    describe('Smoothed Input', () => {
        it('should smoothly accelerate input over time', () => {
            const mockEvent = { code: 'KeyW', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);

            // Update with delta time
            input.update(0.016); // ~60fps frame

            expect(input.throttleInput).toBeGreaterThan(0);
            expect(input.throttleInput).toBeLessThan(1); // Not yet at full
        });

        it('should reach full input after sufficient time', () => {
            const mockEvent = { code: 'KeyW', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);

            // Simulate 1 second of input
            for (let i = 0; i < 100; i++) {
                input.update(0.016);
            }

            expect(input.throttleInput).toBeCloseTo(1, 2);
        });

        it('should snap near-zero values to zero', () => {
            input.steerInput = 0.01;
            input.axes.steer = 0; // Target is 0
            input.update(0.016);
            expect(input.steerInput).toBe(0);
        });
    });

    describe('Getter Methods', () => {
        it('should return throttle value', () => {
            const mockEvent = { code: 'KeyW', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);
            input.update(0.016);
            expect(input.getThrottle()).toBeGreaterThan(0);
        });

        it('should return brake value', () => {
            const mockEvent = { code: 'KeyS', preventDefault: vi.fn() };
            input.onKeyDown(mockEvent);
            input.update(0.016);
            expect(input.getBrake()).toBeGreaterThan(0);
        });

        it('should return steer angle with curve applied', () => {
            input.axes.steer = 0.5;
            input.steerTarget = 0.5;
            const steerAngle = input.getSteerAngle();
            expect(steerAngle).toBeGreaterThanOrEqual(-1);
            expect(steerAngle).toBeLessThanOrEqual(1);
        });

        it('should detect handbrake press', () => {
            expect(input.isPressed('handbrake')).toBe(false);

            const spaceEvent = { code: 'Space', preventDefault: vi.fn() };
            input.onKeyDown(spaceEvent);
            expect(input.isPressed('handbrake')).toBe(true);
        });

        it('should detect boost press', () => {
            expect(input.isPressed('boost')).toBe(false);

            const shiftEvent = { code: 'ShiftLeft', preventDefault: vi.fn() };
            input.onKeyDown(shiftEvent);
            expect(input.isPressed('boost')).toBe(true);
        });
    });

    describe('Gamepad Polling', () => {
        it('should handle disconnected gamepads gracefully', () => {
            expect(input.gamepadIndex).toBeNull();
            expect(input.gamepad).toBeNull();
        });
    });

    describe('Cleanup', () => {
        it('should have destroy method', () => {
            expect(typeof input.destroy).toBe('function');
        });
    });
});
