// UI Manager - Handles all UI elements, menus, HUD updates

import { DriftScoreUI } from './DriftScoreUI.js';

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

        this.renderStartScreen();
        this.setupMenuNavigation();
        this.loadSettings();

        // Drift scoring panel (DOM-based, unique #drift-score-panel ids)
        this.driftScoreUI = new DriftScoreUI(this.game);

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

            // Telemetry HUD - tire temperatures, wear, brake temps, drift grade
            this.updateTelemetryHUD();

            // Drift score panel - read signed drift angle + speed, bank run scores
            if (this.driftScoreUI) {
                const vehicle = this.game.physics?.getVehicle();
                if (vehicle) {
                    const driftAngle = vehicle.getDriftAngle();
                    const speed = vehicle.getSpeedKmh();
                    this.driftScoreUI.update(driftAngle, speed);
                    this.driftScoreUI.updateAngleDisplay(driftAngle);
                }
            }

            requestAnimationFrame(update);
        };
        update();
    }

    updateTelemetryHUD() {
        const vehicle = this.game.physics?.getVehicle();
        if (!vehicle) return;

        // Tire temperatures
        const temps = vehicle.getTireTemperatures?.() || { fl: 80, fr: 80, rl: 80, rr: 80 };
        const wears = vehicle.getWheelData ? vehicle.getWheelData() : { fl: 0, fr: 0, rl: 0, rr: 0 };
        const brakeTemps = vehicle.getBrakeTemperatures?.() || [20, 20, 20, 20];

        // Create/update telemetry elements
        this.ensureTelemetryElements();

        const tempColor = (t) => {
            if (t < 70) return '#4da6ff';   // cold - blue
            if (t < 95) return '#00cc00';   // optimal - green
            if (t < 115) return '#ffcc00';  // hot - yellow
            return '#ff4444';               // overheating - red
        };

        // FL
        this.setTelemetryText('tire-fl-temp', Math.round(temps.fl) + '°C', tempColor(temps.fl));
        this.setTelemetryText('tire-fr-temp', Math.round(temps.fr) + '°C', tempColor(temps.fr));
        this.setTelemetryText('tire-rl-temp', Math.round(temps.rl) + '°C', tempColor(temps.rl));
        this.setTelemetryText('tire-rr-temp', Math.round(temps.rr) + '°C', tempColor(temps.rr));

        // Brake temperatures
        const brakeColor = (t) => t > 500 ? '#ff4444' : t > 350 ? '#ffcc00' : '#00cc00';
        this.setTelemetryText('brake-fl-temp', Math.round(brakeTemps[0]) + '°C', brakeColor(brakeTemps[0]));
        this.setTelemetryText('brake-fr-temp', Math.round(brakeTemps[1]) + '°C', brakeColor(brakeTemps[1]));
        this.setTelemetryText('brake-rl-temp', Math.round(brakeTemps[2]) + '°C', brakeColor(brakeTemps[2]));
        this.setTelemetryText('brake-rr-temp', Math.round(brakeTemps[3]) + '°C', brakeColor(brakeTemps[3]));

        // Drift quality grade
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const speed = vehicle.getSpeedKmh();
        const grade = this.calculateDriftGrade(driftAngle, speed);
        const gradeEl = document.getElementById('drift-grade');
        if (gradeEl) {
            gradeEl.textContent = grade.letter;
            gradeEl.style.color = grade.color;
        }

        // Gear shift lights
        this.updateShiftLights(vehicle);

        // Drift angle meter
        const driftMeter = document.getElementById('drift-angle-meter');
        if (driftMeter) {
            const angle = Math.abs(vehicle.getDriftAngle());
            const normalized = Math.min(angle / 90, 1);
            driftMeter.style.width = (normalized * 100) + '%';
            driftMeter.style.background = normalized > 0.7 ? '#ff4444' : normalized > 0.4 ? '#ffcc00' : '#00cc00';
        }
    }

    ensureTelemetryElements() {
        let container = document.getElementById('telemetry-hud');
        if (!container) {
            container = document.createElement('div');
            container.id = 'telemetry-hud';
            container.style.cssText = `
                position: fixed;
                bottom: 20px;
                left: 50px;
                background: rgba(10,10,15,0.85);
                border: 1px solid rgba(255,107,53,0.3);
                border-radius: 12px;
                padding: 16px;
                min-width: 320px;
                pointer-events: none;
                z-index: 100;
                font-family: 'Courier New', monospace;
                font-size: 0.85rem;
                color: #ccc;
            `;
            document.body.appendChild(container);
            container.innerHTML = `
                <div style="display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 12px;">
                    <div class="tele-wheel">
                        <div class="tele-label">FL TIRE</div>
                        <div class="tele-value" id="tire-fl-temp">80°C</div>
                        <div class="tele-value-small" id="brake-fl-temp">B: 20°C</div>
                    </div>
                    <div class="tele-wheel">
                        <div class="tele-label">FR TIRE</div>
                        <div class="tele-value" id="tire-fr-temp">80°C</div>
                        <div class="tele-value-small" id="brake-fr-temp">B: 20°C</div>
                    </div>
                    <div class="tele-wheel">
                        <div class="tele-label">RL TIRE</div>
                        <div class="tele-value" id="tire-rl-temp">80°C</div>
                        <div class="tele-value-small" id="brake-rl-temp">B: 20°C</div>
                    </div>
                    <div class="tele-wheel">
                        <div class="tele-label">RR TIRE</div>
                        <div class="tele-value" id="tire-rr-temp">80°C</div>
                        <div class="tele-value-small" id="brake-rr-temp">B: 20°C</div>
                    </div>
                </div>
                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 10px; padding-top: 10px; border-top: 1px solid rgba(255,107,53,0.2);">
                    <div>
                        <div class="tele-label">DRIFT GRADE</div>
                        <div class="tele-value" id="drift-grade" style="font-size: 1.2rem;">--</div>
                    </div>
                    <div>
                        <div class="tele-label">SHIFT LIGHTS</div>
                        <div id="shift-lights" style="display: flex; gap: 4px;">
                            <div class="shift-light" id="shift-light-1"></div>
                            <div class="shift-light" id="shift-light-2"></div>
                            <div class="shift-light" id="shift-light-3"></div>
                            <div class="shift-light" id="shift-light-4"></div>
                            <div class="shift-light" id="shift-light-5"></div>
                        </div>
                    </div>
                </div>
                <div style="margin-top: 8px;">
                    <div class="tele-label">DRIFT ANGLE</div>
                    <div style="background: rgba(0,0,0,0.3); height: 8px; border-radius: 4px; overflow: hidden;">
                        <div id="drift-angle-meter" style="height: 100%; width: 0%; background: #00cc00; transition: width 0.1s;"></div>
                    </div>
                </div>
            `;
            // Add telemetry CSS
            const style = document.createElement('style');
            style.textContent = `
                #telemetry-hud .tele-wheel { text-align: center; }
                #telemetry-hud .tele-label { font-size: 0.7rem; color: #666; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
                #telemetry-hud .tele-value { font-size: 1rem; font-weight: 700; }
                #telemetry-hud .tele-value-small { font-size: 0.7rem; color: #888; margin-top: 2px; }
                #telemetry-hud .shift-light { width: 14px; height: 14px; border-radius: 50%; background: #333; border: 1px solid #555; }
                #telemetry-hud .shift-light.active { background: #ff4444; box-shadow: 0 0 8px #ff4444; }
                #telemetry-hud #drift-grade { font-size: 1.5rem; font-weight: 800; text-transform: uppercase; }
            `;
            document.head.appendChild(style);
        }
    }

    setTelemetryText(id, text, color) {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = text;
            el.style.color = color || '#ccc';
        }
    }

    calculateDriftGrade(angle, speed) {
        // Grade based on angle and speed
        const score = angle * speed * 0.02;
        if (score >= 80) return { letter: 'S', color: '#ff00ff' };
        if (score >= 60) return { letter: 'A', color: '#00ccff' };
        if (score >= 40) return { letter: 'B', color: '#00cc00' };
        if (score >= 25) return { letter: 'C', color: '#ffcc00' };
        if (score >= 15) return { letter: 'D', color: '#ff9900' };
        return { letter: 'E', color: '#666666' };
    }

    updateShiftLights(vehicle) {
        const rpm = vehicle.getRPM();
        const redline = vehicle.redline || 7000;
        const normalized = rpm / redline;

        for (let i = 1; i <= 5; i++) {
            const light = document.getElementById(`shift-light-${i}`);
            if (light) {
                const threshold = i * 0.2;
                if (normalized >= threshold) {
                    light.classList.add('active');
                } else {
                    light.classList.remove('active');
                }
            }
        }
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
            const car = this.game.cars.getCar(id);
            const btn = document.createElement('button');
            btn.className = 'car-btn menu-btn' + (id === this.game.cars.getCurrentCarId() ? ' active' : '');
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
    
    renderStartScreen() {
        // Show car grid inside the welcome menu
        const carContainer = document.getElementById('menu-car-selector');
        if (carContainer) {
            carContainer.innerHTML = '';

            this.carIds.forEach(id => {
                const car = this.game.cars.getCar(id);
                const active = id === this.game.cars.getCurrentCarId();
                const btn = document.createElement('button');
                btn.className = 'menu-btn car-btn' + (active ? ' active' : '');
                btn.innerHTML = `
                    <span style="font-weight: 700;">${car.name}</span>
                    <span style="font-size: 0.7rem; opacity: 0.9;">${car.category}</span>
                `;
                btn.addEventListener('click', () => {
                    this.game.changeCar(id);
                    this.renderStartScreen();
                });
                carContainer.appendChild(btn);
            });

            const hint = document.getElementById('menu-car-hint');
            if (hint) {
                const car = this.game.cars.getCar(this.game.cars.getCurrentCarId());
                hint.textContent = car ? `${car.name} · ${car.specs.power} kW / ${car.specs.torque} Nm` : '';
            }
        }

        // Show track grid inside the welcome menu
        const trackContainer = document.getElementById('menu-track-selector');
        if (trackContainer) {
            trackContainer.innerHTML = '';

            this.trackIds.forEach(id => {
                const track = this.game.tracks.tracks[id];
                const active = id === this.game.tracks.getCurrentTrackId();
                const btn = document.createElement('button');
                btn.className = 'menu-btn track-btn' + (active ? ' active' : '');
                btn.innerHTML = `
                    <span style="font-weight: 700;">${track.name}</span>
                    <span style="font-size: 0.7rem; opacity: 0.9;">${track.difficulty}</span>
                `;
                btn.addEventListener('click', () => {
                    this.game.changeTrack(id);
                    this.renderStartScreen();
                });
                trackContainer.appendChild(btn);
            });

            const hint = document.getElementById('menu-track-hint');
            if (hint) {
                const track = this.game.tracks.tracks[this.game.tracks.getCurrentTrackId()];
                hint.textContent = track ? `${track.layout} · ${track.timeOfDay}` : '';
            }
        }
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
        this.renderStartScreen();
    }
    
    toggleMenu() {
        if (this.menuVisible) {
            this.hideMenu();
        } else {
            this.showMenu();
        }
    }
    
    showCarSelection() {
        this.renderStartScreen();
    }
    
    showTrackSelection() {
        this.renderStartScreen();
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
        const car = this.game.cars.getCar(carId);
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
            this.game.renderer.setPixelRatio(Math.min(window.devicePixelRatio * quality, 2));
        }

        if (this.game.physics?.vehicle) {
            this.game.physics.vehicle.steerSpeed = 3 * (settings.steeringSensitivity || 1);
        }
    }

    // Mini-map
    ensureMiniMap() {
        let minimap = document.getElementById('minimap');
        if (!minimap) {
            minimap = document.createElement('div');
            minimap.id = 'minimap';
            minimap.style.cssText = `
                position: fixed;
                bottom: 20px;
                right: 20px;
                width: 180px;
                height: 180px;
                background: rgba(10,10,15,0.85);
                border: 2px solid rgba(255,107,53,0.4);
                border-radius: 50%;
                pointer-events: none;
                z-index: 100;
                overflow: hidden;
            `;
            document.body.appendChild(minimap);

            const canvas = document.createElement('canvas');
            canvas.width = 180;
            canvas.height = 180;
            canvas.style.width = '180px';
            canvas.style.height = '180px';
            minimap.appendChild(canvas);
            this.minimapCanvas = canvas;
            this.minimapCtx = canvas.getContext('2d');

            // Player dot
            const playerDot = document.createElement('div');
            playerDot.style.cssText = `
                position: absolute;
                top: 50%; left: 50%;
                width: 6px; height: 6px;
                background: #00ccff;
                border-radius: 50%;
                transform: translate(-50%, -50%);
                pointer-events: none;
                z-index: 101;
                box-shadow: 0 0 8px #00ccff;
            `;
            minimap.appendChild(playerDot);
            this.minimapPlayerDot = playerDot;
        }
    }

    updateMiniMap(vehicle, track) {
        if (!this.minimapCtx) this.ensureMiniMap();
        if (!vehicle || !track) return;

        const ctx = this.minimapCtx;
        const cx = 90, cy = 90;
        const scale = 0.04; // world units to pixels

        ctx.clearRect(0, 0, 180, 180);

        // Draw track bounds (approximate from cones)
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 60, 0, Math.PI * 2);
        ctx.stroke();

        // Draw cones from track
        if (track.cones) {
            ctx.fillStyle = 'rgba(255,107,53,0.4)';
            track.cones.forEach(cone => {
                const dx = (cone.position.x - vehicle.position.x) * scale;
                const dy = (cone.position.z - vehicle.position.z) * scale;
                ctx.beginPath();
                ctx.arc(cx + dx, cy + dy, 2, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        // Draw player position indicator (centered, rotated)
        ctx.save();
        ctx.translate(cx, cy);
        const yaw = vehicle.euler ? vehicle.euler.y : 0;
        ctx.rotate(yaw);
        ctx.fillStyle = '#00ccff';
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(4, 6);
        ctx.lineTo(0, 2);
        ctx.lineTo(-4, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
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