// Replay Editor Panel - UI for replay editing, camera keyframing, video export

export class ReplayEditorPanel {
    constructor(options = {}) {
        this.options = {
            containerId: 'replay-editor-panel',
            replayEditor: null,
            replaySystem: null,
            game: null,
            ui: null,
            ...options,
        };

        this.container = null;
        this.isVisible = false;
        this.selectedKeyframe = -1;
        this.scrubbing = false;
    }

    create() {
        if (this.container) {
            return this.container;
        }

        this.container = document.createElement('div');
        this.container.id = this.options.containerId;
        this.container.className = 'replay-editor-panel';
        this.container.classList.add('hidden'); // start closed; opened via shortcut/button

        this.render();
        document.body.appendChild(this.container);

        this.startUpdateLoop();

        return this.container;
    }

    render() {
        const state = this.options.replayEditor?.getUIState?.() || {
            currentTime: 0,
            duration: 0,
            isPlaying: false,
            playbackSpeed: 1.0,
            loopMode: false,
            keyframes: [],
            exportProgress: 0,
            isExporting: false,
        };

        let keyframesHtml = '';
        state.keyframes.forEach((kf, i) => {
            keyframesHtml += `
                <div class="keyframe-item ${i === state.selectedKeyframe ? 'selected' : ''}" data-index="${i}">
                    <div class="kf-time">${kf.formattedTime}</div>
                    <div class="kf-actions">
                        <button class="kf-btn" onclick="window.replayEditorPanel.selectKeyframe(${i})">Select</button>
                        <button class="kf-btn kf-btn-danger" onclick="window.replayEditorPanel.removeKeyframe(${i})">×</button>
                    </div>
                </div>
            `;
        });

        const html = `
            <div class="replay-editor-header">
                <h2>🎬 Replay Editor</h2>
                <button class="replay-close" onclick="this.closest('.replay-editor-panel').classList.add('hidden')">×</button>
            </div>
            <div class="replay-editor-content">
                <!-- Timeline -->
                <div class="timeline-section">
                    <div class="timeline-header">
                        <span class="time-display">${state.formattedTime || '00:00.000'} / ${this.formatTime(state.duration || 0)}</span>
                        <div class="timeline-controls">
                            <button class="replay-btn ${state.isPlaying ? 'playing' : ''}" onclick="window.replayEditorPanel.togglePlay()">
                                ${state.isPlaying ? '⏸️ Pause' : '▶️ Play'}
                            </button>
                            <button class="replay-btn" onclick="window.replayEditorPanel.stop()">⏹️ Stop</button>
                            <button class="replay-btn" onclick="window.replayEditorPanel.addKeyframe()">📍 Add Keyframe</button>
                            <span class="speed-control">
                                Speed: <input type="range" min="0.1" max="4" step="0.1" value="${state.playbackSpeed}" oninput="window.replayEditorPanel.setSpeed(parseFloat(this.value))">
                                ${state.playbackSpeed.toFixed(1)}x
                            </span>
                            <label class="loop-toggle">
                                <input type="checkbox" ${state.loopMode ? 'checked' : ''} onchange="window.replayEditorPanel.toggleLoop(this.checked)">
                                Loop
                            </label>
                        </div>
                    </div>
                    <div class="timeline-scrubber">
                        <input type="range" class="scrubber-input" min="0" max="${state.duration}" step="0.01" value="${state.currentTime}" 
                            onmousedown="window.replayEditorPanel.startScrub()"
                            onmousemove="window.replayEditorPanel.scrub(event)"
                            onmouseup="window.replayEditorPanel.endScrub()"
                            oninput="window.replayEditorPanel.setTime(parseFloat(this.value))">
                    </div>
                </div>

                <!-- Keyframes -->
                <div class="keyframes-section">
                    <div class="section-header">
                        <h3>📍 Camera Keyframes</h3>
                        <button class="replay-btn replay-btn-sm" onclick="window.replayEditorPanel.saveProject()">💾 Save Project</button>
                        <button class="replay-btn replay-btn-sm" onclick="window.replayEditorPanel.loadProject()">📁 Load Project</button>
                    </div>
                    <div class="keyframes-list" id="keyframes-list">
                        ${keyframesHtml || '<div class="keyframes-empty">No keyframes yet. Move camera and press "Add Keyframe".</div>'}
                    </div>
                </div>

                <!-- Export -->
                <div class="export-section">
                    <h3>📹 Export Video</h3>
                    <div class="export-options">
                        <div class="export-option">
                            <label>Format</label>
                            <select onchange="window.replayEditorPanel.setExportFormat(this.value)">
                                <option value="webm">WebM (VP9)</option>
                                <option value="mp4">MP4 (H.264)</option>
                            </select>
                        </div>
                        <div class="export-option">
                            <label>Quality</label>
                            <select onchange="window.replayEditorPanel.setExportQuality(this.value)">
                                <option value="low">Low (2 Mbps)</option>
                                <option value="medium" selected>Medium (8 Mbps)</option>
                                <option value="high" selected>High (20 Mbps)</option>
                                <option value="ultra">Ultra (50 Mbps)</option>
                            </select>
                        </div>
                        <div class="export-option">
                            <label>Recording Speed</label>
                            <select onchange="window.replayEditorPanel.setRecordingSpeed(this.value)">
                                <option value="0.5">0.5x (slow-mo)</option>
                                <option value="1" selected>1x (real-time)</option>
                                <option value="2">2x (fast)</option>
                                <option value="4">4x (very fast)</option>
                            </select>
                        </div>
                    </div>
                    <button class="export-btn" onclick="window.replayEditorPanel.exportVideo()" disabled>
                        <span class="export-spinner"></span>
                        <span>Export Video</span>
                    </button>
                    <div class="export-progress" style="display: none;">
                        <div class="progress-bar"><div class="progress-fill" style="width: 0%"></div></div>
                        <span class="progress-text">0%</span>
                    </div>
                </div>
            </div>
        `;

        this.container.innerHTML = html;
        this.injectStyles();

        window.replayEditorPanel = this;
        this.bindEvents();
    }

