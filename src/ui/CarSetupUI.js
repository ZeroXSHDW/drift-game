// Car Setup Tuning UI with Live Physics Preview
// Real-time suspension, diff, aero, tire pressure, brake bias adjustments
import * as _THREE from 'three';

export class CarSetupUI {
    constructor(renderer, physics, options = {}) {
        this.renderer = renderer;
        this.physics = physics;
        this.enabled = options.enabled !== false;
        this.visible = options.visible !== false;

        // Current setup (synced with physics)
        this.setup = this._getDefaultSetup();
        this.originalSetup = { ...this.setup };

        // UI elements
        this.container = null;
        this.tabs = {};
        this.panels = {};
        this.activeTab = 'suspension';

        // Live preview
        this.previewEnabled = true;
        this.previewVehicle = null;
        this.previewScene = null;
        this.previewCamera = null;
        this.previewRenderer = null;

        // Change tracking
        this.hasUnsavedChanges = false;
        this.changeCallbacks = [];

        // Presets
        this.presets = {
            street: this._getStreetPreset(),
            sport: this._getSportPreset(),
            drift: this._getDriftPreset(),
            track: this._getTrackPreset(),
            drag: this._getDragPreset(),
        };

        if (this.enabled) {
            this._createUI();
            this._syncFromPhysics();
        }
    }

    _getDefaultSetup() {
        return {
            // Suspension
            suspension: {
                frontSpringRate: 35000, // N/m
                rearSpringRate: 38000,
                frontDamperBump: 3500, // Ns/m
                frontDamperRebound: 4500,
                rearDamperBump: 3800,
                rearDamperRebound: 4800,
                frontAntiRollBar: 25000, // Nm/deg
                rearAntiRollBar: 20000,
                frontRideHeight: 0.12, // m
                rearRideHeight: 0.11,
                frontCamber: -1.5, // degrees
                rearCamber: -1.0,
                frontToe: 0.1, // degrees
                rearToe: 0.2,
                frontCaster: 5.5, // degrees
                bumpStopGap: 0.02,
                packers: 0.005,
            },

            // Differential
            differential: {
                type: 'lsd', // 'open', 'lsd', 'locked', 'torque_vectoring'
                preload: 50, // Nm
                rampAngleAccel: 45, // degrees
                rampAngleDecel: 35,
                clutchPack: 6, // number of clutches
                lockRatio: 0.6, // 0-1
                torqueVectoringBias: 0.5, // 0-1 (for TV diff)
            },

            // Aero
            aero: {
                frontSplitterHeight: 0.05, // m
                frontSplitterAngle: 5, // degrees
                rearWingAngle: 12, // degrees
                rearWingHeight: 0.15,
                diffuserAngle: 10,
                gurneyFlap: false,
                divePlanes: false,
                dragReduction: 0, // 0-1
            },

            // Tires
            tires: {
                compound: 'medium', // 'soft', 'medium', 'hard', 'wet', 'drift', 'semiSlick'
                frontPressure: 2.2, // bar
                rearPressure: 2.2,
                frontTempTarget: 90, // °C
                rearTempTarget: 95,
                staggerFront: 0, // mm
                staggerRear: 0,
            },

            // Brakes
            brakes: {
                brakeBias: 0.58, // 0-1 (front %)
                frontPadCompound: 'race', // 'street', 'sport', 'race', 'endurance'
                rearPadCompound: 'race',
                frontRotorSize: 355, // mm
                rearRotorSize: 330,
                brakeDucting: 0.7, // 0-1
            },

            // Drivetrain
            drivetrain: {
                diffType: 'lsd',
                finalDrive: 3.73,
                gearRatios: [3.5, 2.2, 1.5, 1.1, 0.9, 0.75],
                shiftRPM: 7800,
                launchRPM: 4500,
                launchControl: true,
                flatShift: false,
                revMatch: true,
            },

            // Steering
            steering: {
                ratio: 14.5, // :1
                maxAngle: 36, // degrees
                ackermann: 0.8, // 0-1
                speedSensitivity: 0.3, // 0-1
                forceFeedbackGain: 1.0,
            },

            // Engine
            engine: {
                boostTarget: 1.2, // bar
                boostRampRate: 0.5, // bar/s
                antiLag: false,
                fuelMap: 'race', // 'eco', 'street', 'sport', 'race'
                ignitionTiming: 0, // degrees BTDC
                revLimiter: 8200,
                launchRevLimit: 5000,
            },
        };
    }

    _getStreetPreset() {
        return {
            suspension: {
                ...this._getDefaultSetup().suspension,
                frontSpringRate: 25000,
                rearSpringRate: 28000,
                frontDamperBump: 2000,
                frontDamperRebound: 2500,
                rearDamperBump: 2200,
                rearDamperRebound: 2800,
                frontAntiRollBar: 15000,
                rearAntiRollBar: 12000,
                frontRideHeight: 0.15,
                rearRideHeight: 0.14,
                frontCamber: -0.5,
                rearCamber: -0.3,
            },
            differential: {
                ...this._getDefaultSetup().differential,
                type: 'open',
                preload: 10,
                lockRatio: 0.1,
            },
            aero: { ...this._getDefaultSetup().aero, rearWingAngle: 0, frontSplitterHeight: 0.1 },
            tires: {
                ...this._getDefaultSetup().tires,
                compound: 'medium',
                frontPressure: 2.4,
                rearPressure: 2.4,
            },
            brakes: {
                ...this._getDefaultSetup().brakes,
                brakeBias: 0.62,
                frontPadCompound: 'street',
                rearPadCompound: 'street',
            },
            drivetrain: { ...this._getDefaultSetup().drivetrain, diffType: 'open' },
            engine: { ...this._getDefaultSetup().engine, boostTarget: 0.8, fuelMap: 'street' },
        };
    }

