// Professional Drift HUD - Real-time drift telemetry
// Clean, readable, competitive-drift focused UI
import * as THREE from 'three';

export class DriftHUD {
    constructor(options = {}) {
        this.options = {
            enabled: true,
            position: 'bottom-center', // 'bottom-center', 'bottom-left', 'bottom-right', 'top-center'
            scale: 1.0,
            showAngleArc: true,
            showStyleMeter: true,
            showInitiationMethod: true,
            showCounterSteer: true,
            showTireTelemetry: true,
            showGearIndicator: true,
            showSpeedometer: true,
            showDriftScore: true,
            showPhaseLabel: true,
            ...options,
        };

        this.container = null;
        this.canvas = null;
        this.ctx = null;
        this.width = 0;
        this.height = 0;
        this.dpr = window.devicePixelRatio || 1;

        // Drift state
        this.driftAngle = 0;
        this.driftAngleDeg = 0;
        this.driftDirection = 0;
        this.driftPhase = 'idle';
        this.driftInitiationMethod = 'handbrake';
        this.styleScore = 0;
        this.counterSteerAngle = 0;
        this.isCounterSteering = false;
        this.isDrifting = false;
        this.speedKmh = 0;
        this.gear = 1;
        this.rpm = 0;
        this.maxRpm = 8000;
        this.driftScore = 0;
        this.comboMultiplier = 1;

        // Tire telemetry
        this.tireData = {
            fl: { temp: 80, wear: 0, pressure: 2.2, grip: 1.0, slipAngle: 0, slipRatio: 0 },
            fr: { temp: 80, wear: 0, pressure: 2.2, grip: 1.0, slipAngle: 0, slipRatio: 0 },
            rl: { temp: 80, wear: 0, pressure: 2.0, grip: 1.0, slipAngle: 0, slipRatio: 0 },
            rr: { temp: 80, wear: 0, pressure: 2.0, grip: 1.0, slipAngle: 0, slipRatio: 0 },
        };

        // Animation state
        this.angleArcAngle = 0;
        this.styleMeterValue = 0;
        this.initMethodDisplay = '';
        this.phaseDisplay = 'IDLE';
        this.comboDisplay = '';

        // Colors
        this.colors = {
            bg: 'rgba(0, 0, 0, 0.6)',
            border: 'rgba(255, 255, 255, 0.2)',
            text: '#ffffff',
            textDim: 'rgba(255, 255, 255, 0.6)',
            accent: '#00e5ff',
            accent2: '#ff6b1a',
            optimal: '#39ff14',
            warning: '#ffcc00',
            danger: '#ff2a85',
            tireCold: '#0088ff',
            tireOptimal: '#39ff14',
            tireHot: '#ffcc00',
            tireOverheated: '#ff2a85',
        };

        this.fontFamily = '"JetBrains Mono", "Fira Code", "Consolas", monospace';
    }

