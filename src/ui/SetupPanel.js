// Setup/Tuning UI Panel - Comprehensive car setup interface
export class SetupPanel {
    constructor(game, setupManager) {
        this.game = game;
        this.setupManager = setupManager;
        this.panel = null;
        this.currentTab = 'suspension';
        this.isVisible = false;
        this.carId = null;
        this.setup = null;
        this.originalSetup = null;
        this.changed = false;
    }

    init() {
        this.createPanel();
        this.setupEventListeners();
    }

    createPanel() {
        this.panel = document.createElement('div');
        this.panel.id = 'setup-panel';
        this.panel.style.cssText = `
            position: fixed;
            top: 0; left: 0; right: 0; bottom: 0;
            background: rgba(0,0,0,0.9);
            z-index: 2000;
            display: none;
            flex-direction: column;
            font-family: 'Courier New', monospace;
        `;

        this.panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 16px 24px; border-bottom: 1px solid rgba(255,107,53,0.3); background: rgba(10,10,15,0.95);">
                <h2 style="color: #ff6b35; font-size: 1.5rem;">CAR SETUP</h2>
                <div style="display: flex; gap: 8px;">
                    <button id="setup-presets" class="setup-btn" style="padding: 8px 16px;">Presets</button>
                    <button id="setup-import" class="setup-btn" style="padding: 8px 16px;">Import</button>
                    <button id="setup-export" class="setup-btn" style="padding: 8px 16px;">Export</button>
                    <button id="setup-reset" class="setup-btn" style="padding: 8px 16px; background: rgba(255,107,53,0.2);">Reset</button>
                    <button id="setup-close" class="setup-btn" style="padding: 8px 16px; background: rgba(255,68,68,0.2);">Close</button>
                </div>
            </div>
            
            <div id="setup-tabs" style="display: flex; padding: 0 24px; border-bottom: 1px solid rgba(255,255,255,0.1); overflow-x: auto;">
                <button class="setup-tab active" data-tab="suspension">Suspension</button>
                <button class="setup-tab" data-tab="differential">Differential</button>
                <button class="setup-tab" data-tab="aero">Aerodynamics</button>
                <button class="setup-tab" data-tab="gearbox">Gearbox</button>
                <button class="setup-tab" data-tab="brakes">Brakes</button>
                <button class="setup-tab" data-tab="tires">Tires</button>
                <button class="setup-tab" data-tab="advanced">Advanced</button>
            </div>
            
            <div id="setup-content" style="flex: 1; overflow-y: auto; padding: 24px;">
                <!-- Tab content injected here -->
            </div>
            
            <div id="setup-balance" style="padding: 16px 24px; border-top: 1px solid rgba(255,255,255,0.1); background: rgba(10,10,15,0.95); display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <div style="font-size: 0.75rem; color: #888; text-transform: uppercase;">Setup Balance</div>
                    <div id="balance-score" style="font-size: 2rem; font-weight: 700; color: #00cc00;">--</div>
                </div>
                <div style="display: flex; gap: 12px;">
                    <button id="setup-apply" class="setup-btn primary" style="padding: 12px 32px; font-size: 1.1rem;">Apply & Save</button>
                    <button id="setup-cancel" class="setup-btn" style="padding: 12px 32px; font-size: 1.1rem;">Cancel</button>
                </div>
            </div>
        `;

        document.body.appendChild(this.panel);

        // Add styles
        const style = document.createElement('style');
        style.textContent = `
            #setup-panel .setup-btn {
                background: rgba(255,255,255,0.05);
                border: 1px solid rgba(255,255,255,0.1);
                border-radius: 6px;
                color: #fff;
                cursor: pointer;
                transition: all 0.2s;
                font-family: inherit;
            }
            #setup-panel .setup-btn:hover {
                background: rgba(255,107,53,0.2);
                border-color: #ff6b35;
            }
            #setup-panel .setup-btn.primary {
                background: linear-gradient(135deg, rgba(255,107,53,0.3), rgba(247,147,30,0.3));
                border-color: #ff6b35;
            }
            #setup-panel .setup-btn.primary:hover {
                background: linear-gradient(135deg, rgba(255,107,53,0.5), rgba(247,147,30,0.5));
            }
            #setup-panel .setup-tab {
                background: none;
                border: none;
                border-bottom: 2px solid transparent;
                color: #888;
                padding: 12px 16px;
                cursor: pointer;
                font-family: inherit;
                font-size: 0.85rem;
                text-transform: uppercase;
                letter-spacing: 1px;
                transition: all 0.2s;
            }
            #setup-panel .setup-tab:hover { color: #ff6b35; }
            #setup-panel .setup-tab.active { color: #ff6b35; border-bottom-color: #ff6b35; }
            
            .setup-section { margin-bottom: 24px; }
            .setup-section h3 { color: #ff6b35; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 16px; padding-bottom: 8px; border-bottom: 1px solid rgba(255,107,53,0.2); }
            .setup-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 12px; }
            .setup-row.single { grid-template-columns: 1fr; }
            .setup-field { display: flex; flex-direction: column; gap: 4px; }
            .setup-field label { font-size: 0.7rem; color: #888; text-transform: uppercase; letter-spacing: 0.5px; }
            .setup-field input[type="range"] { width: 100%; accent-color: #ff6b35; }
            .setup-field input[type="number"] { background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; padding: 8px; color: #fff; font-family: inherit; width: 80px; }
            .setup-field select { background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); border-radius: 4px; padding: 8px; color: #fff; font-family: inherit; }
            .setup-field .value-display { color: #ff6b35; font-weight: 700; font-size: 0.9rem; }
            .setup-field.dual { display: flex; align-items: flex-end; gap: 8px; }
            .setup-field.dual input[type="number"] { flex: 1; }
            
            .preset-modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: rgba(10,10,15,0.98); border: 1px solid rgba(255,107,53,0.5); border-radius: 16px; padding: 32px; min-width: 400px; z-index: 3000; display: none; }
            .preset-modal h3 { color: #ff6b35; margin-bottom: 20px; }
            .preset-list { display: flex; flex-direction: column; gap: 8px; }
            .preset-item { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; cursor: pointer; transition: all 0.2s; }
            .preset-item:hover { background: rgba(255,107,53,0.1); border-color: #ff6b35; }
            .preset-item .name { color: #fff; font-weight: 600; }
            .preset-item .desc { color: #888; font-size: 0.8rem; }
            
            .changed-indicator { color: #ffcc00; font-size: 0.7rem; margin-left: 8px; animation: pulse 1s infinite; }
            @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
        `;
        document.head.appendChild(style);
    }

    setupEventListeners() {
        // Tabs
        this.panel.querySelectorAll('.setup-tab').forEach(tab => {
            tab.addEventListener('click', () => this.switchTab(tab.dataset.tab));
        });

        // Buttons
        this.panel.querySelector('#setup-close').addEventListener('click', () => this.hide());
        this.panel.querySelector('#setup-cancel').addEventListener('click', () => this.cancel());
        this.panel.querySelector('#setup-apply').addEventListener('click', () => this.apply());
        this.panel
            .querySelector('#setup-reset')
            .addEventListener('click', () => this.resetToDefault());
        this.panel
            .querySelector('#setup-presets')
            .addEventListener('click', () => this.showPresets());
        this.panel
            .querySelector('#setup-export')
            .addEventListener('click', () => this.exportSetup());
        this.panel
            .querySelector('#setup-import')
            .addEventListener('click', () => this.importSetup());
    }

    show(carId) {
        this.carId = carId;
        this.setup = this.setupManager.getSetup(carId);
        this.originalSetup = JSON.parse(JSON.stringify(this.setup));
        this.changed = false;
        this.updateAllFields();
        this.updateBalanceScore();
        this.panel.style.display = 'flex';
        this.isVisible = true;
        this.switchTab('suspension');
    }

    hide() {
        this.panel.style.display = 'none';
        this.isVisible = false;
    }

    cancel() {
        // Restore original setup
        this.setupManager.setups.set(this.carId, this.originalSetup);
        this.setup = this.originalSetup;
        this.changed = false;
        this.hide();
    }

    apply() {
        // Apply setup to vehicle
        this.setupManager.applyToVehicle(this.game.physics?.vehicle);
        this.originalSetup = JSON.parse(JSON.stringify(this.setup));
        this.changed = false;
        this.updateBalanceScore();

        // Save to localStorage
        const car = this.game.cars.getCurrentCar();
        if (car) {
            localStorage.setItem(`driftGame_setup_${car.id}`, JSON.stringify(this.setup));
        }

        this.hide();
        this.game.ui.showDriftMessage('Setup Applied!', 0, 'success');
    }

    resetToDefault() {
        const car = this.game.cars.getCurrentCar();
        if (car) {
            this.setup = this.setupManager.createDefaultSetup(car.specs);
            this.setupManager.setups.set(this.carId, this.setup);
            this.updateAllFields();
            this.changed = true;
            this.updateBalanceScore();
        }
    }

    switchTab(tabName) {
        this.currentTab = tabName;
        this.panel.querySelectorAll('.setup-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.tab === tabName);
        });
        this.renderTabContent();
    }

    renderTabContent() {
        const content = this.panel.querySelector('#setup-content');
        const renderers = {
            suspension: () => this.renderSuspensionTab(),
            differential: () => this.renderDifferentialTab(),
            aero: () => this.renderAeroTab(),
            gearbox: () => this.renderGearboxTab(),
            brakes: () => this.renderBrakesTab(),
            tires: () => this.renderTiresTab(),
            advanced: () => this.renderAdvancedTab(),
        };

        content.innerHTML = renderers[this.currentTab] ? renderers[this.currentTab]() : '';
        this.bindFieldInputs();
    }

    bindFieldInputs() {
        this.panel.querySelectorAll('.setup-field input, .setup-field select').forEach(input => {
            input.addEventListener('input', e => this.onFieldChange(e));
            input.addEventListener('change', e => this.onFieldChange(e));
        });
    }

    onFieldChange(e) {
        const field = e.target.dataset.field;
        const _section = e.target.dataset.section;
        const value =
            e.target.type === 'checkbox'
                ? e.target.checked
                : e.target.type === 'number'
                  ? parseFloat(e.target.value)
                  : e.target.value;

        if (isNaN(value)) {
            return;
        }

        this.setup[field] = value;
        this.changed = true;
        this.updateFieldDisplay(field, value);
        this.updateBalanceScore();

        // Update paired field if dual
        const paired = e.target.dataset.paired;
        if (paired) {
            const pairedInput = this.panel.querySelector(`[data-field="${paired}"]`);
            if (pairedInput) {
                pairedInput.value = value;
            }
        }
    }

    updateFieldDisplay(field, value) {
        const display = this.panel.querySelector(`[data-display="${field}"]`);
        if (display) {
            display.textContent =
                typeof value === 'number'
                    ? value.toFixed(field.includes('Spring') || field.includes('Damper') ? 0 : 2)
                    : value;
        }
    }

    updateAllFields() {
        this.panel.querySelectorAll('.setup-field input, .setup-field select').forEach(input => {
            const field = input.dataset.field;
            if (this.setup[field] !== undefined) {
                input.value = this.setup[field];
                this.updateFieldDisplay(field, this.setup[field]);
            }
        });
    }

    updateBalanceScore() {
        const score = this.setupManager.calculateBalanceScore(this.setup);
        const scoreEl = this.panel.querySelector('#balance-score');
        if (scoreEl) {
            scoreEl.textContent = score;
            if (score >= 80) {
                scoreEl.style.color = '#00cc00';
            } else if (score >= 60) {
                scoreEl.style.color = '#ffcc00';
            } else {
                scoreEl.style.color = '#ff4444';
            }
        }

        // Show changed indicator on apply button
        const applyBtn = this.panel.querySelector('#setup-apply');
        if (applyBtn) {
            applyBtn.innerHTML = this.changed
                ? 'Apply & Save <span class="changed-indicator">● CHANGED</span>'
                : 'Apply & Save';
        }
    }

    // Tab renderers
    renderSuspensionTab() {
        const s = this.setup;
        if (!s) {
            return '<div class="setup-section"><p>Setup not available</p></div>';
        }
        return `
            <div class="setup-section">
                <h3>Springs</h3>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Front Spring Rate (N/m)</label>
                        <input type="range" data-field="frontSpringRate" data-section="suspension" min="10000" max="100000" step="1000" value="${s.frontSpringRate ?? 45000}">
                        <span class="value-display" data-display="frontSpringRate">${(s.frontSpringRate ?? 45000).toLocaleString()}</span>
                    </div>
                    <div class="setup-field">
                        <label>Rear Spring Rate (N/m)</label>
                        <input type="range" data-field="rearSpringRate" data-section="suspension" min="10000" max="100000" step="1000" value="${s.rearSpringRate ?? 50000}">
                        <span class="value-display" data-display="rearSpringRate">${(s.rearSpringRate ?? 50000).toLocaleString()}</span>
                    </div>
                </div>
            </div>
            <div class="setup-section">
                <h3>Dampers (Bump)</h3>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Front Bump (N·s/m)</label>
                        <input type="range" data-field="frontDamperRate" data-section="suspension" min="1000" max="15000" step="100" value="${s.frontDamperRate ?? 3500}">
                        <span class="value-display" data-display="frontDamperRate">${(s.frontDamperRate ?? 3500).toLocaleString()}</span>
                    </div>
                    <div class="setup-field">
                        <label>Rear Bump (N·s/m)</label>
                        <input type="range" data-field="rearDamperRate" data-section="suspension" min="1000" max="15000" step="100" value="${s.rearDamperRate ?? 4000}">
                        <span class="value-display" data-display="rearDamperRate">${(s.rearDamperRate ?? 4000).toLocaleString()}</span>
                    </div>
                </div>
            </div>
            <div class="setup-section">
                <h3>Dampers (Rebound)</h3>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Front Rebound (N·s/m)</label>
                        <input type="range" data-field="frontDamperRebound" data-section="suspension" min="1000" max="20000" step="100" value="${s.frontDamperRebound ?? 5000}">
                        <span class="value-display" data-display="frontDamperRebound">${(s.frontDamperRebound ?? 5000).toLocaleString()}</span>
                    </div>
                    <div class="setup-field">
                        <label>Rear Rebound (N·s/m)</label>
                        <input type="range" data-field="rearDamperRebound" data-section="suspension" min="1000" max="20000" step="100" value="${s.rearDamperRebound ?? 6000}">
                        <span class="value-display" data-display="rearDamperRebound">${(s.rearDamperRebound ?? 6000).toLocaleString()}</span>
                    </div>
                </div>
            </div>
            <div class="setup-section">
                <h3>Anti-Roll Bars</h3>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Front ARB (N/m)</label>
                        <input type="range" data-field="frontARBRate" data-section="suspension" min="5000" max="50000" step="1000" value="${s.frontARBRate ?? 25000}">
                        <span class="value-display" data-display="frontARBRate">${(s.frontARBRate ?? 25000).toLocaleString()}</span>
                    </div>
                    <div class="setup-field">
                        <label>Rear ARB (N/m)</label>
                        <input type="range" data-field="rearARBRate" data-section="suspension" min="5000" max="50000" step="1000" value="${s.rearARBRate ?? 20000}">
                        <span class="value-display" data-display="rearARBRate">${(s.rearARBRate ?? 20000).toLocaleString()}</span>
                    </div>
                </div>
            </div>
            <div class="setup-section">
                <h3>Ride Height</h3>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Front (m)</label>
                        <input type="number" data-field="frontRideHeight" data-section="suspension" step="0.005" min="0.04" max="0.2" value="${(s.frontRideHeight ?? 0.12).toFixed(3)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Rear (m)</label>
                        <input type="number" data-field="rearRideHeight" data-section="suspension" step="0.005" min="0.04" max="0.2" value="${(s.rearRideHeight ?? 0.12).toFixed(3)}">
                    </div>
                </div>
            </div>
            <div class="setup-section">
                <h3>Alignment</h3>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Front Camber (°)</label>
                        <input type="number" data-field="frontCamber" data-section="suspension" step="0.1" min="-6" max="0" value="${(s.frontCamber ?? -2.5).toFixed(1)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Rear Camber (°)</label>
                        <input type="number" data-field="rearCamber" data-section="suspension" step="0.1" min="-4" max="0" value="${(s.rearCamber ?? -1.5).toFixed(1)}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Front Toe (°)</label>
                        <input type="number" data-field="frontToe" data-section="suspension" step="0.01" min="-0.5" max="1" value="${(s.frontToe ?? 0.1).toFixed(2)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Rear Toe (°)</label>
                        <input type="number" data-field="rearToe" data-section="suspension" step="0.01" min="-0.5" max="1" value="${(s.rearToe ?? 0.15).toFixed(2)}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Caster Angle (°)</label>
                        <input type="number" data-field="casterAngle" data-section="suspension" step="0.1" min="2" max="12" value="${(s.casterAngle ?? 7.5).toFixed(1)}">
                    </div>
                </div>
            </div>
        `;
    }

    renderDifferentialTab() {
        const s = this.setup;
        return `
            <div class="setup-section">
                <h3>Differential Settings</h3>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Type</label>
                        <select data-field="diffType" data-section="differential">
                            <option value="open" ${s.diffType === 'open' ? 'selected' : ''}>Open</option>
                            <option value="lsd" ${s.diffType === 'lsd' ? 'selected' : ''}>LSD</option>
                            <option value="locked" ${s.diffType === 'locked' ? 'selected' : ''}>Locked</option>
                            <option value="awd" ${s.diffType === 'awd' ? 'selected' : ''}>AWD Center</option>
                            <option value="viscous" ${s.diffType === 'viscous' ? 'selected' : ''}>Viscous</option>
                        </select>
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Preload (Nm)</label>
                        <input type="range" data-field="diffPreload" data-section="differential" min="0" max="200" step="5" value="${s.diffPreload}">
                        <span class="value-display" data-display="diffPreload">${s.diffPreload}</span>
                    </div>
                    <div class="setup-field">
                        <label>Ramp Angle Accel (°)</label>
                        <input type="range" data-field="diffRampAccel" data-section="differential" min="15" max="85" step="1" value="${s.diffRampAccel}">
                        <span class="value-display" data-display="diffRampAccel">${s.diffRampAccel}</span>
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Ramp Angle Decel (°)</label>
                        <input type="range" data-field="diffRampDecel" data-section="differential" min="15" max="85" step="1" value="${s.diffRampDecel}">
                        <span class="value-display" data-display="diffRampDecel">${s.diffRampDecel}</span>
                    </div>
                    <div class="setup-field">
                        <label>Bias Ratio</label>
                        <input type="range" data-field="diffBiasRatio" data-section="differential" min="1.0" max="6.0" step="0.1" value="${s.diffBiasRatio}">
                        <span class="value-display" data-display="diffBiasRatio">${s.diffBiasRatio.toFixed(1)}</span>
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Viscous Coeff</label>
                        <input type="range" data-field="diffViscous" data-section="differential" min="0" max="1000" step="10" value="${s.diffViscous}">
                        <span class="value-display" data-display="diffViscous">${s.diffViscous}</span>
                    </div>
                </div>
            </div>
        `;
    }

    renderAeroTab() {
        const s = this.setup;
        return `
            <div class="setup-section">
                <h3>Aerodynamics</h3>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Front Downforce Mult</label>
                        <input type="range" data-field="frontDownforce" data-section="aero" min="0.5" max="2.0" step="0.05" value="${s.frontDownforce.toFixed(2)}">
                        <span class="value-display" data-display="frontDownforce">${s.frontDownforce.toFixed(2)}</span>
                    </div>
                    <div class="setup-field">
                        <label>Rear Downforce Mult</label>
                        <input type="range" data-field="rearDownforce" data-section="aero" min="0.5" max="2.0" step="0.05" value="${s.rearDownforce.toFixed(2)}">
                        <span class="value-display" data-display="rearDownforce">${s.rearDownforce.toFixed(2)}</span>
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Front Splitter</label>
                        <input type="number" data-field="frontSplitter" data-section="aero" step="0.1" min="0" max="2" value="${s.frontSplitter.toFixed(1)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Rear Wing Angle (°)</label>
                        <input type="number" data-field="rearWingAngle" data-section="aero" step="1" min="0" max="30" value="${s.rearWingAngle}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Drag Reduction</label>
                        <input type="number" data-field="dragReduction" data-section="aero" step="0.01" min="0" max="0.3" value="${s.dragReduction.toFixed(2)}">
                    </div>
                </div>
            </div>
        `;
    }

    renderGearboxTab() {
        const s = this.setup;
        const gears = s.gearRatios || [3.5, 2.2, 1.5, 1.1, 0.8, 0.65];
        let gearRows = '';
        gears.forEach((ratio, i) => {
            gearRows += `
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Gear ${i + 1}</label>
                        <input type="number" data-field="gearRatio_${i}" data-section="gearbox" step="0.01" min="0.3" max="5" value="${ratio.toFixed(2)}">
                    </div>
                </div>
            `;
        });

        return `
            <div class="setup-section">
                <h3>Gear Ratios</h3>
                ${gearRows}
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Final Drive</label>
                        <input type="number" data-field="finalDrive" data-section="gearbox" step="0.01" min="2.5" max="5.5" value="${s.finalDrive.toFixed(2)}">
                    </div>
                </div>
            </div>
        `;
    }

    renderBrakesTab() {
        const s = this.setup;
        return `
            <div class="setup-section">
                <h3>Brake System</h3>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Brake Bias (Front %)</label>
                        <input type="number" data-field="brakeBias" data-section="brakes" step="0.01" min="0.4" max="0.8" value="${s.brakeBias.toFixed(2)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Front Brake Size</label>
                        <input type="number" data-field="frontBrakeSize" data-section="brakes" step="0.05" min="0.8" max="1.5" value="${s.frontBrakeSize.toFixed(2)}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Rear Brake Size</label>
                        <input type="number" data-field="rearBrakeSize" data-section="brakes" step="0.05" min="0.8" max="1.5" value="${s.rearBrakeSize.toFixed(2)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Brake Ducting</label>
                        <input type="number" data-field="brakeDucting" data-section="brakes" step="0.1" min="0" max="1" value="${s.brakeDucting.toFixed(1)}">
                    </div>
                </div>
            </div>
        `;
    }

    renderTiresTab() {
        const s = this.setup;
        const compounds = ['soft', 'medium', 'hard', 'wet', 'drift', 'semiSlick'];
        const options = compounds
            .map(
                c =>
                    `<option value="${c}" ${s.tireCompound === c ? 'selected' : ''}>${c.charAt(0).toUpperCase() + c.slice(1)}</option>`
            )
            .join('');

        return `
            <div class="setup-section">
                <h3>Tire Compound & Pressure</h3>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Compound</label>
                        <select data-field="tireCompound" data-section="tires">${options}</select>
                    </div>
                    <div class="setup-field dual">
                        <label>Front Pressure (bar)</label>
                        <input type="number" data-field="frontTirePressure" data-section="tires" step="0.05" min="1.5" max="3.0" value="${s.frontTirePressure.toFixed(2)}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Rear Pressure (bar)</label>
                        <input type="number" data-field="rearTirePressure" data-section="tires" step="0.05" min="1.5" max="3.0" value="${s.rearTirePressure.toFixed(2)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Front Target Temp (°C)</label>
                        <input type="number" data-field="frontTireTempTarget" data-section="tires" step="1" min="60" max="130" value="${s.frontTireTempTarget}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Rear Target Temp (°C)</label>
                        <input type="number" data-field="rearTireTempTarget" data-section="tires" step="1" min="60" max="130" value="${s.rearTireTempTarget}">
                    </div>
                </div>
            </div>
        `;
    }

    renderAdvancedTab() {
        const s = this.setup;
        return `
            <div class="setup-section">
                <h3>Advanced Chassis</h3>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Steering Ratio</label>
                        <input type="number" data-field="steeringRatio" data-section="advanced" step="0.1" min="8" max="20" value="${s.steeringRatio.toFixed(1)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Steering Lock (°)</label>
                        <input type="number" data-field="steeringLock" data-section="advanced" step="1" min="25" max="55" value="${s.steeringLock}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Ackermann</label>
                        <input type="number" data-field="ackermann" data-section="advanced" step="0.05" min="0" max="1" value="${s.ackermann.toFixed(2)}">
                    </div>
                    <div class="setup-field dual">
                        <label>Anti-Squat</label>
                        <input type="number" data-field="antiSquat" data-section="advanced" step="0.1" min="0.5" max="2" value="${s.antiSquat.toFixed(1)}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Anti-Dive</label>
                        <input type="number" data-field="antiDive" data-section="advanced" step="0.1" min="0.5" max="2" value="${s.antiDive.toFixed(1)}">
                    </div>
                </div>
            </div>
            <div class="setup-section">
                <h3>Drivetrain</h3>
                <div class="setup-row">
                    <div class="setup-field">
                        <label>Drivetrain</label>
                        <select data-field="drivetrain" data-section="advanced">
                            <option value="rwd" ${s.drivetrain === 'rwd' ? 'selected' : ''}>RWD</option>
                            <option value="fwd" ${s.drivetrain === 'fwd' ? 'selected' : ''}>FWD</option>
                            <option value="awd" ${s.drivetrain === 'awd' ? 'selected' : ''}>AWD</option>
                        </select>
                    </div>
                    <div class="setup-field dual">
                        <label>AWD Split (Front %)</label>
                        <input type="number" data-field="awdSplit" data-section="advanced" step="0.05" min="0.1" max="0.9" value="${s.awdSplit.toFixed(2)}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>TCS Strength</label>
                        <input type="number" data-field="tcsStrength" data-section="advanced" step="0.1" min="0" max="1" value="${s.tcsStrength.toFixed(1)}">
                    </div>
                    <div class="setup-field dual">
                        <label>ABS Strength</label>
                        <input type="number" data-field="absStrength" data-section="advanced" step="0.1" min="0" max="1" value="${s.absStrength.toFixed(1)}">
                    </div>
                </div>
            </div>
            <div class="setup-section">
                <h3>Ballast</h3>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Front Ballast (kg)</label>
                        <input type="number" data-field="ballastFront" data-section="advanced" step="1" min="-100" max="100" value="${s.ballastFront}">
                    </div>
                    <div class="setup-field dual">
                        <label>Rear Ballast (kg)</label>
                        <input type="number" data-field="ballastRear" data-section="advanced" step="1" min="-100" max="100" value="${s.ballastRear}">
                    </div>
                </div>
                <div class="setup-row">
                    <div class="setup-field dual">
                        <label>Left Ballast (kg)</label>
                        <input type="number" data-field="ballastLeft" data-section="advanced" step="1" min="-50" max="50" value="${s.ballastLeft}">
                    </div>
                    <div class="setup-field dual">
                        <label>Right Ballast (kg)</label>
                        <input type="number" data-field="ballastRight" data-section="advanced" step="1" min="-50" max="50" value="${s.ballastRight}">
                    </div>
                </div>
            </div>
        `;
    }

    showPresets() {
        let modal = document.getElementById('preset-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'preset-modal';
            modal.className = 'preset-modal';
            document.body.appendChild(modal);

            modal.addEventListener('click', e => {
                if (e.target === modal) {
                    modal.style.display = 'none';
                }
            });
        }

        const presets = this.setupManager.getPresets();
        modal.innerHTML = `
            <h3>Setup Presets</h3>
            <div class="preset-list">
                ${presets
                    .map(
                        p => `
                    <div class="preset-item" data-preset="${p.id}">
                        <div>
                            <div class="name">${p.name}</div>
                            <div class="desc">${p.description}</div>
                        </div>
                        <button class="setup-btn" style="padding: 6px 12px; font-size: 0.8rem;">Load</button>
                    </div>
                `
                    )
                    .join('')}
            </div>
        `;

        modal.querySelectorAll('.preset-item').forEach(item => {
            item.addEventListener('click', () => {
                this.setupManager.applyPreset(this.carId, item.dataset.preset);
                this.setup = this.setupManager.getSetup(this.carId);
                this.updateAllFields();
                this.changed = true;
                this.updateBalanceScore();
                modal.style.display = 'none';
            });
        });

        modal.style.display = 'block';
    }

    exportSetup() {
        const json = this.setupManager.exportSetup(this.carId);
        if (json) {
            navigator.clipboard.writeText(json).then(() => {
                this.game.ui.showDriftMessage('Setup Copied to Clipboard!', 0, 'success');
            });
        }
    }

    importSetup() {
        const json = prompt('Paste setup JSON:');
        if (json) {
            if (this.setupManager.importSetup(this.carId, json)) {
                this.setup = this.setupManager.getSetup(this.carId);
                this.updateAllFields();
                this.changed = true;
                this.updateBalanceScore();
                this.game.ui.showDriftMessage('Setup Imported!', 0, 'success');
            } else {
                this.game.ui.showDriftMessage('Invalid Setup Data', 0, 'error');
            }
        }
    }
}