    _getSportPreset() {
        return {
            suspension: {
                ...this._getDefaultSetup().suspension,
                frontSpringRate: 40000,
                rearSpringRate: 45000,
                frontDamperBump: 4000,
                frontDamperRebound: 5000,
                rearDamperBump: 4500,
                rearDamperRebound: 5500,
                frontAntiRollBar: 30000,
                rearAntiRollBar: 25000,
                frontRideHeight: 0.1,
                rearRideHeight: 0.09,
                frontCamber: -2.0,
                rearCamber: -1.5,
            },
            differential: {
                ...this._getDefaultSetup().differential,
                type: 'lsd',
                preload: 80,
                rampAngleAccel: 50,
                rampAngleDecel: 40,
                lockRatio: 0.7,
            },
            aero: { ...this._getDefaultSetup().aero, rearWingAngle: 8, frontSplitterHeight: 0.04 },
            tires: {
                ...this._getDefaultSetup().tires,
                compound: 'semiSlick',
                frontPressure: 2.1,
                rearPressure: 2.1,
            },
            brakes: {
                ...this._getDefaultSetup().brakes,
                brakeBias: 0.57,
                frontPadCompound: 'sport',
                rearPadCompound: 'sport',
            },
            drivetrain: {
                ...this._getDefaultSetup().drivetrain,
                diffType: 'lsd',
                finalDrive: 3.91,
            },
            engine: { ...this._getDefaultSetup().engine, boostTarget: 1.4, fuelMap: 'sport' },
        };
    }

    _getDriftPreset() {
        return {
            suspension: {
                ...this._getDefaultSetup().suspension,
                frontSpringRate: 45000,
                rearSpringRate: 40000,
                frontDamperBump: 5000,
                frontDamperRebound: 6000,
                rearDamperBump: 4500,
                rearDamperRebound: 5000,
                frontAntiRollBar: 35000,
                rearAntiRollBar: 15000,
                frontRideHeight: 0.08,
                rearRideHeight: 0.1,
                frontCamber: -4.0,
                rearCamber: -0.5,
                frontToe: 0.5,
                rearToe: -0.2,
                frontCaster: 7.0,
            },
            differential: {
                ...this._getDefaultSetup().differential,
                type: 'locked',
                preload: 200,
                rampAngleAccel: 60,
                rampAngleDecel: 60,
                lockRatio: 1.0,
            },
            aero: {
                ...this._getDefaultSetup().aero,
                rearWingAngle: 15,
                frontSplitterHeight: 0.03,
                gurneyFlap: true,
            },
            tires: {
                ...this._getDefaultSetup().tires,
                compound: 'drift',
                frontPressure: 1.8,
                rearPressure: 2.0,
            },
            brakes: {
                ...this._getDefaultSetup().brakes,
                brakeBias: 0.52,
                frontPadCompound: 'race',
                rearPadCompound: 'race',
                brakeDucting: 1.0,
            },
            drivetrain: {
                ...this._getDefaultSetup().drivetrain,
                diffType: 'locked',
                finalDrive: 4.11,
                shiftRPM: 8000,
            },
            steering: {
                ...this._getDefaultSetup().steering,
                ratio: 12.0,
                maxAngle: 55,
                ackermann: 0.5,
                speedSensitivity: 0.1,
            },
            engine: {
                ...this._getDefaultSetup().engine,
                boostTarget: 1.5,
                antiLag: true,
                revLimiter: 8500,
            },
        };
    }

    _getTrackPreset() {
        return {
            suspension: {
                ...this._getDefaultSetup().suspension,
                frontSpringRate: 50000,
                rearSpringRate: 55000,
                frontDamperBump: 5500,
                frontDamperRebound: 6500,
                rearDamperBump: 5000,
                rearDamperRebound: 6000,
                frontAntiRollBar: 40000,
                rearAntiRollBar: 30000,
                frontRideHeight: 0.06,
                rearRideHeight: 0.05,
                frontCamber: -3.5,
                rearCamber: -2.5,
                frontToe: 0.05,
                rearToe: 0.15,
            },
            differential: {
                ...this._getDefaultSetup().differential,
                type: 'lsd',
                preload: 100,
                rampAngleAccel: 40,
                rampAngleDecel: 30,
                lockRatio: 0.8,
            },
            aero: {
                ...this._getDefaultSetup().aero,
                rearWingAngle: 18,
                frontSplitterHeight: 0.02,
                diffuserAngle: 12,
                divePlanes: true,
            },
            tires: {
                ...this._getDefaultSetup().tires,
                compound: 'soft',
                frontPressure: 2.0,
                rearPressure: 2.0,
            },
            brakes: {
                ...this._getDefaultSetup().brakes,
                brakeBias: 0.55,
                frontPadCompound: 'endurance',
                rearPadCompound: 'endurance',
                frontRotorSize: 380,
                rearRotorSize: 355,
            },
            drivetrain: {
                ...this._getDefaultSetup().drivetrain,
                diffType: 'lsd',
                finalDrive: 4.3,
                shiftRPM: 8100,
            },
            engine: {
                ...this._getDefaultSetup().engine,
                boostTarget: 1.6,
                fuelMap: 'race',
                revLimiter: 8300,
            },
        };
    }

    _getDragPreset() {
        return {
            suspension: {
                ...this._getDefaultSetup().suspension,
                frontSpringRate: 30000,
                rearSpringRate: 50000,
                frontDamperBump: 3000,
                frontDamperRebound: 4000,
                rearDamperBump: 5000,
                rearDamperRebound: 6000,
                frontAntiRollBar: 10000,
                rearAntiRollBar: 40000,
                frontRideHeight: 0.14,
                rearRideHeight: 0.08,
                frontCamber: 0,
                rearCamber: -0.5,
            },
            differential: {
                ...this._getDefaultSetup().differential,
                type: 'locked',
                preload: 150,
                lockRatio: 1.0,
            },
            aero: {
                ...this._getDefaultSetup().aero,
                rearWingAngle: 0,
                frontSplitterHeight: 0.1,
                dragReduction: 1.0,
            },
            tires: {
                ...this._getDefaultSetup().tires,
                compound: 'soft',
                frontPressure: 1.6,
                rearPressure: 1.4,
            },
            brakes: { ...this._getDefaultSetup().brakes, brakeBias: 0.65, brakeDucting: 0.3 },
            drivetrain: {
                ...this._getDefaultSetup().drivetrain,
                diffType: 'locked',
                finalDrive: 3.55,
                launchRPM: 6000,
                launchControl: true,
            },
            engine: {
                ...this._getDefaultSetup().engine,
                boostTarget: 2.0,
                antiLag: true,
                launchRevLimit: 6500,
            },
        };
    }

