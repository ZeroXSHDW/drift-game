// Input Manager - Handles keyboard, gamepad, and touch input
import * as THREE from 'three';

export class InputManager {
    constructor() {
        this.keys = new Map();
        this.axes = {
            throttle: 0,
            brake: 0,
            steer: 0,
        };
        // Analog keyboard steering - ramps up/down instead of snapping to -1/0/1
        this.steerInput = 0; // current smoothed steer (-1 to 1)
        this.steerTarget = 0; // target steer from key state
        this.steerAccel = 10; // steer ramp-up speed per second (increased for faster response)
        this.steerDecay = 7; // steer ramp-down speed per second (increased for faster return)
        // Analog keyboard throttle/brake - ramps up/down instead of snapping to 0/1
        // Increased acceleration for snappier throttle response, kept decay moderate for control
        this.throttleInput = 0; // current smoothed throttle (0 to 1)
        this.throttleTarget = 0; // target throttle from key state
        this.brakeInput = 0; // current smoothed brake (0 to 1)
        this.brakeTarget = 0; // target brake from key state
        this.pedalAccel = 14; // pedal ramp-up speed per second (was 8)
        this.pedalDecay = 8; // pedal ramp-down speed per second (was 6)
        this.gamepadIndex = null;
        this.gamepad = null;

        // Bind event handlers for proper cleanup
        this._onKeyDown = this.onKeyDown.bind(this);
        this._onKeyUp = this.onKeyUp.bind(this);

        // Key mappings
        this.keyMap = {
            // Throttle
            KeyW: 'throttle',
            ArrowUp: 'throttle',
            // Brake
            KeyS: 'brake',
            ArrowDown: 'brake',
            // Steer left
            KeyA: 'steer_left',
            ArrowLeft: 'steer_left',
            // Steer right
            KeyD: 'steer_right',
            ArrowRight: 'steer_right',
            // Handbrake
            Space: 'handbrake',
            // Boost
            ShiftLeft: 'boost',
            ShiftRight: 'boost',
            // Camera
            KeyC: 'camera',
            // Reset
            KeyR: 'reset',
            // Menu
            Escape: 'menu',
        };

        // Gamepad button mappings (standard layout)
        this.gamepadMap = {
            // Axes
            axes: {
                throttle: 5, // RT
                brake: 2, // LT
                steer: 0, // Left stick X
            },
            // Buttons
            buttons: {
                handbrake: 1, // B / Circle
                boost: 5, // RB / R1
                camera: 3, // Y / Triangle
                reset: 2, // X / Square
                menu: 9, // Start / Options
            },
        };
    }

    onKeyDown(event) {
        const action = this.keyMap[event.code];
        if (action) {
            event.preventDefault();
            this.keys.set(action, true);
            this.updateAxes();
        }

        // Handle special keys
        if (event.code === 'Escape') {
            this.toggleMenu();
        }
    }

    onKeyUp(event) {
        const action = this.keyMap[event.code];
        if (action) {
            event.preventDefault();
            this.keys.set(action, false);
            this.updateAxes();
        }
    }

    updateAxes() {
        // Throttle - set target, smoothed in update()
        this.axes.throttle = this.keys.get('throttle') ? 1 : 0;
        this.throttleTarget = this.keys.get('throttle') ? 1 : 0;

        // Brake - set target, smoothed in update()
        this.axes.brake = this.keys.get('brake') ? 1 : 0;
        this.brakeTarget = this.keys.get('brake') ? 1 : 0;

        // Steer target (set by keys, smoothed in update())
        let steer = 0;
        if (this.keys.get('steer_left')) {
            steer -= 1;
        }
        if (this.keys.get('steer_right')) {
            steer += 1;
        }
        this.steerTarget = steer;
    }
    isPressed(action) {
        return this.keys.get(action) === true;
    }

    getAxis(axis) {
        // Check gamepad first
        if (this.gamepad) {
            const gpAxis = this.gamepadMap.axes[axis];
            if (gpAxis !== undefined && this.gamepad.axes[gpAxis] !== undefined) {
                let value = this.gamepad.axes[gpAxis];

                // Apply deadzone
                if (Math.abs(value) < 0.1) {
                    value = 0;
                }

                // Trigger axes are -1 to 1, convert to 0 to 1
                if (axis === 'throttle' || axis === 'brake') {
                    value = (value + 1) / 2;
                }

                return value;
            }
        }

        return this.axes[axis] || 0;
    }

    // Override steer axis to return smoothed analog input
    getSteerAxis() {
        if (this.gamepad) {
            const gpAxis = this.gamepadMap.axes.steer;
            if (gpAxis !== undefined && this.gamepad.axes[gpAxis] !== undefined) {
                let value = this.gamepad.axes[gpAxis];
                if (Math.abs(value) < 0.1) {
                    value = 0;
                }
                return value;
            }
        }
        return this.steerInput;
    }

