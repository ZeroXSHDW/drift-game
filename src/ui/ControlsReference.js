// Controls Reference UI - Comprehensive keyboard/gamepad reference for the drift simulator

export class ControlsReference {
    constructor(options = {}) {
        this.options = {
            containerId: 'controls-reference',
            initiallyCollapsed: true,
            ...options,
        };

        this.container = null;
        this.isVisible = !this.options.initiallyCollapsed;
        this.categories = this.buildCategories();
    }

    buildCategories() {
        return [
            {
                id: 'driving',
                title: '🚗 Driving Controls',
                icon: '🚗',
                controls: [
                    { key: 'W / ↑', desc: 'Throttle / Accelerate', type: 'axis' },
                    { key: 'S / ↓', desc: 'Brake', type: 'axis' },
                    { key: 'A / ←', desc: 'Steer Left', type: 'axis' },
                    { key: 'D / →', desc: 'Steer Right', type: 'axis' },
                    {
                        key: 'Space',
                        desc: 'Hydraulic Handbrake (pressure-sensitive)',
                        type: 'button',
                    },
                    {
                        key: 'Shift (hold)',
                        desc: 'Clutch (for clutch-kick, manual shift)',
                        type: 'button',
                    },
                    { key: 'Q', desc: 'Downshift (with auto rev-match)', type: 'button' },
                    { key: 'E', desc: 'Upshift', type: 'button' },
                    { key: 'Ctrl + W', desc: 'Toggle Dynamic Weather', type: 'toggle' },
                    {
                        key: 'Shift + W',
                        desc: 'Toggle Wet Weather Physics (spray)',
                        type: 'toggle',
                    },
                ],
            },
            {
                id: 'drifting',
                title: '🏁 Drift Techniques',
                icon: '🏁',
                controls: [
                    {
                        key: 'Handbrake Entry',
                        desc: 'Approach corner → Turn in → Space (pull) → Counter-steer → Modulate throttle',
                        type: 'technique',
                    },
                    {
                        key: 'Power-Over Entry',
                        desc: 'High gear, full throttle mid-corner → Rear breaks loose → Catch with counter-steer',
                        type: 'technique',
                    },
                    {
                        key: 'Clutch Kick',
                        desc: 'Mid-corner → Shift (clutch) → Blip throttle → Release clutch sharply → Rear steps out',
                        type: 'technique',
                    },
                    {
                        key: 'Feint / Scandi Flick',
                        desc: 'Quick steer opposite → Immediate steer into corner → Weight transfer initiates drift',
                        type: 'technique',
                    },
                    {
                        key: 'Transition (Choku-Dori)',
                        desc: 'Drift left → Quick counter-steer right → Modulate throttle → Repeat',
                        type: 'technique',
                    },
                    {
                        key: 'Manji (Figure-8)',
                        desc: 'Continuous left-right transitions on figure-8 course',
                        type: 'technique',
                    },
                ],
            },
            {
                id: 'camera',
                title: '📷 Camera & View',
                icon: '📷',
                controls: [
                    {
                        key: 'C',
                        desc: 'Cycle Camera (Chase / Drift / Hood / Cockpit / Tandem / Replay / Drone)',
                        type: 'button',
                    },
                    { key: 'V', desc: 'Toggle Replay (Cinematic Camera)', type: 'toggle' },
                    { key: 'C (in replay)', desc: 'Cycle Replay Angles', type: 'button' },
                    {
                        key: '1-4',
                        desc: 'Weather Presets (Clear / Overcast / Rain / Storm)',
                        type: 'button',
                    },
                    { key: 'F1', desc: 'Toggle Advanced Telemetry Graphs', type: 'toggle' },
                    { key: 'H', desc: 'Toggle Controls Reference Panel', type: 'toggle' },
                ],
            },
            {
                id: 'game_modes',
                title: '🎮 Game Modes',
                icon: '🎮',
                controls: [
                    { key: 'M', desc: 'Open Mode Menu', type: 'button' },
                    { key: 'Free Roam', desc: 'Practice without limits', type: 'mode' },
                    { key: 'Time Trial', desc: 'Set best lap, saves ghost replay', type: 'mode' },
                    { key: 'Drift Battle', desc: 'Tandem vs AI lead car', type: 'mode' },
                    { key: 'Drift Train', desc: 'Follow 3 AI cars in train', type: 'mode' },
                    { key: 'Ghost Tandem', desc: 'Chase your own best ghost', type: 'mode' },
                    { key: 'Drift School', desc: '6 progressive lessons', type: 'mode' },
                ],
            },
            {
                id: 'setup_tuning',
                title: '🔧 Setup & Tuning (S key)',
                icon: '🔧',
                controls: [
                    {
                        key: 'Suspension',
                        desc: 'Springs, dampers, anti-roll bars, ride height, camber, toe, caster',
                        type: 'tab',
                    },
                    {
                        key: 'Differential',
                        desc: 'Type (1.5/2-way, Torsen, Viscous, Electronic), preload, ramp angles',
                        type: 'tab',
                    },
                    {
                        key: 'Aerodynamics',
                        desc: 'Splitter, wing angle, diffuser, DRS, canards',
                        type: 'tab',
                    },
                    { key: 'Gearbox', desc: 'Individual gear ratios, final drive', type: 'tab' },
                    { key: 'Brakes', desc: 'Bias, pressure, pad compound, cooling', type: 'tab' },
                    {
                        key: 'Tires',
                        desc: 'Compound (Soft/Med/Hard/Street/Semi-slick), pressure, temp target',
                        type: 'tab',
                    },
                    {
                        key: 'Advanced',
                        desc: 'Engine map, boost controller, anti-lag, launch control, rev limiter',
                        type: 'tab',
                    },
                    {
                        key: 'Save/Load',
                        desc: 'Save setups per car, load presets, export/import',
                        type: 'button',
                    },
                ],
            },
            {
                id: 'telemetry',
                title: '📊 Telemetry HUD (Bottom Right)',
                icon: '📊',
                controls: [
                    {
                        key: 'Tire Temps',
                        desc: 'FL/FR/RL/RR °C — Color coded: Cold <70° / Optimal 70-95° / Hot 95-115° / Overheat >115°',
                        type: 'info',
                    },
                    {
                        key: 'Tire Wear',
                        desc: 'Percentage — Green <50% / Yellow 50-80% / Red >80%',
                        type: 'info',
                    },
                    {
                        key: 'Pressure',
                        desc: 'Bar — Target varies by compound (typically 2.0-2.3 bar)',
                        type: 'info',
                    },
                    { key: 'Contact Patch', desc: 'cm × cm — Larger = more grip', type: 'info' },
                    {
                        key: 'Grip Mult',
                        desc: 'Percentage — Combined temp/wear/surface/camber factor',
                        type: 'info',
                    },
                    {
                        key: 'Sidewall Bulge',
                        desc: 'mm — Visual indicator of lateral load',
                        type: 'info',
                    },
                    { key: 'Damage', desc: 'OK / FLAT / GRAIN / BLIST', type: 'info' },
                    {
                        key: 'Brake Temps',
                        desc: '°C — Cold <150° / Optimal 150-350° / Hot 350-500° / Overheat >500°',
                        type: 'info',
                    },
                    {
                        key: 'Hydroplaning',
                        desc: 'OK / HYDROPLANING! — Per wheel in wet',
                        type: 'info',
                    },
                    { key: 'Water Depth', desc: 'mm — Per wheel when wet', type: 'info' },
                ],
            },
            {
                id: 'force_feedback',
                title: '🎮 Force Feedback (Wheel)',
                icon: '🎮',
                controls: [
                    {
                        key: 'Aligning Moment',
                        desc: 'Primary force from front tire Mz — builds at slip angle peak',
                        type: 'ffb',
                    },
                    {
                        key: 'Pneumatic Trail',
                        desc: 'Force increases with slip angle, drops at peak',
                        type: 'ffb',
                    },
                    {
                        key: 'Rear Slip Effect',
                        desc: 'Torque from rear slide — feels like car rotating',
                        type: 'ffb',
                    },
                    {
                        key: 'Curb Rumble',
                        desc: 'High-frequency vibration on rumble strips',
                        type: 'ffb',
                    },
                    {
                        key: 'Kerb Strike',
                        desc: 'Sharp impact when hitting tall curbs',
                        type: 'ffb',
                    },
                    {
                        key: 'Surface Texture',
                        desc: 'Micro-vibrations from asphalt texture',
                        type: 'ffb',
                    },
                    {
                        key: 'Flat Spot Thump',
                        desc: 'Rhythmic thump from flat-spotted tires',
                        type: 'ffb',
                    },
                    {
                        key: 'Engine Vibration',
                        desc: 'Firing frequency through steering column',
                        type: 'ffb',
                    },
                    {
                        key: 'Transition Pulse',
                        desc: 'Torque spike on left-right drift transitions',
                        type: 'ffb',
                    },
                    {
                        key: 'Counter-Steer Assist',
                        desc: 'Light helping torque when counter-steering',
                        type: 'ffb',
                    },
                ],
            },
            {
                id: 'audio_cues',
                title: '🔊 Audio Cues (Listen For)',
                icon: '🔊',
                controls: [
                    {
                        key: 'Tire Scrub',
                        desc: 'Low growl → Loud squeal at peak (30°) → Quiet when overdriven',
                        type: 'audio',
                    },
                    {
                        key: 'Turbo Whistle',
                        desc: 'Rising pitch with boost, wastegate flutter on lift',
                        type: 'audio',
                    },
                    {
                        key: 'Anti-Lag Pops',
                        desc: 'Sharp bangs on lift-off at high RPM (when enabled)',
                        type: 'audio',
                    },
                    { key: 'Shift Clunk', desc: 'Mechanical thunk on gear change', type: 'audio' },
                    {
                        key: 'Transmission Whine',
                        desc: 'Gear mesh noise, louder in lower gears under load',
                        type: 'audio',
                    },
                    {
                        key: 'Curb Rumble',
                        desc: 'Distinct low-frequency vibration on rumble strips',
                        type: 'audio',
                    },
                    {
                        key: 'Flat Spot Thump',
                        desc: 'Rhythmic "thump-thump" from damaged tires',
                        type: 'audio',
                    },
                    {
                        key: 'Backfire',
                        desc: 'Loud crack on deceleration (race exhausts)',
                        type: 'audio',
                    },
                ],
            },
            {
                id: 'advanced',
                title: '⚙️ Advanced Features',
                icon: '⚙️',
                controls: [
                    { key: 'T', desc: 'Toggle Tandem Lead AI Car', type: 'button' },
                    { key: 'U', desc: 'Cycle Neon Underglow', type: 'button' },
                    { key: 'R', desc: 'Reset Car to Track', type: 'button' },
                    { key: 'G (Ctrl+G)', desc: 'Open Garage Customization', type: 'button' },
                    { key: 'L', desc: 'Show Leaderboards', type: 'button' },
                    { key: 'F2', desc: 'Advanced Telemetry Graphs', type: 'button' },
                    {
                        key: 'Photo Mode',
                        desc: 'P key — Free camera, filters, DOF, export',
                        type: 'button',
                    },
                    { key: 'VR', desc: 'Ctrl+V — Enter VR (if headset connected)', type: 'button' },
                ],
            },
        ];
    }