    _createUI() {
        this.container = document.createElement('div');
        this.container.id = 'car-setup-ui';
        this.container.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 900px;
            max-height: 85vh;
            background: rgba(8, 44, 81, 0.98);
            border: 2px solid #005ab6;
            border-radius: 6px;
            font-family: 'Tahoma', 'Verdana', sans-serif;
            font-size: 12px;
            color: #e0e0e0;
            z-index: 10001;
            display: none;
            flex-direction: column;
            overflow: hidden;
            box-shadow: 0 0 30px rgba(0, 90, 182, 0.4);
        `;

        // Header
        const header = document.createElement('div');
        header.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 12px 16px;
            background: linear-gradient(135deg, #082c51 0%, #003d6b 100%);
            border-bottom: 2px solid #005ab6;
        `;
        header.innerHTML = `
            <div style="display: flex; align-items: center; gap: 12px;">
                <span style="font-size: 16px; font-weight: bold; color: #00d4ff; text-transform: uppercase; letter-spacing: 2px;">Car Setup</span>
                <span style="font-size: 11px; color: #888; text-transform: uppercase;">v2.0</span>
            </div>
            <div style="display: flex; gap: 8px;">
                <select id="setup-preset" style="background: #002b4a; border: 1px solid #005ab6; color: #e0e0e0; padding: 6px 12px; border-radius: 3px; font-size: 11px;">
                    <option value="">-- Select Preset --</option>
                    <option value="street">Street</option>
                    <option value="sport">Sport</option>
                    <option value="drift">Drift</option>
                    <option value="track">Track</option>
                    <option value="drag">Drag</option>
                </select>
                <button id="setup-apply-preset" style="background: #005ab6; border: 1px solid #00aaff; color: #fff; padding: 6px 12px; border-radius: 3px; cursor: pointer; font-size: 11px;">Load</button>
                <button id="setup-save" style="background: #007a33; border: 1px solid #00cc44; color: #fff; padding: 6px 12px; border-radius: 3px; cursor: pointer; font-size: 11px;">Save</button>
                <button id="setup-reset" style="background: #7a3300; border: 1px solid #cc6600; color: #fff; padding: 6px 12px; border-radius: 3px; cursor: pointer; font-size: 11px;">Reset</button>
                <button id="setup-close" style="background: #7a0000; border: 1px solid #cc0000; color: #fff; padding: 6px 12px; border-radius: 3px; cursor: pointer; font-size: 11px;">✕</button>
            </div>
        `;
        this.container.appendChild(header);

        // Tab bar
        const tabBar = document.createElement('div');
        tabBar.style.cssText = `
            display: flex;
            background: #002b4a;
            border-bottom: 1px solid #005ab6;
            overflow-x: auto;
        `;

        const tabs = [
            { id: 'suspension', label: 'SUSPENSION', icon: '⚙' },
            { id: 'differential', label: 'DIFFERENTIAL', icon: '⚙' },
            { id: 'aero', label: 'AERODYNAMICS', icon: '🏎' },
            { id: 'tires', label: 'TIRES', icon: '🔘' },
            { id: 'brakes', label: 'BRAKES', icon: '🛑' },
            { id: 'drivetrain', label: 'DRIVETRAIN', icon: '⚡' },
            { id: 'steering', label: 'STEERING', icon: '🎮' },
            { id: 'engine', label: 'ENGINE', icon: '🔧' },
        ];

        tabs.forEach(tab => {
            const btn = document.createElement('button');
            btn.id = `tab-${tab.id}`;
            btn.dataset.tab = tab.id;
            btn.style.cssText = `
                flex: 1;
                min-width: 100px;
                padding: 10px 16px;
                background: transparent;
                border: none;
                border-right: 1px solid #005ab6;
                color: #888;
                font-size: 11px;
                font-weight: bold;
                text-transform: uppercase;
                cursor: pointer;
                transition: all 0.2s;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
            `;
            btn.innerHTML = `<span>${tab.icon}</span>${tab.label}`;
            btn.addEventListener('click', () => this._switchTab(tab.id));
            btn.addEventListener('mouseenter', () => (btn.style.color = '#00d4ff'));
            btn.addEventListener(
                'mouseleave',
                () => (btn.style.color = this.activeTab === tab.id ? '#00d4ff' : '#888')
            );
            tabBar.appendChild(btn);
            this.tabs[tab.id] = btn;
        });

        this.container.appendChild(tabBar);

        // Content area
        const content = document.createElement('div');
        content.style.cssText = `
            flex: 1;
            overflow: auto;
            padding: 16px;
            display: flex;
            gap: 16px;
        `;

        // Left panel - controls
        const leftPanel = document.createElement('div');
        leftPanel.style.cssText = `
            flex: 1;
            min-width: 0;
            max-width: 500px;
        `;
        leftPanel.id = 'setup-left-panel';
        content.appendChild(leftPanel);

        // Right panel - live preview/telemetry
        const rightPanel = document.createElement('div');
        rightPanel.style.cssText = `
            flex: 1;
            min-width: 0;
            max-width: 350px;
            background: rgba(0, 0, 0, 0.3);
            border: 1px solid #005ab6;
            border-radius: 4px;
            padding: 12px;
            display: flex;
            flex-direction: column;
        `;
        rightPanel.innerHTML = `
            <div style="font-size: 11px; font-weight: bold; color: #00d4ff; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #005ab6;">LIVE PREVIEW</div>
            <div id="setup-preview-canvas" style="flex: 1; min-height: 300px; background: #000;"></div>
            <div id="setup-preview-stats" style="margin-top: 12px; font-size: 11px; color: #aaa;"></div>
        `;
        content.appendChild(rightPanel);

        this.container.appendChild(content);

        // Create tab panels
        this._createTabPanels(leftPanel);

        // Event listeners
        this._attachEventListeners();

        document.body.appendChild(this.container);

        // Show first tab
        this._switchTab('suspension');
    }

