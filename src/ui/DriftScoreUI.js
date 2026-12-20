// DriftScoreUI - DOM-based drift scoring panel with comprehensive telemetry.
// No THREE imports: pure DOM. Unique IDs: #drift-score-panel + #drift-score-* children.
// Safe placement: top-left (occupied: bottom-left telemetry, bottom-right minimap,
// right-center drift messages, bottom-center combo, top-right lap times).
import * as THREE from 'three';

export class DriftScoreUI {
    constructor(game) {
        this.game = game;

        // Scoring state
        this.isDrifting = false;
        this.driftTime = 0; // s, +0.1 per frame while drifting
        this.runScore = 0; // accumulates during the current drift run
        this.totalScore = 0; // banks completed runs
        this.bestRun = 0; // highest single completed run
        this.peakAngle = 0; // peak angle this run
        this.avgAngle = 0; // running average angle
        this.angleSamples = 0;
        this.clutchKicks = 0;
        this.handbrakeEntries = 0;
        this.transitions = 0; // left-right transitions
        this.lastAngleSign = 0;

        // DOM
        this.root = this._createPanel();
        this.els = {
            status: this.root.querySelector('#drift-score-status'),
            run: this.root.querySelector('#drift-score-run'),
            total: this.root.querySelector('#drift-score-total'),
            best: this.root.querySelector('#drift-score-best'),
            time: this.root.querySelector('#drift-score-time'),
            angle: this.root.querySelector('#drift-score-angle'),
            peakAngle: this.root.querySelector('#drift-score-peak-angle'),
            avgAngle: this.root.querySelector('#drift-score-avg-angle'),
            speed: this.root.querySelector('#drift-score-speed'),
            gear: this.root.querySelector('#drift-score-gear'),
            rpm: this.root.querySelector('#drift-score-rpm'),
            clutchKicks: this.root.querySelector('#drift-score-clutch-kicks'),
            handbrakes: this.root.querySelector('#drift-score-handbrakes'),
            transitions: this.root.querySelector('#drift-score-transitions'),
            tireTempFL: this.root.querySelector('#drift-score-temp-fl'),
            tireTempFR: this.root.querySelector('#drift-score-temp-fr'),
            tireTempRL: this.root.querySelector('#drift-score-temp-rl'),
            tireTempRR: this.root.querySelector('#drift-score-temp-rr'),
            angleBar: this.root.querySelector('#drift-angle-bar-fill'),
        };
    }

