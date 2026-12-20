// Driving Coach HUD - Real-time feedback overlay for the Driving Coach system

export class DrivingCoachHUD {
    constructor(options = {}) {
        this.options = {
            containerId: 'driving-coach-hud',
            drivingCoach: null,
            ui: null,
            position: 'right', // 'left', 'right', 'center'
            ...options,
        };

        this.container = null;
        this.isVisible = false;
        this.feedbackQueue = [];
        this.maxFeedbacks = 5;
    }

    create() {
        if (this.container) {
            return this.container;
        }

        this.container = document.createElement('div');
        this.container.id = this.options.containerId;
        this.container.className = 'driving-coach-hud';
        this.container.classList.add('hidden'); // start closed; coach feedback opens it

        this.render();
        document.body.appendChild(this.container);

        this.startUpdateLoop();

        return this.container;
    }

    render() {
        const html = `
            <div class="coach-hud-container">
                <!-- Skill Scores -->
                <div class="coach-section coach-skills">
                    <div class="coach-section-header">
                        <h3>📊 Skill Assessment</h3>
                    </div>
                    <div class="skills-grid">
                        <div class="skill-bar">
                            <div class="skill-label">Initiation</div>
                            <div class="skill-bar-track">
                                <div class="skill-bar-fill" id="skill-initiation" style="width: 0%"></div>
                            </div>
                            <span class="skill-value" id="skill-initiation-val">0%</span>
                        </div>
                        <div class="skill-bar">
                            <div class="skill-label">Angle Control</div>
                            <div class="skill-bar-track">
                                <div class="skill-bar-fill" id="skill-angle" style="width: 0%"></div>
                            </div>
                            <span class="skill-value" id="skill-angle-val">0%</span>
                        </div>
                        <div class="skill-bar">
                            <div class="skill-label">Transitions</div>
                            <div class="skill-bar-track">
                                <div class="skill-bar-fill" id="skill-transitions" style="width: 0%"></div>
                            </div>
                            <span class="skill-value" id="skill-transitions-val">0%</span>
                        </div>
                        <div class="skill-bar">
                            <div class="skill-label">Line Accuracy</div>
                            <div class="skill-bar-track">
                                <div class="skill-bar-fill" id="skill-line" style="width: 0%"></div>
                            </div>
                            <span class="skill-value" id="skill-line-val">0%</span>
                        </div>
                        <div class="skill-bar">
                            <div class="skill-label">Speed Maint.</div>
                            <div class="skill-bar-track">
                                <div class="skill-bar-fill" id="skill-speed" style="width: 0%"></div>
                            </div>
                            <span class="skill-value" id="skill-speed-val">0%</span>
                        </div>
                    </div>
                    <div class="overall-skill">
                        <div class="overall-label">Overall Skill</div>
                        <div class="overall-score" id="overall-skill">0</div>
                        <div class="overall-rank" id="overall-rank">Novice</div>
                    </div>
                </div>

                <!-- Active Feedbacks -->
                <div class="coach-section coach-feedbacks">
                    <div class="coach-section-header">
                        <h3>💬 Live Feedback</h3>
                    </div>
                    <div class="feedbacks-container" id="feedbacks-container">
                        <div class="feedbacks-empty">No active feedback</div>
                    </div>
                </div>

                <!-- Session Stats -->
                <div class="coach-section coach-stats">
                    <div class="coach-section-header">
                        <h3>📈 Session Stats</h3>
                    </div>
                    <div class="stats-grid">
                        <div class="stat-item">
                            <span class="stat-label">Initiations</span>
                            <span class="stat-value" id="stat-initiations">0</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Transitions</span>
                            <span class="stat-value" id="stat-transitions">0</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Corrections</span>
                            <span class="stat-value" id="stat-corrections">0</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Drift Time</span>
                            <span class="stat-value" id="stat-drift-time">0s</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Clutch Kicks</span>
                            <span class="stat-value" id="stat-clutch-kicks">0</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Handbrake Uses</span>
                            <span class="stat-value" id="stat-handbrakes">0</span>
                        </div>
                    </div>
                </div>

                <!-- Comparison -->
                <div class="coach-section coach-comparison" id="comparison-section" style="display: none;">
                    <div class="coach-section-header">
                        <h3>🏁 vs Reference Ghost</h3>
                    </div>
                    <div class="comparison-grid">
                        <div class="comp-item">
                            <span class="comp-label">Time Diff</span>
                            <span class="comp-value" id="comp-time">+0.000s</span>
                        </div>
                        <div class="comp-item">
                            <span class="comp-label">Sector Diff</span>
                            <span class="comp-value" id="comp-sectors">--</span>
                        </div>
                        <div class="comp-item">
                            <span class="comp-label">Line Diff</span>
                            <span class="comp-value" id="comp-line">--</span>
                        </div>
                        <div class="comp-item">
                            <span class="comp-label">Angle Diff</span>
                            <span class="comp-value" id="comp-angle">--</span>
                        </div>
                    </div>
                </div>

                <!-- Controls -->
                <div class="coach-controls">
                    <button class="coach-btn" onclick="window.drivingCoachHUD.toggleCoach()">🎓 Toggle Coach</button>
                    <button class="coach-btn coach-btn-secondary" onclick="window.drivingCoachHUD.clearFeedbacks()">Clear Feedbacks</button>
                    <button class="coach-btn coach-btn-secondary" onclick="window.drivingCoachHUD.toggleComparison()">Toggle Comparison</button>
                </div>
            </div>
        `;

        this.container.innerHTML = html;
        this.injectStyles();

        window.drivingCoachHUD = this;
    }

