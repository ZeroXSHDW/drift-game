// Ghost Leaderboard Panel - UI for viewing and racing against ghost leaderboards

export class GhostLeaderboardPanel {
    constructor(options = {}) {
        this.options = {
            containerId: 'ghost-leaderboard-panel',
            ghostLeaderboards: null,
            game: null,
            ui: null,
            ...options,
        };

        this.container = null;
        this.isVisible = false;
        this.currentTrackId = null;
        this.currentLeaderboardType = 'global';
        this.currentRegion = 'global';
        this.currentCarId = null;
        this.currentPage = 0;
        this.pageSize = 20;
    }

    create() {
        if (this.container) {
            return this.container;
        }

        this.container = document.createElement('div');
        this.container.id = this.options.containerId;
        this.container.className = 'ghost-leaderboard-panel';
        this.container.classList.add('hidden'); // start closed; opened via shortcut/button

        this.render();
        document.body.appendChild(this.container);

        return this.container;
    }

    render() {
        const track = this.options.game?.tracks?.getCurrentTrack?.();
        this.currentTrackId = track?.id;

        let leaderboardHtml = '<div class="leaderboard-empty">No track selected</div>';

        if (this.currentTrackId && this.options.ghostLeaderboards) {
            const lb = this.options.ghostLeaderboards.getLeaderboard(this.currentTrackId, {
                type: this.currentLeaderboardType,
                region: this.currentRegion,
                carId: this.currentCarId,
                limit: this.pageSize,
                offset: this.currentPage * this.pageSize,
            });

            if (lb) {
                let rowsHtml = '';
                lb.entries.forEach(entry => {
                    const timeSec = (entry.time / 1000).toFixed(3);
                    const isOwn = entry.isOwn ? ' (YOU)' : '';
                    const verifiedBadge = entry.verified ? '✅' : '⚠️';

                    rowsHtml += `
                        <tr class="lb-row ${entry.isOwn ? 'own' : ''}" data-ghost-id="${entry.ghostId}">
                            <td class="lb-rank">#${entry.rank}</td>
                            <td class="lb-name">${entry.driverName}${isOwn}</td>
                            <td class="lb-car">${entry.carId}</td>
                            <td class="lb-time">${timeSec}s</td>
                            <td class="lb-score">${entry.driftScore.toLocaleString()}</td>
                            <td class="lb-verified">${verifiedBadge}</td>
                            <td class="lb-actions">
                                <button class="lb-btn" onclick="window.ghostLeaderboardPanel.raceGhost('${entry.ghostId}')">Race</button>
                                <button class="lb-btn lb-btn-secondary" onclick="window.ghostLeaderboardPanel.downloadGhost('${entry.ghostId}')">⬇️</button>
                            </td>
                        </tr>
                    `;
                });

                leaderboardHtml = `
                    <table class="leaderboard-table">
                        <thead>
                            <tr>
                                <th>Rank</th>
                                <th>Driver</th>
                                <th>Car</th>
                                <th>Time</th>
                                <th>Score</th>
                                <th>Verified</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml}
                        </tbody>
                    </table>
                    <div class="leaderboard-pagination">
                        <button class="lb-page-btn" onclick="window.ghostLeaderboardPanel.prevPage()" disabled>← Prev</button>
                        <span class="page-info">Page ${this.currentPage + 1} of ${Math.ceil((lb.total || 0) / this.pageSize)}</span>
                        <button class="lb-page-btn" onclick="window.ghostLeaderboardPanel.nextPage()">Next →</button>
                    </div>
                `;
            }
        }

        const html = `
            <div class="ghost-lb-header">
                <h2>👻 Ghost Leaderboards</h2>
                <button class="lb-close" onclick="this.closest('.ghost-leaderboard-panel').classList.add('hidden')">×</button>
            </div>
            <div class="ghost-lb-content">
                <!-- Track & Filter Bar -->
                <div class="lb-filters">
                    <div class="filter-group">
                        <label>Track</label>
                        <select onchange="window.ghostLeaderboardPanel.setTrack(this.value)">
                            ${this.renderTrackOptions()}
                        </select>
                    </div>
                    <div class="filter-group">
                        <label>Type</label>
                        <select onchange="window.ghostLeaderboardPanel.setType(this.value)">
                            <option value="global" ${this.currentLeaderboardType === 'global' ? 'selected' : ''}>Global</option>
                            <option value="regional" ${this.currentLeaderboardType === 'regional' ? 'selected' : ''}>Regional</option>
                            <option value="car" ${this.currentLeaderboardType === 'car' ? 'selected' : ''}>By Car</option>
                            <option value="weekly" ${this.currentLeaderboardType === 'weekly' ? 'selected' : ''}>Weekly</option>
                            <option value="monthly" ${this.currentLeaderboardType === 'monthly' ? 'selected' : ''}>Monthly</option>
                            <option value="allTime" ${this.currentLeaderboardType === 'allTime' ? 'selected' : ''}>All Time</option>
                            <option value="friends" ${this.currentLeaderboardType === 'friends' ? 'selected' : ''}>Friends</option>
                        </select>
                    </div>
                    <div class="filter-group">
                        <label>Region</label>
                        <select onchange="window.ghostLeaderboardPanel.setRegion(this.value)">
                            <option value="global">Global</option>
                            <option value="na">North America</option>
                            <option value="eu">Europe</option>
                            <option value="asia">Asia</option>
                            <option value="sa">South America</option>
                            <option value="oc">Oceania</option>
                            <option value="af">Africa</option>
                        </select>
                    </div>
                    <div class="filter-group">
                        <label>Car</label>
                        <select onchange="window.ghostLeaderboardPanel.setCar(this.value)">
                            <option value="">All Cars</option>
                            ${this.renderCarOptions()}
                        </select>
                    </div>
                    <button class="lb-btn lb-btn-refresh" onclick="window.ghostLeaderboardPanel.refresh()">🔄 Refresh</button>
                </div>

                <!-- Leaderboard Table -->
                <div class="leaderboard-container">
                    ${leaderboardHtml}
                </div>

                <!-- Quick Actions -->
                <div class="lb-quick-actions">
                    <button class="lb-btn" onclick="window.ghostLeaderboardPanel.raceWR()">🏆 Race WR Ghost</button>
                    <button class="lb-btn" onclick="window.ghostLeaderboardPanel.raceOwnBest()">👤 Race My Best</button>
                    <button class="lb-btn" onclick="window.ghostLeaderboardPanel.raceFriend()">👥 Race Friend</button>
                    <button class="lb-btn lb-btn-secondary" onclick="window.ghostLeaderboardPanel.submitCurrentReplay()">📤 Submit My Replay</button>
                </div>
            </div>
        `;

        this.container.innerHTML = html;
        this.injectStyles();

        window.ghostLeaderboardPanel = this;
    }