    _createPanel() {
        const panel = document.createElement('div');
        panel.id = 'drift-score-panel';
        panel.style.cssText = `
            position: fixed;
            top: 20px;
            left: 20px;
            z-index: 30;
            background: linear-gradient(135deg, rgba(10,10,15,0.95), rgba(20,15,25,0.9));
            border: 1px solid rgba(255,107,53,0.4);
            border-radius: 16px;
            padding: 16px 20px;
            min-width: 240px;
            pointer-events: none;
            font-family: 'JetBrains Mono', 'Fira Code', monospace;
            color: #e8e8f0;
            font-size: 11px;
            line-height: 1.5;
            user-select: none;
            box-shadow: 0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05);
        `;

        panel.innerHTML = `
            <!-- Header -->
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid rgba(255,107,53,0.2);">
                <div id="drift-score-status" style="font-weight: 700; letter-spacing: 2px; color: #888; font-size: 13px;">
                    READY
                </div>
                <div style="display: flex; gap: 16px; font-size: 10px; color: #666;">
                    <span id="drift-score-speed">0 km/h</span>
                    <span id="drift-score-gear">1</span>
                    <span id="drift-score-rpm">800</span>
                </div>
            </div>

            <!-- Angle Visualizer -->
            <div style="margin-bottom: 12px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                    <span style="color: #888;">ANGLE</span>
                    <span id="drift-score-angle" style="color: #ff6b35; font-weight: 700; font-size: 14px;">0°</span>
                </div>
                <div style="height: 8px; background: rgba(0,0,0,0.4); border-radius: 4px; overflow: hidden;">
                    <div id="drift-angle-bar-fill" style="width: 0%; height: 100%; background: linear-gradient(90deg, #ff6b35, #ffcc00, #39ff14); border-radius: 4px; transition: width 0.05s;"></div>
                </div>
                <div style="display: flex; justify-content: space-between; margin-top: 4px; font-size: 9px; color: #666;">
                    <span>Peak: <span id="drift-score-peak-angle">0°</span></span>
                    <span>Avg: <span id="drift-score-avg-angle">0°</span></span>
                </div>
            </div>

            <!-- Score Section -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px;">
                <div style="background: rgba(0,0,0,0.3); padding: 8px; border-radius: 8px;">
                    <div style="color: #888; font-size: 9px;">RUN SCORE</div>
                    <div id="drift-score-run" style="font-size: 20px; font-weight: 700; color: #ff6b35;">0</div>
                </div>
                <div style="background: rgba(0,0,0,0.3); padding: 8px; border-radius: 8px;">
                    <div style="color: #888; font-size: 9px;">TOTAL</div>
                    <div id="drift-score-total" style="font-size: 20px; font-weight: 700; color: #e8e8f0;">0</div>
                </div>
                <div style="background: rgba(0,0,0,0.3); padding: 8px; border-radius: 8px; grid-column: span 2;">
                    <div style="color: #888; font-size: 9px;">BEST RUN</div>
                    <div id="drift-score-best" style="font-size: 18px; font-weight: 700; color: #ffcc00;">0</div>
                </div>
            </div>

            <!-- Drift Stats -->
            <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; margin-bottom: 12px; padding: 8px; background: rgba(0,0,0,0.2); border-radius: 8px; font-size: 10px;">
                <div><span style="color: #888;">TIME</span><br><span id="drift-score-time" style="color: #e8e8f0;">0.0s</span></div>
                <div><span style="color: #888;">KICKS</span><br><span id="drift-score-clutch-kicks" style="color: #39ff14;">0</span></div>
                <div><span style="color: #888;">HB ENTRIES</span><br><span id="drift-score-handbrakes" style="color: #ff6b35;">0</span></div>
                <div><span style="color: #888;">TRANS</span><br><span id="drift-score-transitions" style="color: #00e5ff;">0</span></div>
            </div>

            <!-- Tire Temps -->
            <div style="border-top: 1px solid rgba(255,107,53,0.15); padding-top: 8px;">
                <div style="color: #888; font-size: 9px; margin-bottom: 6px;">TIRE TEMPS (°C)</div>
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 4px; font-size: 10px;">
                    <div style="text-align: center; background: rgba(0,0,0,0.3); padding: 4px; border-radius: 4px;">
                        <div style="color: #666;">FL</div>
                        <div id="drift-score-temp-fl" style="color: #e8e8f0;">80</div>
                    </div>
                    <div style="text-align: center; background: rgba(0,0,0,0.3); padding: 4px; border-radius: 4px;">
                        <div style="color: #666;">FR</div>
                        <div id="drift-score-temp-fr" style="color: #e8e8f0;">80</div>
                    </div>
                    <div style="text-align: center; background: rgba(0,0,0,0.3); padding: 4px; border-radius: 4px;">
                        <div style="color: #666;">RL</div>
                        <div id="drift-score-temp-rl" style="color: #e8e8f0;">80</div>
                    </div>
                    <div style="text-align: center; background: rgba(0,0,0,0.3); padding: 4px; border-radius: 4px;">
                        <div style="color: #666;">RR</div>
                        <div id="drift-score-temp-rr" style="color: #e8e8f0;">80</div>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(panel);
        return panel;
    }

    // Called once per frame with signed drift angle (deg) and speed (km/h).
    // Drift trigger: speed > 20 km/h AND |angle| > 15 deg.
    // Per frame while drifting: driftTime += 0.1; runScore += min(|angle|,45) * 0.1 + driftTime * 0.5
    update(angle, speed, vehicle) {
        const absAngle = Math.abs(angle);
        const drifting = speed > 20 && absAngle > 15;

        // Track transitions (left-right angle changes)
        const angleSign = Math.sign(angle);
        if (
            this.lastAngleSign !== 0 &&
            angleSign !== 0 &&
            angleSign !== this.lastAngleSign &&
            absAngle > 10
        ) {
            this.transitions++;
        }
        this.lastAngleSign = angleSign;

        // Track clutch kicks and handbrake entries
        if (vehicle) {
            if (vehicle._clutchKickTriggered) {
                this.clutchKicks++;
            }
            if (vehicle._driftInitiated && vehicle.handbrake) {
                this.handbrakeEntries++;
            }
        }

        if (drifting) {
            if (!this.isDrifting) {
                this.isDrifting = true;
                this.runScore = 0;
                this.driftTime = 0;
                this.peakAngle = 0;
                this.avgAngle = 0;
                this.angleSamples = 0;
                this.clutchKicks = 0;
                this.handbrakeEntries = 0;
                this.transitions = 0;
                this.lastAngleSign = Math.sign(angle);
            }
            this.driftTime += 0.1;
            const cappedAngle = Math.min(absAngle, 45);
            // Score: angle × time × speed factor
            const speedFactor = THREE.MathUtils.clamp(speed / 80, 0.5, 2.0);
            this.runScore += cappedAngle * 0.15 * speedFactor + this.driftTime * 0.3;

            this.peakAngle = Math.max(this.peakAngle, absAngle);
            this.angleSamples++;
            this.avgAngle = this.avgAngle + (absAngle - this.avgAngle) / this.angleSamples;
        } else {
            // Bank completed run when drift drops out of trigger window
            if (this.isDrifting) {
                this.isDrifting = false;
                if (this.runScore > 0) {
                    this.totalScore += this.runScore;
                    if (this.runScore > this.bestRun) {
                        this.bestRun = this.runScore;
                    }
                    this.runScore = 0;
                    this.driftTime = 0;
                }
            }
        }

        // Update tire temps from vehicle
        if (vehicle) {
            const temps = vehicle.getTireTemperatures?.();
            if (temps) {
                if (this.els.tireTempFL) {
                    this.els.tireTempFL.textContent = Math.round(temps.fl);
                }
                if (this.els.tireTempFR) {
                    this.els.tireTempFR.textContent = Math.round(temps.fr);
                }
                if (this.els.tireTempRL) {
                    this.els.tireTempRL.textContent = Math.round(temps.rl);
                }
                if (this.els.tireTempRR) {
                    this.els.tireTempRR.textContent = Math.round(temps.rr);
                }
            }
            if (this.els.speed) {
                this.els.speed.textContent = `${Math.round(speed)} km/h`;
            }
            if (this.els.gear) {
                this.els.gear.textContent = vehicle.getGear?.() || 1;
            }
            if (this.els.rpm) {
                this.els.rpm.textContent = Math.round(vehicle.getRPM?.() || 800);
            }
        }

        this._render();
    }

    _render() {
        const {
            status,
            run,
            total,
            best,
            time,
            angle,
            peakAngle,
            avgAngle,
            angleBar,
            clutchKicks,
            handbrakes,
            transitions,
        } = this.els;
        if (!status) {
            return;
        }

        status.textContent = this.isDrifting ? 'DRIFTING' : 'READY';
        status.style.color = this.isDrifting ? '#ff6b35' : '#888';
        run.textContent = Math.floor(this.runScore).toLocaleString();
        total.textContent = Math.floor(this.totalScore).toLocaleString();
        best.textContent = Math.floor(this.bestRun).toLocaleString();
        time.textContent = this.driftTime.toFixed(1) + 's';
        angle.textContent = Math.min(Math.abs(this.lastAngle || 0), 90).toFixed(0) + '°';
        peakAngle.textContent = Math.min(this.peakAngle, 90).toFixed(0) + '°';
        avgAngle.textContent = Math.min(this.avgAngle, 90).toFixed(0) + '°';
        clutchKicks.textContent = this.clutchKicks;
        handbrakes.textContent = this.handbrakeEntries;
        transitions.textContent = this.transitions;

        // Angle bar fill (0-60 degrees = 100%)
        const fillPercent = THREE.MathUtils.clamp((this.lastAngle || 0) / 60, 0, 1) * 100;
        if (angleBar) {
            angleBar.style.width = fillPercent + '%';
        }
    }

    updateAngleDisplay(angle) {
        this.lastAngle = angle;
        const el = this.els.angle;
        if (el) {
            el.textContent = Math.min(Math.abs(angle), 90).toFixed(0) + '°';
        }
    }

    destroy() {
        if (this.root && this.root.parentNode) {
            this.root.parentNode.removeChild(this.root);
        }
    }
}
