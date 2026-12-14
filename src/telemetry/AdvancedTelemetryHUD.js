// Advanced Telemetry HUD System
// Real-time charts, data logging, performance metrics, setup analysis
import * as THREE from 'three';

export class AdvancedTelemetryHUD {
    constructor(renderer, options = {}) {
        this.renderer = renderer;
        this.enabled = options.enabled !== false;
        this.visible = options.visible !== false;

        // Data buffers (circular)
        this.bufferSize = options.bufferSize || 600; // 10 seconds at 60fps
        this.buffers = {
            time: new Float32Array(this.bufferSize),
            speed: new Float32Array(this.bufferSize),
            rpm: new Float32Array(this.bufferSize),
            gear: new Float32Array(this.bufferSize),
            throttle: new Float32Array(this.bufferSize),
            brake: new Float32Array(this.bufferSize),
            steering: new Float32Array(this.bufferSize),
            slipAngleFL: new Float32Array(this.bufferSize),
            slipAngleFR: new Float32Array(this.bufferSize),
            slipAngleRL: new Float32Array(this.bufferSize),
            slipAngleRR: new Float32Array(this.bufferSize),
            slipRatioFL: new Float32Array(this.bufferSize),
            slipRatioFR: new Float32Array(this.bufferSize),
            slipRatioRL: new Float32Array(this.bufferSize),
            slipRatioRR: new Float32Array(this.bufferSize),
            tireTempFL: new Float32Array(this.bufferSize),
            tireTempFR: new Float32Array(this.bufferSize),
            tireTempRL: new Float32Array(this.bufferSize),
            tireTempRR: new Float32Array(this.bufferSize),
            tireLoadFL: new Float32Array(this.bufferSize),
            tireLoadFR: new Float32Array(this.bufferSize),
            tireLoadRL: new Float32Array(this.bufferSize),
            tireLoadRR: new Float32Array(this.bufferSize),
            gForceX: new Float32Array(this.bufferSize),
            gForceY: new Float32Array(this.bufferSize),
            gForceZ: new Float32Array(this.bufferSize),
            driftAngle: new Float32Array(this.bufferSize),
            driftScore: new Float32Array(this.bufferSize),
            suspensionFL: new Float32Array(this.bufferSize),
            suspensionFR: new Float32Array(this.bufferSize),
            suspensionRL: new Float32Array(this.bufferSize),
            suspensionRR: new Float32Array(this.bufferSize),
            brakeTempFL: new Float32Array(this.bufferSize),
            brakeTempFR: new Float32Array(this.bufferSize),
            brakeTempRL: new Float32Array(this.bufferSize),
            brakeTempRR: new Float32Array(this.bufferSize),
            aeroDownforce: new Float32Array(this.bufferSize),
            aeroDrag: new Float32Array(this.bufferSize),
            trackPosX: new Float32Array(this.bufferSize),
            trackPosZ: new Float32Array(this.bufferSize),
            engineTorque: new Float32Array(this.bufferSize),
            wheelTorqueFL: new Float32Array(this.bufferSize),
            wheelTorqueFR: new Float32Array(this.bufferSize),
            wheelTorqueRL: new Float32Array(this.bufferSize),
            wheelTorqueRR: new Float32Array(this.bufferSize),
            diffLock: new Float32Array(this.bufferSize),
            boostPressure: new Float32Array(this.bufferSize),
        };

        this.bufferIndex = 0;
        this.frameCount = 0;

        // Chart configuration
        this.charts = {
            speed: { min: 0, max: 300, unit: 'km/h', color: '#00ffff', label: 'Speed' },
            rpm: { min: 0, max: 9000, unit: 'RPM', color: '#ff6600', label: 'RPM' },
            throttle: { min: 0, max: 1, unit: '%', color: '#00ff00', label: 'Throttle' },
            brake: { min: 0, max: 1, unit: '%', color: '#ff0000', label: 'Brake' },
            steering: { min: -1, max: 1, unit: '°', color: '#ffff00', label: 'Steering' },
            slipAngle: { min: -30, max: 30, unit: '°', color: '#ff00ff', label: 'Slip Angle' },
            slipRatio: { min: -1, max: 1, unit: '%', color: '#00ffff', label: 'Slip Ratio' },
            tireTemp: { min: 0, max: 150, unit: '°C', color: '#ff6600', label: 'Tire Temp' },
            tireLoad: { min: 0, max: 8000, unit: 'N', color: '#ffffff', label: 'Tire Load' },
            gForce: { min: -3, max: 3, unit: 'G', color: '#ff0000', label: 'G-Force' },
            driftAngle: { min: -90, max: 90, unit: '°', color: '#ffff00', label: 'Drift Angle' },
            driftScore: { min: 0, max: 100, unit: 'pts', color: '#ff6600', label: 'Drift Score' },
            suspension: { min: -0.1, max: 0.1, unit: 'm', color: '#00ff00', label: 'Suspension' },
            brakeTemp: { min: 0, max: 800, unit: '°C', color: '#ff0000', label: 'Brake Temp' },
            aero: { min: 0, max: 5000, unit: 'N', color: '#00ffff', label: 'Aero' },
            engineTorque: {
                min: 0,
                max: 800,
                unit: 'Nm',
                color: '#ff6600',
                label: 'Engine Torque',
            },
            wheelTorque: {
                min: -2000,
                max: 2000,
                unit: 'Nm',
                color: '#ffff00',
                label: 'Wheel Torque',
            },
            diffLock: { min: 0, max: 1, unit: '%', color: '#ffffff', label: 'Diff Lock' },
            boost: { min: 0, max: 2.5, unit: 'bar', color: '#00ffff', label: 'Boost' },
        };

        // UI elements
        this.container = null;
        this.canvas = null;
        this.ctx = null;
        this.chartCanvases = {};
        this.chartContexts = {};

        // Layout
        this.layout = options.layout || 'full'; // 'full', 'compact', 'minimal'
        this.activeCharts = options.activeCharts || [
            'speed',
            'rpm',
            'throttle',
            'brake',
            'slipAngle',
            'driftScore',
        ];

        // Performance tracking
        this.fpsHistory = new Float32Array(120);
        this.fpsIndex = 0;
        this.frameTimeHistory = new Float32Array(120);
        this.frameTimeIndex = 0;
        this.gpuTimeHistory = new Float32Array(120);
        this.gpuTimeIndex = 0;

        // Data export
        this.logData = [];
        this.maxLogEntries = 10000;
        this.logging = false;
        this.logInterval = null;

        if (this.enabled) {
            this._createUI();
        }
    }

