// DriftScoreUI - DOM-based drift scoring panel (run/total/best).
// No THREE imports: pure DOM. Unique IDs: #drift-score-panel + #drift-score-* children.
// Safe placement: top-left (occupied: bottom-left telemetry, bottom-right minimap,
// right-center drift messages, bottom-center combo, top-right lap times).

export class DriftScoreUI {
    constructor(game) {
        this.game = game;

        // Scoring state
        this.isDrifting = false;
        this.driftTime = 0; // s, +0.1 per frame while drifting
        this.runScore = 0; // accumulates during the current drift run
        this.totalScore = 0; // banks completed runs
        this.bestRun = 0; // highest single completed run

        // DOM
        this.root = this._createPanel();
        this.els = {
            status: this.root.querySelector('#drift-score-status'),
            run: this.root.querySelector('#drift-score-run'),
            total: this.root.querySelector('#drift-score-total'),
            best: this.root.querySelector('#drift-score-best'),
            time: this.root.querySelector('#drift-score-time'),
            angle: this.root.querySelector('#drift-score-angle'),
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
            background: rgba(10,10,15,0.85);
            border: 1px solid rgba(255,107,53,0.35);
            border-radius: 12px;
            padding: 12px 16px;
            min-width: 180px;
            pointer-events: none;
            font-family: 'JetBrains Mono', 'Fira Code', monospace;
            color: #e8e8f0;
            font-size: 12px;
            line-height: 1.6;
            user-select: none;
        `;

        panel.innerHTML = `
            <div id="drift-score-status" style="font-weight: 700; letter-spacing: 2px; color: #888; margin-bottom: 6px;">
                READY
            </div>
            <div style="display: flex; justify-content: space-between; gap: 12px;">
                <span style="color: #888;">RUN</span>
                <span id="drift-score-run">0</span>
            </div>
            <div style="display: flex; justify-content: space-between; gap: 12px;">
                <span style="color: #888;">TOTAL</span>
                <span id="drift-score-total">0</span>
            </div>
            <div style="display: flex; justify-content: space-between; gap: 12px;">
                <span style="color: #888;">BEST</span>
                <span id="drift-score-best" style="color: #ffcc00;">0</span>
            </div>
            <div style="display: flex; justify-content: space-between; gap: 12px;">
                <span style="color: #888;">DRIFT</span>
                <span id="drift-score-time">0.0s</span>
            </div>
            <div style="display: flex; justify-content: space-between; gap: 12px;">
                <span style="color: #888;">ANGLE</span>
                <span id="drift-score-angle">0°</span>
            </div>
        `;

        document.body.appendChild(panel);
        return panel;
    }

    // Called once per frame with signed drift angle (deg) and speed (km/h).
    // Drift trigger: speed > 20 km/h AND |angle| > 15 deg.
    // Per frame while drifting: driftTime += 0.1; runScore += min(|angle|,45) * 0.1 + driftTime * 0.5
    update(angle, speed) {
        const absAngle = Math.abs(angle);
        const drifting = speed > 20 && absAngle > 15;

        if (drifting) {
            if (!this.isDrifting) {
                this.isDrifting = true;
                this.runScore = 0;
                this.driftTime = 0;
            }
            this.driftTime += 0.1;
            const cappedAngle = Math.min(absAngle, 45);
            this.runScore += cappedAngle * 0.1 + this.driftTime * 0.5;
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

        this._render();
    }

    _render() {
        const { status, run, total, best, time, _angle } = this.els;
        if (!status) {
            return;
        }

        status.textContent = this.isDrifting ? 'DRIFTING' : 'READY';
        status.style.color = this.isDrifting ? '#ff6b35' : '#888';
        run.textContent = Math.floor(this.runScore).toString();
        total.textContent = Math.floor(this.totalScore).toString();
        best.textContent = Math.floor(this.bestRun).toString();
        time.textContent = this.driftTime.toFixed(1) + 's';
    }

    updateAngleDisplay(angle) {
        // Optional helper for angle readout (kept separate so update() stays allocation-free)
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