    injectStyles() {
        if (document.getElementById('driving-coach-hud-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'driving-coach-hud-styles';
        style.textContent = `
            .driving-coach-hud {
                position: fixed;
                top: 20px;
                right: 20px;
                width: 320px;
                max-height: 90vh;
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
            .driving-coach-hud.hidden { display: none; }
            .driving-coach-hud:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }

            .coach-hud-container { padding: 12px; max-height: 90vh; overflow-y: auto; }

            .coach-section {
                background: rgba(255,255,255,0.02);
                border: 1px solid #21262d;
                border-radius: 8px;
                padding: 12px;
                margin-bottom: 12px;
            }
            .coach-section-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 10px;
                padding-bottom: 8px;
                border-bottom: 1px solid #21262d;
            }
            .coach-section-header h3 {
                margin: 0;
                font-size: 11px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                color: #a371f7;
            }

            .skills-grid {
                display: flex;
                flex-direction: column;
                gap: 10px;
            }
            .skill-bar {
                display: flex;
                flex-direction: column;
                gap: 4px;
            }
            .skill-label { font-size: 10px; color: #8b949e; text-transform: uppercase; letter-spacing: 0.5px; }
            .skill-bar-track {
                height: 6px;
                background: #21262d;
                border-radius: 3px;
                overflow: hidden;
            }
            .skill-bar-fill {
                height: 100%;
                border-radius: 3px;
                transition: width 0.3s ease, background 0.3s ease;
            }
            .skill-bar-fill { background: linear-gradient(90deg, #da3633, #d29922, #238636); }
            .skill-value { font-size: 10px; color: #8b949e; font-variant-numeric: tabular-nums; float: right; }

            .overall-skill {
                margin-top: 12px;
                padding: 12px;
                background: linear-gradient(135deg, #1f6feb 0%, #a371f7 100%);
                border-radius: 8px;
                text-align: center;
            }
            .overall-label { font-size: 10px; color: rgba(255,255,255,0.8); text-transform: uppercase; letter-spacing: 0.5px; }
            .overall-score { font-size: 36px; font-weight: 700; color: white; line-height: 1; }
            .overall-rank { font-size: 11px; color: rgba(255,255,255,0.8); text-transform: uppercase; letter-spacing: 1px; }

            .feedbacks-container {
                max-height: 200px;
                overflow-y: auto;
            }
            .feedbacks-empty { text-align: center; color: #8b949e; padding: 20px; font-size: 11px; }
            .feedback-item {
                background: #161b22;
                border: 1px solid #30363d;
                border-radius: 6px;
                padding: 10px 12px;
                margin-bottom: 8px;
                animation: slideIn 0.3s ease;
                position: relative;
            }
            .feedback-item.warning { border-left: 3px solid #d29922; }
            .feedback-item.critical { border-left: 3px solid #da3633; animation: pulse 1s infinite; }
            .feedback-item.tip { border-left: 3px solid #1f6feb; }
            .feedback-item.success { border-left: 3px solid #238636; }
            @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }
            .feedback-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                margin-bottom: 4px;
            }
            .feedback-type {
                font-size: 9px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                padding: 2px 6px;
                border-radius: 3px;
            }
            .feedback-type.warning { background: #d29922; color: #0d1117; }
            .feedback-type.critical { background: #da3633; color: white; }
            .feedback-type.tip { background: #1f6feb; color: white; }
            .feedback-type.success { background: #238636; color: white; }
            .feedback-priority {
                font-size: 9px;
                color: #8b949e;
            }
            .feedback-message { font-size: 11px; line-height: 1.4; }
            .feedback-close {
                position: absolute;
                top: 4px;
                right: 4px;
                background: none;
                border: none;
                color: #8b949e;
                font-size: 14px;
                cursor: pointer;
                padding: 0 4px;
            }
            .feedback-close:hover { color: #e6edf3; }

            .stats-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 8px;
            }
            .stat-item {
                background: #0d1117;
                border: 1px solid #21262d;
                border-radius: 6px;
                padding: 8px;
                text-align: center;
            }
            .stat-label {
                display: block;
                font-size: 9px;
                color: #8b949e;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                margin-bottom: 4px;
            }
            .stat-value {
                font-size: 18px;
                font-weight: 700;
                color: #e6edf3;
                font-variant-numeric: tabular-nums;
            }

            .comparison-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 8px;
            }
            .comp-item {
                background: #0d1117;
                border: 1px solid #21262d;
                border-radius: 6px;
                padding: 8px;
                text-align: center;
            }
            .comp-label {
                display: block;
                font-size: 9px;
                color: #8b949e;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                margin-bottom: 4px;
            }
            .comp-value {
                font-size: 14px;
                font-weight: 600;
                color: #e6edf3;
                font-variant-numeric: tabular-nums;
            }
            .comp-value.positive { color: #238636; }
            .comp-value.negative { color: #da3633; }

            .coach-controls {
                display: flex;
                gap: 8px;
                margin-top: 12px;
                padding-top: 12px;
                border-top: 1px solid #21262d;
            }
            .coach-btn {
                flex: 1;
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
            .coach-btn:hover { background: #30363d; border-color: #1f6feb; }
            .coach-btn-secondary { background: #21262d; }

            .driving-coach-hud.hidden { display: none; }
            .driving-coach-hud:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }

            @keyframes slideIn { from { opacity: 0; transform: translateX(20px); } to { opacity: 1; transform: translateX(0); } }

            /* Scrollbar */
            .driving-coach-hud::-webkit-scrollbar { width: 6px; }
            .driving-coach-hud::-webkit-scrollbar-track { background: #0d1117; }
            .driving-coach-hud::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
        `;
        document.head.appendChild(style);
    }

    startUpdateLoop() {
        this.updateTimer = setInterval(() => this.update(), 100);
    }

    update() {
        if (!this.container || this.container.classList.contains('hidden')) {
            return;
        }
        if (!this.options.drivingCoach) {
            return;
        }

        const state = this.options.drivingCoach.getUIState?.() || {};

        // Update skill scores
        if (state.skillScores) {
            Object.entries(state.skillScores).forEach(([key, value]) => {
                const fill = this.container.querySelector(`#skill-${key}`);
                const val = this.container.querySelector(`#skill-${key}-val`);
                if (fill) {
                    fill.style.width = `${value}%`;
                }
                if (val) {
                    val.textContent = `${value}%`;
                }

                // Color based on value
                const fillEl = this.container.querySelector(`#skill-${key}`);
                if (fillEl) {
                    if (value >= 80) {
                        fillEl.style.background = '#238636';
                    } else if (value >= 60) {
                        fillEl.style.background = '#d29922';
                    } else if (value >= 40) {
                        fillEl.style.background = '#da3633';
                    } else {
                        fillEl.style.background = '#da3633';
                    }
                }
            });

            // Overall
            const overall = state.skillScores.overall || 0;
            const overallEl = this.container.querySelector('#overall-skill');
            const rankEl = this.container.querySelector('#overall-rank');
            if (overallEl) {
                overallEl.textContent = overall;
            }
            if (rankEl) {
                let rank = 'Novice';
                if (overall >= 90) {
                    rank = 'Legend';
                } else if (overall >= 80) {
                    rank = 'Pro';
                } else if (overall >= 70) {
                    rank = 'Expert';
                } else if (overall >= 60) {
                    rank = 'Advanced';
                } else if (overall >= 50) {
                    rank = 'Intermediate';
                } else if (overall >= 30) {
                    rank = 'Beginner';
                }
                rankEl.textContent = rank;
            }
        }

        // Update feedbacks
        if (state.activeFeedbacks) {
            this.updateFeedbacks(state.activeFeedbacks);
        }

        // Update session stats
        if (state.sessionStats) {
            const stats = state.sessionStats;
            const updates = {
                'stat-initiations': stats.initiations,
                'stat-transitions': stats.transitions,
                'stat-corrections': stats.corrections,
                'stat-drift-time': Math.round(stats.driftTime / 1000) + 's',
                'stat-clutch-kicks': stats.clutchKicks,
                'stat-handbrakes': stats.handbrakeUses,
            };
            Object.entries(updates).forEach(([id, value]) => {
                const el = this.container.querySelector(`#${id}`);
                if (el) {
                    el.textContent = value;
                }
            });
        }

        // Update comparison
        if (state.comparison) {
            const compSection = this.container.querySelector('#comparison-section');
            if (compSection) {
                compSection.style.display = 'block';
            }

            const comp = state.comparison;
            const updates = {
                'comp-time': this.formatTimeDiff(comp.timeDiff),
                'comp-sectors': comp.sectorDiffs
                    ? comp.sectorDiffs
                          .map(d => (d > 0 ? `+${d.toFixed(3)}` : d.toFixed(3)))
                          .join(', ')
                    : '--',
                'comp-line': comp.lineDiff ? comp.lineDiff.toFixed(2) + 'm' : '--',
                'comp-angle': comp.angleDiff ? comp.angleDiff.toFixed(1) + '°' : '--',
            };
            Object.entries(updates).forEach(([id, value]) => {
                const el = this.container.querySelector(`#${id}`);
                if (el) {
                    el.textContent = value;
                    el.className = 'comp-value';
                    if (typeof value === 'string' && value.startsWith('+')) {
                        el.classList.add('negative');
                    } else if (typeof value === 'string' && value.startsWith('-')) {
                        el.classList.add('positive');
                    }
                }
            });
        } else {
            const compSection = this.container.querySelector('#comparison-section');
            if (compSection) {
                compSection.style.display = 'none';
            }
        }
    }

    updateFeedbacks(feedbacks) {
        const container = this.container.querySelector('#feedbacks-container');
        if (!container) {
            return;
        }

        if (feedbacks.length === 0) {
            container.innerHTML = '<div class="feedbacks-empty">No active feedback</div>';
            return;
        }

        let html = '';
        feedbacks.forEach(fb => {
            const type = fb.type || 'tip';
            const priority = fb.priority || 'medium';
            const typeClass =
                priority === 'critical' ? 'critical' : priority === 'high' ? 'warning' : type;
            const typeLabel =
                priority === 'critical'
                    ? 'CRITICAL'
                    : priority === 'high'
                      ? 'WARNING'
                      : type.toUpperCase();

            html += `
                <div class="feedback-item ${typeClass}">
                    <button class="feedback-close" onclick="window.drivingCoachHUD.dismissFeedback('${fb.id}')">×</button>
                    <div class="feedback-header">
                        <span class="feedback-type ${typeClass}">${typeLabel}</span>
                        <span class="feedback-priority">${priority.toUpperCase()}</span>
                    </div>
                    <div class="feedback-message">${fb.message}</div>
                </div>
            `;
        });

        this.container.querySelector('#feedbacks-container').innerHTML = html;
    }

    formatTimeDiff(ms) {
        if (ms === 0 || ms === undefined) {
            return '±0.000s';
        }
        const sign = ms > 0 ? '+' : '';
        return `${sign}${ms.toFixed(3)}s`;
    }

    // Public methods
    dismissFeedback(id) {
        if (this.options.drivingCoach) {
            this.options.drivingCoach.dismissFeedback(id);
        }
    }

    clearFeedbacks() {
        if (this.options.drivingCoach) {
            this.options.drivingCoach.activeFeedbacks = [];
        }
    }

    toggleCoach() {
        if (this.options.drivingCoach) {
            if (this.options.drivingCoach.isActive) {
                this.options.drivingCoach.stop();
            } else {
                const track = this.options.game?.tracks?.getCurrentTrack?.();
                if (track) {
                    this.options.drivingCoach.start(track.id, track.sectors || []);
                }
            }
        }
    }

    toggleComparison() {
        const section = this.container.querySelector('#comparison-section');
        if (section) {
            section.style.display = section.style.display === 'none' ? 'block' : 'none';
        }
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

    destroy() {
        if (this.updateTimer) {
            clearInterval(this.updateTimer);
        }
        if (this.container) {
            this.container.remove();
        }
    }
}