    _createTabPanels(parent) {
        const tabConfigs = {
            suspension: this._createSuspensionPanel(),
            differential: this._createDifferentialPanel(),
            aero: this._createAeroPanel(),
            tires: this._createTiresPanel(),
            brakes: this._createBrakesPanel(),
            drivetrain: this._createDrivetrainPanel(),
            steering: this._createSteeringPanel(),
            engine: this._createEnginePanel(),
        };

        Object.entries(tabConfigs).forEach(([id, panel]) => {
            panel.id = `panel-${id}`;
            panel.style.display = 'none';
            parent.appendChild(panel);
            this.panels[id] = panel;
        });
    }

    _createControl(label, type, key, options = {}) {
        const wrapper = document.createElement('div');
        wrapper.style.cssText = `
            margin-bottom: 12px;
            padding: 8px;
            background: rgba(0, 43, 74, 0.5);
            border: 1px solid rgba(0, 90, 182, 0.3);
            border-radius: 3px;
            transition: border-color 0.2s;
        `;

        if (options.category) {
            wrapper.dataset.category = options.category;
        }

        let inputHtml = '';
        const value = this._getNestedValue(this.setup, key);
        const min = options.min !== undefined ? options.min : 0;
        const max = options.max !== undefined ? options.max : 100;
        const step = options.step !== undefined ? options.step : 1;
        const unit = options.unit || '';

        if (type === 'range') {
            inputHtml = `
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 6px;">
                    <span style="width: 180px; font-size: 11px; color: #ccc;">${label}</span>
                    <input type="range" id="setup-${key}" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${value}" style="flex: 1; accent-color: #00aaff;">
                    <span id="setup-${key}-value" style="width: 60px; text-align: right; font-family: monospace; color: #00d4ff;">${value}${unit}</span>
                </div>
            `;
        } else if (type === 'select') {
            const optionsHtml = options.choices
                .map(
                    c =>
                        `<option value="${c.value}" ${c.value === value ? 'selected' : ''}>${c.label}</option>`
                )
                .join('');
            inputHtml = `
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="width: 180px; font-size: 11px; color: #ccc;">${label}</span>
                    <select id="setup-${key}" data-key="${key}" style="flex: 1; background: #002b4a; border: 1px solid #005ab6; color: #e0e0e0; padding: 6px; border-radius: 3px; font-size: 11px;">
                        ${optionsHtml}
                    </select>
                </div>
            `;
        } else if (type === 'checkbox') {
            inputHtml = `
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="width: 180px; font-size: 11px; color: #ccc;">${label}</span>
                    <label style="display: flex; align-items: center; gap: 8px; cursor: pointer;">
                        <input type="checkbox" id="setup-${key}" data-key="${key}" ${value ? 'checked' : ''} style="accent-color: #00aaff;">
                        <span style="font-size: 11px;">Enabled</span>
                    </label>
                </div>
            `;
        } else if (type === 'button') {
            inputHtml = `
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span style="width: 180px; font-size: 11px; color: #ccc;">${label}</span>
                    <button id="setup-${key}" data-key="${key}" style="background: #005ab6; border: 1px solid #00aaff; color: #fff; padding: 6px 12px; border-radius: 3px; cursor: pointer; font-size: 11px;">${options.buttonText || 'Apply'}</button>
                </div>
            `;
        }

        wrapper.innerHTML = inputHtml;

        // Add hover effect
        wrapper.addEventListener('mouseenter', () => (wrapper.style.borderColor = '#00aaff'));
        wrapper.addEventListener(
            'mouseleave',
            () => (wrapper.style.borderColor = 'rgba(0, 90, 182, 0.3)')
        );

        return wrapper;
    }

    _createCategory(title, controls) {
        const container = document.createElement('div');
        container.style.cssText = `
            margin-bottom: 16px;
        `;

        const titleEl = document.createElement('div');
        titleEl.style.cssText = `
            font-size: 11px;
            font-weight: bold;
            color: #00d4ff;
            text-transform: uppercase;
            letter-spacing: 1px;
            padding: 8px 0;
            border-bottom: 1px solid #005ab6;
            margin-bottom: 8px;
        `;
        titleEl.textContent = title;
        container.appendChild(titleEl);

        controls.forEach(control => container.appendChild(control));

        return container;
    }

