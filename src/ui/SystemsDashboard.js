// Systems Dashboard - Real-time system health monitoring and debug overlay
// Features: System status, performance metrics, physics debug, quick toggles

export class SystemsDashboard {
    constructor(options = {}) {
        this.options = {
            containerId: 'systems-dashboard',
            updateInterval: 100, // ms
            maxHistoryPoints: 120, // 10 seconds at 100ms
            ...options,
        };

        this.container = null;
        this.isVisible = false;
        this.updateTimer = null;

        // Metrics history
        this.metricsHistory = {
            fps: [],
            frameTime: [],
            cpuTime: [],
            gpuTime: [],
            drawCalls: [],
            triangles: [],
            physicsTime: [],
            aiTime: [],
            audioTime: [],
            memory: [],
        };

        // System status
        this.systemStatus = {
            physics: { running: false, lastUpdate: 0, errorCount: 0 },
            audio: { running: false, voices: 0, contextState: 'suspended' },
            graphics: { running: false, drawCalls: 0, triangles: 0 },
            ai: { running: false, activeAgents: 0, decisionsPerSec: 0 },
            networking: { connected: false, latency: 0 },
            input: { running: false, ffbConnected: false, latency: 0 },
            storage: { used: 0, quota: 0, writesPerSec: 0 },
        };

        // Physics debug data
        this.physicsDebug = {
            vehicle: null,
            tires: {},
            suspension: {},
            aero: {},
            diff: {},
            clutch: {},
            engine: {},
        };

        // Callbacks
        this.onSystemToggle = null;
    }

    create() {
        if (this.container) {
            return this.container;
        }

        this.container = document.createElement('div');
        this.container.id = this.options.containerId;
        this.container.className = 'systems-dashboard';
        this.container.classList.add('hidden'); // start closed; opened via shortcut/button

        this.render();
        document.body.appendChild(this.container);

        // Start update loop
        this.startUpdateLoop();

        return this.container;
    }

    render() {
        const html = `
            <div class="dashboard-header">
                <h2>🔧 Systems Dashboard</h2>
                <div class="dashboard-controls">
                    <button class="dash-btn" onclick="window.systemsDashboard.togglePhysicsDebug()">Physics Debug</button>
                    <button class="dash-btn" onclick="window.systemsDashboard.exportMetrics()">Export Metrics</button>
                    <button class="dash-btn" onclick="window.systemsDashboard.clearHistory()">Clear History</button>
                    <button class="dash-close" onclick="this.closest('.systems-dashboard').classList.add('hidden')">×</button>
                </div>
            </div>
            <div class="dashboard-content">
                <!-- System Status Grid -->
                <div class="dashboard-section">
                    <h3>📊 System Status</h3>
                    <div class="status-grid" id="status-grid"></div>
                </div>
                
                <!-- Performance Graphs -->
                <div class="dashboard-section">
                    <h3>📈 Performance (Last 10s)</h3>
                    <div class="graphs-grid" id="graphs-grid"></div>
                </div>
                
                <!-- Physics Debug -->
                <div class="dashboard-section" id="physics-debug-section" style="display: none;">
                    <h3>🔬 Physics Debug</h3>
                    <div class="debug-grid" id="debug-grid"></div>
                </div>
                
                <!-- Quick Toggles -->
                <div class="dashboard-section">
                    <h3>⚡ Quick Toggles</h3>
                    <div class="toggles-grid" id="toggles-grid"></div>
                </div>
                
                <!-- System Info -->
                <div class="dashboard-section">
                    <h3>ℹ️ System Info</h3>
                    <div class="info-grid" id="info-grid"></div>
                </div>
            </div>
        `;

        this.container.innerHTML = html;
        this.injectStyles();

        // Make globally accessible
        window.systemsDashboard = this;
    }