    init() {
        this.createContainer();
        this.createCanvas();
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    createContainer() {
        this.container = document.createElement('div');
        this.container.id = 'drift-hud';
        this.container.style.cssText = `
            position: fixed;
            display: none;
            pointer-events: none;
            z-index: 100;
            font-family: ${this.fontFamily};
            transform: translateZ(0);
        `;
        this.updateContainerPosition();
        document.body.appendChild(this.container);
    }

    updateContainerPosition() {
        if (!this.container) {
            return;
        }
        const scale = this.options.scale;
        switch (this.options.position) {
            case 'bottom-center':
                this.container.style.left = '50%';
                this.container.style.bottom = `${20 * scale}px`;
                this.container.style.transform = `translateX(-50%) scale(${scale})`;
                break;
            case 'bottom-left':
                this.container.style.left = `${20 * scale}px`;
                this.container.style.bottom = `${20 * scale}px`;
                this.container.style.transform = `scale(${scale})`;
                break;
            case 'bottom-right':
                this.container.style.right = `${20 * scale}px`;
                this.container.style.bottom = `${20 * scale}px`;
                this.container.style.transform = `scale(${scale})`;
                break;
            case 'top-center':
                this.container.style.left = '50%';
                this.container.style.top = `${20 * scale}px`;
                this.container.style.transform = `translateX(-50%) scale(${scale})`;
                break;
        }
    }

    createCanvas() {
        this.canvas = document.createElement('canvas');
        this.canvas.style.display = 'block';
        this.container.appendChild(this.canvas);
        this.ctx = this.canvas.getContext('2d', { alpha: true });
    }

    resize() {
        const baseWidth = 520;
        const baseHeight = 280;
        this.width = Math.floor(baseWidth * this.dpr);
        this.height = Math.floor(baseHeight * this.dpr);
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.canvas.style.width = `${baseWidth}px`;
        this.canvas.style.height = `${baseHeight}px`;
    }

    update(deltaTime, vehicleState) {
        if (!this.options.enabled) {
            return;
        }

        // Update drift state
        this.driftAngle = vehicleState.driftAngle || 0;
        this.driftAngleDeg = Math.abs(this.driftAngle) * (180 / Math.PI);
        this.driftDirection = Math.sign(this.driftAngle);
        this.driftPhase = vehicleState.driftPhase || 'idle';
        this.driftInitiationMethod = vehicleState.driftInitiationMethod || 'handbrake';
        this.styleScore = vehicleState.styleScore || 0;
        this.counterSteerAngle = vehicleState.counterSteerAngle || 0;
        this.isCounterSteering = vehicleState.isCounterSteering || false;
        this.isDrifting = vehicleState.isDrifting || false;
        this.speedKmh = vehicleState.speedKmh || 0;
        this.gear = vehicleState.gear || 1;
        this.rpm = vehicleState.rpm || 0;
        this.maxRpm = vehicleState.maxRpm || 8000;
        this.driftScore = vehicleState.driftScore || 0;
        this.comboMultiplier = vehicleState.comboMultiplier || 1;

        // Update lap time
        this.lapTime = vehicleState.lapTime || 0;
        this.bestLap = vehicleState.bestLap || 0;

        // Update tire telemetry
        if (vehicleState.tireData) {
            this.tireData = vehicleState.tireData;
        }

        // Smooth animations
        this.angleArcAngle = THREE.MathUtils.lerp(
            this.angleArcAngle,
            this.driftAngleDeg,
            deltaTime * 15
        );
        this.styleMeterValue = THREE.MathUtils.lerp(
            this.styleMeterValue,
            this.styleScore,
            deltaTime * 8
        );

        // Update display strings
        this.updateDisplayStrings();
    }

    updateDisplayStrings() {
        // Initiation method
        const methodNames = {
            handbrake: 'HANDBRAKE',
            clutch_kick: 'CLUTCH KICK',
            power_over: 'POWER OVER',
            scandinavian_flick: 'SCANDINAVIAN FLICK',
            braking_entry: 'BRAKING ENTRY',
            lift_off: 'LIFT-OFF',
        };
        this.initMethodDisplay = methodNames[this.driftInitiationMethod] || 'HANDBRAKE';

        // Phase label
        const phaseNames = {
            idle: 'IDLE',
            initiation: 'INITIATING',
            building: 'BUILDING',
            optimal: 'OPTIMAL',
            overdriven: 'OVERDRIVEN!',
            reducing: 'REDUCING',
            hold: 'HOLDING',
            exit: 'EXITING',
        };
        this.phaseDisplay = phaseNames[this.driftPhase] || 'IDLE';

        // Combo display
        if (this.comboMultiplier > 1) {
            this.comboDisplay = `x${this.comboMultiplier.toFixed(1)}`;
        } else {
            this.comboDisplay = '';
        }
    }

    render() {
        if (!this.options.enabled || !this.ctx) {
            return;
        }

        const ctx = this.ctx;
        const w = this.width;
        const h = this.height;
        const scale = this.dpr * this.options.scale;

        // Clear
        ctx.clearRect(0, 0, w, h);

        // Draw background panel
        this.drawBackgroundPanel(ctx, w, h, scale);

        // Draw drift angle arc (center)
        if (this.options.showAngleArc) {
            this.drawAngleArc(ctx, w, h, scale);
        }

        // Draw style meter (right of arc)
        if (this.options.showStyleMeter) {
            this.drawStyleMeter(ctx, w, h, scale);
        }

        // Draw initiation method (left of arc)
        if (this.options.showInitiationMethod) {
            this.drawInitiationMethod(ctx, w, h, scale);
        }

        // Draw counter-steer indicator (below arc)
        if (this.options.showCounterSteer) {
            this.drawCounterSteer(ctx, w, h, scale);
        }

        // Draw phase label
        if (this.options.showPhaseLabel) {
            this.drawPhaseLabel(ctx, w, h, scale);
        }

        // Draw tire telemetry (bottom)
        if (this.options.showTireTelemetry) {
            this.drawTireTelemetry(ctx, w, h, scale);
        }

        // Draw speedometer and gear (top-left)
        if (this.options.showSpeedometer) {
            this.drawSpeedometer(ctx, w, h, scale);
        }

        if (this.options.showGearIndicator) {
            this.drawGearIndicator(ctx, w, h, scale);
        }

        // Draw drift score (top-right)
        if (this.options.showDriftScore) {
            this.drawDriftScore(ctx, w, h, scale);
        }
    }

    drawBackgroundPanel(ctx, w, h, scale) {
        const padding = 20 * scale;
        const radius = 16 * scale;

        ctx.save();
        ctx.fillStyle = this.colors.bg;
        ctx.strokeStyle = this.colors.border;
        ctx.lineWidth = 2 * scale;
        this.roundRect(ctx, padding, padding, w - padding * 2, h - padding * 2, radius);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    drawAngleArc(ctx, w, h, scale) {
        const centerX = w / 2;
        const centerY = h * 0.45;
        const radius = 100 * scale;
        const lineWidth = 12 * scale;
        const maxAngle = 70; // degrees

        ctx.save();
        ctx.translate(centerX, centerY);

        // Background arc (full range)
        ctx.beginPath();
        ctx.arc(
            0,
            0,
            radius,
            -Math.PI / 2 - (Math.PI * maxAngle) / 180,
            -Math.PI / 2 + (Math.PI * maxAngle) / 180
        );
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineCap = 'round';
        ctx.stroke();

        // Optimal zone highlight (25-55 degrees)
        const optStart = 25;
        const optEnd = 55;
        ctx.beginPath();
        ctx.arc(
            0,
            0,
            radius + lineWidth / 2,
            -Math.PI / 2 - (Math.PI * optStart) / 180,
            -Math.PI / 2 + (Math.PI * optStart) / 180
        );
        ctx.lineWidth = 4 * scale;
        ctx.strokeStyle = 'rgba(57, 255, 20, 0.3)';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(
            0,
            0,
            radius + lineWidth / 2,
            -Math.PI / 2 + (Math.PI * optEnd) / 180,
            -Math.PI / 2 + (Math.PI * optEnd) / 180
        );
        ctx.stroke();

        // Fill optimal zone
        ctx.beginPath();
        ctx.arc(
            0,
            0,
            radius,
            -Math.PI / 2 - (Math.PI * optStart) / 180,
            -Math.PI / 2 + (Math.PI * optEnd) / 180
        );
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = 'rgba(57, 255, 20, 0.15)';
        ctx.stroke();

        // Current angle arc
        const currentAngle = Math.min(this.angleArcAngle, maxAngle);
        const angleRad = (currentAngle * Math.PI) / 180;

        // Determine color based on angle
        let arcColor = this.colors.accent;
        if (currentAngle >= 25 && currentAngle <= 55) {
            arcColor = this.colors.optimal;
        } else if (currentAngle > 55) {
            arcColor = this.colors.danger;
        }

        ctx.beginPath();
        ctx.arc(0, 0, radius, -Math.PI / 2 - angleRad, -Math.PI / 2 + angleRad);
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = arcColor;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Angle tick marks
        for (let i = 0; i <= maxAngle; i += 10) {
            const tickRad = -Math.PI / 2 + ((i / maxAngle) * Math.PI * 2 * maxAngle) / 180;
            const isMajor = i % 20 === 0;
            const tickLen = isMajor ? 18 * scale : 10 * scale;
            const tickWidth = isMajor ? 2 * scale : 1 * scale;

            ctx.beginPath();
            ctx.moveTo(
                Math.cos(tickRad) * (radius - tickLen),
                Math.sin(tickRad) * (radius - tickLen)
            );
            ctx.lineTo(Math.cos(tickRad) * radius, Math.sin(tickRad) * radius);
            ctx.lineWidth = tickWidth;
            ctx.strokeStyle = isMajor ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.15)';
            ctx.stroke();
        }

        // Angle value text
        ctx.font = `bold ${36 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = arcColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.round(this.angleArcAngle)}°`, 0, -10 * scale);

        // "DRIFT ANGLE" label
        ctx.font = `${11 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.textDim;
        ctx.fillText('DRIFT ANGLE', 0, 30 * scale);

        // Direction indicator
        if (this.isDrifting) {
            ctx.font = `bold ${14 * scale}px ${this.fontFamily}`;
            ctx.fillStyle = this.driftDirection > 0 ? this.colors.accent : this.colors.accent2;
            ctx.fillText(this.driftDirection > 0 ? '◀ LEFT' : 'RIGHT ▶', 0, 55 * scale);
        }

        ctx.restore();
    }

    drawStyleMeter(ctx, w, h, scale) {
        const centerX = w / 2;
        const centerY = h * 0.45;
        const radius = 100 * scale;
        const meterX = centerX + radius + 30 * scale;
        const meterY = centerY - 80 * scale;
        const meterW = 30 * scale;
        const meterH = 160 * scale;

        ctx.save();

        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        this.roundRect(ctx, meterX, meterY, meterW, meterH, 15 * scale);
        ctx.fill();

        // Gradient fill based on style score
        const fillHeight = (this.styleMeterValue / 100) * meterH;
        const grad = ctx.createLinearGradient(0, meterY + meterH, 0, meterY);
        grad.addColorStop(0, this.colors.danger);
        grad.addColorStop(0.3, this.colors.warning);
        grad.addColorStop(0.6, this.colors.accent2);
        grad.addColorStop(1, this.colors.optimal);

        ctx.fillStyle = grad;
        this.roundRect(
            ctx,
            meterX + 3 * scale,
            meterY + meterH - fillHeight - 3 * scale,
            meterW - 6 * scale,
            fillHeight,
            12 * scale
        );
        ctx.fill();

        // Tick marks
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1 * scale;
        for (let i = 0; i <= 100; i += 20) {
            const y = meterY + meterH - (i / 100) * meterH;
            ctx.beginPath();
            ctx.moveTo(meterX, y);
            ctx.lineTo(meterX + meterW, y);
            ctx.stroke();
        }

        // Label
        ctx.font = `${10 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.textDim;
        ctx.textAlign = 'center';
        ctx.fillText('STYLE', meterX + meterW / 2, meterY + meterH + 22 * scale);

        // Value
        ctx.font = `bold ${18 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.optimal;
        ctx.fillText(
            `${Math.round(this.styleMeterValue)}%`,
            meterX + meterW / 2,
            meterY - 8 * scale
        );

        ctx.restore();
    }

    drawInitiationMethod(ctx, w, h, scale) {
        const centerX = w / 2;
        const centerY = h * 0.45;
        const radius = 100 * scale;
        const boxX = centerX - radius - 200 * scale;
        const boxY = centerY - 60 * scale;
        const boxW = 180 * scale;
        const boxH = 100 * scale;

        ctx.save();

        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        this.roundRect(ctx, boxX, boxY, boxW, boxH, 12 * scale);
        ctx.fill();

        // Method icon based on type
        const icons = {
            HANDBRAKE: '🔧',
            'CLUTCH KICK': '⚡',
            'POWER OVER': '💨',
            'SCANDINAVIAN FLICK': '🔄',
            'BRAKING ENTRY': '🛑',
            'LIFT-OFF': '📈',
        };
        const icon = icons[this.initMethodDisplay] || '🔧';

        ctx.font = `${40 * scale}px ${this.fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(icon, boxX + boxW / 2, boxY + 45 * scale);

        ctx.font = `bold ${14 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.accent;
        ctx.fillText(this.initMethodDisplay, boxX + boxW / 2, boxY + 75 * scale);

        // Control hint
        const hints = {
            HANDBRAKE: 'SPACE',
            'CLUTCH KICK': 'SHIFT TAP',
            'POWER OVER': 'FULL THROTTLE',
            'SCANDINAVIAN FLICK': 'FLICK OPPOSITE',
            'BRAKING ENTRY': 'TRAIL BRAKE',
            'LIFT-OFF': 'LIFT THROTTLE',
        };
        const hint = hints[this.initMethodDisplay] || 'SPACE';

        ctx.font = `${10 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.textDim;
        ctx.fillText(hint, boxX + boxW / 2, boxY + 92 * scale);

        ctx.restore();
    }

    drawCounterSteer(ctx, w, h, scale) {
        const centerX = w / 2;
        const centerY = h * 0.45 + 120 * scale;
        const barW = 200 * scale;
        const barH = 16 * scale;

        ctx.save();

        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        this.roundRect(ctx, centerX - barW / 2, centerY, barW, barH, 8 * scale);
        ctx.fill();

        // Counter-steer fill
        if (this.isCounterSteering && this.counterSteerAngle > 0) {
            const fillRatio = Math.min(this.counterSteerAngle / 0.7, 1.0);
            const fillW = fillRatio * barW;
            const isLeft = this.steeringAngle * this.driftAngle < 0;

            const grad = ctx.createLinearGradient(0, 0, barW, 0);
            grad.addColorStop(0, isLeft ? this.colors.accent : this.colors.accent2);
            grad.addColorStop(1, this.colors.optimal);

            ctx.fillStyle = grad;
            if (isLeft) {
                this.roundRect(ctx, centerX - barW / 2, centerY, fillW, barH, 8 * scale);
            } else {
                this.roundRect(ctx, centerX + barW / 2 - fillW, centerY, fillW, barH, 8 * scale);
            }
            ctx.fill();
        }

        // Center mark
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1 * scale;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX, centerY + barH);
        ctx.stroke();

        // Labels
        ctx.font = `${10 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.textDim;
        ctx.textAlign = 'left';
        ctx.fillText('COUNTER-STEER', centerX - barW / 2, centerY - 6 * scale);
        ctx.textAlign = 'right';
        ctx.fillText(
            `${Math.round(this.counterSteerAngle * 57.3)}°`,
            centerX + barW / 2,
            centerY - 6 * scale
        );

        ctx.restore();
    }

    drawPhaseLabel(ctx, w, h, scale) {
        const centerX = w / 2;
        const centerY = h * 0.45 - 110 * scale;

        ctx.save();
        ctx.font = `bold ${18 * scale}px ${this.fontFamily}`;
        ctx.textAlign = 'center';

        // Phase color
        let phaseColor = this.colors.textDim;
        if (this.driftPhase === 'optimal') {
            phaseColor = this.colors.optimal;
        } else if (this.driftPhase === 'overdriven') {
            phaseColor = this.colors.danger;
        } else if (this.driftPhase === 'initiation' || this.driftPhase === 'building') {
            phaseColor = this.colors.accent;
        } else if (this.driftPhase === 'hold') {
            phaseColor = this.colors.warning;
        }

        // Pulsing effect for overdriven
        if (this.driftPhase === 'overdriven') {
            const pulse = Math.sin(Date.now() * 0.01) * 0.5 + 0.5;
            ctx.globalAlpha = 0.5 + pulse * 0.5;
        }

        ctx.fillStyle = phaseColor;
        ctx.fillText(this.phaseDisplay, centerX, centerY);

        // Combo multiplier
        if (this.comboDisplay) {
            ctx.font = `bold ${24 * scale}px ${this.fontFamily}`;
            ctx.fillStyle = this.colors.accent2;
            ctx.globalAlpha = 1;
            ctx.fillText(this.comboDisplay, centerX, centerY - 30 * scale);
        }

        ctx.restore();
    }

    drawTireTelemetry(ctx, w, h, scale) {
        const startX = 30 * scale;
        const startY = h - 140 * scale;
        const boxW = 110 * scale;
        const boxH = 120 * scale;
        const gap = 10 * scale;

        const positions = ['fl', 'fr', 'rl', 'rr'];
        const labels = ['FL', 'FR', 'RL', 'RR'];

        ctx.save();

        positions.forEach((pos, i) => {
            const x = startX + i * (boxW + gap);
            const y = startY;
            const tire = this.tireData[pos] || {};

            // Background
            ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
            this.roundRect(ctx, x, y, boxW, boxH, 10 * scale);
            ctx.fill();

            // Position label
            ctx.font = `bold ${12 * scale}px ${this.fontFamily}`;
            ctx.fillStyle = this.colors.text;
            ctx.textAlign = 'center';
            ctx.fillText(labels[i], x + boxW / 2, y + 20 * scale);

            // Temperature with color coding
            const temp = tire.temp || 80;
            let tempColor = this.colors.tireCold;
            if (temp >= 70 && temp <= 110) {
                tempColor = this.colors.tireOptimal;
            } else if (temp > 110 && temp <= 130) {
                tempColor = this.colors.tireHot;
            } else if (temp > 130) {
                tempColor = this.colors.tireOverheated;
            }

            ctx.font = `bold ${20 * scale}px ${this.fontFamily}`;
            ctx.fillStyle = tempColor;
            ctx.fillText(`${Math.round(temp)}°C`, x + boxW / 2, y + 50 * scale);

            // Temp bar
            const tempRatio = Math.min(temp / 140, 1);
            const barW = (boxW - 20 * scale) * tempRatio;
            const barH = 6 * scale;
            const barX = x + 10 * scale;
            const barY = y + 56 * scale;

            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            this.roundRect(ctx, barX, barY, boxW - 20 * scale, barH, 3 * scale);
            ctx.fill();

            ctx.fillStyle = tempColor;
            this.roundRect(ctx, barX, barY, barW, barH, 3 * scale);
            ctx.fill();

            // Wear with color coding
            const wear = tire.wear || 0;
            let wearColor = this.colors.textDim;
            if (wear < 0.3) {
                wearColor = this.colors.optimal; // Green - excellent
            } else if (wear < 0.6) {
                wearColor = this.colors.accent2; // Amber - good
            } else if (wear < 0.8) {
                wearColor = this.colors.warning; // Orange - worn
            } else {
                wearColor = this.colors.danger; // Red - replacement needed
            }
            ctx.font = `${10 * scale}px ${this.fontFamily}`;
            ctx.fillStyle = wearColor;
            ctx.textAlign = 'left';
            ctx.fillText(`Wear: ${Math.round(wear * 100)}%`, x + 10 * scale, y + 80 * scale);

            // Compound
            const compound = tire.compound || 'medium';
            const compoundLabels = {
                soft: 'Soft',
                medium: 'Medium',
                hard: 'Hard',
                wet: 'Wet',
                drift: 'Drift',
                semiSlick: 'Semi-Slick',
            };
            const compoundLabel = compoundLabels[compound] || compound;
            ctx.font = `${9 * scale}px ${this.fontFamily}`;
            ctx.fillStyle = this.colors.textDim;
            ctx.fillText(`Compound: ${compoundLabel}`, x + 10 * scale, y + 102 * scale);

            // Pressure
            const pressure = tire.pressure || 2.0;
            ctx.textAlign = 'right';
            ctx.fillText(`${pressure.toFixed(1)} bar`, x + boxW - 10 * scale, y + 80 * scale);

            // Grip level
            const grip = tire.grip || 1.0;
            const gripColor =
                grip > 0.8
                    ? this.colors.optimal
                    : grip > 0.5
                      ? this.colors.warning
                      : this.colors.danger;
            ctx.textAlign = 'left';
            ctx.fillStyle = gripColor;
            ctx.font = `bold ${14 * scale}px ${this.fontFamily}`;
            ctx.fillText(`${Math.round(grip * 100)}%`, x + 10 * scale, y + 102 * scale);

            // Slip indicators
            const slipAngle = Math.abs(tire.slipAngle || 0);
            const slipRatio = Math.abs(tire.slipRatio || 0);
            if (slipAngle > 0.1) {
                ctx.fillStyle = this.colors.accent2;
                ctx.font = `${9 * scale}px ${this.fontFamily}`;
                ctx.textAlign = 'right';
                ctx.fillText(
                    `SA: ${Math.round(slipAngle * 57.3)}°`,
                    x + boxW - 10 * scale,
                    y + 102 * scale
                );
            }
        });

        ctx.restore();
    }

    drawSpeedometer(ctx, w, h, scale) {
        const x = 30 * scale;
        const y = 30 * scale;

        ctx.save();
        ctx.font = `bold ${36 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.text;
        ctx.textAlign = 'left';
        ctx.fillText(`${Math.round(this.speedKmh)}`, x, y + 36 * scale);

        ctx.font = `${12 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.textDim;
        ctx.fillText('km/h', x, y + 52 * scale);

        // RPM bar
        const rpmRatio = Math.min(this.rpm / this.maxRpm, 1);
        const barW = 150 * scale;
        const barH = 8 * scale;
        const barX = x;
        const barY = y + 60 * scale;

        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        this.roundRect(ctx, barX, barY, barW, barH, 4 * scale);
        ctx.fill();

        const rpmColor =
            rpmRatio > 0.9
                ? this.colors.danger
                : rpmRatio > 0.75
                  ? this.colors.warning
                  : this.colors.accent;
        ctx.fillStyle = rpmColor;
        this.roundRect(ctx, barX, barY, barW * rpmRatio, barH, 4 * scale);
        ctx.fill();

        // Redline marker
        const redlineX = barX + barW * 0.9;
        ctx.strokeStyle = this.colors.danger;
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.moveTo(redlineX, barY - 2 * scale);
        ctx.lineTo(redlineX, barY + barH + 2 * scale);
        ctx.stroke();

        ctx.restore();
    }

    drawGearIndicator(ctx, w, h, scale) {
        const x = 30 * scale;
        const y = 140 * scale;

        ctx.save();
        ctx.font = `bold ${48 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.accent;
        ctx.textAlign = 'left';
        ctx.fillText(this.gear > 0 ? this.gear.toString() : 'R', x, y + 48 * scale);

        ctx.font = `${12 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.textDim;
        ctx.fillText('GEAR', x, y + 70 * scale);
        ctx.restore();
    }

    drawDriftScore(ctx, w, h, scale) {
        const x = w - 30 * scale;
        const y = 30 * scale;

        ctx.save();
        ctx.font = `bold ${32 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.accent2;
        ctx.textAlign = 'right';
        ctx.fillText(this.driftScore.toLocaleString(), x, y + 32 * scale);

        ctx.font = `${11 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.textDim;
        ctx.fillText('DRIFT SCORE', x, y + 48 * scale);

        // Session best
        if (this.sessionBest) {
            ctx.font = `${10 * scale}px ${this.fontFamily}`;
            ctx.fillStyle = this.colors.optimal;
            ctx.fillText(`BEST: ${this.sessionBest.toLocaleString()}`, x, y + 64 * scale);
        }

        // Lap time
        ctx.font = `${10 * scale}px ${this.fontFamily}`;
        ctx.fillStyle = this.colors.textDim;
        ctx.fillText(`LAP: ${Math.round(this.lapTime / 1000)}s`, x, y + 80 * scale);

        // Best lap
        if (this.bestLap) {
            ctx.font = `${10 * scale}px ${this.fontFamily}`;
            ctx.fillStyle = this.colors.optimal;
            ctx.fillText(`BEST: ${Math.round(this.bestLap / 1000)}s`, x, y + 96 * scale);
        }

        ctx.restore();
    }

    setSessionBest(score) {
        this.sessionBest = score;
    }

    setEnabled(enabled) {
        this.options.enabled = enabled;
        if (this.container) {
            this.container.style.display = enabled ? 'block' : 'none';
        }
    }

    setScale(scale) {
        this.options.scale = scale;
        this.updateContainerPosition();
        this.resize();
    }

    setPosition(position) {
        this.options.position = position;
        this.updateContainerPosition();
    }

    destroy() {
        if (this.container && this.container.parentNode) {
            this.container.parentNode.removeChild(this.container);
        }
        window.removeEventListener('resize', () => this.resize());
    }
}