    _createSuspensionPanel() {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding-right: 16px;';

        panel.appendChild(
            this._createCategory('SPRINGS & DAMPERS', [
                this._createControl('Front Spring Rate', 'range', 'suspension.frontSpringRate', {
                    min: 10000,
                    max: 80000,
                    step: 1000,
                    unit: ' N/m',
                }),
                this._createControl('Rear Spring Rate', 'range', 'suspension.rearSpringRate', {
                    min: 10000,
                    max: 80000,
                    step: 1000,
                    unit: ' N/m',
                }),
                this._createControl('Front Bump Damping', 'range', 'suspension.frontDamperBump', {
                    min: 500,
                    max: 10000,
                    step: 100,
                    unit: ' Ns/m',
                }),
                this._createControl(
                    'Front Rebound Damping',
                    'range',
                    'suspension.frontDamperRebound',
                    { min: 500, max: 12000, step: 100, unit: ' Ns/m' }
                ),
                this._createControl('Rear Bump Damping', 'range', 'suspension.rearDamperBump', {
                    min: 500,
                    max: 10000,
                    step: 100,
                    unit: ' Ns/m',
                }),
                this._createControl(
                    'Rear Rebound Damping',
                    'range',
                    'suspension.rearDamperRebound',
                    { min: 500, max: 12000, step: 100, unit: ' Ns/m' }
                ),
            ])
        );

        panel.appendChild(
            this._createCategory('ANTI-ROLL BARS', [
                this._createControl('Front ARB Stiffness', 'range', 'suspension.frontAntiRollBar', {
                    min: 5000,
                    max: 60000,
                    step: 1000,
                    unit: ' Nm/deg',
                }),
                this._createControl('Rear ARB Stiffness', 'range', 'suspension.rearAntiRollBar', {
                    min: 5000,
                    max: 60000,
                    step: 1000,
                    unit: ' Nm/deg',
                }),
            ])
        );

        panel.appendChild(
            this._createCategory('RIDE HEIGHT & ALIGNMENT', [
                this._createControl('Front Ride Height', 'range', 'suspension.frontRideHeight', {
                    min: 0.02,
                    max: 0.2,
                    step: 0.005,
                    unit: ' m',
                }),
                this._createControl('Rear Ride Height', 'range', 'suspension.rearRideHeight', {
                    min: 0.02,
                    max: 0.2,
                    step: 0.005,
                    unit: ' m',
                }),
                this._createControl('Front Camber', 'range', 'suspension.frontCamber', {
                    min: -6,
                    max: 2,
                    step: 0.1,
                    unit: '°',
                }),
                this._createControl('Rear Camber', 'range', 'suspension.rearCamber', {
                    min: -6,
                    max: 2,
                    step: 0.1,
                    unit: '°',
                }),
                this._createControl('Front Toe', 'range', 'suspension.frontToe', {
                    min: -2,
                    max: 2,
                    step: 0.05,
                    unit: '°',
                }),
                this._createControl('Rear Toe', 'range', 'suspension.rearToe', {
                    min: -2,
                    max: 2,
                    step: 0.05,
                    unit: '°',
                }),
                this._createControl('Caster Angle', 'range', 'suspension.frontCaster', {
                    min: 0,
                    max: 10,
                    step: 0.1,
                    unit: '°',
                }),
            ])
        );

        panel.appendChild(
            this._createCategory('BUMP STOPS', [
                this._createControl('Bump Stop Gap', 'range', 'suspension.bumpStopGap', {
                    min: 0,
                    max: 0.05,
                    step: 0.001,
                    unit: ' m',
                }),
                this._createControl('Packers', 'range', 'suspension.packers', {
                    min: 0,
                    max: 0.02,
                    step: 0.001,
                    unit: ' m',
                }),
            ])
        );

        return panel;
    }

    _createDifferentialPanel() {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding-right: 16px;';

        panel.appendChild(
            this._createCategory('DIFFERENTIAL TYPE', [
                this._createControl('Diff Type', 'select', 'differential.type', {
                    choices: [
                        { value: 'open', label: 'Open' },
                        { value: 'lsd', label: 'Limited Slip (Clutch)' },
                        { value: 'locked', label: 'Locked/Spool' },
                        { value: 'torque_vectoring', label: 'Torque Vectoring' },
                    ],
                }),
                this._createControl('Preload', 'range', 'differential.preload', {
                    min: 0,
                    max: 300,
                    step: 10,
                    unit: ' Nm',
                }),
                this._createControl('Lock Ratio', 'range', 'differential.lockRatio', {
                    min: 0,
                    max: 1,
                    step: 0.05,
                    unit: '',
                }),
                this._createControl('Accel Ramp Angle', 'range', 'differential.rampAngleAccel', {
                    min: 20,
                    max: 70,
                    step: 1,
                    unit: '°',
                }),
                this._createControl('Decel Ramp Angle', 'range', 'differential.rampAngleDecel', {
                    min: 20,
                    max: 70,
                    step: 1,
                    unit: '°',
                }),
                this._createControl('Clutch Packs', 'range', 'differential.clutchPack', {
                    min: 2,
                    max: 12,
                    step: 1,
                    unit: '',
                }),
                this._createControl(
                    'Torque Vectoring Bias',
                    'range',
                    'differential.torqueVectoringBias',
                    { min: 0, max: 1, step: 0.05, unit: '' }
                ),
            ])
        );

        return panel;
    }

    _createAeroPanel() {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding-right: 16px;';

        panel.appendChild(
            this._createCategory('FRONT AERO', [
                this._createControl('Splitter Height', 'range', 'aero.frontSplitterHeight', {
                    min: 0.01,
                    max: 0.15,
                    step: 0.005,
                    unit: ' m',
                }),
                this._createControl('Splitter Angle', 'range', 'aero.frontSplitterAngle', {
                    min: -5,
                    max: 15,
                    step: 1,
                    unit: '°',
                }),
                this._createControl('Dive Planes', 'checkbox', 'aero.divePlanes'),
                this._createControl('Gurney Flap', 'checkbox', 'aero.gurneyFlap'),
            ])
        );

        panel.appendChild(
            this._createCategory('REAR AERO', [
                this._createControl('Wing Angle', 'range', 'aero.rearWingAngle', {
                    min: 0,
                    max: 30,
                    step: 1,
                    unit: '°',
                }),
                this._createControl('Wing Height', 'range', 'aero.rearWingHeight', {
                    min: 0.05,
                    max: 0.3,
                    step: 0.01,
                    unit: ' m',
                }),
                this._createControl('Diffuser Angle', 'range', 'aero.diffuserAngle', {
                    min: 5,
                    max: 18,
                    step: 1,
                    unit: '°',
                }),
            ])
        );

        panel.appendChild(
            this._createCategory('DRAG REDUCTION', [
                this._createControl('DRS / Drag Reduction', 'range', 'aero.dragReduction', {
                    min: 0,
                    max: 1,
                    step: 0.1,
                    unit: '',
                }),
            ])
        );

        return panel;
    }