    isGamepadPressed(action) {
        if (!this.gamepad) {
            return false;
        }

        const buttonIndex = this.gamepadMap.buttons[action];
        if (buttonIndex !== undefined && this.gamepad.buttons[buttonIndex]) {
            return this.gamepad.buttons[buttonIndex].pressed;
        }
        return false;
    }

    isAnyPressed(action) {
        return this.isPressed(action) || this.isGamepadPressed(action);
    }

    update(delta) {
        // Poll gamepad
        this.pollGamepad();

        // Smooth analog keyboard steering
        if (this.steerInput < this.steerTarget) {
            this.steerInput = Math.min(this.steerTarget, this.steerInput + this.steerAccel * delta);
        } else if (this.steerInput > this.steerTarget) {
            this.steerInput = Math.max(this.steerTarget, this.steerInput - this.steerDecay * delta);
        }
        // Snap near-zero to zero to avoid drift
        if (Math.abs(this.steerInput) < 0.02) {
            this.steerInput = 0;
        }

        // Smooth analog keyboard throttle
        if (this.throttleInput < this.throttleTarget) {
            this.throttleInput = Math.min(
                this.throttleTarget,
                this.throttleInput + this.pedalAccel * delta
            );
        } else if (this.throttleInput > this.throttleTarget) {
            this.throttleInput = Math.max(
                this.throttleTarget,
                this.throttleInput - this.pedalDecay * delta
            );
        }
        if (Math.abs(this.throttleInput) < 0.02) {
            this.throttleInput = 0;
        }

        // Smooth analog keyboard brake
        if (this.brakeInput < this.brakeTarget) {
            this.brakeInput = Math.min(this.brakeTarget, this.brakeInput + this.pedalAccel * delta);
        } else if (this.brakeInput > this.brakeTarget) {
            this.brakeInput = Math.max(this.brakeTarget, this.brakeInput - this.pedalDecay * delta);
        }
        if (Math.abs(this.brakeInput) < 0.02) {
            this.brakeInput = 0;
        }
    }

    pollGamepad() {
        const gamepads = navigator.getGamepads();

        // Find first connected gamepad
        if (this.gamepadIndex === null) {
            for (let i = 0; i < gamepads.length; i++) {
                if (gamepads[i]) {
                    this.gamepadIndex = i;
                    this.gamepad = gamepads[i];
                    console.warn('Gamepad connected:', this.gamepad.id);
                    break;
                }
            }
        } else if (this.gamepadIndex !== null) {
            this.gamepad = gamepads[this.gamepadIndex];
            if (!this.gamepad) {
                this.gamepadIndex = null;
                this.gamepad = null;
                console.warn('Gamepad disconnected');
            }
        }
    }

    getSteerAngle() {
        // Keyboard steering with smoothing
        let steer = this.getSteerAxis();

        // Apply steering curve for better control - more linear for easier drift control
        const steerSensitivity = 1.0;
        steer = Math.sign(steer) * Math.pow(Math.abs(steer), 0.85) * steerSensitivity;

        return steer;
    }

    getThrottle() {
        // Gamepad provides analog input directly
        if (this.gamepad) {
            return this.getAxis('throttle');
        }
        return this.throttleInput;
    }

    getBrake() {
        // Gamepad provides analog input directly
        if (this.gamepad) {
            return this.getAxis('brake');
        }
        return this.brakeInput;
    }

    getHandbrake() {
        return this.isAnyPressed('handbrake');
    }

    getBoost() {
        return this.isAnyPressed('boost');
    }

    getCameraToggle() {
        return this.isPressed('camera') || this.isGamepadPressed('camera');
    }

    getReset() {
        return this.isPressed('reset') || this.isGamepadPressed('reset');
    }

    getMenuToggle() {
        return this.isPressed('menu') || this.isGamepadPressed('menu');
    }

    toggleMenu() {
        const menu = document.getElementById('menu-screen');
        if (menu) {
            menu.classList.toggle('hidden');
        }
    }

    // Vibration support for gamepad
    vibrate(duration, strongMagnitude, weakMagnitude) {
        if (this.gamepad && this.gamepad.vibrationActuator) {
            this.gamepad.vibrationActuator
                .playEffect('dual-rumble', {
                    duration,
                    strongMagnitude: strongMagnitude || 0.5,
                    weakMagnitude: weakMagnitude || 0.3,
                })
                .catch(() => {});
        } else if (this.gamepad && this.gamepad.hapticActuators) {
            // Fallback for older API
            this.gamepad.hapticActuators.forEach(actuator => {
                if (actuator.type === 'vibration') {
                    actuator.pulse(strongMagnitude || 0.5, duration).catch(() => {});
                }
            });
        }
    }

