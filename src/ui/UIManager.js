// UI Manager - Handles all UI elements, menus, HUD updates
export class UIManager {
    constructor(game) {
        this.game = game;
        this.menuVisible = true;
        this.currentCarIndex = 0;
        this.carIds = [];
        this.trackIds = [];
    }
    
    async init() {
        this.carIds = Object.keys(this.game.cars.getAllCars());
        this.trackIds = Object.keys(this.game.tracks.tracks);

        this.updateCarSelector();
        this.updateTrackSelector();
        this.setupMenuNavigation();
        this.loadSettings();
        this.startIndicatorUpdates();
    }

    startIndicatorUpdates() {
        const update = () => {
            const weatherEl = document.getElementById('weather-value');
            const careerEl = document.getElementById('career-value');
            if (weatherEl && this.game.weather) {
                const wetness = this.game.weather.getWetness();
                let weatherText = 'Dry';
                if (wetness > 0.7) weatherText = 'Storm';
                else if (wetness > 0.4) weatherText = 'Rain';
                else if (wetness > 0.1) weatherText = 'Damp';
                weatherEl.textContent = weatherText;
            }
            if (careerEl && this.game.career) {
                const data = this.game.career.getData();
                careerEl.textContent = `Lv.${data.level} · $${data.money}`;
            }
            const fpsEl = document.getElementById('fps-value');
            if (fpsEl && this.game.performance) {
                fpsEl.textContent = this.game.performance.getFPS();
            }
            requestAnimationFrame(update);
        };
        update();
    }
    
    setupMenuNavigation() {
        document.addEventListener('keydown', (e) => {
            if (!this.menuVisible) return;
            
            if (e.key === 'ArrowDown' || e.key === 'Tab') {
                e.preventDefault();
                this.focusNextMenuItem();
            } else if (e.key === 'ArrowUp' || (e.shiftKey && e.key === 'Tab')) {
                e.preventDefault();
                this.focusPrevMenuItem();
            } else if (e.key === 'Enter') {
                this.activateFocusedItem();
            }
        });
    }
    
    focusNextMenuItem() {
        const items = document.querySelectorAll('.menu-btn:not(:disabled)');
        const focused = document.activeElement;
        let nextIndex = 0;
        
        items.forEach((item, i) => {
            if (item === focused) nextIndex = (i + 1) % items.length;
        });
        
        items[nextIndex]?.focus();
    }
    
    focusPrevMenuItem() {
        const items = document.querySelectorAll('.menu-btn:not(:disabled)');
        const focused = document.activeElement;
        let prevIndex = items.length - 1;
        
        items.forEach((item, i) => {
            if (item === focused) prevIndex = (i - 1 + items.length) % items.length;
        });
        
        items[prevIndex]?.focus();
    }
    
    activateFocusedItem() {
        const focused = document.activeElement;
        if (focused && focused.classList.contains('menu-btn')) {
            focused.click();
        }
    }
    
    updateCarSelector() {
        const container = document.getElementById('car-selector');
        if (!container) return;
        
        container.innerHTML = '';
        
        this.carIds.forEach(id => {
            const car = this.game.cars.cars[id];
            const btn = document.createElement('button');
            btn.className = 'car-btn' + (id === this.game.cars.getCurrentCarId() ? ' active' : '');
            btn.innerHTML = `
                <span>${car.name}</span>
                <span class="car-specs">${car.specs.power}kW / ${car.specs.torque}Nm</span>
            `;
            btn.addEventListener('click', () => {
                this.game.changeCar(id);
            });
            container.appendChild(btn);
        });
    }
    
    updateTrackSelector() {
        const container = document.getElementById('track-selector');
        if (!container) return;
        
        container.innerHTML = '';
        
        this.trackIds.forEach(id => {
            const track = this.game.tracks.tracks[id];
            const btn = document.createElement('button');
            btn.className = 'track-btn' + (id === this.game.tracks.getCurrentTrackId() ? ' active' : '');
            btn.innerHTML = `
                <span>${track.name}</span>
                <span class="track-difficulty">${track.difficulty}</span>
            `;
            btn.addEventListener('click', () => {
                this.game.changeTrack(id);
            });
            container.appendChild(btn);
        });
    }
    
