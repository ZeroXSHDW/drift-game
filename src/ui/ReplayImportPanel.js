// Replay Import Panel - Import shared replays, setups, telemetry from codes/URLs

export class ReplayImportPanel {
    constructor(options = {}) {
        this.options = {
            containerId: 'replay-import-panel',
            sharingSystem: null,
            replaySystem: null,
            setupManager: null,
            telemetry: null,
            ui: null,
            ...options,
        };

        this.container = null;
        this.isVisible = false;
        this.importHistory = [];
    }

    create() {
        if (this.container) {
            return this.container;
        }

        this.container = document.createElement('div');
        this.container.id = this.options.containerId;
        this.container.className = 'replay-import-panel';
        this.container.classList.add('hidden'); // start closed; opened via shortcut/button

        this.render();
        document.body.appendChild(this.container);

        // Check URL for shared content
        this.checkURLForShare();

        return this.container;
    }

    render() {
        const html = `
            <div class="import-header">
                <h2>📥 Import Shared Content</h2>
                <button class="import-close" onclick="this.closest('.replay-import-panel').classList.add('hidden')">×</button>
            </div>
            <div class="import-content">
                <!-- Share Code Input -->
                <div class="import-section">
                    <h3>🔗 Import from Share Code</h3>
                    <div class="import-input-group">
                        <input type="text" id="import-share-code" class="import-input" placeholder="Paste share code here (starts with DRFT_...)" spellcheck="false">
                        <button class="import-btn" onclick="window.replayImportPanel.importShareCode()">Import</button>
                    </div>
                    <div class="import-hint">Supports: Replay codes (DRFT_...), Setup codes, Telemetry codes</div>
                </div>
                
                <!-- URL Import -->
                <div class="import-section">
                    <h3>🌐 Import from URL</h3>
                    <div class="import-input-group">
                        <input type="url" id="import-url" class="import-input" placeholder="Paste share URL (https://...?share=DRFT_...)" spellcheck="false">
                        <button class="import-btn" onclick="window.replayImportPanel.importFromURL()">Load</button>
                    </div>
                </div>
                
                <!-- File Import -->
                <div class="import-section">
                    <h3>📁 Import from File</h3>
                    <div class="import-file-group">
                        <input type="file" id="import-file" accept=".json,.csv" onchange="window.replayImportPanel.importFromFile(this.files[0])" style="display:none;">
                        <button class="import-btn import-btn-file" onclick="document.getElementById('import-file').click()">Select File</button>
                        <span id="import-file-name">No file selected</span>
                    </div>
                </div>
                
                <!-- Import History -->
                <div class="import-section">
                    <h3>📜 Import History</h3>
                    <div class="history-list" id="import-history-list">
                        <div class="history-empty">No imports yet</div>
                    </div>
                </div>
                
                <!-- Quick Actions -->
                <div class="import-section">
                    <h3>⚡ Quick Actions</h3>
                    <div class="quick-actions">
                        <button class="quick-btn" onclick="window.replayImportPanel.exportCurrentReplay()">Export Current Replay</button>
                        <button class="quick-btn" onclick="window.replayImportPanel.exportCurrentSetup()">Export Current Setup</button>
                        <button class="quick-btn" onclick="window.replayImportPanel.exportTelemetry()">Export Telemetry CSV</button>
                        <button class="quick-btn quick-btn-danger" onclick="window.replayImportPanel.clearHistory()">Clear History</button>
                    </div>
                </div>
            </div>
        `;

        this.container.innerHTML = html;
        this.injectStyles();

        // Make globally accessible
        window.replayImportPanel = this;
    }