    _createTiresPanel() {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding-right: 16px;';

        panel.appendChild(
            this._createCategory('COMPOUND & PRESSURE', [
                this._createControl('Tire Compound', 'select', 'tires.compound', {
                    choices: [
                        { value: 'soft', label: 'Soft' },
                        { value: 'medium', label: 'Medium' },
                        { value: 'hard', label: 'Hard' },
                        { value: 'wet', label: 'Wet' },
                        { value: 'drift', label: 'Drift Spec' },
                        { value: 'semiSlick', label: 'Semi-Slick' },
                    ],
                }),
                this._createControl('Front Pressure', 'range', 'tires.frontPressure', {
                    min: 1.2,
                    max: 3.0,
                    step: 0.05,
                    unit: ' bar',
                }),
                this._createControl('Rear Pressure', 'range', 'tires.rearPressure', {
                    min: 1.2,
                    max: 3.0,
                    step: 0.05,
                    unit: ' bar',
                }),
                this._createControl('Front Temp Target', 'range', 'tires.frontTempTarget', {
                    min: 60,
                    max: 120,
                    step: 1,
                    unit: '°C',
                }),
                this._createControl('Rear Temp Target', 'range', 'tires.rearTempTarget', {
                    min: 60,
                    max: 120,
                    step: 1,
                    unit: '°C',
                }),
            ])
        );

        panel.appendChild(
            this._createCategory('STAGGER', [
                this._createControl('Front Stagger', 'range', 'tires.staggerFront', {
                    min: -10,
                    max: 10,
                    step: 1,
                    unit: ' mm',
                }),
                this._createControl('Rear Stagger', 'range', 'tires.staggerRear', {
                    min: -10,
                    max: 10,
                    step: 1,
                    unit: ' mm',
                }),
            ])
        );

        return panel;
    }

    _createBrakesPanel() {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding-right: 16px;';

        panel.appendChild(
            this._createCategory('BRAKE BALANCE', [
                this._createControl('Brake Bias (Front %)', 'range', 'brakes.brakeBias', {
                    min: 0.4,
                    max: 0.7,
                    step: 0.01,
                    unit: '',
                }),
                this._createControl('Front Pad Compound', 'select', 'brakes.frontPadCompound', {
                    choices: [
                        { value: 'street', label: 'Street' },
                        { value: 'sport', label: 'Sport' },
                        { value: 'race', label: 'Race' },
                        { value: 'endurance', label: 'Endurance' },
                    ],
                }),
                this._createControl('Rear Pad Compound', 'select', 'brakes.rearPadCompound', {
                    choices: [
                        { value: 'street', label: 'Street' },
                        { value: 'sport', label: 'Sport' },
                        { value: 'race', label: 'Race' },
                        { value: 'endurance', label: 'Endurance' },
                    ],
                }),
            ])
        );

        panel.appendChild(
            this._createCategory('ROTORS & COOLING', [
                this._createControl('Front Rotor Size', 'range', 'brakes.frontRotorSize', {
                    min: 280,
                    max: 420,
                    step: 1,
                    unit: ' mm',
                }),
                this._createControl('Rear Rotor Size', 'range', 'brakes.rearRotorSize', {
                    min: 260,
                    max: 380,
                    step: 1,
                    unit: ' mm',
                }),
                this._createControl('Brake Ducting', 'range', 'brakes.brakeDucting', {
                    min: 0,
                    max: 1,
                    step: 0.1,
                    unit: '',
                }),
            ])
        );

        return panel;
    }

    _createDrivetrainPanel() {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding-right: 16px;';

        panel.appendChild(
            this._createCategory('GEARING', [
                this._createControl('Final Drive', 'range', 'drivetrain.finalDrive', {
                    min: 2.5,
                    max: 5.5,
                    step: 0.01,
                    unit: '',
                }),
                this._createControl('1st Gear', 'range', 'drivetrain.gearRatios.0', {
                    min: 2.0,
                    max: 4.5,
                    step: 0.01,
                    unit: '',
                }),
                this._createControl('2nd Gear', 'range', 'drivetrain.gearRatios.1', {
                    min: 1.3,
                    max: 3.0,
                    step: 0.01,
                    unit: '',
                }),
                this._createControl('3rd Gear', 'range', 'drivetrain.gearRatios.2', {
                    min: 1.0,
                    max: 2.0,
                    step: 0.01,
                    unit: '',
                }),
                this._createControl('4th Gear', 'range', 'drivetrain.gearRatios.3', {
                    min: 0.8,
                    max: 1.5,
                    step: 0.01,
                    unit: '',
                }),
                this._createControl('5th Gear', 'range', 'drivetrain.gearRatios.4', {
                    min: 0.6,
                    max: 1.2,
                    step: 0.01,
                    unit: '',
                }),
                this._createControl('6th Gear', 'range', 'drivetrain.gearRatios.5', {
                    min: 0.5,
                    max: 1.0,
                    step: 0.01,
                    unit: '',
                }),
            ])
        );

        panel.appendChild(
            this._createCategory('SHIFTING', [
                this._createControl('Shift RPM', 'range', 'drivetrain.shiftRPM', {
                    min: 5000,
                    max: 9000,
                    step: 100,
                    unit: '',
                }),
                this._createControl('Launch RPM', 'range', 'drivetrain.launchRPM', {
                    min: 2000,
                    max: 7000,
                    step: 100,
                    unit: '',
                }),
                this._createControl('Launch Control', 'checkbox', 'drivetrain.launchControl'),
                this._createControl('Flat Shift', 'checkbox', 'drivetrain.flatShift'),
                this._createControl('Rev Match', 'checkbox', 'drivetrain.revMatch'),
            ])
        );

        return panel;
    }

    _createSteeringPanel() {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding-right: 16px;';

        panel.appendChild(
            this._createCategory('GEOMETRY', [
                this._createControl('Steering Ratio', 'range', 'steering.ratio', {
                    min: 10,
                    max: 20,
                    step: 0.1,
                    unit: ':1',
                }),
                this._createControl('Max Steering Angle', 'range', 'steering.maxAngle', {
                    min: 25,
                    max: 60,
                    step: 1,
                    unit: '°',
                }),
                this._createControl('Ackermann', 'range', 'steering.ackermann', {
                    min: 0,
                    max: 1,
                    step: 0.05,
                    unit: '',
                }),
            ])
        );

        panel.appendChild(
            this._createCategory('FEEL', [
                this._createControl('Speed Sensitivity', 'range', 'steering.speedSensitivity', {
                    min: 0,
                    max: 1,
                    step: 0.05,
                    unit: '',
                }),
                this._createControl('Force Feedback Gain', 'range', 'steering.forceFeedbackGain', {
                    min: 0.2,
                    max: 2.0,
                    step: 0.1,
                    unit: '',
                }),
            ])
        );

        return panel;
    }