    hideMenu() {
        const menu = document.getElementById('menu-screen');
        if (menu) {
            menu.classList.add('hidden');
        }
        this.menuVisible = false;
        document.getElementById('game-container')?.focus();
    }
    
    showMenu() {
        const menu = document.getElementById('menu-screen');
        if (menu) {
            menu.classList.remove('hidden');
        }
        this.menuVisible = true;
    }
    
    toggleMenu() {
        if (this.menuVisible) {
            this.hideMenu();
        } else {
            this.showMenu();
        }
    }
    
    showCarSelection() {
        alert('Car selection - click car buttons at bottom');
    }
    
    showTrackSelection() {
        alert('Track selection - click track buttons at bottom');
    }
    
    showSettings() {
        this.showSettingsPanel();
    }
    
    showDriftMessage(message, points, type = 'normal') {
        const container = document.getElementById('drift-messages') || this.createDriftMessageContainer();
        
        const msg = document.createElement('div');
        msg.className = `drift-message ${type}`;
        msg.innerHTML = `
            <span class="drift-text">${message}</span>
            <span class="drift-points">+${points}</span>
        `;
        
        container.appendChild(msg);
        
        requestAnimationFrame(() => {
            msg.style.transform = 'translateX(0)';
            msg.style.opacity = '1';
        });
        
        setTimeout(() => {
            msg.style.transform = 'translateX(100px)';
            msg.style.opacity = '0';
            setTimeout(() => msg.remove(), 300);
        }, 2000);
    }
    
    createDriftMessageContainer() {
        const container = document.createElement('div');
        container.id = 'drift-messages';
        container.style.cssText = `
            position: fixed;
            top: 50%;
            right: 50px;
            transform: translateY(-50%);
            display: flex;
            flex-direction: column;
            gap: 10px;
            pointer-events: none;
            z-index: 100;
        `;
        document.body.appendChild(container);
        return container;
    }
    
    showLapTime(lapTime, isBest = false) {
        const container = document.getElementById('lap-times') || this.createLapTimeContainer();
        
        const timeStr = this.formatTime(lapTime);
        const entry = document.createElement('div');
        entry.className = `lap-entry ${isBest ? 'best' : ''}`;
        entry.innerHTML = `
            <span class="lap-number">Lap ${this.game.game.currentLap + 1}</span>
            <span class="lap-time">${timeStr}</span>
            ${isBest ? '<span class="best-badge">BEST!</span>' : ''}
        `;
        
        container.appendChild(entry);
        
        while (container.children.length > 5) {
            container.children[0].remove();
        }
    }
    
    createLapTimeContainer() {
        const container = document.createElement('div');
        container.id = 'lap-times';
        container.style.cssText = `
            position: fixed;
            top: 100px;
            right: 50px;
            background: rgba(10,10,15,0.9);
            border: 1px solid rgba(255,107,53,0.3);
            border-radius: 12px;
            padding: 16px;
            min-width: 200px;
            pointer-events: none;
            z-index: 100;
        `;
        document.body.appendChild(container);
        return container;
    }
    
