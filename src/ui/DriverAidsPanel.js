// Driver Aids Panel - Configure assists, difficulty, and realism settings

export class DriverAidsPanel {
    constructor(options = {}) {
        this.options = {
            containerId: 'driver-aids-panel',
            ...options,
        };

        this.container = null;
        this.isVisible = false;

        // Default aids configuration
        this.aids = {
            // Driving assists
            abs: false,
            tractionControl: false,
            stabilityControl: false,
            launchControl: false,
            autoBlip: true, // Rev-match on downshift
            autoClutch: false, // Automatic clutch operation
            suggestedLine: false, // Show racing line
            brakingMarkers: false, // Show braking points

            // Drift assists
            counterSteerAssist: true,
            counterSteerStrength: 0.68,
            driftAngleAssist: false, // Gentle nudge toward target angle
            transitionAssist: false, // Help with left-right transitions
            handbrakeAssist: false, // Modulate handbrake pressure

            // Visual assists
            tireTempIndicators: true,
            brakeTempIndicators: true,
            gripLevelIndicators: true,
            optimalShiftLights: true,
            driftScoreDisplay: true,

            // Physics realism
            tireWear: true,
            tireDamage: true,
            fuelConsumption: false,
            engineDamage: true,
            brakeFade: true,
            aeroDamage: true,

            // AI difficulty
            aiSkill: 'pro', // novice, amateur, pro, champion
            aiAggression: 0.5, // 0-1
            aiMistakeRate: 0.002, // per second

            // Multiplayer/ghost
            ghostCollision: false, // Ghost cars are solid
            ghostOpacity: 0.4,
        };

        // Presets
        this.presets = {
            beginner: {
                abs: true,
                tractionControl: true,
                stabilityControl: true,
                launchControl: true,
                autoBlip: true,
                autoClutch: true,
                suggestedLine: true,
                brakingMarkers: true,
                counterSteerAssist: true,
                counterSteerStrength: 0.8,
                driftAngleAssist: true,
                transitionAssist: true,
                handbrakeAssist: true,
                aiSkill: 'novice',
                aiAggression: 0.2,
            },
            intermediate: {
                abs: false,
                tractionControl: false,
                stabilityControl: false,
                launchControl: true,
                autoBlip: true,
                autoClutch: false,
                suggestedLine: true,
                brakingMarkers: false,
                counterSteerAssist: true,
                counterSteerStrength: 0.6,
                driftAngleAssist: false,
                transitionAssist: false,
                handbrakeAssist: false,
                aiSkill: 'amateur',
                aiAggression: 0.4,
            },
            realistic: {
                abs: false,
                tractionControl: false,
                stabilityControl: false,
                launchControl: false,
                autoBlip: true,
                autoClutch: false,
                suggestedLine: false,
                brakingMarkers: false,
                counterSteerAssist: true,
                counterSteerStrength: 0.5,
                driftAngleAssist: false,
                transitionAssist: false,
                handbrakeAssist: false,
                tireWear: true,
                tireDamage: true,
                engineDamage: true,
                brakeFade: true,
                aeroDamage: true,
                aiSkill: 'pro',
                aiAggression: 0.6,
            },
            hardcore: {
                abs: false,
                tractionControl: false,
                stabilityControl: false,
                launchControl: false,
                autoBlip: false,
                autoClutch: false,
                suggestedLine: false,
                brakingMarkers: false,
                counterSteerAssist: false,
                counterSteerStrength: 0,
                driftAngleAssist: false,
                transitionAssist: false,
                handbrakeAssist: false,
                tireWear: true,
                tireDamage: true,
                fuelConsumption: true,
                engineDamage: true,
                brakeFade: true,
                aeroDamage: true,
                aiSkill: 'champion',
                aiAggression: 0.8,
                aiMistakeRate: 0.001,
            },
        };
    }

    create() {
        if (this.container) {
            return this.container;
        }

        this.container = document.createElement('div');
        this.container.id = this.options.containerId;
        this.container.className = 'driver-aids-panel';
        this.container.classList.add('hidden'); // start closed; opened via F3/button

        this.render();
        document.body.appendChild(this.container);

        return this.container;
    }