    renderTrackOptions() {
        const tracks = this.options.game?.tracks?.tracks || [];
        let options = '';
        tracks.forEach(track => {
            options += `<option value="${track.id}" ${this.currentTrackId === track.id ? 'selected' : ''}>${track.name}</option>`;
        });
        return options;
    }

    renderCarOptions() {
        const cars = this.options.game?.cars?.cars || [];
        let options = '';
        cars.forEach(car => {
            options += `<option value="${car.id}">${car.name} (${car.id})</option>`;
        });
        return options;
    }

    injectStyles() {
        if (document.getElementById('ghost-lb-panel-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'ghost-lb-panel-styles';
        style.textContent = `
            .ghost-leaderboard-panel {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 800px;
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
            .ghost-leaderboard-panel.hidden { display: none; }
            .ghost-leaderboard-panel:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }

            .ghost-lb-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 12px 16px;
                background: linear-gradient(90deg, #1f6feb 0%, #388bfd 100%);
                color: white;
            }
            .ghost-lb-header h2 { margin: 0; font-size: 13px; font-weight: 600; }
            .lb-close { background: rgba(255,255,255,0.2); border: none; border-radius: 6px; padding: 6px 12px; color: white; font-size: 18px; cursor: pointer; }
            .lb-close:hover { background: rgba(255,255,255,0.3); }

            .ghost-lb-content { max-height: 80vh; overflow-y: auto; padding: 12px 16px; }

            .lb-filters {
                display: flex;
                flex-wrap: wrap;
                gap: 10px;
                align-items: flex-end;
                padding: 12px;
                background: rgba(255,255,255,0.02);
                border: 1px solid #21262d;
                border-radius: 8px;
                margin-bottom: 12px;
            }
            .filter-group { display: flex; flex-direction: column; gap: 4px; min-width: 140px; }
            .filter-group label { font-size: 10px; color: #8b949e; text-transform: uppercase; letter-spacing: 0.5px; }
            .filter-group select {
                padding: 6px 10px;
                background: #0d1117;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
            }
            .filter-group select:focus { outline: none; border-color: #1f6feb; }

            .lb-btn {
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
            .lb-btn:hover { background: #30363d; border-color: #1f6feb; }
            .lb-btn-primary { background: #1f6feb; border-color: #388bfd; color: white; }
            .lb-btn-secondary { background: #21262d; border-color: #30363d; }
            .lb-btn:disabled { opacity: 0.5; cursor: not-allowed; }
            .lb-btn-refresh { background: #1f6feb; border-color: #388bfd; color: white; }

            .leaderboard-container { max-height: 50vh; overflow-y: auto; }

            .leaderboard-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 11px;
            }
            .leaderboard-table th,
            .leaderboard-table td {
                padding: 8px 10px;
                text-align: left;
                border-bottom: 1px solid #21262d;
            }
            .leaderboard-table th {
                background: rgba(255,255,255,0.02);
                color: #8b949e;
                font-size: 10px;
                font-weight: 600;
                text-transform: uppercase;
                letter-spacing: 0.5px;
                position: sticky;
                top: 0;
            }
            .leaderboard-table tr:hover td { background: rgba(31,111,235,0.08); }
            .leaderboard-table tr.own td { background: rgba(163,113,247,0.1); }
            .leaderboard-table td { color: #e6edf3; vertical-align: middle; }
            .lb-rank { font-weight: 600; color: #a371f7; font-variant-numeric: tabular-nums; }
            .lb-name { font-weight: 500; }
            .lb-car { color: #8b949e; font-size: 10px; }
            .lb-time { font-weight: 600; font-variant-numeric: tabular-nums; color: #238636; }
            .lb-score { color: #d29922; font-variant-numeric: tabular-nums; }
            .lb-verified { text-align: center; }
            .lb-actions { display: flex; gap: 4px; }
            .lb-btn {
                padding: 4px 8px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 3px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 9px;
                cursor: pointer;
            }
            .lb-btn:hover { background: #1f6feb; border-color: #388bfd; }
            .lb-btn-secondary { background: #21262d; border-color: #30363d; }

            .leaderboard-pagination {
                display: flex;
                justify-content: center;
                align-items: center;
                gap: 12px;
                padding: 12px;
                border-top: 1px solid #21262d;
            }
            .lb-page-btn {
                padding: 6px 12px;
                background: #21262d;
                border: 1px solid #30363d;
                border-radius: 6px;
                color: #e6edf3;
                font-family: inherit;
                font-size: 11px;
                cursor: pointer;
            }
            .lb-page-btn:disabled { opacity: 0.5; cursor: not-allowed; }
            .page-info { font-size: 11px; color: #8b949e; }

            .lb-quick-actions {
                display: flex;
                gap: 8px;
                padding: 12px;
                flex-wrap: wrap;
                justify-content: center;
            }

            .ghost-leaderboard-panel.hidden { display: none; }
            .ghost-leaderboard-panel:not(.hidden) { display: block; animation: slideIn 0.2s ease-out; }

            @keyframes slideIn { from { opacity: 0; transform: translate(-50%, -50%) scale(0.95); } to { opacity: 1; transform: translate(-50%, -50%) scale(1); } }

            /* Scrollbar */
            .ghost-leaderboard-panel::-webkit-scrollbar { width: 6px; }
            .ghost-leaderboard-panel::-webkit-scrollbar-track { background: #0d1117; }
            .ghost-leaderboard-panel::-webkit-scrollbar-thumb { background: #30363d; border-radius: 3px; }
        `;
        document.head.appendChild(style);
    }

    show() {
        this.container.classList.remove('hidden');
        this.isVisible = true;
        this.refresh();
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

    refresh() {
        if (!this.isVisible) {
            return;
        }
        this.container.querySelector('.leaderboard-container').innerHTML = this.renderLeaderboard();
    }

    renderLeaderboard() {
        if (!this.currentTrackId || !this.options.ghostLeaderboards) {
            return '<div class="leaderboard-empty">No track selected</div>';
        }

        const lb = this.options.ghostLeaderboards.getLeaderboard(this.currentTrackId, {
            type: this.currentLeaderboardType,
            region: this.currentRegion,
            carId: this.currentCarId,
            limit: 20,
            offset: this.currentPage * 20,
        });

        if (!lb || lb.entries.length === 0) {
            return '<div class="leaderboard-empty">No times recorded yet</div>';
        }

        const rowsHtml = '';
        lb.entries.forEach(entry => {
            const timeSec = (entry.time / 1000).toFixed(3);
            const isOwn = entry.isOwn ? ' (YOU)' : '';
            const verifiedBadge = entry.verified ? '✅' : '⚠️';

            return `
                <tr class="lb-row ${entry.isOwn ? 'own' : ''}" data-ghost-id="${entry.ghostId}">
                    <td class="lb-rank">#${entry.rank}</td>
                    <td class="lb-name">${entry.driverName}${entry.isOwn ? ' (YOU)' : ''}</td>
                    <td class="lb-car">${entry.carId}</td>
                    <td class="lb-time">${(entry.time / 1000).toFixed(3)}s</td>
                    <td class="lb-score">${entry.driftScore.toLocaleString()}</td>
                    <td class="lb-verified">${entry.verified ? '✅' : '⚠️'}</td>
                    <td class="lb-actions">
                        <button class="lb-btn" onclick="window.ghostLeaderboardPanel.raceGhost('${entry.ghostId}')">Race</button>
                        <button class="lb-btn lb-btn-secondary" onclick="window.ghostLeaderboardPanel.downloadGhost('${entry.ghostId}')">⬇️</button>
                    </td>
                </tr>
            `;
        });

        return `
            <table class="leaderboard-table">
                <thead>
                    <tr>
                        <th>Rank</th>
                        <th>Driver</th>
                        <th>Car</th>
                        <th>Time</th>
                        <th>Score</th>
                        <th>Verified</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${lb.entries
                        .map(
                            entry => `
                        <tr class="lb-row ${entry.isOwn ? 'own' : ''}" data-ghost-id="${entry.ghostId}">
                            <td class="lb-rank">#${entry.rank}</td>
                            <td class="lb-name">${entry.driverName}${entry.isOwn ? ' (YOU)' : ''}</td>
                            <td class="lb-car">${entry.carId}</td>
                            <td class="lb-time">${(entry.time / 1000).toFixed(3)}s</td>
                            <td class="lb-score">${entry.driftScore.toLocaleString()}</td>
                            <td class="lb-verified">${entry.verified ? '✅' : '⚠️'}</td>
                            <td class="lb-actions">
                                <button class="lb-btn" onclick="window.ghostLeaderboardPanel.raceGhost('${entry.ghostId}')">Race</button>
                                <button class="lb-btn lb-btn-secondary" onclick="window.ghostLeaderboardPanel.downloadGhost('${entry.ghostId}')">⬇️</button>
                            </td>
                        </tr>
                    `
                        )
                        .join('')}
                </tbody>
            </table>
            <div class="leaderboard-pagination">
                <button class="lb-page-btn" onclick="window.ghostLeaderboardPanel.prevPage()" ${this.currentPage === 0 ? 'disabled' : ''}>← Prev</button>
                <span class="page-info">Page ${this.currentPage + 1} of ${Math.ceil((lb.total || 0) / 20)}</span>
                <button class="lb-page-btn" onclick="window.ghostLeaderboardPanel.nextPage()" ${(this.currentPage + 1) * 20 >= (lb.total || 0) ? 'disabled' : ''}>Next →</button>
            </div>
        `;
    }

    setTrack(trackId) {
        this.currentTrackId = trackId;
        this.currentPage = 0;
        this.refresh();
    }

    setType(type) {
        this.currentLeaderboardType = type;
        this.currentPage = 0;
        this.refresh();
    }

    setRegion(region) {
        this.currentRegion = region;
        this.currentPage = 0;
        this.refresh();
    }

    setCar(carId) {
        this.currentCarId = carId || null;
        this.currentPage = 0;
        this.refresh();
    }

    prevPage() {
        if (this.currentPage > 0) {
            this.currentPage--;
            this.refresh();
        }
    }

    nextPage() {
        this.currentPage++;
        this.refresh();
    }

    refresh() {
        const container = this.container.querySelector('.leaderboard-container');
        if (container) {
            container.innerHTML = this.renderLeaderboard();
        }
    }

    async raceGhost(ghostId) {
        const ghost = await this.options.ghostLeaderboards?.downloadGhost(ghostId);
        if (ghost && this.options.game) {
            // Start tandem mode with this ghost
            this.options.ui?.showDriftMessage(`Racing against ghost!`, 3000, 'success');
        }
    }

    async downloadGhost(ghostId) {
        const ghost = await this.options.ghostLeaderboards?.downloadGhost(ghostId);
        if (ghost) {
            this.options.ui?.showDriftMessage(
                'Ghost downloaded and ready to race!',
                3000,
                'success'
            );
        }
    }

    raceWR() {
        const track = this.options.game?.tracks?.getCurrentTrack?.();
        if (track && this.options.ghostLeaderboards) {
            this.options.ghostLeaderboards.getGhostForRace(track.id, { rank: 1 }).then(ghost => {
                if (ghost) {
                    this.raceGhost(ghost.ghostId);
                } else {
                    this.options.ui?.showDriftMessage('No WR ghost available', 3000, 'warning');
                }
            });
        }
    }

    raceOwnBest() {
        const track = this.options.game?.tracks?.getCurrentTrack?.();
        const car = this.options.game?.cars?.getCurrentCar?.();
        if (track && car && this.options.ghostLeaderboards) {
            // Get own best ghost
            const saved = localStorage.getItem(`driftGame_replay_${track.id}_${car.id}`);
            if (saved) {
                this.options.ui?.showDriftMessage('Loading your best ghost...', 2000, 'info');
            } else {
                this.options.ui?.showDriftMessage('No personal best recorded yet', 3000, 'warning');
            }
        }
    }

    raceFriend() {
        if (this.options.ghostLeaderboards) {
            const track = this.options.game?.tracks?.getCurrentTrack?.();
            if (track) {
                this.options.ghostLeaderboards.getFriendGhosts(track.id).then(friends => {
                    if (friends.length > 0) {
                        // Show friend selector
                        let msg = 'Friends with ghosts:\n';
                        friends.forEach((f, i) => {
                            msg += `${i + 1}. ${f.friendName} - ${(f.time / 1000).toFixed(3)}s\n`;
                        });
                        this.options.ui?.showDriftMessage(msg, 5000, 'info');
                    } else {
                        this.options.ui?.showDriftMessage(
                            'No friends with ghosts on this track',
                            3000,
                            'info'
                        );
                    }
                });
            }
        }
    }

    submitCurrentReplay() {
        if (this.options.replaySystem && this.options.replaySystem.frames.length > 0) {
            const track = this.options.game?.tracks?.getCurrentTrack?.();
            const car = this.options.game?.cars?.getCurrentCar?.();

            const metadata = {
                trackId: track?.id || 'unknown',
                carId: car?.id || 'unknown',
                driverName: 'Player',
                score: this.options.game?.totalScore || 0,
                driftScore: this.options.game?.driftScore || 0,
                lapTime: this.options.game?.lapTime || 0,
            };

            this.options.ghostLeaderboards
                ?.submitGhost({
                    trackId: track?.id,
                    carId: car?.id,
                    driverName: 'Player',
                    time: this.options.game?.lapTime || 0,
                    driftScore: this.options.game?.driftScore || 0,
                    frames: this.options.replaySystem.frames,
                    metadata,
                })
                .then(result => {
                    if (result.success) {
                        this.options.ui?.showDriftMessage(
                            'Replay submitted to leaderboards!',
                            3000,
                            'success'
                        );
                        this.refresh();
                    } else {
                        this.options.ui?.showDriftMessage(
                            'Submission failed: ' + result.error,
                            3000,
                            'error'
                        );
                    }
                });
        } else {
            this.options.ui?.showDriftMessage('No replay to submit', 3000, 'warning');
        }
    }

    refresh() {
        const container = this.container.querySelector('.leaderboard-container');
        if (container) {
            container.innerHTML = this.renderLeaderboard();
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
        if (this.container) {
            this.container.remove();
        }
    }
}