    injectStyles() {
        if (document.getElementById('replay-import-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'replay-import-styles';
        style.textContent = `
            .replay-import-panel {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 520px;
                max-height: 85vh;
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
            .replay-import-panel.hidden { display: none; }
            .replay-import-panel:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }
            
            .import-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 14px 18px;
                background: linear-gradient(90deg, #1f6feb 0%, #388bfd 100%);
                color: white;
            }
            .import-header h2 { margin: 0; font-size: 13px; font-weight: 600; }
            .import-close {
                background: rgba(255,255,255,0.2);
                border: none;
                border-radius: 6px;
                padding: 6px 12px;
                color: white;
                font-size: 18px;
                cursor: pointer;
            }
            .import-close:hover { background: rgba(255,255,255,0.3); }
            
            .import-content {
                max-height: 70vh;
                overflow-y: auto;
                padding: 16px 20px;
            }
            
            .import-section {
                margin-bottom: 20px;
                border: 1px solid #21262d;
                border-radius: 8px;
                overflow: hidden;
                background: rgba(255,255,255,0.02);
            }
            .import-section h3 {
                margin: 0;
                padding: 10px 14px;
                background: linear-gradient(90deg, rgba(31,111,235,0.15), rgba(56,139,253,0.1));
                border-bottom: 1px solid #21262d;
                font-size: 11px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            }
            
            .import-input-group {
                display: flex;
                gap: 8px;
                padding: 12px 16px;
            }
            .import-input {
                flex: 1;
                padding: 8px 12px;
                background: #0d1117;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
            }
            .import-input:focus { outline: none; border-color: #1f6feb; }
            
            .import-btn {
                padding: 8px 16px;
                background: #1f6feb;
                border: none;
                border-radius: 6px;
                color: white;
                font-family: inherit;
                font-size: 11px;
                font-weight: 500;
                cursor: pointer;
                white-space: nowrap;
            }
            .import-btn:hover { background: #388bfd; }
            
            .import-file-group {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 12px 16px;
            }
            .import-btn-file {
                padding: 8px 16px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
                cursor: pointer;
            }
            .import-btn-file:hover { background: #30363d; border-color: #1f6feb; }
            
            .import-hint {
                padding: 0 16px 12px;
                font-size: 10px;
                color: #8b949e;
            }
            
            .history-list {
                padding: 8px 16px;
                max-height: 200px;
                overflow-y: auto;
            }
            .history-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 8px 10px;
                background: #0d1117;
                border: 1px solid #21262d;
                border-radius: 4px;
                margin-bottom: 6px;
                font-size: 11px;
            }
            .history-item:last-child { margin-bottom: 0; }
            .history-info {
                display: flex;
                flex-direction: column;
                gap: 2px;
            }
            .history-type { font-weight: 600; color: #1f6feb; }
            .history-meta { font-size: 9px; color: #8b949e; }
            .history-actions { display: flex; gap: 4px; }
            .history-btn {
                padding: 4px 8px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 4px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 9px;
                cursor: pointer;
            }
            .history-btn:hover { background: #1f6feb; border-color: #388bfd; }
            .history-btn-danger { background: #da3633; border-color: #f85149; }
            .history-btn-danger:hover { background: #f85149; }
            .history-empty { text-align: center; color: #8b949e; padding: 20px; font-size: 11px; }
            
            .quick-actions {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 8px;
                padding: 12px 16px;
            }
            .quick-btn {
                padding: 10px 14px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
                cursor: pointer;
                transition: all 0.15s;
            }
            .quick-btn:hover { background: #30363d; border-color: #1f6feb; }
            .quick-btn-danger { background: #da3633; border-color: #f85149; }
            .quick-btn-danger:hover { background: #f85149; }
            
            /* Toast notifications */
            .import-toast {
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
                z-index: 10003;
            }
            .import-toast.show { transform: translateY(0); opacity: 1; }
            .import-toast-success { border-left: 3px solid #238636; }
            .import-toast-error { border-left: 3px solid #da3633; }
            .import-toast-info { border-left: 3px solid #1f6feb; }
            
            /* Scrollbar */
            .import-content::-webkit-scrollbar { width: 6px; }
            .import-content::-webkit-scrollbar-track { background: #0d1117; }
            .import-content::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
            .history-list::-webkit-scrollbar { width: 4px; }
            .history-list::-webkit-scrollbar-thumb { background: #30363d; border-radius: 2px; }
        `;
        document.head.appendChild(style);
    }

    checkURLForShare() {
        // Check if URL has share parameter
        const params = new URLSearchParams(window.location.search);
        const shareCode = params.get('share');

        if (shareCode && this.options.sharingSystem) {
            // Auto-import from URL
            setTimeout(() => {
                const decoded = decodeURIComponent(shareCode);
                this.importShareCode(decoded, true);

                // Clean URL
                window.history.replaceState({}, document.title, window.location.pathname);
            }, 500);
        }
    }

    importShareCode(code, fromURL = false) {
        const input = document.getElementById('import-share-code');
        if (input && !fromURL) {
            input.value = code;
        }

        if (!this.options.sharingSystem) {
            this.showToast('Sharing system not initialized', 'error');
            return;
        }

        if (!code) {
            this.showToast('No share code provided', 'error');
            return;
        }

        try {
            // Try replay first
            let result = this.options.sharingSystem.importReplay(code);
            if (result.valid) {
                this.handleImportedReplay(result);
                this.addToHistory('replay', result.metadata);
                this.showToast(
                    `Replay imported: ${result.metadata.trackId} / ${result.metadata.carId}`,
                    'success'
                );
                return;
            }

            // Try setup
            result = this.options.sharingSystem.importSetup(code);
            if (result.valid) {
                this.handleImportedSetup(result);
                this.addToHistory('setup', result.metadata);
                this.showToast(`Setup imported: ${result.metadata.carId}`, 'success');
                return;
            }

            this.showToast('Invalid share code format', 'error');
        } catch (e) {
            console.error('Import failed:', e);
            this.showToast('Import failed: ' + e.message, 'error');
        }
    }

    importFromURL() {
        const input = document.getElementById('import-url');
        const url = input.value.trim();

        if (!url) {
            this.showToast('No URL provided', 'error');
            return;
        }

        try {
            const parsed = new URL(url);
            const shareCode = parsed.searchParams.get('share');

            if (shareCode) {
                this.importShareCode(decodeURIComponent(shareCode), true);
                input.value = '';
            } else {
                this.showToast('No share code found in URL', 'error');
            }
        } catch (e) {
            this.showToast('Invalid URL', 'error');
        }
    }

    importFromFile(file) {
        if (!file) {
            return;
        }

        const fileNameEl = document.getElementById('import-file-name');
        fileNameEl.textContent = file.name;

        const reader = new FileReader();
        reader.onload = e => {
            try {
                const content = e.target.result;

                if (file.name.endsWith('.json')) {
                    const data = JSON.parse(content);

                    if (data.type === 'replay') {
                        // Import replay
                        if (this.options.sharingSystem) {
                            const code = this.options.sharingSystem.encodeShareCode(data);
                            this.importShareCode(code);
                        }
                    } else if (data.type === 'setup') {
                        // Import setup
                        if (this.options.sharingSystem) {
                            const code = this.options.sharingSystem.encodeShareCode(data);
                            const result = this.options.sharingSystem.importSetup(code);
                            if (result.valid) {
                                this.handleImportedSetup(result);
                                this.addToHistory('setup', result.metadata);
                                this.showToast(`Setup imported from file`, 'success');
                            }
                        }
                    } else if (data.type === 'telemetry') {
                        this.showToast('Telemetry import not yet supported', 'info');
                    } else {
                        this.showToast('Unknown JSON format', 'error');
                    }
                } else if (file.name.endsWith('.csv')) {
                    this.showToast('CSV import not yet supported', 'info');
                }
            } catch (e) {
                console.error('File import failed:', e);
                this.showToast('File import failed: ' + e.message, 'error');
            }
        };
        reader.readAsText(file);
    }

    handleImportedReplay(result) {
        if (this.options.replaySystem && result.frames) {
            this.options.replaySystem.frames = result.frames;
            this.options.replaySystem.sessionData = result.metadata;

            this.options.ui?.showDriftMessage(
                `Replay loaded: ${result.frames.length} frames (${(result.frames.length / 60).toFixed(1)}s)`,
                5000,
                'success'
            );
        }
    }

    handleImportedSetup(result) {
        if (this.options.setupManager && result.setup) {
            const carId = result.metadata.carId || 'unknown';
            this.options.setupManager.importSetup(carId, JSON.stringify(result.setup));
            this.options.setupManager.applyToVehicle(
                this.options.setupManager.game?.physics?.vehicle
            );

            if (this.options.ui) {
                this.options.ui.showDriftMessage(`Setup applied for ${carId}`, 3000, 'success');
            }
        }
    }

    exportCurrentReplay() {
        if (!this.options.sharingSystem || !this.options.replaySystem) {
            this.showToast('Systems not ready', 'error');
            return;
        }

        if (this.options.replaySystem.frames.length === 0) {
            this.showToast('No replay data to export', 'warning');
            return;
        }

        const track = this.options.replaySystem.game?.tracks?.getCurrentTrack?.();
        const car = this.options.replaySystem.game?.cars?.getCurrentCar?.();

        const metadata = {
            trackId: track?.id || 'unknown',
            carId: car?.id || 'unknown',
            driverName: 'Player',
            score: this.options.replaySystem.game?.totalScore || 0,
            driftScore: this.options.replaySystem.game?.driftScore || 0,
            lapTime: this.options.replaySystem.game?.lapTime || 0,
        };

        const result = this.options.sharingSystem.exportReplay(
            this.options.replaySystem.getReplayData(),
            metadata
        );

        this.copyToClipboard(result.code);
        this.showToast(`Replay code copied! (${result.code.length} chars)`, 'success');
    }

    exportCurrentSetup() {
        if (!this.options.sharingSystem || !this.options.setupManager) {
            this.showToast('Systems not ready', 'error');
            return;
        }

        const car = this.options.setupManager.game?.cars?.getCurrentCar?.();
        const track = this.options.replaySystem?.game?.tracks?.getCurrentTrack?.();

        try {
            const setupData = this.options.setupManager.exportSetup(car?.id || 'unknown');

            const metadata = {
                carId: car?.id || 'unknown',
                trackId: track?.id || 'any',
                driverName: 'Player',
                notes: `Setup for ${car?.name || car?.id}`,
            };

            const result = this.options.sharingSystem.exportSetup(setupData, metadata);

            this.copyToClipboard(result.code);
            this.showToast(`Setup code copied!`, 'success');
        } catch (e) {
            this.showToast('Export failed: ' + e.message, 'error');
        }
    }

    exportTelemetry() {
        if (!this.options.sharingSystem || !this.options.telemetry) {
            this.showToast('Systems not ready', 'error');
            return;
        }

        try {
            const telemetryData = {
                metadata: {
                    trackId:
                        this.options.replaySystem?.game?.tracks?.getCurrentTrack?.()?.id ||
                        'unknown',
                    carId:
                        this.options.replaySystem?.game?.cars?.getCurrentCar?.()?.id || 'unknown',
                    timestamp: Date.now(),
                },
                frames: this.options.telemetry.getAllFrames
                    ? this.options.telemetry.getAllFrames()
                    : [],
            };

            const result = this.options.sharingSystem.exportTelemetry(telemetryData, 'csv');

            // Download CSV
            const blob = new Blob([result], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `telemetry_${Date.now()}.csv`;
            a.click();
            URL.revokeObjectURL(url);

            this.showToast('Telemetry CSV downloaded!', 'success');
        } catch (e) {
            this.showToast('Export failed: ' + e.message, 'error');
        }
    }

    addToHistory(type, metadata) {
        const entry = {
            type,
            metadata,
            timestamp: Date.now(),
        };

        this.importHistory.unshift(entry);
        if (this.importHistory.length > 20) {
            this.importHistory.pop();
        }

        this.renderHistory();

        // Save to localStorage
        localStorage.setItem('driftGame_importHistory', JSON.stringify(this.importHistory));
    }

    renderHistory() {
        const list = document.getElementById('import-history-list');
        if (!list) {
            return;
        }

        if (this.importHistory.length === 0) {
            list.innerHTML = '<div class="history-empty">No imports yet</div>';
            return;
        }

        list.innerHTML = this.importHistory
            .map(entry => {
                const meta = entry.metadata;
                const time = new Date(entry.timestamp).toLocaleTimeString();
                const typeIcon = entry.type === 'replay' ? '🎬' : '🔧';
                const typeLabel = entry.type === 'replay' ? 'Replay' : 'Setup';

                return `
                <div class="history-item">
                    <div class="history-info">
                        <span class="history-type">${typeIcon} ${typeLabel}</span>
                        <span class="history-meta">${meta.trackId || ''} / ${meta.carId || ''} • ${time}</span>
                    </div>
                    <div class="history-actions">
                        <button class="history-btn" onclick="window.replayImportPanel.loadHistoryEntry(${this.importHistory.indexOf(entry)})">Load</button>
                        <button class="history-btn history-btn-danger" onclick="window.replayImportPanel.removeHistoryEntry(${this.importHistory.indexOf(entry)})">Remove</button>
                    </div>
                </div>
            `;
            })
            .join('');
    }

    loadHistoryEntry(index) {
        const entry = this.importHistory[index];
        if (!entry) {
            return;
        }

        // Re-import from saved data
        if (this.options.sharingSystem) {
            const code = this.options.sharingSystem.encodeShareCode({
                v: entry.type === 'replay' ? 2 : 1,
                type: entry.type,
                timestamp: entry.timestamp,
                metadata: entry.metadata,
                frames: entry.frames,
                setup: entry.setup,
            });

            if (entry.type === 'replay') {
                this.handleImportedReplay({
                    valid: true,
                    frames: entry.frames,
                    metadata: entry.metadata,
                });
            } else {
                this.handleImportedSetup({
                    valid: true,
                    setup: entry.setup,
                    metadata: entry.metadata,
                });
            }
        }
    }

    removeHistoryEntry(index) {
        this.importHistory.splice(index, 1);
        this.renderHistory();
        localStorage.setItem('driftGame_importHistory', JSON.stringify(this.importHistory));
    }

    clearHistory() {
        this.importHistory = [];
        this.renderHistory();
        localStorage.removeItem('driftGame_importHistory');
        this.showToast('History cleared', 'info');
    }

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).catch(() => {
            // Fallback
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
        });
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `import-toast import-toast-${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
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
        if (this.container) {
            this.container.remove();
        }
    }
}