    render() {
        let html = `
            <div class="aids-header">
                <h2>⚙️ Driver Aids & Difficulty</h2>
                <button class="aids-close" onclick="this.parentElement.parentElement.classList.add('hidden')">×</button>
            </div>
            <div class="aids-content">
                <!-- Preset Selector -->
                <div class="aids-section">
                    <h3>Difficulty Presets</h3>
                    <div class="preset-buttons">
        `;

        for (const [id, preset] of Object.entries(this.presets)) {
            html += `<button class="preset-btn" data-preset="${id}" onclick="window.driverAidsPanel.applyPreset('${id}')">${id.charAt(0).toUpperCase() + id.slice(1)}</button>`;
        }

        html += `
                    </div>
                </div>
        `;

        // Sections
        const sections = [
            {
                id: 'driving',
                title: '🚗 Driving Assists',
                items: [
                    { key: 'abs', label: 'ABS', desc: 'Prevents wheel lockup under braking' },
                    {
                        key: 'tractionControl',
                        label: 'Traction Control',
                        desc: 'Reduces power when wheels spin',
                    },
                    {
                        key: 'stabilityControl',
                        label: 'Stability Control',
                        desc: 'Applies brakes to prevent slides',
                    },
                    {
                        key: 'launchControl',
                        label: 'Launch Control',
                        desc: 'Optimal RPM launch from standstill',
                    },
                    {
                        key: 'autoBlip',
                        label: 'Auto Rev-Match',
                        desc: 'Automatic throttle blip on downshift',
                    },
                    { key: 'autoClutch', label: 'Auto Clutch', desc: 'Automatic clutch operation' },
                    {
                        key: 'suggestedLine',
                        label: 'Suggested Line',
                        desc: 'Show optimal racing line',
                    },
                    {
                        key: 'brakingMarkers',
                        label: 'Braking Markers',
                        desc: 'Show braking reference points',
                    },
                ],
            },
            {
                id: 'drift',
                title: '🏁 Drift Assists',
                items: [
                    {
                        key: 'counterSteerAssist',
                        label: 'Counter-Steer Assist',
                        desc: 'Helps catch oversteer',
                        type: 'slider',
                        min: 0,
                        max: 1,
                        step: 0.05,
                        linked: 'counterSteerStrength',
                    },
                    {
                        key: 'driftAngleAssist',
                        label: 'Drift Angle Assist',
                        desc: 'Gentle nudge toward target angle',
                    },
                    {
                        key: 'transitionAssist',
                        label: 'Transition Assist',
                        desc: 'Help with left-right transitions',
                    },
                    {
                        key: 'handbrakeAssist',
                        label: 'Handbrake Assist',
                        desc: 'Modulates handbrake pressure',
                    },
                ],
            },
            {
                id: 'visual',
                title: '👁️ Visual Assists',
                items: [
                    {
                        key: 'tireTempIndicators',
                        label: 'Tire Temp Indicators',
                        desc: 'Color-coded tire temperatures',
                    },
                    {
                        key: 'brakeTempIndicators',
                        label: 'Brake Temp Indicators',
                        desc: 'Color-coded brake temperatures',
                    },
                    {
                        key: 'gripLevelIndicators',
                        label: 'Grip Level Indicators',
                        desc: 'Per-wheel grip visualization',
                    },
                    {
                        key: 'optimalShiftLights',
                        label: 'Optimal Shift Lights',
                        desc: 'RPM shift indicators',
                    },
                    {
                        key: 'driftScoreDisplay',
                        label: 'Drift Score Display',
                        desc: 'Real-time drift scoring',
                    },
                ],
            },
            {
                id: 'physics',
                title: '⚙️ Physics Realism',
                items: [
                    { key: 'tireWear', label: 'Tire Wear', desc: 'Tires degrade over time' },
                    {
                        key: 'tireDamage',
                        label: 'Tire Damage',
                        desc: 'Flat spots, graining, blistering',
                    },
                    {
                        key: 'fuelConsumption',
                        label: 'Fuel Consumption',
                        desc: 'Fuel depletes during session',
                    },
                    {
                        key: 'engineDamage',
                        label: 'Engine Damage',
                        desc: 'Over-rev/overheat damages engine',
                    },
                    {
                        key: 'brakeFade',
                        label: 'Brake Fade',
                        desc: 'Brakes lose effectiveness when hot',
                    },
                    {
                        key: 'aeroDamage',
                        label: 'Aero Damage',
                        desc: 'Body damage affects downforce',
                    },
                ],
            },
            {
                id: 'ai',
                title: '🤖 AI Difficulty',
                items: [
                    {
                        key: 'aiSkill',
                        label: 'AI Skill Level',
                        desc: 'Novice → Amateur → Pro → Champion',
                        type: 'select',
                        options: ['novice', 'amateur', 'pro', 'champion'],
                    },
                    {
                        key: 'aiAggression',
                        label: 'AI Aggression',
                        desc: 'How aggressively AI defends/attacks',
                        type: 'slider',
                        min: 0,
                        max: 1,
                        step: 0.1,
                    },
                    {
                        key: 'aiMistakeRate',
                        label: 'AI Mistake Rate',
                        desc: 'Frequency of AI errors (per second)',
                        type: 'slider',
                        min: 0,
                        max: 0.01,
                        step: 0.0005,
                    },
                ],
            },
            {
                id: 'multiplayer',
                title: '👻 Ghost & Multiplayer',
                items: [
                    {
                        key: 'ghostCollision',
                        label: 'Ghost Collision',
                        desc: 'Ghost cars are solid obstacles',
                    },
                    {
                        key: 'ghostOpacity',
                        label: 'Ghost Opacity',
                        desc: 'Transparency of ghost cars',
                        type: 'slider',
                        min: 0.1,
                        max: 1,
                        step: 0.1,
                    },
                ],
            },
        ];

        for (const section of sections) {
            html += `
                <div class="aids-section" data-id="${section.id}">
                    <h3>${section.title}</h3>
                    <div class="aids-grid">
            `;

            for (const item of section.items) {
                const value = this.aids[item.key];
                const isSlider = item.type === 'slider';
                const isSelect = item.type === 'select';

                html += `<div class="aid-item">`;

                if (isSelect) {
                    html += `
                        <label class="aid-label">${item.label}</label>
                        <select class="aid-select" data-key="${item.key}" onchange="window.driverAidsPanel.setAid('${item.key}', this.value)">
                    `;
                    for (const opt of item.options) {
                        html += `<option value="${opt}" ${value === opt ? 'selected' : ''}>${opt.charAt(0).toUpperCase() + opt.slice(1)}</option>`;
                    }
                    html += `</select>`;
                } else if (isSlider) {
                    const linked = item.linked ? this.aids[item.linked] : value;
                    html += `
                        <label class="aid-label">${item.label}</label>
                        <div class="aid-slider-container">
                            <input type="range" class="aid-slider" data-key="${item.key}" min="${item.min}" max="${item.max}" step="${item.step}" value="${linked}" oninput="window.driverAidsPanel.setAid('${item.key}', parseFloat(this.value))">
                            <span class="aid-slider-value">${linked.toFixed(2)}</span>
                        </div>
                        <div class="aid-desc">${item.desc}</div>
                    `;
                } else {
                    html += `
                        <label class="aid-checkbox">
                            <input type="checkbox" data-key="${item.key}" ${value ? 'checked' : ''} onchange="window.driverAidsPanel.setAid('${item.key}', this.checked)">
                            <span class="aid-checkbox-text">${item.label}</span>
                        </label>
                        <div class="aid-desc">${item.desc}</div>
                    `;
                }

                html += `</div>`;
            }

            html += `</div></div>`;
        }

        html += `
                <div class="aids-footer">
                    <button class="aids-save" onclick="window.driverAidsPanel.save()">Save Configuration</button>
                    <button class="aids-export" onclick="window.driverAidsPanel.exportConfig()">Export</button>
                    <button class="aids-import" onclick="document.getElementById('aids-import-file').click()">Import</button>
                    <input type="file" id="aids-import-file" accept=".json" style="display:none" onchange="window.driverAidsPanel.importConfig(this.files[0])">
                </div>
            </div>
        `;

        this.container.innerHTML = html;
        this.injectStyles();

        // Make globally accessible
        window.driverAidsPanel = this;
    }