    _createEnginePanel() {
        const panel = document.createElement('div');
        panel.style.cssText = 'padding-right: 16px;';

        panel.appendChild(
            this._createCategory('BOOST & FUEL', [
                this._createControl('Boost Target', 'range', 'engine.boostTarget', {
                    min: 0.5,
                    max: 2.5,
                    step: 0.1,
                    unit: ' bar',
                }),
                this._createControl('Boost Ramp Rate', 'range', 'engine.boostRampRate', {
                    min: 0.1,
                    max: 2.0,
                    step: 0.1,
                    unit: ' bar/s',
                }),
                this._createControl('Anti-Lag', 'checkbox', 'engine.antiLag'),
                this._createControl('Fuel Map', 'select', 'engine.fuelMap', {
                    choices: [
                        { value: 'eco', label: 'Economy' },
                        { value: 'street', label: 'Street' },
                        { value: 'sport', label: 'Sport' },
                        { value: 'race', label: 'Race' },
                    ],
                }),
            ])
        );

        panel.appendChild(
            this._createCategory('IGNITION & LIMITS', [
                this._createControl('Ignition Timing', 'range', 'engine.ignitionTiming', {
                    min: -10,
                    max: 10,
                    step: 1,
                    unit: '° BTDC',
                }),
                this._createControl('Rev Limiter', 'range', 'engine.revLimiter', {
                    min: 6000,
                    max: 9500,
                    step: 100,
                    unit: ' RPM',
                }),
                this._createControl('Launch Rev Limit', 'range', 'engine.launchRevLimit', {
                    min: 3000,
                    max: 7000,
                    step: 100,
                    unit: ' RPM',
                }),
            ])
        );

        return panel;
    }