    _createUI() {
        // Main container
        this.container = document.createElement('div');
        this.container.id = 'advanced-telemetry-panel';
        this.container.style.cssText = `
            position: fixed;
            top: 68px;
            right: 16px;
            width: 380px;
            max-height: calc(100vh - 96px);
            background: rgba(10, 14, 22, 0.92);
            backdrop-filter: blur(12px);
            border: 1px solid rgba(0, 229, 255, 0.35);
            border-radius: 10px;
            font-family: 'JetBrains Mono', 'Consolas', 'Monaco', monospace;
            font-size: 11px;
            color: #9beeff;
            z-index: 950;
            overflow: auto;
            pointer-events: auto;
            user-select: none;
            box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
            display: ${this.visible ? 'block' : 'none'};
        `;

        // Header
        const header = document.createElement('div');
        header.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 8px 12px;
            background: rgba(0, 50, 80, 0.9);
            border-bottom: 1px solid #00ffff;
            font-weight: bold;
            font-size: 13px;
        `;
        header.innerHTML = `
            <span>TELEMETRY HUD</span>
            <div style="display: flex; gap: 8px;">
                <button id="telemetry-toggle" style="background: transparent; border: 1px solid #00ffff; color: #00ffff; padding: 2px 8px; cursor: pointer; font-size: 10px;">HIDE</button>
                <button id="telemetry-layout" style="background: transparent; border: 1px solid #00ffff; color: #00ffff; padding: 2px 8px; cursor: pointer; font-size: 10px;">LAYOUT</button>
                <button id="telemetry-log" style="background: transparent; border: 1px solid #00ffff; color: #00ffff; padding: 2px 8px; cursor: pointer; font-size: 10px;">LOG</button>
                <button id="telemetry-export" style="background: transparent; border: 1px solid #00ffff; color: #00ffff; padding: 2px 8px; cursor: pointer; font-size: 10px;">EXPORT</button>
            </div>
        `;
        this.container.appendChild(header);

        // Main content area
        this.content = document.createElement('div');
        this.content.style.cssText = `
            padding: 12px;
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
        `;
        this.container.appendChild(this.content);

        // Create chart canvases
        this._createCharts();

        // Real-time values panel
        this._createValuePanel();

        // Performance panel
        this._createPerformancePanel();

        // Event listeners
        this._attachEventListeners();

        document.body.appendChild(this.container);

        // Resize handler
        window.addEventListener('resize', () => this._onResize());
        this._onResize();
    }

    _createCharts() {
        this.activeCharts.forEach((chartKey, _index) => {
            const chartConfig = this.charts[chartKey];
            if (!chartConfig) {
                return;
            }

            const wrapper = document.createElement('div');
            wrapper.style.cssText = `
                background: rgba(0, 0, 0, 0.5);
                border: 1px solid rgba(0, 255, 255, 0.3);
                border-radius: 2px;
                overflow: hidden;
            `;

            const title = document.createElement('div');
            title.style.cssText = `
                padding: 4px 8px;
                background: rgba(0, 255, 255, 0.1);
                border-bottom: 1px solid rgba(0, 255, 255, 0.3);
                font-size: 10px;
                text-transform: uppercase;
                letter-spacing: 1px;
            `;
            title.textContent = chartConfig.label;
            wrapper.appendChild(title);

            const canvas = document.createElement('canvas');
            canvas.width = 180;
            canvas.height = 80;
            canvas.style.cssText = `
                display: block;
                width: 100%;
                height: 80px;
            `;
            wrapper.appendChild(canvas);

            this.chartCanvases[chartKey] = canvas;
            this.chartContexts[chartKey] = canvas.getContext('2d');
            this.content.appendChild(wrapper);
        });
    }

    _createValuePanel() {
        const panel = document.createElement('div');
        panel.style.cssText = `
            grid-column: span 2;
            background: rgba(0, 0, 0, 0.5);
            border: 1px solid rgba(0, 255, 255, 0.3);
            border-radius: 2px;
            padding: 8px;
        `;

        panel.innerHTML = `
            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; color: #00ffff;">LIVE VALUES</div>
            <div id="telemetry-values" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; font-size: 11px;"></div>
        `;

        this.valuePanel = panel;
        this.valuesContainer = panel.querySelector('#telemetry-values');
        this.content.appendChild(panel);
    }

    _createPerformancePanel() {
        const panel = document.createElement('div');
        panel.style.cssText = `
            grid-column: span 2;
            background: rgba(0, 0, 0, 0.5);
            border: 1px solid rgba(0, 255, 255, 0.3);
            border-radius: 2px;
            padding: 8px;
        `;

        panel.innerHTML = `
            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; color: #00ffff;">PERFORMANCE</div>
            <div id="telemetry-perf" style="display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; font-size: 11px;"></div>
        `;

        this.perfPanel = panel;
        this.perfContainer = panel.querySelector('#telemetry-perf');
        this.content.appendChild(panel);
    }

    _attachEventListeners() {
        this.container.querySelector('#telemetry-toggle').addEventListener('click', () => {
            this.toggle();
        });

        this.container.querySelector('#telemetry-layout').addEventListener('click', () => {
            const layouts = ['full', 'compact', 'minimal'];
            const currentIndex = layouts.indexOf(this.layout);
            this.layout = layouts[(currentIndex + 1) % layouts.length];
            this._applyLayout();
        });

        this.container.querySelector('#telemetry-log').addEventListener('click', e => {
            this.logging = !this.logging;
            e.target.textContent = this.logging ? 'STOP LOG' : 'LOG';
            e.target.style.background = this.logging ? 'rgba(255, 0, 0, 0.3)' : 'transparent';
            if (this.logging) {
                this._startLogging();
            } else {
                this._stopLogging();
            }
        });

        this.container.querySelector('#telemetry-export').addEventListener('click', () => {
            this.exportData();
        });
    }

    toggle(forceState) {
        this.visible = typeof forceState === 'boolean' ? forceState : !this.visible;
        if (this.options) {
            this.options.visible = this.visible;
        }
        if (this.container) {
            this.container.style.display = this.visible ? 'block' : 'none';
        }
        return this.visible;
    }

    _applyLayout() {
        // Reconfigure based on layout
        switch (this.layout) {
            case 'compact':
                this.container.style.width = '300px';
                this.content.style.gridTemplateColumns = '1fr';
                break;
            case 'minimal':
                this.container.style.width = '200px';
                this.content.style.gridTemplateColumns = '1fr';
                this.valuePanel.style.display = 'none';
                this.perfPanel.style.display = 'none';
                break;
            default:
                this.container.style.width = '400px';
                this.content.style.gridTemplateColumns = '1fr 1fr';
                this.valuePanel.style.display = 'block';
                this.perfPanel.style.display = 'block';
        }
    }

    _onResize() {
        // Adjust chart sizes if needed
    }

    update(vehicle, delta) {
        if (!this.enabled || !vehicle) {
            return;
        }

        const idx = this.bufferIndex;

        // Record telemetry data
        this.buffers.time[idx] = this.frameCount * delta;
        this.buffers.speed[idx] = vehicle.getSpeedKmh?.() || 0;
        this.buffers.rpm[idx] = vehicle.engineRPM || 0;
        this.buffers.gear[idx] = vehicle.getGear?.() || 1;
        this.buffers.throttle[idx] = vehicle.throttle || 0;
        this.buffers.brake[idx] = vehicle.brake || 0;
        this.buffers.steering[idx] = vehicle.steeringAngle || 0;

        // Slip angles
        if (vehicle.wheels) {
            this.buffers.slipAngleFL[idx] =
                (vehicle.wheels.fl?.slipAngle || 0) * THREE.MathUtils.RAD2DEG;
            this.buffers.slipAngleFR[idx] =
                (vehicle.wheels.fr?.slipAngle || 0) * THREE.MathUtils.RAD2DEG;
            this.buffers.slipAngleRL[idx] =
                (vehicle.wheels.rl?.slipAngle || 0) * THREE.MathUtils.RAD2DEG;
            this.buffers.slipAngleRR[idx] =
                (vehicle.wheels.rr?.slipAngle || 0) * THREE.MathUtils.RAD2DEG;

            this.buffers.slipRatioFL[idx] = vehicle.wheels.fl?.slipRatio || 0;
            this.buffers.slipRatioFR[idx] = vehicle.wheels.fr?.slipRatio || 0;
            this.buffers.slipRatioRL[idx] = vehicle.wheels.rl?.slipRatio || 0;
            this.buffers.slipRatioRR[idx] = vehicle.wheels.rr?.slipRatio || 0;

            // Tire temps
            const temps = vehicle.getTireTemperatures?.() || {};
            this.buffers.tireTempFL[idx] = temps.fl || 0;
            this.buffers.tireTempFR[idx] = temps.fr || 0;
            this.buffers.tireTempRL[idx] = temps.rl || 0;
            this.buffers.tireTempRR[idx] = temps.rr || 0;

            // Tire loads
            this.buffers.tireLoadFL[idx] = vehicle.wheels.fl?.load || 0;
            this.buffers.tireLoadFR[idx] = vehicle.wheels.fr?.load || 0;
            this.buffers.tireLoadRL[idx] = vehicle.wheels.rl?.load || 0;
            this.buffers.tireLoadRR[idx] = vehicle.wheels.rr?.load || 0;
        }

        // G-forces
        const accel = vehicle.acceleration || new THREE.Vector3();
        this.buffers.gForceX[idx] = accel.x / 9.81;
        this.buffers.gForceY[idx] = accel.y / 9.81;
        this.buffers.gForceZ[idx] = accel.z / 9.81;

        // Drift
        this.buffers.driftAngle[idx] = (vehicle.driftAngle || 0) * THREE.MathUtils.RAD2DEG;
        this.buffers.driftScore[idx] = vehicle.driftScore || 0;

        // Suspension
        const susp = vehicle.getSuspensionTravel?.() || {};
        this.buffers.suspensionFL[idx] = susp.fl || 0;
        this.buffers.suspensionFR[idx] = susp.fr || 0;
        this.buffers.suspensionRL[idx] = susp.rl || 0;
        this.buffers.suspensionRR[idx] = susp.rr || 0;

        // Brake temps
        const brakeTemps = vehicle.getBrakeTemperatures?.() || [0, 0, 0, 0];
        this.buffers.brakeTempFL[idx] = brakeTemps[0];
        this.buffers.brakeTempFR[idx] = brakeTemps[1];
        this.buffers.brakeTempRL[idx] = brakeTemps[2];
        this.buffers.brakeTempRR[idx] = brakeTemps[3];

        // Aero
        this.buffers.aeroDownforce[idx] = vehicle.aeroDownforce || 0;
        this.buffers.aeroDrag[idx] = vehicle.aeroDrag || 0;

        // Position
        this.buffers.trackPosX[idx] = vehicle.position?.x || 0;
        this.buffers.trackPosZ[idx] = vehicle.position?.z || 0;

        // Engine
        this.buffers.engineTorque[idx] = vehicle.getEngineTorque?.(vehicle.engineRPM) || 0;

        // Wheel torques
        this.buffers.wheelTorqueFL[idx] = vehicle.wheels.fl?.torque || 0;
        this.buffers.wheelTorqueFR[idx] = vehicle.wheels.fr?.torque || 0;
        this.buffers.wheelTorqueRL[idx] = vehicle.wheels.rl?.torque || 0;
        this.buffers.wheelTorqueRR[idx] = vehicle.wheels.rr?.torque || 0;

        // Diff
        this.buffers.diffLock[idx] = vehicle.diffLock || 0;

        // Boost
        this.buffers.boostPressure[idx] = vehicle.boostPressure || 0;

        // Advance buffer
        this.bufferIndex = (this.bufferIndex + 1) % this.bufferSize;
        this.frameCount++;

        // Update UI at lower frequency (10Hz)
        if (this.frameCount % 6 === 0) {
            this._updateCharts();
            this._updateValues(vehicle);
            this._updatePerformance();
        }

        // Log data if enabled
        if (this.logging) {
            this._logFrame(vehicle, delta);
        }
    }

    _updateCharts() {
        this.activeCharts.forEach(chartKey => {
            const ctx = this.chartContexts[chartKey];
            const canvas = this.chartCanvases[chartKey];
            const config = this.charts[chartKey];
            if (!ctx || !canvas || !config) {
                return;
            }

            const w = canvas.width;
            const h = canvas.height;

            // Clear
            ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
            ctx.fillRect(0, 0, w, h);

            // Grid lines
            ctx.strokeStyle = 'rgba(0, 255, 255, 0.1)';
            ctx.lineWidth = 0.5;
            for (let i = 1; i < 4; i++) {
                const y = (h / 4) * i;
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }
            for (let i = 1; i < 10; i++) {
                const x = (w / 10) * i;
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
                ctx.stroke();
            }

            // Get data for this chart
            let data = null;
            const dataMin = config.min;
            const dataMax = config.max;

            switch (chartKey) {
                case 'speed':
                    data = this.buffers.speed;
                    break;
                case 'rpm':
                    data = this.buffers.rpm;
                    break;
                case 'throttle':
                    data = this.buffers.throttle;
                    break;
                case 'brake':
                    data = this.buffers.brake;
                    break;
                case 'steering':
                    data = this.buffers.steering;
                    break;
                case 'slipAngle':
                    data = this.buffers.slipAngleRL;
                    break;
                case 'slipRatio':
                    data = this.buffers.slipRatioRL;
                    break;
                case 'tireTemp':
                    data = this.buffers.tireTempRL;
                    break;
                case 'tireLoad':
                    data = this.buffers.tireLoadRL;
                    break;
                case 'gForce':
                    data = this.buffers.gForceX;
                    break;
                case 'driftAngle':
                    data = this.buffers.driftAngle;
                    break;
                case 'driftScore':
                    data = this.buffers.driftScore;
                    break;
                case 'suspension':
                    data = this.buffers.suspensionRL;
                    break;
                case 'brakeTemp':
                    data = this.buffers.brakeTempRL;
                    break;
                case 'aero':
                    data = this.buffers.aeroDownforce;
                    break;
                case 'engineTorque':
                    data = this.buffers.engineTorque;
                    break;
                case 'wheelTorque':
                    data = this.buffers.wheelTorqueRL;
                    break;
                case 'diffLock':
                    data = this.buffers.diffLock;
                    break;
                case 'boost':
                    data = this.buffers.boostPressure;
                    break;
            }

            if (!data) {
                return;
            }

            // Draw line
            ctx.strokeStyle = config.color;
            ctx.lineWidth = 1.5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();

            const samples = Math.min(this.frameCount, this.bufferSize);
            const startIdx = (this.bufferIndex - samples + this.bufferSize) % this.bufferSize;

            for (let i = 0; i < samples; i++) {
                const idx = (startIdx + i) % this.bufferSize;
                const value = data[idx];
                const x = (i / Math.max(1, samples - 1)) * w;
                const y = h - ((value - dataMin) / (dataMax - dataMin)) * h;

                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            ctx.stroke();

            // Current value indicator
            const currentValue = data[this.bufferIndex];
            const currentX = w - 2;
            const currentY = h - ((currentValue - dataMin) / (dataMax - dataMin)) * h;

            ctx.fillStyle = config.color;
            ctx.beginPath();
            ctx.arc(currentX, currentY, 3, 0, Math.PI * 2);
            ctx.fill();

            // Value label
            ctx.fillStyle = config.color;
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'right';
            ctx.fillText(
                `${currentValue.toFixed(config.unit === '%' ? 0 : 1)}${config.unit}`,
                w - 4,
                12
            );
        });
    }

    _updateValues(vehicle) {
        if (!this.valuesContainer) {
            return;
        }

        const speed = vehicle.getSpeedKmh?.() || 0;
        const rpm = vehicle.engineRPM || 0;
        const gear = vehicle.getGear?.() || 1;
        const throttle = vehicle.throttle || 0;
        const brake = vehicle.brake || 0;
        const driftAngle = (vehicle.driftAngle || 0) * THREE.MathUtils.RAD2DEG;
        const driftScore = vehicle.driftScore || 0;
        const boost = vehicle.boostPressure || 0;

        const temps = vehicle.getTireTemperatures?.() || {};
        const avgTireTemp = (temps.fl + temps.fr + temps.rl + temps.rr) / 4 || 0;

        const brakeTemps = vehicle.getBrakeTemperatures?.() || [0, 0, 0, 0];
        const avgBrakeTemp = brakeTemps.reduce((a, b) => a + b, 0) / 4;

        const slipAngles = vehicle.wheels
            ? [
                  (vehicle.wheels.fl?.slipAngle || 0) * THREE.MathUtils.RAD2DEG,
                  (vehicle.wheels.fr?.slipAngle || 0) * THREE.MathUtils.RAD2DEG,
                  (vehicle.wheels.rl?.slipAngle || 0) * THREE.MathUtils.RAD2DEG,
                  (vehicle.wheels.rr?.slipAngle || 0) * THREE.MathUtils.RAD2DEG,
              ]
            : [0, 0, 0, 0];
        const maxSlipAngle = Math.max(...slipAngles.map(Math.abs));

        this.valuesContainer.innerHTML = `
            <div><span style="color:#888">SPD:</span> <span style="color:#0ff">${speed.toFixed(1)}</span></div>
            <div><span style="color:#888">RPM:</span> <span style="color:#f60">${rpm.toFixed(0)}</span></div>
            <div><span style="color:#888">GR:</span> <span style="color:#ff0">${gear}</span></div>
            <div><span style="color:#888">THR:</span> <span style="color:#0f0">${(throttle * 100).toFixed(0)}%</span></div>
            <div><span style="color:#888">BRK:</span> <span style="color:#f00">${(brake * 100).toFixed(0)}%</span></div>
            <div><span style="color:#888">DRA:</span> <span style="color:#ff0">${driftAngle.toFixed(1)}°</span></div>
            <div><span style="color:#888">SCR:</span> <span style="color:#f60">${driftScore.toFixed(1)}</span></div>
            <div><span style="color:#888">BST:</span> <span style="color:#0ff">${boost.toFixed(2)}bar</span></div>
            <div><span style="color:#888">TTMP:</span> <span style="color:#f60">${avgTireTemp.toFixed(1)}°C</span></div>
            <div><span style="color:#888">BTMP:</span> <span style="color:#f00">${avgBrakeTemp.toFixed(0)}°C</span></div>
            <div><span style="color:#888">SLIP:</span> <span style="color:#f0f">${maxSlipAngle.toFixed(1)}°</span></div>
            <div><span style="color:#888">DIF:</span> <span style="color:#fff">${(vehicle.diffLock * 100).toFixed(0)}%</span></div>
            <div><span style="color:#888">AERO:</span> <span style="color:#0ff">${(vehicle.aeroDownforce / 1000).toFixed(2)}kN</span></div>
            <div><span style="color:#888">TRQ:</span> <span style="color:#f60">${(vehicle.getEngineTorque?.(rpm) || 0).toFixed(0)}Nm</span></div>
            <div><span style="color:#888">POS:</span> <span style="color:#fff">${(vehicle.position?.x || 0).toFixed(0)}, ${(vehicle.position?.z || 0).toFixed(0)}</span></div>
        `;
    }

    _updatePerformance() {
        if (!this.perfContainer) {
            return;
        }

        // Calculate FPS stats
        const fps =
            this.fpsHistory.length > 0
                ? this.fpsHistory.reduce((a, b) => a + b, 0) / this.fpsHistory.length
                : 0;
        const frameTime =
            this.frameTimeHistory.length > 0
                ? this.frameTimeHistory.reduce((a, b) => a + b, 0) / this.frameTimeHistory.length
                : 0;
        const gpuTime =
            this.gpuTimeHistory.length > 0
                ? this.gpuTimeHistory.reduce((a, b) => a + b, 0) / this.gpuTimeHistory.length
                : 0;

        // Memory
        const memory = performance.memory
            ? {
                  used: (performance.memory.usedJSHeapSize / 1048576).toFixed(1),
                  total: (performance.memory.totalJSHeapSize / 1048576).toFixed(1),
                  limit: (performance.memory.jsHeapSizeLimit / 1048576).toFixed(1),
              }
            : { used: 0, total: 0, limit: 0 };

        this.perfContainer.innerHTML = `
            <div><span style="color:#888">FPS:</span> <span style="color:${fps > 55 ? '#0f0' : fps > 30 ? '#ff0' : '#f00'}">${fps.toFixed(1)}</span></div>
            <div><span style="color:#888">FRM:</span> <span style="color:#0ff">${frameTime.toFixed(2)}ms</span></div>
            <div><span style="color:#888">GPU:</span> <span style="color:#0ff">${gpuTime.toFixed(2)}ms</span></div>
            <div><span style="color:#888">MEM:</span> <span style="color:#0ff">${memory.used}MB</span></div>
            <div><span style="color:#888">TOT:</span> <span style="color:#888">${memory.total}MB</span></div>
            <div><span style="color:#888">LIM:</span> <span style="color:#888">${memory.limit}MB</span></div>
        `;
    }

    recordFrameTime(frameTime, gpuTime = 0) {
        this.fpsHistory[this.fpsIndex] = 1000 / frameTime;
        this.fpsIndex = (this.fpsIndex + 1) % this.fpsHistory.length;

        this.frameTimeHistory[this.frameTimeIndex] = frameTime;
        this.frameTimeIndex = (this.frameTimeIndex + 1) % this.frameTimeHistory.length;

        this.gpuTimeHistory[this.gpuTimeIndex] = gpuTime;
        this.gpuTimeIndex = (this.gpuTimeIndex + 1) % this.gpuTimeHistory.length;
    }

    _startLogging() {
        this.logData = [];
        this.logInterval = setInterval(() => {
            // Log summary every second
        }, 1000);
    }

    _stopLogging() {
        if (this.logInterval) {
            clearInterval(this.logInterval);
            this.logInterval = null;
        }
    }

    _logFrame(vehicle, delta) {
        if (this.logData.length >= this.maxLogEntries) {
            this.logData.shift();
        }

        this.logData.push({
            t: this.frameCount * delta,
            speed: vehicle.getSpeedKmh?.() || 0,
            rpm: vehicle.engineRPM || 0,
            gear: vehicle.getGear?.() || 1,
            throttle: vehicle.throttle || 0,
            brake: vehicle.brake || 0,
            steering: vehicle.steeringAngle || 0,
            driftAngle: (vehicle.driftAngle || 0) * THREE.MathUtils.RAD2DEG,
            driftScore: vehicle.driftScore || 0,
            posX: vehicle.position?.x || 0,
            posZ: vehicle.position?.z || 0,
            tireTemps: vehicle.getTireTemperatures?.() || {},
            brakeTemps: vehicle.getBrakeTemperatures?.() || [],
            suspension: vehicle.getSuspensionTravel?.() || {},
            boost: vehicle.boostPressure || 0,
        });
    }

    exportData() {
        const data = {
            metadata: {
                timestamp: new Date().toISOString(),
                frameCount: this.frameCount,
                bufferSize: this.bufferSize,
                charts: this.activeCharts,
            },
            buffers: {},
            log: this.logData,
        };

        // Export buffers
        Object.keys(this.buffers).forEach(key => {
            data.buffers[key] = Array.from(this.buffers[key]);
        });

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `telemetry_${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    setVisible(visible) {
        this.visible = visible;
        if (this.container) {
            this.content.style.display = visible ? 'grid' : 'none';
            this.container.querySelector('#telemetry-toggle').textContent = visible
                ? 'HIDE'
                : 'SHOW';
        }
    }

    setActiveCharts(charts) {
        this.activeCharts = charts;
        this._recreateCharts();
    }

    _recreateCharts() {
        // Remove old charts
        Object.values(this.chartCanvases).forEach(canvas => canvas.remove());
        this.chartCanvases = {};
        this.chartContexts = {};

        // Create new ones
        this._createCharts();
    }

    dispose() {
        if (this.container) {
            this.container.remove();
        }
        if (this.logInterval) {
            clearInterval(this.logInterval);
        }
    }
}

export default AdvancedTelemetryHUD;