    injectStyles() {
        if (document.getElementById('driver-aids-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'driver-aids-styles';
        style.textContent = `
            .driver-aids-panel {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 600px;
                max-height: 85vh;
                background: linear-gradient(135deg, #0d1117 0%, #161b22 100%);
                border: 1px solid #30363d;
                border-radius: 12px;
                box-shadow: 0 16px 48px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05);
                z-index: 10001;
                font-family: 'JetBrains Mono', 'Fira Code', monospace;
                color: #e6edf3;
                overflow: hidden;
                display: none;
            }
            
            .driver-aids-panel.hidden { display: none; }
            .driver-aids-panel:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }
            
            @keyframes slideIn {
                from { opacity: 0; transform: translate(-50%, -50%) scale(0.95); }
                to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
            }
            
            .aids-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 16px 20px;
                background: linear-gradient(90deg, #1f6feb 0%, #388bfd 100%);
                color: white;
            }
            
            .aids-header h2 { margin: 0; font-size: 14px; font-weight: 600; }
            .aids-close {
                background: rgba(255,255,255,0.2);
                border: none;
                border-radius: 6px;
                padding: 6px 12px;
                color: white;
                font-size: 18px;
                cursor: pointer;
            }
            .aids-close:hover { background: rgba(255,255,255,0.3); }
            
            .aids-content {
                max-height: 70vh;
                overflow-y: auto;
                padding: 16px 20px;
            }
            
            .aids-section {
                margin-bottom: 24px;
                border: 1px solid #21262d;
                border-radius: 8px;
                overflow: hidden;
                background: rgba(255,255,255,0.02);
            }
            
            .aids-section h3 {
                margin: 0;
                padding: 12px 16px;
                background: linear-gradient(90deg, rgba(31,111,235,0.15), rgba(56,139,253,0.1));
                border-bottom: 1px solid #21262d;
                font-size: 12px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .preset-buttons {
                display: flex;
                gap: 8px;
                padding: 12px 16px;
                flex-wrap: wrap;
            }
            
            .preset-btn {
                padding: 8px 16px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
                cursor: pointer;
                transition: all 0.15s;
            }
            .preset-btn:hover { background: #30363d; border-color: #1f6feb; }
            .preset-btn.active { background: #1f6feb; border-color: #388bfd; color: white; }
            
            .aids-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
                gap: 12px;
                padding: 12px 16px;
            }
            
            .aid-item { padding: 8px 0; }
            
            .aid-checkbox {
                display: flex;
                align-items: center;
                gap: 8px;
                cursor: pointer;
            }
            .aid-checkbox input { width: 16px; height: 16px; accent-color: #1f6feb; }
            .aid-checkbox-text { font-size: 12px; font-weight: 500; }
            
            .aid-label { display: block; font-size: 11px; color: #8b949e; margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.5px; }
            
            .aid-select {
                width: 100%;
                padding: 6px 10px;
                background: #0d1117;
                border: 1px solid #30363d;
                border-radius: 4px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
            }
            .aid-select:focus { outline: none; border-color: #1f6feb; }
            
            .aid-slider-container {
                display: flex;
                align-items: center;
                gap: 10px;
            }
            .aid-slider {
                flex: 1;
                height: 4px;
                -webkit-appearance: none;
                background: #21262d;
                border-radius: 2px;
                outline: none;
            }
            .aid-slider::-webkit-slider-thumb {
                -webkit-appearance: none;
                width: 16px;
                height: 16px;
                background: #1f6feb;
                border-radius: 50%;
                cursor: pointer;
                box-shadow: 0 2px 4px rgba(0,0,0,0.3);
            }
            .aid-slider-value {
                min-width: 40px;
                text-align: right;
                font-size: 11px;
                color: #8b949e;
                font-variant-numeric: tabular-nums;
            }
            
            .aid-desc {
                font-size: 10px;
                color: #8b949e;
                margin-top: 4px;
                line-height: 1.4;
            }
            
            .aids-footer {
                display: flex;
                gap: 12px;
                padding: 16px 20px;
                border-top: 1px solid #21262d;
                background: rgba(0,0,0,0.2);
            }
            
            .aids-footer button {
                flex: 1;
                padding: 10px 16px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
                cursor: pointer;
                transition: all 0.15s;
            }
            .aids-footer button:hover { background: #30363d; border-color: #1f6feb; }
            .aids-save { background: #1f6feb !important; border-color: #388bfd !important; }
            
            /* Scrollbar */
            .aids-content::-webkit-scrollbar { width: 6px; }
            .aids-content::-webkit-scrollbar-track { background: #0d1117; }
            .aids-content::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
        `;
        document.head.appendChild(style);
    }

    applyPreset(presetId) {
        const preset = this.presets[presetId];
        if (!preset) {
            return;
        }

        // Apply preset values
        for (const [key, value] of Object.entries(preset)) {
            this.aids[key] = value;
        }

        // Update UI
        this.updateUI();

        // Highlight active preset
        document.querySelectorAll('.preset-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.preset === presetId);
        });

        this.applyToGame();
    }

    setAid(key, value) {
        this.aids[key] = value;
        this.updateUI();
        this.applyToGame();
    }

    updateUI() {
        // Update checkboxes
        document.querySelectorAll('.aid-checkbox input').forEach(input => {
            const key = input.dataset.key;
            if (key in this.aids) {
                input.checked = this.aids[key];
            }
        });

        // Update selects
        document.querySelectorAll('.aid-select').forEach(select => {
            const key = select.dataset.key;
            if (key in this.aids) {
                select.value = this.aids[key];
            }
        });

        // Update sliders
        document.querySelectorAll('.aid-slider').forEach(slider => {
            const key = slider.dataset.key;
            if (key in this.aids) {
                slider.value = this.aids[key];
                const valueSpan = slider.parentElement.querySelector('.aid-slider-value');
                if (valueSpan) {
                    valueSpan.textContent = parseFloat(this.aids[key]).toFixed(2);
                }
            }
        });
    }

    applyToGame() {
        if (window.applyDriverAids) {
            window.applyDriverAids(this.aids);
        }

        // Save to localStorage
        localStorage.setItem('driftGame_driverAids', JSON.stringify(this.aids));
    }

    save() {
        localStorage.setItem('driftGame_driverAids', JSON.stringify(this.aids));
        this.showNotification('Configuration saved!');
    }

    exportConfig() {
        const data = JSON.stringify(this.aids, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'driver-aids-config.json';
        a.click();
        URL.revokeObjectURL(url);
    }

    importConfig(file) {
        if (!file) {
            return;
        }

        const reader = new FileReader();
        reader.onload = e => {
            try {
                const config = JSON.parse(e.target.result);
                this.aids = { ...this.aids, ...config };
                this.updateUI();
                this.applyToGame();
                this.showNotification('Configuration imported!');
            } catch (err) {
                this.showNotification('Invalid config file!', 'error');
            }
        };
        reader.readAsText(file);
    }

    showNotification(message, type = 'info') {
        // Create toast notification
        const toast = document.createElement('div');
        toast.className = `aids-toast aids-toast-${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 2000);
    }

    show() {
        this.container.classList.remove('hidden');
        this.isVisible = true;
    }

    hide() {
        this.container.classList.add('hidden');
        this.isVisible = false;
    }

    toggle() {
        if (this.isVisible) {
            this.hide();
        } else {
            this.show();
        }
    }
}

// Toast styles
const toastStyle = document.createElement('style');
toastStyle.textContent = `
    .aids-toast {
        position: fixed;
        bottom: 24px;
        right: 24px;
        padding: 12px 20px;
        background: #161b22;
        border: 1px solid #30363d;
        border-radius: 8px;
        color: #e6edf3;
        font-family: 'JetBrains Mono', monospace;
        font-size: 12px;
        box-shadow: 0 8px 24px rgba(0,0,0,0.4);
        transform: translateY(100px);
        opacity: 0;
        transition: all 0.3s ease;
        z-index: 10002;
    }
    .aids-toast.show { transform: translateY(0); opacity: 1; }
    .aids-toast-info { border-left: 3px solid #1f6feb; }
    .aids-toast-error { border-left: 3px solid #da3633; }
    .aids-toast-success { border-left: 3px solid #238636; }
`;
document.head.appendChild(toastStyle);