    _attachEventListeners() {
        // Range inputs
        this.container.querySelectorAll('input[type="range"]').forEach(input => {
            input.addEventListener('input', e => {
                const key = e.target.dataset.key;
                const value = parseFloat(e.target.value);
                this._setNestedValue(this.setup, key, value);
                this._updateValueDisplay(key, value);
                this._onSetupChange(key, value);
            });

            input.addEventListener('change', _e => {
                this.hasUnsavedChanges = true;
                this._updateSaveButton();
            });
        });

        // Select inputs
        this.container.querySelectorAll('select').forEach(select => {
            select.addEventListener('change', e => {
                const key = e.target.dataset.key;
                const value = e.target.value;
                this._setNestedValue(this.setup, key, value);
                this._onSetupChange(key, value);
                this.hasUnsavedChanges = true;
                this._updateSaveButton();
            });
        });

        // Checkboxes
        this.container.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.addEventListener('change', e => {
                const key = e.target.dataset.key;
                const value = e.target.checked;
                this._setNestedValue(this.setup, key, value);
                this._onSetupChange(key, value);
                this.hasUnsavedChanges = true;
                this._updateSaveButton();
            });
        });

        // Preset selector
        this.container.querySelector('#setup-preset').addEventListener('change', e => {
            const presetName = e.target.value;
            if (presetName && this.presets[presetName]) {
                this.loadPreset(presetName);
            }
        });

        this.container.querySelector('#setup-apply-preset').addEventListener('click', () => {
            const presetName = this.container.querySelector('#setup-preset').value;
            if (presetName) {
                this.loadPreset(presetName);
            }
        });

        this.container
            .querySelector('#setup-save')
            .addEventListener('click', () => this.saveSetup());
        this.container
            .querySelector('#setup-reset')
            .addEventListener('click', () => this.resetSetup());
        this.container.querySelector('#setup-close').addEventListener('click', () => this.hide());

        // Keyboard shortcuts
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && this.visible) {
                this.hide();
            }
            if (e.key === 'F3' && !e.ctrlKey) {
                this.toggle();
            }
        });
    }

    _switchTab(tabId) {
        this.activeTab = tabId;

        Object.entries(this.tabs).forEach(([id, btn]) => {
            btn.style.background = id === tabId ? 'rgba(0, 212, 255, 0.1)' : 'transparent';
            btn.style.color = id === tabId ? '#00d4ff' : '#888';
        });

        Object.entries(this.panels).forEach(([id, panel]) => {
            panel.style.display = id === tabId ? 'block' : 'none';
        });
    }

    _getNestedValue(obj, path) {
        return path.split('.').reduce((o, k) => o?.[k], obj);
    }

    _setNestedValue(obj, path, value) {
        const keys = path.split('.');
        const lastKey = keys.pop();
        const target = keys.reduce((o, k) => o[k], obj);
        if (target) {
            target[lastKey] = value;
        }
    }

    _updateValueDisplay(key, value) {
        const display = this.container.querySelector(`#setup-${key}-value`);
        if (display) {
            const unitMatch = key.match(
                /(pressure|height|gap|packers|angle|camber|toe|caster|ratio|bias|boost|rpm|pressure|temp|angle)$/i
            );
            const unit = unitMatch
                ? ' ' +
                  (key.includes('pressure') || key.includes('boost')
                      ? 'bar'
                      : key.includes('temp')
                        ? '°C'
                        : key.includes('rpm')
                          ? ''
                          : '°')
                : '';
            display.textContent = `${Number(value).toFixed(unit.includes('bar') || unit.includes('°C') ? 2 : unit.includes('°') ? 1 : 2)}${unit.trim()}`;
        }
    }

    _onSetupChange(key, value) {
        if (this.previewEnabled) {
            this._applyToPhysics(key, value);
        }

        this.changeCallbacks.forEach(cb => cb(key, value, this.setup));
    }

    _applyToPhysics(key, value) {
        if (!this.physics) {
            return;
        }

        // Map setup keys to physics properties
        const physicsMap = {
            'suspension.frontSpringRate': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.frontSpringRate = value;
                }
            },
            'suspension.rearSpringRate': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.rearSpringRate = value;
                }
            },
            'suspension.frontDamperBump': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.frontDamperBump = value;
                }
            },
            'suspension.frontDamperRebound': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.frontDamperRebound = value;
                }
            },
            'suspension.rearDamperBump': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.rearDamperBump = value;
                }
            },
            'suspension.rearDamperRebound': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.rearDamperRebound = value;
                }
            },
            'suspension.frontAntiRollBar': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.frontAntiRollBar = value;
                }
            },
            'suspension.rearAntiRollBar': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.rearAntiRollBar = value;
                }
            },
            'suspension.frontRideHeight': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.frontRideHeight = value;
                }
            },
            'suspension.rearRideHeight': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.rearRideHeight = value;
                }
            },
            'suspension.frontCamber': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.frontCamber = value;
                }
            },
            'suspension.rearCamber': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.rearCamber = value;
                }
            },
            'suspension.frontToe': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.frontToe = value;
                }
            },
            'suspension.rearToe': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.rearToe = value;
                }
            },
            'suspension.frontCaster': () => {
                if (this.physics.suspension) {
                    this.physics.suspension.frontCaster = value;
                }
            },
            'differential.type': () => {
                this.physics.setDiffType?.(value);
            },
            'differential.preload': () => {
                this.physics.setDiffPreload?.(value);
            },
            'differential.lockRatio': () => {
                this.physics.setDiffLockRatio?.(value);
            },
            'tires.compound': () => {
                this.physics.setTireCompound?.(value);
            },
            'tires.frontPressure': () => {
                this.physics.setTirePressure?.(value, this.setup?.tires?.rearPressure);
            },
            'tires.rearPressure': () => {
                this.physics.setTirePressure?.(this.setup?.tires?.frontPressure, value);
            },
            'brakes.brakeBias': () => {
                this.physics.brakeBias = value;
            },
            'steering.ratio': () => {
                this.physics.steeringRatio = value;
            },
            'steering.maxAngle': () => {
                this.physics.maxSteerAngle = (value * Math.PI) / 180;
            },
            'engine.boostTarget': () => {
                this.physics.boostTarget = value;
            },
        };

        if (physicsMap[key]) {
            physicsMap[key]();
        }
    }

    _syncFromPhysics() {
        if (!this.physics) {
            return;
        }

        // Sync physics values to setup
        if (this.physics.suspension && this.setup && this.setup.suspension) {
            this.setup.suspension.frontSpringRate =
                this.physics.suspension.frontSpringRate || this.setup.suspension.frontSpringRate;
            this.setup.suspension.rearSpringRate =
                this.physics.suspension.rearSpringRate || this.setup.suspension.rearSpringRate;
            // ... sync other values
        }

        this._refreshAllDisplays();
    }

    _refreshAllDisplays() {
        if (!this.setup) {
            return;
        }
        Object.keys(this.setup).forEach(category => {
            if (typeof this.setup[category] === 'object') {
                Object.keys(this.setup[category]).forEach(key => {
                    const fullKey = `${category}.${key}`;
                    const value = this.setup[category][key];
                    this._updateValueDisplay(fullKey, value);

                    const input = this.container.querySelector(`#setup-${fullKey}`);
                    if (input) {
                        if (input.type === 'checkbox') {
                            input.checked = value;
                        } else {
                            input.value = value;
                        }
                    }
                });
            }
        });
    }

    _updateSaveButton() {
        const saveBtn = this.container.querySelector('#setup-save');
        if (saveBtn) {
            saveBtn.style.background = this.hasUnsavedChanges ? '#cc6600' : '#007a33';
            saveBtn.style.borderColor = this.hasUnsavedChanges ? '#ffaa00' : '#00cc44';
            saveBtn.textContent = this.hasUnsavedChanges ? 'SAVE *' : 'SAVE';
        }
    }

    loadPreset(name) {
        if (!this.presets[name]) {
            return;
        }

        this.setup = JSON.parse(JSON.stringify(this.presets[name]));
        this._refreshAllDisplays();
        this._applyAllToPhysics();
        this.hasUnsavedChanges = true;
        this._updateSaveButton();
    }

    _applyAllToPhysics() {
        Object.keys(this.setup).forEach(category => {
            if (typeof this.setup[category] === 'object') {
                Object.keys(this.setup[category]).forEach(key => {
                    this._applyToPhysics(`${category}.${key}`, this.setup[category][key]);
                });
            }
        });
    }

    saveSetup() {
        const data = JSON.stringify(this.setup, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `car_setup_${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);

        this.hasUnsavedChanges = false;
        this._updateSaveButton();
    }

    resetSetup() {
        this.setup = JSON.parse(JSON.stringify(this.originalSetup));
        this._refreshAllDisplays();
        this._applyAllToPhysics();
        this.hasUnsavedChanges = true;
        this._updateSaveButton();
    }

    onChange(callback) {
        this.changeCallbacks.push(callback);
    }

    show() {
        this.visible = true;
        this.container.style.display = 'flex';
        this.container.style.animation = 'slideIn 0.3s ease-out';

        // Add animation style if not exists
        if (!document.getElementById('setup-ui-styles')) {
            const style = document.createElement('style');
            style.id = 'setup-ui-styles';
            style.textContent = `
                @keyframes slideIn {
                    from { opacity: 0; transform: translate(-50%, -50%) scale(0.95); }
                    to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
                }
            `;
            document.head.appendChild(style);
        }
    }

    hide() {
        this.visible = false;
        this.container.style.display = 'none';
    }

    toggle() {
        this.visible ? this.hide() : this.show();
    }

    dispose() {
        if (this.container) {
            this.container.remove();
        }
    }
}

export default CarSetupUI;