    injectStyles() {
        if (document.getElementById('replay-editor-panel-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'replay-editor-panel-styles';
        style.textContent = `
            .replay-editor-panel {
                position: fixed;
                top: 20px;
                right: 20px;
                width: 420px;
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
            .replay-editor-panel.hidden { display: none; }
            .replay-editor-panel:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }

            .replay-editor-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 12px 16px;
                background: linear-gradient(90deg, #da3633 0%, #f85149 100%);
                color: white;
            }
            .replay-editor-header h2 { margin: 0; font-size: 13px; font-weight: 600; }
            .replay-close { background: rgba(255,255,255,0.2); border: none; border-radius: 6px; padding: 6px 12px; color: white; font-size: 18px; cursor: pointer; }
            .replay-close:hover { background: rgba(255,255,255,0.3); }

            .replay-editor-content { max-height: 80vh; overflow-y: auto; padding: 12px 16px; }

            .section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
            .section-header h3 { margin: 0; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }

            .replay-btn {
                padding: 6px 12px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
                cursor: pointer;
                transition: all 0.15s;
            }
            .replay-btn:hover { background: #30363d; border-color: #da3633; }
            .replay-btn.playing { background: #238636; border-color: #2ea043; }
            .replay-btn-sm { padding: 4px 8px; font-size: 10px; }
            .replay-btn:disabled { opacity: 0.5; cursor: not-allowed; }

            .timeline-section { margin-bottom: 16px; border: 1px solid #21262d; border-radius: 8px; padding: 12px; background: rgba(255,255,255,0.02); }
            .timeline-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px; }
            .time-display { font-family: inherit; font-size: 12px; font-weight: 600; color: #a371f7; }
            .timeline-controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
            .speed-control { display: flex; align-items: center; gap: 6px; font-size: 11px; color: #8b949e; }
            .speed-control input[type="range"] { width: 80px; accent-color: #da3633; }
            .loop-toggle { display: flex; align-items: center; gap: 4px; font-size: 11px; color: #8b949e; cursor: pointer; }
            .timeline-scrubber { margin-top: 8px; }
            .scrubber-input { width: 100%; accent-color: #da3633; height: 6px; }

            .keyframes-section { border: 1px solid #21262d; border-radius: 8px; padding: 12px; background: rgba(255,255,255,0.02); }
            .keyframes-list { max-height: 200px; overflow-y: auto; }
            .keyframes-empty { text-align: center; color: #8b949e; padding: 20px; font-size: 11px; }
            .keyframe-item { display: flex; justify-content: space-between; align-items: center; padding: 8px 10px; background: #0d1117; border: 1px solid #21262d; border-radius: 4px; margin-bottom: 6px; font-size: 11px; }
            .keyframe-item.selected { border-color: #da3633; background: rgba(218,54,51,0.1); }
            .kf-time { font-weight: 600; color: #a371f7; font-variant-numeric: tabular-nums; }
            .kf-actions { display: flex; gap: 4px; }
            .kf-btn { padding: 2px 8px; background: #21262d; border: 1px solid #30363d; border-radius: 3px; color: #e6edf3; font-family: inherit; font-size: 9px; cursor: pointer; }
            .kf-btn:hover { background: #da3633; border-color: #f85149; }
            .kf-btn-danger { background: #da3633; border-color: #f85149; color: white; }

            .export-section { border: 1px solid #21262d; border-radius: 8px; padding: 12px; background: rgba(255,255,255,0.02); }
            .export-section h3 { margin: 0 0 12px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
            .export-options { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
            .export-option { display: flex; flex-direction: column; gap: 4px; }
            .export-option label { font-size: 10px; color: #8b949e; text-transform: uppercase; letter-spacing: 0.5px; }
            .export-option select { padding: 6px 10px; background: #0d1117; border: 1px solid #30363d; border-radius: 4px; color: #e6edf3; font-family: inherit; font-size: 11px; }

            .export-btn { width: 100%; padding: 10px 16px; background: #da3633; border: none; border-radius: 6px; color: white; font-family: inherit; font-size: 11px; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; }
            .export-btn:hover:not(:disabled) { background: #f85149; }
            .export-btn:disabled { opacity: 0.5; cursor: not-allowed; }
            .export-spinner { display: inline-block; width: 12px; height: 12px; border: 2px solid rgba(255,255,255,0.3); border-top-color: white; border-radius: 50%; animation: spin 1s linear infinite; }
            @keyframes spin { to { transform: rotate(360deg); } }

            .export-progress { margin-top: 10px; }
            .progress-bar { height: 4px; background: #21262d; border-radius: 2px; overflow: hidden; }
            .progress-fill { height: 100%; background: #da3633; border-radius: 2px; transition: width 0.1s; }
            .progress-text { font-size: 10px; color: #8b949e; }

            .replay-editor-panel.hidden { display: none; }
            .replay-editor-panel:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }

            /* Scrollbar */
            .replay-editor-content::-webkit-scrollbar { width: 6px; }
            .replay-editor-content::-webkit-scrollbar-track { background: #0d1117; }
            .replay-editor-content::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }

            @keyframes slideIn { from { opacity: 0; transform: translate(-50%, -50%) scale(0.95); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }
        `;
        document.head.appendChild(style);
    }

    bindEvents() {
        // Scrubber
        const scrubber = this.container.querySelector('.scrubber-input');
        if (scrubber) {
            scrubber.addEventListener('mousedown', () => this.startScrub());
            scrubber.addEventListener('mousemove', e => this.scrub(e));
            scrubber.addEventListener('mouseup', () => this.endScrub());
            scrubber.addEventListener('input', e => this.setTime(parseFloat(e.target.value)));
        }
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 1000);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
    }

    startUpdateLoop() {
        this.updateTimer = setInterval(() => this.update(), 100);
    }

    update() {
        if (!this.container || this.container.classList.contains('hidden')) {
            return;
        }
        if (!this.options.replayEditor) {
            return;
        }

        const state = this.options.replayEditor.getUIState();

        // Update time display
        const timeDisplay = this.container.querySelector('.time-display');
        if (timeDisplay) {
            timeDisplay.textContent = `${state.formattedTime || '00:00.000'} / ${this.formatTime(state.duration || 0)}`;
        }

        // Update play button
        const playBtn = this.container.querySelector('.timeline-controls .replay-btn');
        if (playBtn) {
            playBtn.textContent = state.isPlaying ? '⏸️ Pause' : '▶️ Play';
            playBtn.classList.toggle('playing', state.isPlaying);
        }

        // Update scrubber
        const scrubber = this.container.querySelector('.scrubber-input');
        if (scrubber && !this.scrubbing) {
            scrubber.max = state.duration;
            scrubber.value = state.currentTime;
        }

        // Update speed display
        const speedDisplay = this.container.querySelector('.speed-control');
        if (speedDisplay) {
            const speedText = speedDisplay.querySelector('span:last-child');
            if (speedText) {
                speedText.textContent = `${state.playbackSpeed.toFixed(1)}x`;
            }
        }

        // Update loop checkbox
        const loopCheckbox = this.container.querySelector('.loop-toggle input');
        if (loopCheckbox) {
            loopCheckbox.checked = state.loopMode;
        }

        // Update keyframes
        this.updateKeyframes(state.keyframes);

        // Update export progress
        if (state.isExporting) {
            this.showExportProgress(state.exportProgress);
        } else {
            this.hideExportProgress();
        }
    }

    updateKeyframes(keyframes) {
        const list = this.container.querySelector('#keyframes-list');
        if (!list) {
            return;
        }

        if (keyframes.length === 0) {
            list.innerHTML =
                '<div class="keyframes-empty">No keyframes yet. Move camera and press "Add Keyframe".</div>';
            return;
        }

        let html = '';
        keyframes.forEach((kf, i) => {
            html += `
                <div class="keyframe-item ${i === this.selectedKeyframe ? 'selected' : ''}" data-index="${i}">
                    <div class="kf-time">${kf.formattedTime || this.formatTime(kf.time)}</div>
                    <div class="kf-actions">
                        <button class="kf-btn" onclick="window.replayEditorPanel.selectKeyframe(${i})">Select</button>
                        <button class="kf-btn kf-btn-danger" onclick="window.replayEditorPanel.removeKeyframe(${i})">×</button>
                    </div>
                </div>
            `;
        });
        this.container.querySelector('#keyframes-list').innerHTML = html;
    }

    showExportProgress(progress) {
        const btn = this.container.querySelector('.export-btn');
        const progressDiv = this.container.querySelector('.export-progress');
        if (btn) {
            btn.style.display = 'none';
        }
        if (progressDiv) {
            progressDiv.style.display = 'block';
            const fill = progressDiv.querySelector('.progress-fill');
            const text = progressDiv.querySelector('.progress-text');
            if (fill) {
                fill.style.width = `${progress}%`;
            }
            if (text) {
                text.textContent = `${Math.round(progress)}%`;
            }
        }
    }

    hideExportProgress() {
        const btn = this.container.querySelector('.export-btn');
        const progressDiv = this.container.querySelector('.export-progress');
        if (btn) {
            btn.style.display = 'flex';
        }
        if (progressDiv) {
            progressDiv.style.display = 'none';
        }
    }

    // Actions
    togglePlay() {
        if (this.options.replayEditor) {
            if (this.options.replayEditor.isPlaying) {
                this.options.replayEditor.pause();
            } else {
                this.options.replayEditor.play();
            }
        }
    }

    stop() {
        if (this.options.replayEditor) {
            this.options.replayEditor.stop();
        }
    }

    setTime(time) {
        if (this.options.replayEditor) {
            this.options.replayEditor.setTime(time);
        }
    }

    setSpeed(speed) {
        if (this.options.replayEditor) {
            this.options.replayEditor.setSpeed(speed);
        }
    }

    toggleLoop(enabled) {
        if (this.options.replayEditor) {
            this.options.replayEditor.toggleLoop();
        }
    }

    addKeyframe() {
        if (this.options.replayEditor) {
            const state = this.options.replayEditor.getCameraStateAtTime(
                this.options.replayEditor.currentTime
            );
            this.options.replayEditor.addCameraKeyframe(
                this.options.replayEditor.currentTime,
                state
            );
        }
    }

    removeKeyframe(index) {
        if (this.options.replayEditor) {
            this.options.replayEditor.removeCameraKeyframe(index);
        }
    }

    selectKeyframe(index) {
        if (this.options.replayEditor) {
            this.options.replayEditor.selectedKeyframe = index;
            const kf = this.options.replayEditor.cameraKeyframes[index];
            if (kf) {
                this.options.replayEditor.setTime(kf.time);
            }
        }
    }

    startScrub() {
        this.scrubbing = true;
    }
    scrub(e) {
        if (this.scrubbing) {
            this.setTime(parseFloat(e.target.value));
        }
    }
    endScrub() {
        this.scrubbing = false;
    }

    setExportFormat(format) {
        if (this.options.replayEditor) {
            this.options.replayEditor.options.exportFormat = format;
        }
    }

    setExportQuality(quality) {
        if (this.options.replayEditor) {
            this.options.replayEditor.options.exportQuality = quality;
        }
    }

    setRecordingSpeed(speed) {
        if (this.options.replayEditor) {
            this.options.replayEditor.options.recordingSpeed = parseFloat(speed);
        }
    }

    async exportVideo() {
        if (!this.options.replayEditor || !this.options.game) {
            return;
        }

        const btn = this.container.querySelector('.export-btn');
        if (btn) {
            btn.disabled = true;
        }

        try {
            const result = await this.options.replayEditor.exportVideo(this.options.game, {
                format: this.options.replayEditor.options.exportFormat,
                quality: this.options.replayEditor.options.exportQuality,
                recordingSpeed: this.options.replayEditor.options.recordingSpeed,
            });

            if (result.success) {
                // Auto-download
                const a = document.createElement('a');
                a.href = result.url;
                a.download = `replay_${Date.now()}.${this.options.replayEditor.options.exportFormat}`;
                a.click();
                this.options.ui?.showDriftMessage('Video exported successfully!', 3000, 'success');
            } else {
                this.options.ui?.showDriftMessage('Export failed: ' + result.error, 5000, 'error');
            }
        } catch (e) {
            this.options.ui?.showDriftMessage('Export failed: ' + e.message, 5000, 'error');
        } finally {
            const btn = this.container.querySelector('.export-btn');
            if (btn) {
                btn.disabled = false;
            }
            this.hideExportProgress();
        }
    }

    saveProject() {
        if (this.options.replayEditor) {
            const project = this.options.replayEditor.saveProject();
            const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `replay_project_${Date.now()}.json`;
            a.click();
            URL.revokeObjectURL(url);
            this.options.ui?.showDriftMessage('Project saved!', 2000, 'success');
        }
    }

    loadProject() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = e => {
            const file = e.target.files[0];
            if (!file) {
                return;
            }
            const reader = new FileReader();
            reader.onload = e => {
                try {
                    const project = JSON.parse(e.target.result);
                    if (this.options.replayEditor) {
                        this.options.replayEditor.loadProject(project);
                        this.options.ui?.showDriftMessage('Project loaded!', 3000, 'success');
                    }
                } catch (e) {
                    this.options.ui?.showDriftMessage('Invalid project file', 3000, 'error');
                }
            };
            reader.readAsText(file);
        };
        input.click();
    }

    formatTime(seconds) {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        const ms = Math.floor((seconds % 1) * 1000);
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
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