    injectStyles() {
        if (document.getElementById('systems-dashboard-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'systems-dashboard-styles';
        style.textContent = `
            .systems-dashboard {
                position: fixed;
                top: 20px;
                right: 20px;
                width: 480px;
                max-height: 90vh;
                background: linear-gradient(135deg, #0d1117 0%, #161b22 100%);
                border: 1px solid #30363d;
                border-radius: 12px;
                box-shadow: 0 16px 48px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05);
                z-index: 10002;
                font-family: 'JetBrains Mono', 'Fira Code', monospace;
                color: #e6edf3;
                overflow: hidden;
                display: none;
            }
            .systems-dashboard.hidden { display: none; }
            .systems-dashboard:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }
            
            .dashboard-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 12px 16px;
                background: linear-gradient(90deg, #1f6feb 0%, #388bfd 100%);
                color: white;
            }
            .dashboard-header h2 { margin: 0; font-size: 13px; font-weight: 600; }
            .dashboard-controls { display: flex; gap: 6px; }
            .dash-btn {
                padding: 4px 10px;
                background: rgba(255,255,255,0.2);
                border: none;
                border-radius: 4px;
                color: white;
                font-family: inherit;
                font-size: 10px;
                cursor: pointer;
            }
            .dash-btn:hover { background: rgba(255,255,255,0.3); }
            .dash-close {
                background: rgba(255,255,255,0.2);
                border: none;
                border-radius: 4px;
                padding: 4px 10px;
                color: white;
                font-size: 16px;
                cursor: pointer;
            }
            
            .dashboard-content {
                max-height: 80vh;
                overflow-y: auto;
                padding: 12px 16px;
            }
            
            .dashboard-section {
                margin-bottom: 16px;
                border: 1px solid #21262d;
                border-radius: 8px;
                overflow: hidden;
                background: rgba(255,255,255,0.02);
            }
            .dashboard-section h3 {
                margin: 0;
                padding: 8px 12px;
                background: linear-gradient(90deg, rgba(31,111,235,0.15), rgba(56,139,253,0.1));
                border-bottom: 1px solid #21262d;
                font-size: 11px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .status-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 6px;
                padding: 10px;
            }
            .status-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 6px 10px;
                background: #0d1117;
                border: 1px solid #21262d;
                border-radius: 4px;
                font-size: 11px;
            }
            .status-label { color: #8b949e; }
            .status-value { font-weight: 600; font-variant-numeric: tabular-nums; }
            .status-ok { color: #238636; }
            .status-warn { color: #d29922; }
            .status-error { color: #da3633; }
            .status-indicator {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                margin-right: 6px;
            }
            .indicator-running { background: #238636; box-shadow: 0 0 6px #238636; }
            .indicator-stopped { background: #da3633; }
            .indicator-warning { background: #d29922; }
            
            .graphs-grid {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 8px;
                padding: 10px;
            }
            .graph-container {
                background: #0d1117;
                border: 1px solid #21262d;
                border-radius: 4px;
                height: 80px;
                position: relative;
            }
            .graph-title {
                position: absolute;
                top: 2px;
                left: 6px;
                font-size: 9px;
                color: #8b949e;
                pointer-events: none;
            }
            .graph-canvas {
                width: 100%;
                height: 100%;
                display: block;
            }
            
            .debug-grid {
                padding: 10px;
                font-size: 10px;
                line-height: 1.6;
            }
            .debug-group {
                margin-bottom: 10px;
                padding: 8px;
                background: #0d1117;
                border: 1px solid #21262d;
                border-radius: 4px;
            }
            .debug-group-title {
                color: #1f6feb;
                font-weight: 600;
                margin-bottom: 6px;
                text-transform: uppercase;
                font-size: 9px;
                letter-spacing: 0.5px;
            }
            .debug-row {
                display: flex;
                justify-content: space-between;
                padding: 2px 0;
                border-bottom: 1px solid #161b22;
            }
            .debug-row:last-child { border-bottom: none; }
            .debug-key { color: #8b949e; }
            .debug-value { color: #e6edf3; font-variant-numeric: tabular-nums; font-weight: 500; }
            
            .toggles-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 6px;
                padding: 10px;
            }
            .toggle-btn {
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 8px 12px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
                cursor: pointer;
                transition: all 0.15s;
            }
            .toggle-btn:hover { background: #30363d; border-color: #1f6feb; }
            .toggle-btn.active { background: #1f6feb; border-color: #388bfd; }
            .toggle-btn input { width: 14px; height: 14px; accent-color: #1f6feb; }
            
            .info-grid {
                padding: 10px;
                font-size: 10px;
            }
            .info-row {
                display: flex;
                justify-content: space-between;
                padding: 4px 0;
                border-bottom: 1px solid #161b22;
            }
            .info-row:last-child { border-bottom: none; }
            .info-key { color: #8b949e; }
            .info-value { color: #e6edf3; font-weight: 500; font-variant-numeric: tabular-nums; }
            
            /* Scrollbar */
            .dashboard-content::-webkit-scrollbar { width: 6px; }
            .dashboard-content::-webkit-scrollbar-track { background: #0d1117; }
            .dashboard-content::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
            
            @media (max-width: 768px) {
                .systems-dashboard { 
                    top: auto; bottom: 20px; left: 10px; right: 10px; 
                    width: auto; max-height: 60vh; 
                }
                .status-grid, .graphs-grid, .toggles-grid { grid-template-columns: 1fr; }
            }
        `;
        document.head.appendChild(style);
    }

    startUpdateLoop() {
        this.updateTimer = setInterval(() => this.update(), this.options.updateInterval);
    }

    update() {
        if (!this.container || this.container.classList.contains('hidden')) {
            return;
        }

        this.collectMetrics();
        this.updateStatusGrid();
        this.updateGraphs();
        this.updatePhysicsDebug();
        this.updateToggles();
        this.updateInfo();
    }

    collectMetrics() {
        // FPS
        if (window.__dgSelfTest && window.__dgSelfTest.lastFPS) {
            this.addMetric('fps', window.__dgSelfTest.lastFPS);
        }

        // Frame time
        if (window.__dgSelfTest && window.__dgSelfTest.lastCost) {
            this.addMetric('frameTime', window.__dgSelfTest.lastCost);
        }

        // Memory
        if (performance.memory) {
            this.addMetric('memory', performance.memory.usedJSHeapSize / 1024 / 1024);
        }

        // Renderer stats
        // Would need access to game.renderer
    }

    addMetric(name, value) {
        if (!this.metricsHistory[name]) {
            this.metricsHistory[name] = [];
        }
        this.metricsHistory[name].push(value);
        if (this.metricsHistory[name].length > this.options.maxHistoryPoints) {
            this.metricsHistory[name].shift();
        }
    }

    updateStatusGrid() {
        const grid = document.getElementById('status-grid');
        if (!grid) {
            return;
        }

        const systems = [
            { key: 'physics', label: 'Physics', status: this.systemStatus.physics },
            { key: 'audio', label: 'Audio', status: this.systemStatus.audio },
            { key: 'graphics', label: 'Graphics', status: this.systemStatus.graphics },
            { key: 'ai', label: 'AI', status: this.systemStatus.ai },
            { key: 'input', label: 'Input/FFB', status: this.systemStatus.input },
            { key: 'storage', label: 'Storage', status: this.systemStatus.storage },
        ];

        grid.innerHTML = systems
            .map(s => {
                const running = s.status.running;
                const indicatorClass = running ? 'indicator-running' : 'indicator-stopped';
                const valueClass = running ? 'status-ok' : 'status-error';
                const valueText = running ? 'Running' : 'Stopped';

                return `
                <div class="status-item">
                    <div style="display:flex;align-items:center;gap:6px;">
                        <span class="status-indicator ${indicatorClass}"></span>
                        <span class="status-label">${s.label}</span>
                    </div>
                    <span class="status-value ${valueClass}">${valueText}</span>
                </div>
            `;
            })
            .join('');
    }

    updateGraphs() {
        const grid = document.getElementById('graphs-grid');
        if (!grid) {
            return;
        }

        const graphs = [
            { key: 'fps', title: 'FPS', color: '#238636', max: 120 },
            { key: 'frameTime', title: 'Frame Time (ms)', color: '#d29922', max: 33 },
            { key: 'drawCalls', title: 'Draw Calls', color: '#1f6feb', max: 3000 },
            { key: 'triangles', title: 'Triangles (K)', color: '#db61a2', max: 5000 },
            { key: 'memory', title: 'Memory (MB)', color: '#da3633', max: 1024 },
            { key: 'cpuTime', title: 'CPU Time (ms)', color: '#a371f7', max: 16 },
        ];

        grid.innerHTML = graphs
            .map(g => {
                const data = this.metricsHistory[g.key] || [];
                const canvasId = `graph-${g.key}`;

                // Draw after render
                setTimeout(() => this.drawGraph(canvasId, data, g.color, g.max), 0);

                return `
                <div class="graph-container">
                    <span class="graph-title">${g.title}</span>
                    <canvas class="graph-canvas" id="${canvasId}" width="200" height="80"></canvas>
                </div>
            `;
            })
            .join('');
    }

    drawGraph(canvasId, data, color, max) {
        const canvas = document.getElementById(canvasId);
        if (!canvas || data.length < 2) {
            return;
        }

        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;

        ctx.clearRect(0, 0, w, h);

        // Grid
        ctx.strokeStyle = '#21262d';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
            const y = (h / 4) * i;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // Data line
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();

        data.forEach((val, i) => {
            const x = (i / Math.max(1, data.length - 1)) * w;
            const y = h - Math.min(1, Math.max(0, val / max)) * (h - 4) - 2;
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.stroke();

        // Current value
        if (data.length > 0) {
            ctx.fillStyle = color;
            ctx.font = '10px JetBrains Mono';
            ctx.textAlign = 'right';
            ctx.fillText(data[data.length - 1].toFixed(1), w - 4, 12);
        }
    }

    updatePhysicsDebug() {
        const section = document.getElementById('physics-debug-section');
        const grid = document.getElementById('debug-grid');
        if (!section || !grid) {
            return;
        }

        // Show if physics debug enabled
        const showDebug = this.physicsDebugEnabled || false;
        section.style.display = showDebug ? 'block' : 'none';

        if (!showDebug) {
            return;
        }

        const debug = this.physicsDebug;
        let html = '';

        if (debug.vehicle) {
            const v = debug.vehicle;
            html += `
                <div class="debug-group">
                    <div class="debug-group-title">Vehicle</div>
                    <div class="debug-row"><span class="debug-key">Speed</span><span class="debug-value">${v.speedKmh?.toFixed(1) || 0} km/h</span></div>
                    <div class="debug-row"><span class="debug-key">Drift Angle</span><span class="debug-value">${(v.driftAngleDeg || 0).toFixed(1)}°</span></div>
                    <div class="debug-row"><span class="debug-key">RPM</span><span class="debug-value">${v.rpm || 0}</span></div>
                    <div class="debug-row"><span class="debug-key">Gear</span><span class="debug-value">${v.gear || 1}</span></div>
                    <div class="debug-row"><span class="debug-key">Boost</span><span class="debug-value">${(v.boost || 0).toFixed(1)} bar</span></div>
                    <div class="debug-row"><span class="debug-key">Lat Accel</span><span class="debug-value">${(v.lateralAccel || 0).toFixed(2)} g</span></div>
                    <div class="debug-row"><span class="debug-key">Yaw Rate</span><span class="debug-value">${(v.yawRate || 0).toFixed(2)} rad/s</span></div>
                </div>
            `;
        }

        if (debug.tires && Object.keys(debug.tires).length) {
            html += `<div class="debug-group"><div class="debug-group-title">Tires</div>`;
            for (const [key, tire] of Object.entries(debug.tires)) {
                html += `
                    <div class="debug-row"><span class="debug-key">${key.toUpperCase()}</span><span class="debug-value">
                        SA:${tire.slipAngleDeg?.toFixed(1) || 0}° SR:${(tire.slipRatio * 100).toFixed(1)}% 
                        T:${tire.temp || 0}°C P:${tire.pressure || 0}bar G:${(tire.gripMult * 100).toFixed(0)}%
                    </span></div>
                `;
            }
            html += `</div>`;
        }

        if (debug.suspension && Object.keys(debug.suspension).length) {
            html += `<div class="debug-group"><div class="debug-group-title">Suspension</div>`;
            for (const [key, susp] of Object.entries(debug.suspension)) {
                html += `
                    <div class="debug-row"><span class="debug-key">${key.toUpperCase()}</span><span class="debug-value">
                        Travel:${(susp.travel * 1000).toFixed(0)}mm Camber:${susp.camberDeg?.toFixed(1) || 0}° Toe:${susp.toeDeg?.toFixed(1) || 0}°
                    </span></div>
                `;
            }
            html += `</div>`;
        }

        if (debug.aero) {
            const a = debug.aero;
            html += `
                <div class="debug-group">
                    <div class="debug-group-title">Aerodynamics</div>
                    <div class="debug-row"><span class="debug-key">Drag</span><span class="debug-value">${(a.dragForce || 0).toFixed(0)} N</span></div>
                    <div class="debug-row"><span class="debug-key">Downforce F/R</span><span class="debug-value">${(a.downforceFront || 0).toFixed(0)}/${(a.downforceRear || 0).toFixed(0)} N</span></div>
                    <div class="debug-row"><span class="debug-key">Balance</span><span class="debug-value">${(a.balance * 100).toFixed(0)}%</span></div>
                    <div class="debug-row"><span class="debug-key">Efficiency</span><span class="debug-value">${(a.efficiency || 0).toFixed(2)}</span></div>
                </div>
            `;
        }

        if (debug.diff) {
            const d = debug.diff;
            html += `
                <div class="debug-group">
                    <div class="debug-group-title">Differential</div>
                    <div class="debug-row"><span class="debug-key">Lock Ratio</span><span class="debug-value">${(d.lockRatio * 100).toFixed(0)}%</span></div>
                    <div class="debug-row"><span class="debug-key">Bias Ratio</span><span class="debug-value">${d.biasRatio?.toFixed(2) || 1.0}</span></div>
                    <div class="debug-row"><span class="debug-key">Lock Torque</span><span class="debug-value">${(d.lockTorque || 0).toFixed(0)} Nm</span></div>
                </div>
            `;
        }

        if (debug.clutch) {
            const c = debug.clutch;
            html += `
                <div class="debug-group">
                    <div class="debug-group-title">Clutch</div>
                    <div class="debug-row"><span class="debug-key">Engagement</span><span class="debug-value">${(c.engagement * 100).toFixed(0)}%</span></div>
                    <div class="debug-row"><span class="debug-key">Slip</span><span class="debug-value">${c.slip?.toFixed(0) || 0} rad/s</span></div>
                    <div class="debug-row"><span class="debug-key">Temp</span><span class="debug-value">${c.temp || 0}°C</span></div>
                    <div class="debug-row"><span class="debug-key">Wear</span><span class="debug-value">${(c.wear * 100).toFixed(1)}%</span></div>
                </div>
            `;
        }

        if (debug.engine) {
            const e = debug.engine;
            html += `
                <div class="debug-group">
                    <div class="debug-group-title">Engine</div>
                    <div class="debug-row"><span class="debug-key">Torque</span><span class="debug-value">${e.torque?.toFixed(0) || 0} Nm</span></div>
                    <div class="debug-row"><span class="debug-key">Power</span><span class="debug-value">${e.power?.toFixed(0) || 0} kW</span></div>
                    <div class="debug-row"><span class="debug-key">Load</span><span class="debug-value">${(e.load * 100).toFixed(0)}%</span></div>
                    <div class="debug-row"><span class="debug-key">Temp</span><span class="debug-value">${e.temp || 0}°C</span></div>
                </div>
            `;
        }

        grid.innerHTML = html;
    }

    updateToggles() {
        const grid = document.getElementById('toggles-grid');
        if (!grid) {
            return;
        }

        const toggles = [
            { id: 'physics', label: 'Physics', state: this.systemStatus.physics.running },
            { id: 'audio', label: 'Audio', state: this.systemStatus.audio.running },
            { id: 'graphics', label: 'Graphics', state: this.systemStatus.graphics.running },
            { id: 'ai', label: 'AI', state: this.systemStatus.ai.running },
            { id: 'ffb', label: 'Force Feedback', state: this.systemStatus.input.ffbConnected },
            { id: 'debug', label: 'Physics Debug', state: this.physicsDebugEnabled },
        ];

        grid.innerHTML = toggles
            .map(
                t => `
            <label class="toggle-btn ${t.state ? 'active' : ''}">
                <input type="checkbox" ${t.state ? 'checked' : ''} onchange="window.systemsDashboard.toggleSystem('${t.id}', this.checked)">
                ${t.label}
            </label>
        `
            )
            .join('');
    }

    updateInfo() {
        const grid = document.getElementById('info-grid');
        if (!grid) {
            return;
        }

        const info = [
            { key: 'User Agent', value: navigator.userAgent.substring(0, 50) + '...' },
            {
                key: 'Screen',
                value: `${screen.width}x${screen.height} @ ${window.devicePixelRatio}x`,
            },
            {
                key: 'Memory Limit',
                value: performance.memory
                    ? `${(performance.memory.jsHeapSizeLimit / 1024 / 1024).toFixed(0)} MB`
                    : 'N/A',
            },
            { key: 'GPU', value: this.getGPUInfo() },
            { key: 'WebGL', value: this.getWebGLVersion() },
            {
                key: 'Session Time',
                value: this.formatTime(
                    (performance.now() - (this.sessionStart || performance.now())) / 1000
                ),
            },
        ];

        grid.innerHTML = info
            .map(
                i => `
            <div class="info-row">
                <span class="info-key">${i.key}</span>
                <span class="info-value">${i.value}</span>
            </div>
        `
            )
            .join('');
    }

    getGPUInfo() {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (!gl) {
            return 'Unknown';
        }
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        return debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : 'Unknown';
    }

    getWebGLVersion() {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        return gl ? (gl instanceof WebGL2RenderingContext ? 'WebGL 2.0' : 'WebGL 1.0') : 'None';
    }

    formatTime(seconds) {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }

    // Public API
    togglePhysicsDebug() {
        this.physicsDebugEnabled = !this.physicsDebugEnabled;
        this.updateToggles();
    }

    toggleSystem(id, state) {
        if (this.onSystemToggle) {
            this.onSystemToggle(id, state);
        }
    }

    setSystemStatus(id, status) {
        this.systemStatus[id] = { ...this.systemStatus[id], ...status };
    }

    setPhysicsDebug(data) {
        this.physicsDebug = { ...this.physicsDebug, ...data };
    }

    exportMetrics() {
        const data = {
            timestamp: Date.now(),
            metrics: this.metricsHistory,
            systemStatus: this.systemStatus,
            physicsDebug: this.physicsDebug,
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `systems-metrics-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    clearHistory() {
        for (const key of Object.keys(this.metricsHistory)) {
            this.metricsHistory[key] = [];
        }
    }

    show() {
        this.container.classList.remove('hidden');
        this.isVisible = true;
        this.sessionStart = performance.now();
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

    destroy() {
        if (this.updateTimer) {
            clearInterval(this.updateTimer);
        }
        if (this.container) {
            this.container.remove();
        }
    }
}