    formatTime(ms) {
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        const millis = Math.floor((ms % 1000) / 10);
        return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(2, '0')}`;
    }
    
    updateComboDisplay(multiplier) {
        const comboEl = document.getElementById('combo-display') || this.createComboDisplay();
        
        if (multiplier > 1) {
            comboEl.style.opacity = '1';
            comboEl.innerHTML = `
                <span class="combo-label">COMBO</span>
                <span class="combo-mult">x${multiplier.toFixed(1)}</span>
            `;
            comboEl.classList.add('active');
        } else {
            comboEl.style.opacity = '0';
            comboEl.classList.remove('active');
        }
    }
    
    createComboDisplay() {
        const comboEl = document.createElement('div');
        comboEl.id = 'combo-display';
        comboEl.style.cssText = `
            position: fixed;
            bottom: 150px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(255,107,53,0.9);
            border-radius: 12px;
            padding: 12px 24px;
            font-weight: 700;
            font-size: 1.5rem;
            color: white;
            pointer-events: none;
            z-index: 100;
            transition: opacity 0.3s, transform 0.3s;
            opacity: 0;
        `;
        document.body.appendChild(comboEl);
        return comboEl;
    }
    
    showCarInfo(carId) {
        const car = this.game.cars.cars[carId];
        if (!car) return;
        
        let panel = document.getElementById('car-info-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'car-info-panel';
            panel.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(10,10,15,0.95);
                border: 1px solid rgba(255,107,53,0.5);
                border-radius: 16px;
                padding: 32px;
                min-width: 400px;
                max-width: 90vw;
                z-index: 2001;
                pointer-events: auto;
            `;
            document.body.appendChild(panel);
        }
        
        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: #ff6b35;">${car.name}</h2>
                <button id="close-car-info" style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            <div style="color: #ccc; margin-bottom: 24px;">${car.description}</div>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px;">
                <div><span style="color: #888;">Category</span><br><strong>${car.category}</strong></div>
                <div><span style="color: #888;">Drivetrain</span><br><strong>${car.drivetrain}</strong></div>
                <div><span style="color: #888;">Power</span><br><strong>${car.specs.power} kW (${Math.round(car.specs.power * 1.34)} hp)</strong></div>
                <div><span style="color: #888;">Torque</span><br><strong>${car.specs.torque} Nm</strong></div>
                <div><span style="color: #888;">Weight</span><br><strong>${car.specs.mass} kg</strong></div>
                <div><span style="color: #888;">Redline</span><br><strong>${car.specs.redline} RPM</strong></div>
                <div><span style="color: #888;">Turbo</span><br><strong>${car.specs.hasTurbo ? 'Yes (' + car.specs.maxBoost + ' bar)' : 'No'}</strong></div>
                <div><span style="color: #888;">Diff</span><br><strong>${car.specs.diffType.toUpperCase()}</strong></div>
            </div>
            <button id="select-car-btn" class="menu-btn primary" style="width: 100%;">
                Select This Car
            </button>
        `;
        
        document.getElementById('close-car-info')?.addEventListener('click', () => {
            panel.remove();
        });
        
        document.getElementById('select-car-btn')?.addEventListener('click', () => {
            this.game.changeCar(carId);
            panel.remove();
        });
    }
    
    showTrackInfo(trackId) {
        const track = this.game.tracks.tracks[trackId];
        if (!track) return;
        
        let panel = document.getElementById('track-info-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'track-info-panel';
            panel.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(10,10,15,0.95);
                border: 1px solid rgba(247,147,30,0.5);
                border-radius: 16px;
                padding: 32px;
                min-width: 400px;
                max-width: 90vw;
                z-index: 2001;
                pointer-events: auto;
            `;
            document.body.appendChild(panel);
        }
        
        const bestTime = track.bestTime ? this.formatTime(track.bestTime) : '—';
        
        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: #f7931e;">${track.name}</h2>
                <button id="close-track-info" style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            <div style="color: #ccc; margin-bottom: 24px;">${track.description}</div>
            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px;">
                <div><span style="color: #888;">Difficulty</span><br><strong>${track.difficulty}</strong></div>
                <div><span style="color: #888;">Best Time</span><br><strong>${bestTime}</strong></div>
                <div><span style="color: #888;">Layout</span><br><strong>${track.layout}</strong></div>
                <div><span style="color: #888;">Time of Day</span><br><strong>${track.timeOfDay}</strong></div>
            </div>
            <button id="select-track-btn" class="menu-btn" style="width: 100%; background: linear-gradient(135deg, rgba(247,147,30,0.3), rgba(255,107,53,0.3)); border-color: #f7931e;">
                Race Here
            </button>
        `;
        
        document.getElementById('close-track-info')?.addEventListener('click', () => {
            panel.remove();
        });
        
        document.getElementById('select-track-btn')?.addEventListener('click', () => {
            this.game.changeTrack(trackId);
            panel.remove();
        });
    }
    
    showSettingsPanel() {
        let panel = document.getElementById('settings-panel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'settings-panel';
            panel.style.cssText = `
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: rgba(10,10,15,0.95);
                border: 1px solid rgba(255,255,255,0.2);
                border-radius: 16px;
                padding: 32px;
                min-width: 400px;
                max-width: 90vw;
                z-index: 2001;
                pointer-events: auto;
            `;
            document.body.appendChild(panel);
        }
        
        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: #fff;">Settings</h2>
                <button id="close-settings" style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            <div style="display: flex; flex-direction: column; gap: 20px;">
                <div>
                    <label style="display: block; color: #ccc; margin-bottom: 8px;">Graphics Quality</label>
                    <select id="setting-graphics" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                        <option value="low">Low</option>
                        <option value="medium" selected>Medium</option>
                        <option value="high">High</option>
                        <option value="ultra">Ultra</option>
                    </select>
                </div>
                <div>
                    <label style="display: block; color: #ccc; margin-bottom: 8px;">Steering Sensitivity</label>
                    <input type="range" id="setting-steering" min="0.5" max="2" step="0.1" value="1" style="width: 100%;">
                </div>
                <div>
                    <label style="display: block; color: #ccc; margin-bottom: 8px;">Force Feedback (Gamepad)</label>
                    <input type="checkbox" id="setting-ffb" checked style="margin-right: 8px;"> Enabled
                </div>
                <div>
                    <label style="display: block; color: #ccc; margin-bottom: 8px;">Camera Shake</label>
                    <input type="checkbox" id="setting-camshake" checked style="margin-right: 8px;"> Enabled
                </div>
                <div>
                    <label style="display: block; color: #888; margin-bottom: 8px;">Show Drift Angle</label>
                    <input type="checkbox" id="setting-driftangle" checked style="margin-right: 8px;"> Enabled
                </div>
                <div>
                    <label style="display: block; color: #ccc; margin-bottom: 8px;">Units</label>
                    <select id="setting-units" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                        <option value="metric">Metric (km/h, kg, Nm)</option>
                        <option value="imperial">Imperial (mph, lbs, lb-ft)</option>
                    </select>
                </div>
            </div>
            <button id="save-settings" class="menu-btn primary" style="width: 100%; margin-top: 24px;">Save Settings</button>
        `;
        
        document.getElementById('close-settings')?.addEventListener('click', () => {
            panel.remove();
        });
        
        document.getElementById('save-settings')?.addEventListener('click', () => {
            this.saveSettings();
            panel.remove();
        });
    }
    
    saveSettings() {
        const settings = {
            graphics: document.getElementById('setting-graphics')?.value,
            steeringSensitivity: parseFloat(document.getElementById('setting-steering')?.value),
            forceFeedback: document.getElementById('setting-ffb')?.checked,
            cameraShake: document.getElementById('setting-camshake')?.checked,
            showDriftAngle: document.getElementById('setting-driftangle')?.checked,
            units: document.getElementById('setting-units')?.value
        };
        
        localStorage.setItem('driftGameSettings', JSON.stringify(settings));
        this.applySettings(settings);
    }
    
    loadSettings() {
        const saved = localStorage.getItem('driftGameSettings');
        if (saved) {
            const settings = JSON.parse(saved);
            this.applySettings(settings);
        }
    }
    
    applySettings(settings) {
        if (settings.graphics) {
            const quality = { low: 0.5, medium: 1, high: 1.5, ultra: 2 }[settings.graphics] || 1;
            this.game.game.renderer.setPixelRatio(Math.min(window.devicePixelRatio * quality, 2));
        }
        
        if (this.game.game.physics && this.game.game.physics.vehicle) {
            this.game.game.physics.vehicle.steerSpeed = 3 * (settings.steeringSensitivity || 1);
        }
    }
    
    showPauseMenu() {
        let panel = document.getElementById('pause-menu');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'pause-menu';
            panel.style.cssText = `
                position: fixed;
                top: 0; left: 0; right: 0; bottom: 0;
                background: rgba(0,0,0,0.8);
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                gap: 20px;
                z-index: 3000;
            `;
            document.body.appendChild(panel);
        }
        
        panel.innerHTML = `
            <h1 style="font-size: 3rem; color: #ff6b35;">PAUSED</h1>
            <button id="resume-btn" class="menu-btn primary" style="min-width: 200px;">Resume</button>
            <button id="restart-btn" class="menu-btn" style="min-width: 200px;">Restart Session</button>
            <button id="quit-btn" class="menu-btn" style="min-width: 200px;">Quit to Menu</button>
        `;
        
        document.getElementById('resume-btn')?.addEventListener('click', () => {
            panel.remove();
            this.game.game.sessionActive = true;
        });
        
        document.getElementById('restart-btn')?.addEventListener('click', () => {
            panel.remove();
            this.game.resetCar();
            this.game.tracks.reset();
        });
        
        document.getElementById('quit-btn')?.addEventListener('click', () => {
            panel.remove();
            this.game.game.endSession();
            this.showMenu();
        });
    }
}