    // Create and inject the UI
    create() {
        if (this.container) {
            return this.container;
        }

        this.container = document.createElement('div');
        this.container.id = this.options.containerId;
        this.container.className =
            'controls-reference-panel' + (this.isVisible ? '' : ' collapsed');
        this.container.style.display = 'none'; // Use the top-left KEYS H drawer instead of covering the top-right HUD

        let html = `
            <div class="controls-header">
                <h2>🎮 Drift Simulator — Controls Reference</h2>
                <button class="controls-toggle" onclick="this.parentElement.parentElement.classList.toggle('collapsed')">
                    <span class="toggle-icon">▼</span>
                </button>
            </div>
            <div class="controls-content">
        `;

        this.categories.forEach(cat => {
            html += `
                <div class="controls-category" data-id="${cat.id}">
                    <div class="category-header">
                        <span class="category-icon">${cat.icon}</span>
                        <span class="category-title">${cat.title}</span>
                    </div>
                    <div class="category-body">
                        <table class="controls-table">
                            <thead>
                                <tr><th>Key / Input</th><th>Function</th></tr>
                            </thead>
                            <tbody>
            `;

            cat.controls.forEach(ctrl => {
                const keyClass =
                    ctrl.type === 'button'
                        ? 'key-btn'
                        : ctrl.type === 'toggle'
                          ? 'key-toggle'
                          : ctrl.type === 'technique'
                            ? 'key-tech'
                            : ctrl.type === 'mode'
                              ? 'key-mode'
                              : ctrl.type === 'tab'
                                ? 'key-tab'
                                : ctrl.type === 'info'
                                  ? 'key-info'
                                  : ctrl.type === 'ffb'
                                    ? 'key-ffb'
                                    : ctrl.type === 'audio'
                                      ? 'key-audio'
                                      : 'key-default';

                html += `
                    <tr>
                        <td><kbd class="${keyClass}">${ctrl.key}</kbd></td>
                        <td>${ctrl.desc}</td>
                    </tr>
                `;
            });

            html += `
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        });

        html += `
            </div>
            <div class="controls-footer">
                <p>💡 <strong>Pro Tips:</strong> Start with <strong>Drift School</strong> (M → Drift School) for guided lessons. 
                Use <strong>Ghost Tandem</strong> to chase your own best replay. 
                Adjust <strong>Diff Preload</strong> and <strong>Ramp Angles</strong> in Setup for your drift style.
                Monitor <strong>Tire Temps</strong> — optimal is 80-95°C. 
                <strong>Brake Bias</strong> rearward helps rotation entry.</p>
            </div>
        `;

        this.container.innerHTML = html;

        // Add styles
        this.injectStyles();

        // Add to document
        document.body.appendChild(this.container);

        // Add toggle handler
        const header = this.container.querySelector('.controls-header');
        header.addEventListener('click', e => {
            if (
                e.target === header ||
                e.target.classList.contains('controls-toggle') ||
                e.target.classList.contains('toggle-icon')
            ) {
                this.toggle();
            }
        });

        return this.container;
    }

    injectStyles() {
        if (document.getElementById('controls-reference-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'controls-reference-styles';
        style.textContent = `
            .controls-reference-panel {
                position: fixed;
                top: 20px;
                right: 20px;
                width: 420px;
                max-height: 85vh;
                background: linear-gradient(135deg, #0d1117 0%, #161b22 100%);
                border: 1px solid #30363d;
                border-radius: 12px;
                box-shadow: 0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05);
                z-index: 10000;
                font-family: 'JetBrains Mono', 'Fira Code', monospace;
                color: #e6edf3;
                overflow: hidden;
                transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
            }
            
            .controls-reference-panel.collapsed .controls-content,
            .controls-reference-panel.collapsed .controls-footer {
                display: none;
            }
            
            .controls-reference-panel.collapsed {
                width: auto;
                min-width: 280px;
            }
            
            .controls-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 16px 20px;
                background: linear-gradient(90deg, #1f6feb 0%, #388bfd 100%);
                color: white;
                cursor: pointer;
                user-select: none;
            }
            
            .controls-header h2 {
                margin: 0;
                font-size: 14px;
                font-weight: 600;
                letter-spacing: 0.5px;
            }
            
            .controls-toggle {
                background: rgba(255,255,255,0.2);
                border: none;
                border-radius: 6px;
                padding: 6px 10px;
                color: white;
                cursor: pointer;
                transition: background 0.2s;
            }
            
            .controls-toggle:hover { background: rgba(255,255,255,0.3); }
            
            .toggle-icon { font-size: 10px; transition: transform 0.3s; }
            .controls-reference-panel.collapsed .toggle-icon { transform: rotate(-90deg); }
            
            .controls-content {
                max-height: 70vh;
                overflow-y: auto;
                padding: 12px 16px;
            }
            
            .controls-category {
                margin-bottom: 16px;
                border: 1px solid #21262d;
                border-radius: 8px;
                overflow: hidden;
                background: rgba(255,255,255,0.02);
            }
            
            .category-header {
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 10px 14px;
                background: linear-gradient(90deg, rgba(31,111,235,0.15), rgba(56,139,253,0.1));
                border-bottom: 1px solid #21262d;
                font-weight: 600;
                font-size: 12px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .category-icon { font-size: 14px; }
            
            .category-body { padding: 8px 0; }
            
            .controls-table { width: 100%; border-collapse: collapse; font-size: 11px; }
            .controls-table th { 
                text-align: left; 
                padding: 6px 12px; 
                color: #8b949e; 
                font-weight: 500;
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                border-bottom: 1px solid #21262d;
            }
            .controls-table td { 
                padding: 5px 12px; 
                vertical-align: top;
                line-height: 1.4;
            }
            .controls-table tr:nth-child(even) td { background: rgba(255,255,255,0.015); }
            .controls-table tr:hover td { background: rgba(31,111,235,0.08); }
            
            .controls-table kbd {
                display: inline-block;
                padding: 2px 6px;
                font-family: inherit;
                font-size: 10px;
                background: #161b22;
                border: 1px solid #30363d;
                border-radius: 4px;
                box-shadow: 0 1px 0 rgba(255,255,255,0.05);
                white-space: nowrap;
            }
            
            .key-btn { background: #1f6feb; color: white; border-color: #388bfd; }
            .key-toggle { background: #238636; color: white; border-color: #2ea043; }
            .key-tech { background: #a371f7; color: white; border-color: #bc8cff; }
            .key-mode { background: #d29922; color: #161b22; border-color: #e3b341; }
            .key-tab { background: #8957e5; color: white; border-color: #a371f7; }
            .key-info { background: #21262d; color: #8b949e; border-color: #30363d; }
            .key-ffb { background: #da3633; color: white; border-color: #f85149; }
            .key-audio { background: #db61a2; color: white; border-color: #f778ba; }
            .key-default { background: #21262d; color: #e6edf3; border-color: #30363d; }
            
            .controls-footer {
                padding: 16px;
                border-top: 1px solid #21262d;
                background: rgba(0,0,0,0.2);
                font-size: 11px;
                line-height: 1.6;
                color: #8b949e;
            }
            
            .controls-footer strong { color: #e6edf3; }
            
            /* Scrollbar */
            .controls-content::-webkit-scrollbar { width: 6px; }
            .controls-content::-webkit-scrollbar-track { background: #0d1117; }
            .controls-content::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
            .controls-content::-webkit-scrollbar-thumb:hover { background: #484f58; }
            
            /* Mobile responsive */
            @media (max-width: 768px) {
                .controls-reference-panel { 
                    top: auto; bottom: 20px; left: 10px; right: 10px; 
                    width: auto; max-height: 60vh; 
                }
            }
        `;
        document.head.appendChild(style);
    }

    toggle() {
        this.isVisible = !this.isVisible;
        this.container.classList.toggle('collapsed', !this.isVisible);
    }

    show() {
        this.isVisible = true;
        this.container.classList.remove('collapsed');
    }

    hide() {
        this.isVisible = false;
        this.container.classList.add('collapsed');
    }
}

// Auto-create on load
export function initControlsReference() {
    const ref = new ControlsReference({ initiallyCollapsed: true });
    ref.create();

    // Add H key toggle
    document.addEventListener('keydown', e => {
        if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.preventDefault();
            ref.toggle();
        }
    });

    return ref;
}