    // Touch/mobile support
    setupTouchControls() {
        // Create virtual joystick and buttons for mobile
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
            navigator.userAgent
        );
        if (!isMobile) {
            return;
        }

        this.createMobileUI();
    }

    createMobileUI() {
        const container = document.createElement('div');
        container.id = 'mobile-controls';
        container.style.cssText = `
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            padding: 20px;
            display: flex;
            justify-content: space-between;
            pointer-events: none;
            z-index: 100;
        `;

        // Left side - steering
        const steerZone = document.createElement('div');
        steerZone.style.cssText = `
            width: 120px;
            height: 120px;
            background: rgba(255,255,255,0.1);
            border-radius: 60px;
            border: 2px solid rgba(255,107,53,0.5);
            touch-action: none;
        `;
        steerZone.id = 'steer-zone';

        // Right side - pedals
        const pedalContainer = document.createElement('div');
        pedalContainer.style.cssText = `
            display: flex;
            gap: 20px;
            align-items: flex-end;
        `;

        const brakeBtn = this.createMobileButton('Brake', 'brake');
        const gasBtn = this.createMobileButton('Gas', 'throttle');
        const handbrakeBtn = this.createMobileButton('HB', 'handbrake');

        pedalContainer.appendChild(brakeBtn);
        pedalContainer.appendChild(gasBtn);
        pedalContainer.appendChild(handbrakeBtn);

        container.appendChild(steerZone);
        container.appendChild(pedalContainer);
        document.body.appendChild(container);

        // Touch handlers
        this.setupTouchHandlers(steerZone, brakeBtn, gasBtn, handbrakeBtn);
    }

    createMobileButton(label, action) {
        const btn = document.createElement('button');
        btn.textContent = label;
        btn.style.cssText = `
            width: 80px;
            height: 80px;
            border-radius: 40px;
            background: rgba(255,107,53,0.3);
            border: 2px solid #ff6b35;
            color: white;
            font-weight: bold;
            touch-action: none;
            pointer-events: auto;
        `;
        btn.dataset.action = action;
        return btn;
    }

    setupTouchHandlers(steerZone, brakeBtn, gasBtn, handbrakeBtn) {
        let steerTouch = null;
        let steerCenter = { x: 0, y: 0 };

        steerZone.addEventListener(
            'touchstart',
            e => {
                e.preventDefault();
                const touch = e.touches[0];
                const rect = steerZone.getBoundingClientRect();
                steerCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
                steerTouch = touch.identifier;
                this.updateTouchSteer(touch, steerCenter);
            },
            { passive: false }
        );

        steerZone.addEventListener(
            'touchmove',
            e => {
                e.preventDefault();
                const touch = Array.from(e.touches).find(t => t.identifier === steerTouch);
                if (touch) {
                    this.updateTouchSteer(touch, steerCenter);
                }
            },
            { passive: false }
        );

        steerZone.addEventListener(
            'touchend',
            e => {
                e.preventDefault();
                const touch = Array.from(e.changedTouches).find(t => t.identifier === steerTouch);
                if (touch) {
                    steerTouch = null;
                    this.axes.steer = 0;
                    this.steerTarget = 0;
                }
            },
            { passive: false }
        );

        // Pedal buttons
        [brakeBtn, gasBtn, handbrakeBtn].forEach(btn => {
            const action = btn.dataset.action;

            btn.addEventListener(
                'touchstart',
                e => {
                    e.preventDefault();
                    this.keys.set(action, true);
                    this.updateAxes();
                },
                { passive: false }
            );

            btn.addEventListener(
                'touchend',
                e => {
                    e.preventDefault();
                    this.keys.set(action, false);
                    this.updateAxes();
                },
                { passive: false }
            );
        });
    }

    updateTouchSteer(touch, center) {
        const dx = touch.clientX - center.x;
        const dy = touch.clientY - center.y;
        const _dist = Math.sqrt(dx * dx + dy * dy);
        const maxDist = 60;

        const normalizedX = THREE.MathUtils.clamp(dx / maxDist, -1, 1);
        // Drive the same smoothed steer channel the keyboard uses, so
        // getSteerAxis() (read by the physics) actually sees touch steering.
        this.axes.steer = normalizedX;
        this.steerTarget = normalizedX;
    }

    // Cleanup
    destroy() {
        window.removeEventListener('keydown', this._onKeyDown);
        window.removeEventListener('keyup', this._onKeyUp);

        const mobileControls = document.getElementById('mobile-controls');
        if (mobileControls) {
            mobileControls.remove();
        }
    }
}
