// UI Manager - Handles all UI elements, menus, HUD updates

import * as THREE from 'three';
import { DriftScoreUI } from './DriftScoreUI.js';

export class UIManager {
    constructor(game) {
        this.game = game;
        this.menuVisible = true;
        this.currentCarIndex = 0;
        this.carIds = [];
        this.trackIds = [];
        this.cameraSnapshot = null;
        this.previewCanvas = null;
        this.previewAnimationFrame = null;
    }

    async init() {
        this.carIds = Object.keys(this.game.cars.getAllCars());
        this.trackIds = Object.keys(this.game.tracks.tracks);

        // Show the full menu flow: hides telemetry HUD, saves camera,
        // renders start screen and creates the 3D car preview canvas.
        this.showMenu();
        this.setupMenuNavigation();
        this.loadSettings();

        // Drift scoring state (integrated cleanly into top-center #hud-drift-master)
        this.driftScoreUI = new DriftScoreUI(this.game);
        if (this.driftScoreUI.root) {
            this.driftScoreUI.root.style.display = 'none';
        }

        this.startIndicatorUpdates();
    }

    startIndicatorUpdates() {
        const update = () => {
            // Only update HUD elements when menu is visible to avoid
            // unnecessary DOM queries and RAF loops in background
            if (this.menuVisible) {
                const weatherEl = document.getElementById('weather-value');
                const careerEl = document.getElementById('career-value');
                if (weatherEl && this.game.weather) {
                    const wetness = this.game.weather.getWetness();
                    let weatherText = 'Dry';
                    if (wetness > 0.7) {
                        weatherText = 'Storm';
                    } else if (wetness > 0.4) {
                        weatherText = 'Rain';
                    } else if (wetness > 0.1) {
                        weatherText = 'Damp';
                    }
                    weatherEl.textContent = weatherText;
                }
                if (careerEl && this.game.career) {
                    const data = this.game.career.getData();
                    careerEl.textContent = `Lv.${Math.floor(data.level || 1)} · $${Math.floor(data.money || 0).toLocaleString()}`;
                }
                const fpsEl = document.getElementById('fps-value');
                if (fpsEl && this.game.performance) {
                    fpsEl.textContent = this.game.performance.getFPS();
                }

                // Telemetry HUD - tire temperatures, wear, brake temps, drift grade
                const vehicle = this.game.physics?.getVehicle();
                if (vehicle) {
                    this.updateTelemetryHUD(vehicle);
                }

                // Drift score panel - read signed drift angle + speed, bank run scores
                if (this.driftScoreUI) {
                    const vehicle = this.game.physics?.getVehicle();
                    if (vehicle) {
                        const driftAngle = vehicle.getDriftAngle();
                        const speed = vehicle.getSpeedKmh();
                        this.driftScoreUI.update(driftAngle, speed, vehicle);
                        this.driftScoreUI.updateAngleDisplay(driftAngle);
                    }
                }
            }

            requestAnimationFrame(update);
        };
        update();
    }

    updateTelemetryHUD(vehicle) {
        if (!vehicle) {
            return;
        }
        // Get tire data from TireModelV2 or legacy
        const tires = vehicle.wheels || {};
        const tireKeys = ['fl', 'fr', 'rl', 'rr'];

        // Create/update telemetry elements
        this.ensureTelemetryElements();

        // Update tire data from TireModelV2
        tireKeys.forEach(key => {
            const wheel = tires[key];
            if (wheel) {
                // Temperature
                const temp = wheel.temperature || 80;
                this.setTelemetryClass(`tire-${key}-temp`, temp);

                // Wear
                const wear = wheel.wear || 0;
                const wearEl = document.getElementById(`tire-${key}-wear`);
                if (wearEl) {
                    const wearPct = Math.round(wear * 100);
                    wearEl.textContent = wearPct + '%';
                    wearEl.style.color =
                        wearPct > 80 ? '#ff4444' : wearPct > 50 ? '#ffcc00' : '#44ff44';
                }

                // Pressure
                const pressureEl = document.getElementById(`tire-${key}-pressure`);
                if (pressureEl && wheel.pressure) {
                    pressureEl.textContent = wheel.pressure.toFixed(1) + ' bar';
                }

                // Contact patch
                const patchEl = document.getElementById(`tire-${key}-patch`);
                if (patchEl && wheel.contactPatchLength && wheel.contactPatchWidth) {
                    patchEl.textContent = `${(wheel.contactPatchLength * 100).toFixed(0)}×${(wheel.contactPatchWidth * 100).toFixed(0)}cm`;
                }

                // Sidewall bulge
                const bulgeEl = document.getElementById(`tire-${key}-bulge`);
                if (bulgeEl && wheel.sidewallBulge !== undefined) {
                    bulgeEl.textContent = (wheel.sidewallBulge * 100).toFixed(1) + 'mm';
                }

                // Grip multiplier
                const gripEl = document.getElementById(`tire-${key}-grip`);
                if (gripEl && wheel.gripMult !== undefined) {
                    const gripPct = Math.round(wheel.gripMult * 100);
                    gripEl.textContent = gripPct + '%';
                    gripEl.style.color =
                        gripPct > 90 ? '#44ff44' : gripPct > 70 ? '#ffcc00' : '#ff4444';
                }

                // Detail-grid grip readout (mirrors the mini-grid live value)
                const gripDetailEl = document.getElementById(`tire-${key}-grip-d`);
                if (gripDetailEl && wheel.gripMult !== undefined) {
                    const gripPct = Math.round(wheel.gripMult * 100);
                    gripDetailEl.textContent = gripPct + '%';
                    gripDetailEl.style.color =
                        gripPct > 90 ? '#44ff44' : gripPct > 70 ? '#ffcc00' : '#ff4444';
                }

                // Damage indicators
                const damageEl = document.getElementById(`tire-${key}-damage`);
                if (damageEl) {
                    const damages = [];
                    if (wheel.hasFlatSpot) {
                        damages.push('FLAT');
                    }
                    if (wheel.grainingLevel > 0.3) {
                        damages.push('GRAIN');
                    }
                    if (wheel.blisteringLevel > 0.3) {
                        damages.push('BLIST');
                    }
                    damageEl.textContent = damages.join(', ') || 'OK';
                    damageEl.style.color = damages.length > 0 ? '#ff4444' : '#44ff44';
                }
            }
        });

        // Brake temperatures
        const brakeTemps = vehicle.getBrakeTemperatures?.() || [20, 20, 20, 20];
        this.setBrakeClass('brake-fl-temp', brakeTemps[0]);
        this.setBrakeClass('brake-fr-temp', brakeTemps[1]);
        this.setBrakeClass('brake-rl-temp', brakeTemps[2]);
        this.setBrakeClass('brake-rr-temp', brakeTemps[3]);

        // Hydroplaning indicators (from wet weather physics)
        if (window.wetWeatherPhysics || this.game?.wetWeatherPhysics) {
            const wetPhysics = window.wetWeatherPhysics || this.game.wetWeatherPhysics;
            const hydroState = wetPhysics.getHydroplaningState?.('player') || {};
            const tireKeys = ['fl', 'fr', 'rl', 'rr'];
            tireKeys.forEach(key => {
                const hydroEl = document.getElementById(`tire-${key}-hydro`);
                if (hydroEl) {
                    const isHydroplaning = hydroState[key];
                    hydroEl.textContent = isHydroplaning ? 'HYDROPLANING!' : 'OK';
                    hydroEl.style.color = isHydroplaning ? '#ff0044' : '#44ff44';
                    hydroEl.style.fontWeight = isHydroplaning ? 'bold' : 'normal';
                    hydroEl.style.fontSize = isHydroplaning ? '11px' : '10px';
                }
            });

            // Water depth display
            const waterDepths = wetPhysics.getWaterDepthData?.(vehicle) || {};
            tireKeys.forEach(key => {
                const depthEl = document.getElementById(`tire-${key}-water`);
                if (depthEl) {
                    const depthMm = (waterDepths[key] || 0) * 1000;
                    depthEl.textContent = depthMm.toFixed(1) + 'mm';
                    depthEl.style.color =
                        depthMm > 3 ? '#ff0044' : depthMm > 1 ? '#ffcc00' : '#44ff44';
                }
            });
        }

        // Drift quality grade
        const driftAngle = Math.abs(vehicle.getDriftAngle());
        const speed = vehicle.getSpeedKmh();
        const grade = this.calculateDriftGrade(driftAngle, speed);
        const gradeEl = document.getElementById('drift-grade');
        if (gradeEl) {
            gradeEl.textContent = grade;
            gradeEl.dataset.grade = grade;
        }

        // Gear shift lights
        this.updateShiftLights(vehicle);

        // Drift angle meter
        const driftMeter = document.getElementById('drift-angle-meter');
        if (driftMeter) {
            const angle = Math.abs(vehicle.getDriftAngle());
            const normalized = Math.min(angle / 90, 1);
            driftMeter.style.width = normalized * 100 + '%';
            if (normalized > 0.7) {
                driftMeter.dataset.zone = 'danger';
            } else if (normalized > 0.4) {
                driftMeter.dataset.zone = 'warn';
            } else {
                driftMeter.dataset.zone = 'ok';
            }
        }

        // Update drift zone bar
        this.updateDriftZoneBar(vehicle);
    }

    updateDriftZoneBar(vehicle) {
        if (!vehicle) {
            return;
        }

        const signedAngle = vehicle.getDriftAngle();
        const driftAngle = Math.abs(signedAngle);
        const speed = vehicle.getSpeedKmh();
        const isDrifting = driftAngle > 11 && speed > 18;

        // Bidirectional slip meter (-60° .. 0° .. +60°)
        const barLeft = document.getElementById('drift-angle-bar-left');
        const barRight = document.getElementById('drift-angle-bar-right');
        const normPct = Math.min(driftAngle / 58, 1) * 100;
        if (barLeft && barRight) {
            if (signedAngle > 0.5) {
                barLeft.style.width = normPct.toFixed(1) + '%';
                barRight.style.width = '0%';
            } else if (signedAngle < -0.5) {
                barRight.style.width = normPct.toFixed(1) + '%';
                barLeft.style.width = '0%';
            } else {
                barLeft.style.width = '0%';
                barRight.style.width = '0%';
            }
        }

        // Grade badge & live drift run points
        const gradeBadge = document.getElementById('drift-grade-badge');
        if (gradeBadge) {
            if (isDrifting) {
                const currentDriftAngle = Math.abs(vehicle?.getDriftAngle?.() || 0);
                const currentSpeed = vehicle?.getSpeedKmh?.() || 0;
                // Use same grading formula as calculateDriftGrade for consistency
                const score = currentDriftAngle * currentSpeed * 0.02;
                let grade;
                if (score >= 80) {
                    grade = 'SSS';
                } else if (score >= 60) {
                    grade = 'SS';
                } else if (score >= 40) {
                    grade = 'S';
                } else if (score >= 25) {
                    grade = 'A';
                } else if (score >= 15) {
                    grade = 'B';
                } else {
                    grade = 'C';
                }
                gradeBadge.textContent = `${grade} DRIFT`;
                gradeBadge.classList.add('drifting');
            } else {
                gradeBadge.textContent = 'READY';
                gradeBadge.classList.remove('drifting');
            }
        }

        // Sync unified live Drift Run & Best Run scores
        const runEl = document.getElementById('drift-run-score');
        const bestEl = document.getElementById('drift-best-run');
        const liveRun =
            this.game?.currentDriftRunScore !== undefined
                ? this.game.currentDriftRunScore
                : this.driftScoreUI?.runScore || 0;
        const liveBest =
            this.game?.bestDriftRunScore !== undefined
                ? this.game.bestDriftRunScore
                : this.driftScoreUI?.bestRun || 0;
        if (runEl) {
            runEl.textContent = Math.floor(liveRun).toLocaleString();
        }
        if (bestEl) {
            bestEl.textContent = Math.floor(liveBest).toLocaleString();
        }

        // Combo decay bar
        const decayFill = document.getElementById('combo-decay-fill');
        if (decayFill && this.game) {
            const timerPct = Math.max(0, Math.min(1, (this.game.driftComboTimer || 0) / 2.2)) * 100;
            decayFill.style.width = timerPct.toFixed(1) + '%';
        }

        // SVG Radial Tachometer + Shift LEDs + Pedal Bars + E-Brake Indicator
        const rpm = vehicle.getRPM ? vehicle.getRPM() : 800;
        const redline = vehicle.redline || 7200;
        const rpmRatio = Math.max(0, Math.min(1, rpm / redline));

        const tachoArc = document.getElementById('tacho-arc-fill');
        if (tachoArc) {
            const arcLen = (rpmRatio * 335.1).toFixed(1);
            tachoArc.setAttribute('stroke-dasharray', `${arcLen} 502.65`);
        }

        for (let i = 1; i <= 5; i++) {
            const led = document.getElementById(`sled-${i}`);
            if (!led) {
                continue;
            }
            led.className = 's-led';
            const thresh = 0.5 + i * 0.09;
            if (rpmRatio >= thresh) {
                led.classList.add(i <= 2 ? 'on-green' : i <= 4 ? 'on-amber' : 'on-red');
            }
        }

        const thrFill = document.getElementById('pedal-thr-fill');
        const brkFill = document.getElementById('pedal-brk-fill');
        const hbkFill = document.getElementById('pedal-hbk-fill');
        if (thrFill) {
            thrFill.style.height = Math.round((vehicle.throttle || 0) * 100) + '%';
        }
        if (brkFill) {
            brkFill.style.height = Math.round((vehicle.brake || 0) * 100) + '%';
        }
        if (hbkFill) {
            hbkFill.style.height = (vehicle.handbrake ? 100 : 0) + '%';
        }

        const hbFlash = document.getElementById('handbrake-flash');
        if (hbFlash) {
            hbFlash.style.display = vehicle.handbrake ? 'block' : 'none';
        }

        const boostEl = document.getElementById('boost-value');
        if (boostEl) {
            const psi = Math.max(0, Math.round((vehicle.boostPressure || 0) * 14.5));
            boostEl.textContent = String(psi);
        }

        // Legacy hooks
        const fill = document.getElementById('drift-zone-fill');
        if (fill) {
            fill.style.width = Math.min(driftAngle / 60, 1) * 100 + '%';
        }
        const statusEl = document.getElementById('drift-zone-status');
        if (statusEl) {
            statusEl.textContent = isDrifting ? 'DRIFT RUN' : 'CURRENT DRIFT';
            statusEl.style.color = isDrifting ? 'var(--accent-orange)' : '';
        }
    }

    ensureTelemetryElements() {
        // Integrated directly into index.html Motorsport HUD — never inject overlapping floating #telemetry-hud
    }

    // Helper for tire temperature CSS class toggling based on temperature
    setTelemetryClass(id, temp) {
        const el = document.getElementById(id);
        if (!el) {
            return;
        }

        // Remove all temperature classes first
        el.classList.remove('tire-cold', 'tire-optimal', 'tire-hot', 'tire-overheat');

        // Add appropriate class based on temperature
        if (temp < 70) {
            el.classList.add('tire-cold');
        } else if (temp < 95) {
            el.classList.add('tire-optimal');
        } else if (temp < 115) {
            el.classList.add('tire-hot');
        } else {
            el.classList.add('tire-overheat');
        }

        el.textContent = Math.round(temp) + '°';
    }

    // Helper for brake temperature CSS class toggling based on temperature
    setBrakeClass(id, temp) {
        const el = document.getElementById(id);
        if (!el) {
            return;
        }

        // Remove all temperature classes first
        el.classList.remove('brake-cold', 'brake-optimal', 'brake-hot', 'brake-overheat');

        // Add appropriate class based on temperature
        if (temp < 150) {
            el.classList.add('brake-cold');
        } else if (temp < 350) {
            el.classList.add('brake-optimal');
        } else if (temp < 500) {
            el.classList.add('brake-hot');
        } else {
            el.classList.add('brake-overheat');
        }

        el.textContent = Math.round(temp) + '°';
    }

    calculateDriftGrade(angle, speed) {
        // Grade based on angle and speed - returns only the letter, CSS handles color via data-grade attribute
        const score = angle * speed * 0.02;
        if (score >= 80) {
            return 'S';
        }
        if (score >= 60) {
            return 'A';
        }
        if (score >= 40) {
            return 'B';
        }
        if (score >= 25) {
            return 'C';
        }
        if (score >= 15) {
            return 'D';
        }
        return 'E';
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
        document.addEventListener('keydown', e => {
            if (!this.menuVisible) {
                return;
            }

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
            if (item === focused) {
                nextIndex = (i + 1) % items.length;
            }
        });

        items[nextIndex]?.focus();
    }

    focusPrevMenuItem() {
        const items = document.querySelectorAll('.menu-btn:not(:disabled)');
        const focused = document.activeElement;
        let prevIndex = items.length - 1;

        items.forEach((item, i) => {
            if (item === focused) {
                prevIndex = (i - 1 + items.length) % items.length;
            }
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
        if (!container) {
            return;
        }

        container.innerHTML = '';

        this.carIds.forEach(id => {
            const car = this.game.cars.getCar(id);
            const btn = document.createElement('button');
            btn.className =
                'car-btn menu-btn' + (id === this.game.cars.getCurrentCarId() ? ' active' : '');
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
        const currentCarId = this.game.cars.getCurrentCarId();
        const currentTrackId = this.game.tracks.getCurrentTrackId();
        const activeCar = this.game.cars.getCar(currentCarId);
        const activeTrack = this.game.tracks.tracks[currentTrackId];

        // Update active header label & center showroom spec card
        const topComboLabel = document.getElementById('active-car-track-label');
        if (topComboLabel && activeCar && activeTrack) {
            topComboLabel.textContent = `${activeCar.name} · ${activeTrack.name}`;
        }
        const summaryEl = document.getElementById('active-showroom-summary');
        if (summaryEl && activeCar && activeTrack) {
            summaryEl.textContent = `${activeCar.name} (${Math.round(activeCar.specs.power * 1.34)} HP ${activeCar.drivetrain}) @ ${activeTrack.name}`;
        }
        const specCard = document.getElementById('showroom-spec-card');
        if (specCard && activeCar) {
            const hp = Math.round(activeCar.specs.power * 1.341);
            specCard.innerHTML = `
                <div style="display:flex;justify-content:space-between;align-items:center;">
                    <div>
                        <div style="font-weight:800;font-size:1.08rem;color:#fff;">${activeCar.name}</div>
                        <div style="font-size:0.76rem;color:#94a3b8;">${activeCar.description}</div>
                    </div>
                    <span class="spec-tag ${activeCar.drivetrain.toLowerCase()}" style="font-size:0.76rem;padding:4px 10px;">${activeCar.drivetrain}</span>
                </div>
                <div class="spec-bars-grid">
                    <div class="spec-bar-item"><span>POWER</span><strong>${hp} HP</strong></div>
                    <div class="spec-bar-item"><span>TORQUE</span><strong>${activeCar.specs.torque} Nm</strong></div>
                    <div class="spec-bar-item"><span>WEIGHT</span><strong>${activeCar.specs.mass} kg</strong></div>
                    <div class="spec-bar-item"><span>REDLINE</span><strong>${activeCar.specs.redline} RPM</strong></div>
                </div>
            `;
        }

        // Populate 17 Cars Drawer
        const carContainer = document.getElementById('menu-car-selector');
        if (carContainer) {
            carContainer.innerHTML = '';
            this.carIds.forEach(id => {
                const car = this.game.cars.getCar(id);
                const active = id === currentCarId;
                const hp = Math.round(car.specs.power * 1.341);
                const card = document.createElement('div');
                card.className = 'car-card' + (active ? ' active' : '');
                card.innerHTML = `
                    <div class="car-card-thumb">${this.generateCarThumbnail(car)}</div>
                    <div class="card-info">
                        <span class="car-card-name">${car.name}</span>
                        <span class="car-card-meta">${car.category}</span>
                        <div class="spec-pills">
                            <span class="spec-tag ${car.drivetrain.toLowerCase()}">${car.drivetrain}</span>
                            <span class="spec-tag">${hp} HP</span>
                            <span class="spec-tag">${car.specs.mass} kg</span>
                        </div>
                    </div>
                `;
                card.addEventListener('click', () => {
                    this.game.changeCar(id);
                    this.renderStartScreen();
                });
                carContainer.appendChild(card);
            });

            const hint = document.getElementById('menu-car-hint');
            if (hint && activeCar) {
                hint.textContent = `${activeCar.name} · ${Math.round(activeCar.specs.power * 1.341)} HP / ${activeCar.specs.torque} Nm`;
            }
        }

        // Populate 13 Tracks Drawer
        const trackContainer = document.getElementById('menu-track-selector');
        if (trackContainer) {
            trackContainer.innerHTML = '';
            this.trackIds.forEach(id => {
                const track = this.game.tracks.tracks[id];
                const active = id === currentTrackId;
                const card = document.createElement('div');
                card.className = 'track-card' + (active ? ' active' : '');
                card.innerHTML = `
                    <div class="track-card-thumb">${this.generateTrackThumbnail(track)}</div>
                    <div class="card-info">
                        <span class="track-card-name">${track.name}</span>
                        <span class="track-card-desc">${track.description}</span>
                        <div class="spec-pills">
                            <span class="spec-tag">${track.difficulty}</span>
                            <span class="spec-tag">${track.timeOfDay.toUpperCase()}</span>
                        </div>
                    </div>
                `;
                card.addEventListener('click', () => {
                    this.game.changeTrack(id);
                    this.renderStartScreen();
                });
                trackContainer.appendChild(card);
            });

            const hint = document.getElementById('menu-track-hint');
            if (hint && activeTrack) {
                hint.textContent = `${activeTrack.name} · ${activeTrack.timeOfDay.toUpperCase()}`;
            }
        }
    }

    // Live 3D Showroom Orbit uses the main WebGL scene directly (zero extra WebGL context or disposed car meshes!)
    createPreviewCanvas() {
        if (this.game?.game) {
            this.game.game.showroomOrbitActive = true;
        }
    }

    destroyPreviewCanvas() {
        if (this.previewAnimationFrame !== null) {
            cancelAnimationFrame(this.previewAnimationFrame);
            this.previewAnimationFrame = null;
        }
        if (this.game?.game) {
            this.game.game.showroomOrbitActive = false;
        }
    }

    renderPreviewCar() {
        this.renderStartScreen();
    }

    positionCameraForCar(carMesh) {
        if (!this.previewCamera || !carMesh) {
            return;
        }

        // Get car bounding box
        const box = new THREE.Box3().setFromObject(carMesh);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());

        // Calculate camera distance based on car size
        const maxDim = Math.max(size.x, size.y, size.z);
        const distance = maxDim * 2.5;

        // Position camera around the car
        this.previewCamera.position.set(
            center.x + distance,
            center.y + size.y * 0.8,
            center.z + distance
        );

        // Make camera look at car center
        this.previewCamera.lookAt(center);

        // Add subtle rotation animation
        this.previewAngle = 0;
    }

    animatePreview() {
        if (
            !this.previewCanvas ||
            !this.previewRenderer ||
            !this.previewScene ||
            !this.previewCamera
        ) {
            return;
        }

        // Update preview camera with subtle rotation
        if (this.previewAngle !== undefined) {
            this.previewAngle += 0.01;
            const carMesh = this.previewScene.children.find(child => child.userData.isPreviewCar);
            if (carMesh) {
                const box = new THREE.Box3().setFromObject(carMesh);
                const center = box.getCenter(new THREE.Vector3());
                const size = box.getSize(new THREE.Vector3());
                const maxDim = Math.max(size.x, size.y, size.z);
                const distance = maxDim * 2.5;

                this.previewCamera.position.x = center.x + Math.cos(this.previewAngle) * distance;
                this.previewCamera.position.z = center.z + Math.sin(this.previewAngle) * distance;
                this.previewCamera.lookAt(center);
            }
        }

        // Render preview
        this.previewRenderer.render(this.previewScene, this.previewCamera);

        // Continue animation - store frame ID for later cancellation
        this.previewAnimationFrame = requestAnimationFrame(() => this.animatePreview());
    }

    // --- Thumbnail SVG generation ---
    colorHex(value) {
        if (typeof value === 'string') {
            return value;
        }
        return '#' + (value & 0xffffff).toString(16).padStart(6, '0');
    }

    shade(hex, amt) {
        const n = parseInt(hex.slice(1), 16);
        const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
        const r = clamp(((n >> 16) & 0xff) * (1 + amt));
        const g = clamp(((n >> 8) & 0xff) * (1 + amt));
        const b = clamp((n & 0xff) * (1 + amt));
        return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
    }

    generateCarThumbnail(car) {
        const body = this.colorHex(car.color);
        const cabin = this.shade(this.colorHex(car.secondaryColor), -0.25);
        const wheel = this.colorHex(car.wheelColor);
        const brake = this.colorHex(car.brakeColor);
        const glass = this.shade(body, 0.45);
        const gid = `carbg-${car.id}`;
        return `
        <svg viewBox="0 0 160 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${car.name} thumbnail">
            <defs>
                <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="${this.shade(body, 0.55)}" stop-opacity="0.35"/>
                    <stop offset="1" stop-color="#ffffff" stop-opacity="0.5"/>
                </linearGradient>
            </defs>
            <rect x="0" y="0" width="160" height="64" rx="3" fill="url(#${gid})"/>
            <ellipse cx="80" cy="52" rx="62" ry="4" fill="rgba(8,44,81,0.18)"/>
            <!-- lower body -->
            <rect x="16" y="32" width="110" height="13" rx="6" fill="${body}"/>
            <!-- cabin / glasshouse -->
            <path d="M48 32 Q56 18 78 18 L96 18 Q106 18 110 32 Z" fill="${cabin}"/>
            <path d="M52 31 Q59 21 78 21 L94 21 Q102 21 105 31 Z" fill="${glass}" opacity="0.75"/>
            <!-- body accent stripe -->
            <rect x="16" y="40" width="110" height="3" fill="${this.shade(body, -0.35)}"/>
            <!-- lights -->
            <rect x="118" y="34" width="5" height="5" rx="1.5" fill="#ffdf8a"/>
            <rect x="14" y="34" width="4" height="5" rx="1.5" fill="${brake}" opacity="0.9"/>
            <!-- wheels -->
            <g>
                <circle cx="46" cy="45" r="9" fill="#151515"/>
                <circle cx="46" cy="45" r="5" fill="${wheel}"/>
                <circle cx="46" cy="45" r="1.6" fill="#0c0c0c"/>
                <circle cx="100" cy="45" r="9" fill="#151515"/>
                <circle cx="100" cy="45" r="5" fill="${wheel}"/>
                <circle cx="100" cy="45" r="1.6" fill="#0c0c0c"/>
            </g>
            <!-- brake calipers -->
            <rect x="52" y="39" width="4" height="4" rx="1" fill="${brake}"/>
            <rect x="94" y="39" width="4" height="4" rx="1" fill="${brake}"/>
        </svg>`;
    }

    generateTrackThumbnail(track) {
        const sky = this.colorHex(track.skyColor ?? 0x446688);
        const fog = this.colorHex(track.fogColor ?? track.skyColor ?? 0x446688);
        const tod = (track.timeOfDay || 'day').toLowerCase();
        const gid = `trkbg-${track.id}`;
        let celestial = '';
        if (tod === 'night') {
            celestial = `<circle cx="128" cy="12" r="7" fill="#f4f6ff" opacity="0.9"/>
                         <circle cx="40" cy="10" r="1.2" fill="#ffffff" opacity="0.7"/>
                         <circle cx="70" cy="6" r="1" fill="#ffffff" opacity="0.6"/>`;
        } else if (tod === 'dawn' || tod === 'sunset') {
            celestial = `<circle cx="30" cy="16" r="9" fill="#ffd27a" opacity="0.9"/>`;
        } else {
            celestial = `<circle cx="128" cy="12" r="8" fill="#fff3b0" opacity="0.95"/>`;
        }
        return `
        <svg viewBox="0 0 160 48" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${track.name} thumbnail">
            <defs>
                <linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stop-color="${this.shade(sky, 0.45)}"/>
                    <stop offset="0.6" stop-color="${sky}"/>
                    <stop offset="1" stop-color="${fog}"/>
                </linearGradient>
            </defs>
            <rect x="0" y="0" width="160" height="48" rx="3" fill="url(#${gid})"/>
            ${celestial}
            <!-- hills -->
            <path d="M0 30 L30 18 L58 30 L88 16 L120 30 L160 20 L160 48 L0 48 Z" fill="${this.shade(fog, -0.25)}" opacity="0.55"/>
            <!-- road ribbon -->
            <path d="M0 40 C40 18 84 44 160 22" stroke="#2b3038" stroke-width="13" fill="none" stroke-linecap="round"/>
            <path d="M0 40 C40 18 84 44 160 22" stroke="#f4f4f4" stroke-width="1.4" fill="none" stroke-dasharray="7 5" opacity="0.9"/>
            <!-- cones -->
            <g fill="#ff7a1a">
                <path d="M28 41 l4 0 l-2 -5 Z"/>
                <path d="M104 34 l4 0 l-2 -5 Z"/>
                <path d="M144 21 l4 0 l-2 -5 Z"/>
            </g>
        </svg>`;
    }

    hideMenu() {
        const menu = document.getElementById('menu-screen');
        if (menu) {
            menu.classList.add('hidden');
        }

        const coreGame = this.game?.game || this.game;
        if (coreGame) {
            coreGame.showroomOrbitActive = false;
        }

        // Restore in-game HUD visibility when showroom closes
        const hud = document.getElementById('hud');
        if (hud) {
            hud.style.opacity = '1';
        }
        const telemHud = document.getElementById('telemetry-hud');
        if (telemHud) {
            telemHud.style.display = '';
        }

        this.menuVisible = false;
        document.getElementById('game-container')?.focus();

        // Restore camera position
        if (this.cameraSnapshot && coreGame?.camera) {
            coreGame.camera.position.copy(this.cameraSnapshot.position);
            coreGame.camera.quaternion.copy(this.cameraSnapshot.quaternion);
            coreGame.camera.fov = this.cameraSnapshot.fov;
            coreGame.camera.updateProjectionMatrix();
        }

        // Remove preview canvas
        this.destroyPreviewCanvas();
    }

    showMenu() {
        const menu = document.getElementById('menu-screen');
        if (menu) {
            menu.classList.remove('hidden');
        }
        this.menuVisible = true;

        const coreGame = this.game?.game || this.game;
        // Save camera position before switching to 3D showroom turntable orbit
        if (coreGame?.camera) {
            this.cameraSnapshot = coreGame.camera.clone();
        }
        if (coreGame) {
            coreGame.showroomOrbitActive = true;
            coreGame._wasInShowroom = false;
        }

        // Hide in-game HUD & tutorial hint pill so showroom framing is completely clean
        const hud = document.getElementById('hud');
        if (hud) {
            hud.style.opacity = '0';
        }
        const hint = document.getElementById('hint-panel');
        if (hint) {
            hint.style.display = 'none';
        }
        const telemHud = document.getElementById('telemetry-hud');
        if (telemHud) {
            telemHud.style.display = 'none';
        }

        // Render start screen first (sets up UI elements before preview canvas overlay)
        this.renderStartScreen();

        // Create 3D preview canvas
        this.createPreviewCanvas();

        // Render 3D preview of selected car
        this.renderPreviewCar();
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
        const container =
            document.getElementById('drift-messages') || this.createDriftMessageContainer();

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
        const mult = Math.max(1, Number(multiplier) || 1);
        const pill = document.getElementById('combo-value');
        if (pill) {
            pill.textContent = `${mult.toFixed(1)}x`;
            // Color-coded feedback based on combo level
            pill.classList.remove('cold', 'warm', 'hot', 'overdrive');
            if (mult < 1.5) {
                pill.classList.add('cold');
            } else if (mult < 3.0) {
                pill.classList.add('warm');
            } else if (mult < 7.0) {
                pill.classList.add('hot');
            } else {
                pill.classList.add('overdrive');
            }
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
        if (!car) {
            return;
        }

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
        if (!track) {
            return;
        }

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
                min-width: 450px;
                max-width: 90vw;
                max-height: 90vh;
                overflow-y: auto;
                z-index: 2001;
                pointer-events: auto;
            `;
            document.body.appendChild(panel);
        }

        const saved = localStorage.getItem('driftGameSettings');
        const settings = saved ? JSON.parse(saved) : {};

        panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <h2 style="color: #fff;">Settings</h2>
                <button id="close-settings" style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            
            <div id="settings-tabs" style="display: flex; gap: 8px; margin-bottom: 24px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 12px;">
                <button class="settings-tab active" data-tab="graphics" style="background: rgba(255,107,53,0.2); border: none; color: #ff6b35; padding: 8px 16px; border-radius: 8px; cursor: pointer;">Graphics</button>
                <button class="settings-tab" data-tab="controls" style="background: rgba(255,255,255,0.05); border: none; color: #ccc; padding: 8px 16px; border-radius: 8px; cursor: pointer;">Controls</button>
                <button class="settings-tab" data-tab="accessibility" style="background: rgba(255,255,255,0.05); border: none; color: #ccc; padding: 8px 16px; border-radius: 8px; cursor: pointer;">Accessibility</button>
                <button class="settings-tab" data-tab="gameplay" style="background: rgba(255,255,255,0.05); border: none; color: #ccc; padding: 8px 16px; border-radius: 8px; cursor: pointer;">Gameplay</button>
                <button class="settings-tab" data-tab="audio" style="background: rgba(255,255,255,0.05); border: none; color: #ccc; padding: 8px 16px; border-radius: 8px; cursor: pointer;">Audio</button>
            </div>
            
            <div id="settings-content">
                ${this.renderGraphicsSettings(settings)}
            </div>
            
            <button id="save-settings" class="menu-btn primary" style="width: 100%; margin-top: 24px;">Save Settings</button>
        `;

        this.setupSettingsTabs();
        this.setupSettingsInputs(settings);

        document.getElementById('close-settings')?.addEventListener('click', () => {
            panel.remove();
        });

        document.getElementById('save-settings')?.addEventListener('click', () => {
            this.saveSettings();
            panel.remove();
        });
    }

    renderGraphicsSettings(settings) {
        return `
            <div id="tab-graphics" class="settings-tab-content">
                <div class="settings-section">
                    <h3 style="color: #ff6b35; margin-bottom: 16px;">Graphics Quality</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Quality Preset</label>
                            <select id="setting-graphics" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="low" ${settings.graphics === 'low' ? 'selected' : ''}>Low (Performance)</option>
                                <option value="medium" ${settings.graphics === 'medium' ? 'selected' : ''}>Medium (Balanced)</option>
                                <option value="high" ${settings.graphics === 'high' ? 'selected' : ''}>High (Quality)</option>
                                <option value="ultra" ${settings.graphics === 'ultra' ? 'selected' : ''}>Ultra (Maximum)</option>
                            </select>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Render Scale</label>
                            <input type="range" id="setting-renderScale" min="0.5" max="2" step="0.1" value="${settings.renderScale || 1}" style="width: 100%;">
                            <span id="renderScale-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.renderScale || 1) * 100)}%</span>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Shadow Quality</label>
                            <select id="setting-shadows" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="off" ${settings.shadows === 'off' ? 'selected' : ''}>Off</option>
                                <option value="low" ${settings.shadows === 'low' ? 'selected' : ''}>Low</option>
                                <option value="medium" ${settings.shadows === 'medium' ? 'selected' : ''}>Medium</option>
                                <option value="high" ${settings.shadows === 'high' ? 'selected' : ''}>High</option>
                                <option value="ultra" ${settings.shadows === 'ultra' ? 'selected' : ''}>Ultra</option>
                            </select>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Anti-Aliasing</label>
                            <select id="setting-aa" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="off" ${settings.aa === 'off' ? 'selected' : ''}>Off</option>
                                <option value="fxaa" ${settings.aa === 'fxaa' ? 'selected' : ''}>FXAA</option>
                                <option value="smaa" ${settings.aa === 'smaa' ? 'selected' : ''}>SMAA</option>
                                <option value="taax2" ${settings.aa === 'taax2' ? 'selected' : ''}>TAA 2x</option>
                                <option value="taax4" ${settings.aa === 'taax4' ? 'selected' : ''}>TAA 4x</option>
                            </select>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Post Processing</label>
                            <select id="setting-postprocessing" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="off" ${settings.postprocessing === 'off' ? 'selected' : ''}>Off</option>
                                <option value="basic" ${settings.postprocessing === 'basic' ? 'selected' : ''}>Basic</option>
                                <option value="ecc" ${settings.postprocessing === 'ecc' ? 'selected' : ''}>ECC (Cinematic)</option>
                            </select>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Particle Density</label>
                            <input type="range" id="setting-particles" min="0.25" max="2" step="0.25" value="${settings.particles || 1}" style="width: 100%;">
                            <span id="particles-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.particles || 1) * 100)}%</span>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">VSync</label>
                            <input type="checkbox" id="setting-vsync" ${settings.vsync !== false ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Frame Cap</label>
                            <select id="setting-fpscap" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="30" ${settings.fpscap === 30 ? 'selected' : ''}>30 FPS</option>
                                <option value="60" ${settings.fpscap === 60 ? 'selected' : ''}>60 FPS</option>
                                <option value="90" ${settings.fpscap === 90 ? 'selected' : ''}>90 FPS</option>
                                <option value="120" ${settings.fpscap === 120 ? 'selected' : ''}>120 FPS</option>
                                <option value="144" ${settings.fpscap === 144 ? 'selected' : ''}>144 FPS</option>
                                <option value="0" ${settings.fpscap === 0 ? 'selected' : ''}>Unlimited</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    renderControlsSettings(settings) {
        return `
            <div id="tab-controls" class="settings-tab-content" style="display: none;">
                <div class="settings-section">
                    <h3 style="color: #ff6b35; margin-bottom: 16px;">Steering</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Steering Sensitivity</label>
                            <input type="range" id="setting-steering" min="0.25" max="3" step="0.05" value="${settings.steeringSensitivity || 1}" style="width: 100%;">
                            <span id="steering-value" style="color: #888; font-size: 0.85rem;">${(settings.steeringSensitivity || 1).toFixed(2)}x</span>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Steering Linearity</label>
                            <input type="range" id="setting-linearity" min="0.5" max="2" step="0.05" value="${settings.linearity || 1}" style="width: 100%;">
                            <span id="linearity-value" style="color: #888; font-size: 0.85rem;">${(settings.linearity || 1).toFixed(2)}x</span>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Counter-Steer Assist</label>
                            <input type="range" id="setting-countersteer" min="0" max="1" step="0.05" value="${settings.countersteer || 0}" style="width: 100%;">
                            <span id="countersteer-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.countersteer || 0) * 100)}%</span>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Auto-Return Speed</label>
                            <input type="range" id="setting-autoret" min="0.5" max="3" step="0.1" value="${settings.autoReturn || 1}" style="width: 100%;">
                            <span id="autoret-value" style="color: #888; font-size: 0.85rem;">${(settings.autoReturn || 1).toFixed(1)}x</span>
                        </div>
                    </div>
                    
                    <h3 style="color: #ff6b35; margin: 24px 0 16px;">Pedals</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Throttle Sensitivity</label>
                            <input type="range" id="setting-throttle" min="0.5" max="2" step="0.05" value="${settings.throttleSensitivity || 1}" style="width: 100%;">
                            <span id="throttle-value" style="color: #888; font-size: 0.85rem;">${(settings.throttleSensitivity || 1).toFixed(2)}x</span>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Brake Sensitivity</label>
                            <input type="range" id="setting-brake" min="0.5" max="2" step="0.05" value="${settings.brakeSensitivity || 1}" style="width: 100%;">
                            <span id="brake-value" style="color: #888; font-size: 0.85rem;">${(settings.brakeSensitivity || 1).toFixed(2)}x</span>
                        </div>
                    </div>
                    
                    <h3 style="color: #ff6b35; margin: 24px 0 16px;">Force Feedback</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Force Feedback</label>
                            <input type="checkbox" id="setting-ffb" ${settings.forceFeedback !== false ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">FFB Strength</label>
                            <input type="range" id="setting-ffb-strength" min="0.1" max="2" step="0.05" value="${settings.ffbStrength || 1}" style="width: 100%;">
                            <span id="ffb-strength-value" style="color: #888; font-size: 0.85rem;">${(settings.ffbStrength || 1).toFixed(2)}x</span>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Road Feel</label>
                            <input type="range" id="setting-roadfeel" min="0" max="1" step="0.05" value="${settings.roadFeel || 0.4}" style="width: 100%;">
                            <span id="roadfeel-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.roadFeel || 0.4) * 100)}%</span>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Slip Vibration</label>
                            <input type="range" id="setting-slipvibe" min="0" max="1" step="0.05" value="${settings.slipVibration || 0.8}" style="width: 100%;">
                            <span id="slipvibe-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.slipVibration || 0.8) * 100)}%</span>
                        </div>
                    </div>
                    
                    <h3 style="color: #ff6b35; margin: 24px 0 16px;">Key Bindings</h3>
                    <button id="open-keybindings" class="menu-btn secondary" style="width: 100%;">Configure Key Bindings</button>
                </div>
            </div>
        `;
    }

    renderAccessibilitySettings(settings) {
        return `
            <div id="tab-accessibility" class="settings-tab-content" style="display: none;">
                <div class="settings-section">
                    <h3 style="color: #ff6b35; margin-bottom: 16px;">Color Vision</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Color Blind Mode</label>
                            <select id="setting-colorblind" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="off" ${settings.colorblind === 'off' ? 'selected' : ''}>Off (Normal)</option>
                                <option value="protanopia" ${settings.colorblind === 'protanopia' ? 'selected' : ''}>Protanopia (Red-blind)</option>
                                <option value="deuteranopia" ${settings.colorblind === 'deuteranopia' ? 'selected' : ''}>Deuteranopia (Green-blind)</option>
                                <option value="tritanopia" ${settings.colorblind === 'tritanopia' ? 'selected' : ''}>Tritanopia (Blue-blind)</option>
                                <option value="achromatopsia" ${settings.colorblind === 'achromatopsia' ? 'selected' : ''}>Achromatopsia (Monochrome)</option>
                            </select>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">High Contrast UI</label>
                            <input type="checkbox" id="setting-highcontrast" ${settings.highContrast ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">UI Scale</label>
                            <input type="range" id="setting-uiscale" min="0.75" max="1.5" step="0.05" value="${settings.uiScale || 1}" style="width: 100%;">
                            <span id="uiscale-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.uiScale || 1) * 100)}%</span>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Text Size</label>
                            <input type="range" id="setting-textsize" min="0.8" max="1.5" step="0.05" value="${settings.textSize || 1}" style="width: 100%;">
                            <span id="textsize-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.textSize || 1) * 100)}%</span>
                        </div>
                    </div>
                    
                    <h3 style="color: #ff6b35; margin: 24px 0 16px;">Visual Effects</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Reduce Motion</label>
                            <input type="checkbox" id="setting-reducemotion" ${settings.reduceMotion ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Disable Screen Shake</label>
                            <input type="checkbox" id="setting-noshake" ${settings.noScreenShake ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Disable Chromatic Aberration</label>
                            <input type="checkbox" id="setting-noca" ${settings.noChromaticAberration ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Disable Film Grain</label>
                            <input type="checkbox" id="setting-nograin" ${settings.noFilmGrain ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Disable Vignette</label>
                            <input type="checkbox" id="setting-novignette" ${settings.noVignette ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Disable Lens Flares</label>
                            <input type="checkbox" id="setting-noflares" ${settings.noLensFlares ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    renderGameplaySettings(settings) {
        return `
            <div id="tab-gameplay" class="settings-tab-content" style="display: none;">
                <div class="settings-section">
                    <h3 style="color: #ff6b35; margin-bottom: 16px;">Difficulty</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">AI Difficulty</label>
                            <select id="setting-aidifficulty" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="easy" ${settings.aiDifficulty === 'easy' ? 'selected' : ''}>Easy</option>
                                <option value="normal" ${settings.aiDifficulty === 'normal' ? 'selected' : ''}>Normal</option>
                                <option value="hard" ${settings.aiDifficulty === 'hard' ? 'selected' : ''}>Hard</option>
                                <option value="expert" ${settings.aiDifficulty === 'expert' ? 'selected' : ''}>Expert</option>
                                <option value="adaptive" ${settings.aiDifficulty === 'adaptive' ? 'selected' : ''}>Adaptive</option>
                            </select>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">AI Aggression</label>
                            <input type="range" id="setting-aiaggression" min="0.1" max="1.5" step="0.05" value="${settings.aiAggression || 1}" style="width: 100%;">
                            <span id="aiaggression-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.aiAggression || 1) * 100)}%</span>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Tire Wear Rate</label>
                            <input type="range" id="setting-tirewear" min="0" max="3" step="0.1" value="${settings.tireWearRate || 1}" style="width: 100%;">
                            <span id="tirewear-value" style="color: #888; font-size: 0.85rem;">${(settings.tireWearRate || 1).toFixed(1)}x</span>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Fuel Consumption</label>
                            <input type="range" id="setting-fuel" min="0" max="2" step="0.1" value="${settings.fuelRate || 1}" style="width: 100%;">
                            <span id="fuel-value" style="color: #888; font-size: 0.85rem;">${(settings.fuelRate || 1).toFixed(1)}x</span>
                        </div>
                    </div>
                    
                    <h3 style="color: #ff6b35; margin: 24px 0 16px;">Assists</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Traction Control</label>
                            <input type="checkbox" id="setting-tc" ${settings.tractionControl ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">ABS</label>
                            <input type="checkbox" id="setting-abs" ${settings.abs !== false ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Stability Control</label>
                            <input type="checkbox" id="setting-sc" ${settings.stabilityControl ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Auto Shifting</label>
                            <input type="checkbox" id="setting-autoshift" ${settings.autoShift ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Ghost Car (Replay)</label>
                            <input type="checkbox" id="setting-ghost" ${settings.showGhost !== false ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Racing Line</label>
                            <input type="checkbox" id="setting-racingline" ${settings.racingLine ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    renderAudioSettings(settings) {
        return `
            <div id="tab-audio" class="settings-tab-content" style="display: none;">
                <div class="settings-section">
                    <h3 style="color: #ff6b35; margin-bottom: 16px;">Volume</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Master Volume</label>
                            <input type="range" id="setting-mastervol" min="0" max="1" step="0.05" value="${settings.masterVolume || 1}" style="width: 100%;">
                            <span id="mastervol-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.masterVolume || 1) * 100)}%</span>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Engine Volume</label>
                            <input type="range" id="setting-enginevol" min="0" max="1" step="0.05" value="${settings.engineVolume || 0.8}" style="width: 100%;">
                            <span id="enginevol-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.engineVolume || 0.8) * 100)}%</span>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Tire Volume</label>
                            <input type="range" id="setting-tirevol" min="0" max="1" step="0.05" value="${settings.tireVolume || 0.7}" style="width: 100%;">
                            <span id="tirevol-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.tireVolume || 0.7) * 100)}%</span>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Ambient Volume</label>
                            <input type="range" id="setting-ambientvol" min="0" max="1" step="0.05" value="${settings.ambientVolume || 0.5}" style="width: 100%;">
                            <span id="ambientvol-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.ambientVolume || 0.5) * 100)}%</span>
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">UI Volume</label>
                            <input type="range" id="setting-uivol" min="0" max="1" step="0.05" value="${settings.uiVolume || 0.6}" style="width: 100%;">
                            <span id="uivol-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.uiVolume || 0.6) * 100)}%</span>
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Music Volume</label>
                            <input type="range" id="setting-musicvol" min="0" max="1" step="0.05" value="${settings.musicVolume || 0.4}" style="width: 100%;">
                            <span id="musicvol-value" style="color: #888; font-size: 0.85rem;">${Math.round((settings.musicVolume || 0.4) * 100)}%</span>
                        </div>
                    </div>
                    
                    <h3 style="color: #ff6b35; margin: 24px 0 16px;">Audio Quality</h3>
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px;">
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Sample Rate</label>
                            <select id="setting-samplerate" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="44100" ${settings.sampleRate === 44100 ? 'selected' : ''}>44.1 kHz</option>
                                <option value="48000" ${settings.sampleRate === 48000 ? 'selected' : ''}>48 kHz</option>
                                <option value="96000" ${settings.sampleRate === 96000 ? 'selected' : ''}>96 kHz</option>
                            </select>
                        </div>
                        <div>
                            <label style="display: block; color: #ccc; margin-bottom: 8px;">Spatial Audio</label>
                            <input type="checkbox" id="setting-spatial" ${settings.spatialAudio !== false ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                    </div>
                    
                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Dynamic Range Compression</label>
                            <input type="checkbox" id="setting-drc" ${settings.dynamicRangeCompression ? 'checked' : ''} style="margin-right: 8px;"> Enabled
                        </div>
                        <div>
                            <label style="display: block; color: #888; margin-bottom: 8px;">Engine Synthesis Quality</label>
                            <select id="setting-enginequality" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 8px; color: white;">
                                <option value="low" ${settings.engineQuality === 'low' ? 'selected' : ''}>Low (CPU)</option>
                                <option value="medium" ${settings.engineQuality === 'medium' ? 'selected' : ''}>Medium</option>
                                <option value="high" ${settings.engineQuality === 'high' ? 'selected' : ''}>High (Granular)</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    setupSettingsTabs() {
        const tabs = document.querySelectorAll('.settings-tab');
        tabs.forEach(tab => {
            tab.addEventListener('click', () => {
                tabs.forEach(t => {
                    t.classList.remove('active');
                    t.style.background = 'rgba(255,255,255,0.05)';
                    t.style.color = '#ccc';
                });
                tab.classList.add('active');
                tab.style.background = 'rgba(255,107,53,0.2)';
                tab.style.color = '#ff6b35';

                const tabName = tab.dataset.tab;
                document.querySelectorAll('.settings-tab-content').forEach(content => {
                    content.style.display = content.id === `tab-${tabName}` ? 'block' : 'none';
                });
            });
        });
    }

    setupSettingsInputs(_settings) {
        // Range input value displays
        const rangeInputs = document.querySelectorAll('input[type="range"]');
        rangeInputs.forEach(input => {
            const valueEl = document.getElementById(`${input.id}-value`);
            if (valueEl) {
                input.addEventListener('input', () => {
                    if (
                        input.id.includes('renderScale') ||
                        input.id.includes('particles') ||
                        input.id.includes('countersteer') ||
                        input.id.includes('roadfeel') ||
                        input.id.includes('slipvibe') ||
                        input.id.includes('aiaggression') ||
                        input.id.includes('tirewear') ||
                        input.id.includes('fuel') ||
                        input.id.includes('uiscale') ||
                        input.id.includes('textsize') ||
                        input.id.includes('mastervol') ||
                        input.id.includes('enginevol') ||
                        input.id.includes('tirevol') ||
                        input.id.includes('ambientvol') ||
                        input.id.includes('uivol') ||
                        input.id.includes('musicvol')
                    ) {
                        valueEl.textContent = `${Math.round(input.value * 100)}%`;
                    } else {
                        valueEl.textContent = `${parseFloat(input.value).toFixed(2)}x`;
                    }
                });
            }
        });
    }

    saveSettings() {
        const settings = {
            // Graphics
            graphics: document.getElementById('setting-graphics')?.value,
            renderScale: this._parseNum('setting-renderScale'),
            shadows: document.getElementById('setting-shadows')?.value,
            aa: document.getElementById('setting-aa')?.value,
            postprocessing: document.getElementById('setting-postprocessing')?.value,
            particles: this._parseNum('setting-particles'),
            vsync: document.getElementById('setting-vsync')?.checked,
            fpscap: this._parseNum('setting-fpscap', true),

            // Controls
            steeringSensitivity: this._parseNum('setting-steering'),
            linearity: this._parseNum('setting-linearity'),
            countersteer: this._parseNum('setting-countersteer'),
            autoReturn: this._parseNum('setting-autoret'),
            throttleSensitivity: this._parseNum('setting-throttle'),
            brakeSensitivity: this._parseNum('setting-brake'),
            forceFeedback: document.getElementById('setting-ffb')?.checked,
            ffbStrength: this._parseNum('setting-ffb-strength'),
            roadFeel: this._parseNum('setting-roadfeel'),
            slipVibration: this._parseNum('setting-slipvibe'),

            // Accessibility
            colorblind: document.getElementById('setting-colorblind')?.value,
            highContrast: document.getElementById('setting-highcontrast')?.checked,
            uiScale: this._parseNum('setting-uiscale'),
            textSize: this._parseNum('setting-textsize'),
            reduceMotion: document.getElementById('setting-reducemotion')?.checked,
            noScreenShake: document.getElementById('setting-noshake')?.checked,
            noChromaticAberration: document.getElementById('setting-noca')?.checked,
            noFilmGrain: document.getElementById('setting-nograin')?.checked,
            noVignette: document.getElementById('setting-novignette')?.checked,
            noLensFlares: document.getElementById('setting-noflares')?.checked,

            // Gameplay
            aiDifficulty: document.getElementById('setting-aidifficulty')?.value,
            aiAggression: this._parseNum('setting-aiaggression'),
            tireWearRate: this._parseNum('setting-tirewear'),
            fuelRate: this._parseNum('setting-fuel'),
            tractionControl: document.getElementById('setting-tc')?.checked,
            abs: document.getElementById('setting-abs')?.checked,
            stabilityControl: document.getElementById('setting-sc')?.checked,
            autoShift: document.getElementById('setting-autoshift')?.checked,
            showGhost: document.getElementById('setting-ghost')?.checked,
            racingLine: document.getElementById('setting-racingline')?.checked,

            // Audio
            masterVolume: this._parseNum('setting-mastervol'),
            engineVolume: this._parseNum('setting-enginevol'),
            tireVolume: this._parseNum('setting-tirevol'),
            ambientVolume: this._parseNum('setting-ambientvol'),
            uiVolume: this._parseNum('setting-uivol'),
            musicVolume: this._parseNum('setting-musicvol'),
            sampleRate: this._parseNum('setting-samplerate', true),
            spatialAudio: document.getElementById('setting-spatial')?.checked,
            dynamicRangeCompression: document.getElementById('setting-drc')?.checked,
            engineQuality: document.getElementById('setting-enginequality')?.value,
        };

        // Drop keys whose value is undefined so stale DOM elements never
        // overwrite previously saved settings with null after JSON round-trip.
        for (const key of Object.keys(settings)) {
            if (settings[key] === undefined) {
                delete settings[key];
            }
        }

        localStorage.setItem('driftGameSettings', JSON.stringify(settings));
        this.applySettings(settings);
    }

    /**
     * Safely parse a numeric input by id. Returns undefined (never NaN) when
     * the element is missing or its value is not a number, so missing UI never
     * poisons saved settings with NaN/null after JSON.stringify round-trips.
     */
    _parseNum(id, asInt = false) {
        const raw = document.getElementById(id)?.value;
        if (raw === undefined || raw === null || raw === '') {
            return undefined;
        }
        const value = asInt ? parseInt(raw, 10) : parseFloat(raw);
        return Number.isFinite(value) ? value : undefined;
    }

    loadSettings() {
        const saved = localStorage.getItem('driftGameSettings');
        if (!saved) {
            return;
        }
        let settings;
        try {
            settings = JSON.parse(saved);
        } catch (e) {
            // Corrupt settings JSON (manual edit, partial write) — fall back to
            // defaults rather than throwing and breaking game startup.
            console.warn('Failed to parse saved settings, using defaults:', e.message);
            try {
                localStorage.removeItem('driftGameSettings');
            } catch (_e) {
                // localStorage may be unavailable (private mode) — ignore
            }
            return;
        }
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
            console.warn('Saved settings are not a valid object, ignoring');
            return;
        }
        this.applySettings(settings);
    }

    applySettings(settings) {
        // Graphics settings
        if (settings.graphics && this.game.renderer) {
            const quality = { low: 0.5, medium: 1, high: 1.5, ultra: 2 }[settings.graphics] || 1;
            this.game.renderer.setPixelRatio(Math.min(window.devicePixelRatio * quality, 2));
        }

        if (settings.renderScale !== undefined && this.game.eccPostProcessing) {
            this.game.eccPostProcessing.setSize(
                window.innerWidth * settings.renderScale,
                window.innerHeight * settings.renderScale
            );
        }

        if (settings.postprocessing && this.game.eccPostProcessing) {
            const eccEnabled = settings.postprocessing !== 'off';
            this.game.eccPostProcessing.options.enabled = eccEnabled;
        }

        if (settings.shadows && this.game.qualityManager) {
            // Update shadow quality via quality manager
            this.game.qualityManager.setShadowQuality(settings.shadows);
        }

        if (settings.particles !== undefined && this.game.particles) {
            this.game.particles.setMaxParticles(Math.round(3000 * settings.particles));
        }

        if (settings.fpscap !== undefined) {
            this.game.targetFPS = settings.fpscap || 60;
        }

        // Controls settings
        if (this.game.physics?.vehicle) {
            if (settings.steeringSensitivity !== undefined) {
                this.game.physics.vehicle.steerSpeed = 3 * settings.steeringSensitivity;
            }
            if (settings.linearity !== undefined) {
                this.game.physics.vehicle.steerLinearity = settings.linearity;
            }
            if (settings.countersteer !== undefined) {
                this.game.physics.vehicle.counterSteerAssist = settings.countersteer;
            }
            if (settings.autoReturn !== undefined) {
                this.game.physics.vehicle.autoReturnSpeed = settings.autoReturn;
            }
            if (settings.throttleSensitivity !== undefined) {
                this.game.physics.vehicle.throttleSensitivity = settings.throttleSensitivity;
            }
            if (settings.brakeSensitivity !== undefined) {
                this.game.physics.vehicle.brakeSensitivity = settings.brakeSensitivity;
            }
        }

        if (this.game.forceFeedback) {
            if (settings.forceFeedback !== undefined) {
                this.game.forceFeedback.options.enabled = settings.forceFeedback;
            }
            if (settings.ffbStrength !== undefined) {
                this.game.forceFeedback.options.maxTorque = 5.0 * settings.ffbStrength;
            }
            if (settings.roadFeel !== undefined) {
                this.game.forceFeedback.options.roadGain = settings.roadFeel;
            }
            if (settings.slipVibration !== undefined) {
                this.game.forceFeedback.options.slipGain = settings.slipVibration;
            }
        }

        // Accessibility settings
        this.applyAccessibilitySettings(settings);

        // Gameplay settings
        if (this.game.ai) {
            if (settings.aiDifficulty !== undefined) {
                this.game.ai.setDifficulty(settings.aiDifficulty);
            }
            if (settings.aiAggression !== undefined) {
                this.game.ai.setAggression(settings.aiAggression);
            }
        }

        if (this.game.wearSystem) {
            if (settings.tireWearRate !== undefined) {
                this.game.wearSystem.options.tireWearRate = settings.tireWearRate;
            }
        }

        if (this.game.physics?.vehicle) {
            if (settings.tractionControl !== undefined) {
                this.game.physics.vehicle.tractionControl = settings.tractionControl;
            }
            if (settings.abs !== undefined) {
                this.game.physics.vehicle.absEnabled = settings.abs;
            }
            if (settings.stabilityControl !== undefined) {
                this.game.physics.vehicle.stabilityControl = settings.stabilityControl;
            }
            if (settings.autoShift !== undefined) {
                this.game.physics.vehicle.autoShift = settings.autoShift;
            }
        }

        // Audio settings
        if (this.game.audio) {
            if (settings.masterVolume !== undefined) {
                this.game.audio.setMasterVolume(settings.masterVolume);
            }
            if (settings.engineVolume !== undefined) {
                this.game.audio.setEngineVolume(settings.engineVolume);
            }
            if (settings.tireVolume !== undefined) {
                this.game.audio.setTireVolume(settings.tireVolume);
            }
            if (settings.ambientVolume !== undefined) {
                this.game.audio.setAmbientVolume(settings.ambientVolume);
            }
            if (settings.engineQuality !== undefined) {
                this.game.audio.setEngineQuality(settings.engineQuality);
            }
        }
    }

    applyAccessibilitySettings(settings) {
        // Color blind mode
        if (settings.colorblind !== undefined) {
            document.body.dataset.colorblind = settings.colorblind;
            this.applyColorBlindFilter(settings.colorblind);
        }

        // High contrast
        if (settings.highContrast !== undefined) {
            document.body.classList.toggle('high-contrast', settings.highContrast);
        }

        // UI Scale
        if (settings.uiScale !== undefined) {
            document.documentElement.style.setProperty('--ui-scale', settings.uiScale);
        }

        // Text size
        if (settings.textSize !== undefined) {
            document.documentElement.style.setProperty('--text-scale', settings.textSize);
        }

        // Reduced motion
        if (settings.reduceMotion !== undefined) {
            document.body.classList.toggle('reduce-motion', settings.reduceMotion);
        }

        // Visual effects toggles
        if (this.game.eccPostProcessing) {
            if (settings.noChromaticAberration !== undefined) {
                this.game.eccPostProcessing.setChromaticAberration(
                    !settings.noChromaticAberration,
                    0.002
                );
            }
            if (settings.noFilmGrain !== undefined) {
                this.game.eccPostProcessing.setFilmGrain(!settings.noFilmGrain, 0.025);
            }
            if (settings.noVignette !== undefined) {
                this.game.eccPostProcessing.setVignette(!settings.noVignette, 0.4, 1.1, 1.2);
            }
            if (
                settings.noLensFlares !== undefined &&
                this.game.eccPostProcessing.customPasses.lensFlare
            ) {
                this.game.eccPostProcessing.customPasses.lensFlare.enabled = !settings.noLensFlares;
            }
        }

        // Camera shake
        if (settings.noScreenShake !== undefined && this.game) {
            this.game.noCameraShake = settings.noScreenShake;
        }
    }

    applyColorBlindFilter(mode) {
        // Remove existing filter
        const existingFilter = document.getElementById('colorblind-filter');
        if (existingFilter) {
            existingFilter.remove();
        }

        if (mode === 'off') {
            return;
        }

        // Color blind correction matrices
        const filters = {
            protanopia: 'url(#protanopia-filter)',
            deuteranopia: 'url(#deuteranopia-filter)',
            tritanopia: 'url(#tritanopia-filter)',
            achromatopsia: 'url(#achromatopsia-filter)',
        };

        // Create SVG filter definitions
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.style.position = 'absolute';
        svg.style.width = '0';
        svg.style.height = '0';
        svg.id = 'colorblind-filter';
        svg.innerHTML = `
            <defs>
                <filter id="protanopia-filter">
                    <feColorMatrix type="matrix" values="
                        0.567, 0.433, 0, 0, 0,
                        0.558, 0.442, 0, 0, 0,
                        0, 0.242, 0.758, 0, 0,
                        0, 0, 0, 1, 0
                    "/>
                </filter>
                <filter id="deuteranopia-filter">
                    <feColorMatrix type="matrix" values="
                        0.625, 0.375, 0, 0, 0,
                        0.7, 0.3, 0, 0, 0,
                        0, 0.3, 0.7, 0, 0,
                        0, 0, 0, 1, 0
                    "/>
                </filter>
                <filter id="tritanopia-filter">
                    <feColorMatrix type="matrix" values="
                        0.95, 0.05, 0, 0, 0,
                        0, 0.433, 0.567, 0, 0,
                        0, 0.475, 0.525, 0, 0,
                        0, 0, 0, 1, 0
                    "/>
                </filter>
                <filter id="achromatopsia-filter">
                    <feColorMatrix type="saturate" values="0"/>
                </filter>
            </defs>
        `;
        document.body.appendChild(svg);

        // Apply filter to game canvas
        const canvas = this.game.renderer?.domElement;
        if (canvas) {
            canvas.style.filter = filters[mode] || 'none';
        }
    }

    // Bottom-Left Live Vector Circuit Minimap (never overlaps bottom-right SVG Tachometer!)
    ensureMiniMap() {
        let minimap = document.getElementById('minimap');
        if (!minimap) {
            minimap = document.createElement('div');
            minimap.id = 'minimap';
            minimap.style.cssText = `
                position: fixed;
                bottom: 16px;
                left: 16px;
                width: 176px;
                height: 176px;
                background: rgba(9, 13, 22, 0.80);
                backdrop-filter: blur(10px);
                border: 1px solid rgba(255, 255, 255, 0.12);
                border-radius: 14px;
                pointer-events: none;
                z-index: 100;
                overflow: hidden;
                box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
            `;
            document.body.appendChild(minimap);

            const canvas = document.createElement('canvas');
            canvas.width = 176;
            canvas.height = 176;
            canvas.style.width = '176px';
            canvas.style.height = '176px';
            minimap.appendChild(canvas);
            this.minimapCanvas = canvas;
            this.minimapCtx = canvas.getContext('2d');
        }
    }

    updateMiniMap(vehicle, track) {
        if (!this.minimapCtx) {
            this.ensureMiniMap();
        }
        if (!vehicle || !track || !vehicle.position) {
            return;
        }

        const ctx = this.minimapCtx;
        const W = 176,
            H = 176;
        ctx.clearRect(0, 0, W, H);

        const sampled = track.sampledPoints;
        if (sampled && sampled.length > 4) {
            let minX = Infinity,
                maxX = -Infinity,
                minZ = Infinity,
                maxZ = -Infinity;
            for (let i = 0; i < sampled.length; i += 2) {
                const p = sampled[i].pt;
                if (p.x < minX) {
                    minX = p.x;
                }
                if (p.x > maxX) {
                    maxX = p.x;
                }
                if (p.z < minZ) {
                    minZ = p.z;
                }
                if (p.z > maxZ) {
                    maxZ = p.z;
                }
            }
            const span = Math.max(maxX - minX, maxZ - minZ, 40);
            const scale = (W - 32) / span;
            const midX = (minX + maxX) * 0.5;
            const midZ = (minZ + maxZ) * 0.5;
            const toMap = (wx, wz) => [
                W * 0.5 - (wx - midX) * scale,
                H * 0.5 - (wz - midZ) * scale,
            ];

            // Outer road border
            ctx.beginPath();
            sampled.forEach((s, idx) => {
                const [mx, my] = toMap(s.pt.x, s.pt.z);
                if (idx === 0) {
                    ctx.moveTo(mx, my);
                } else {
                    ctx.lineTo(mx, my);
                }
            });
            ctx.closePath();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
            ctx.lineWidth = 8;
            ctx.lineJoin = 'round';
            ctx.stroke();

            // Inner asphalt core
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
            ctx.lineWidth = 5;
            ctx.stroke();

            // Clipping zones
            if (track.clippingZones) {
                ctx.fillStyle = '#ff6b1a';
                track.clippingZones.forEach(z => {
                    const [zx, zy] = toMap(z.position.x, z.position.z);
                    ctx.beginPath();
                    ctx.arc(zx, zy, 3.2, 0, Math.PI * 2);
                    ctx.fill();
                });
            }

            // Start/Finish tick
            const [sx, sy] = toMap(sampled[0].pt.x, sampled[0].pt.z);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(sx - 3, sy - 3, 6, 6);

            // AI opponent dots
            const aiList = this.game?.ai?.opponents || [];
            ctx.fillStyle = '#fbbf24';
            aiList.forEach(opp => {
                if (opp.position) {
                    const [ax, ay] = toMap(opp.position.x, opp.position.z);
                    ctx.beginPath();
                    ctx.arc(ax, ay, 3, 0, Math.PI * 2);
                    ctx.fill();
                }
            });

            // Tandem Lead Rival directional chevron on minimap
            const tandem = this.game?.tandemLead;
            if (tandem?.enabled && tandem?.mesh?.visible && tandem.position) {
                const [tx, ty] = toMap(tandem.position.x, tandem.position.z);
                ctx.save();
                ctx.translate(tx, ty);
                ctx.rotate(-(tandem.trackYaw || 0));
                ctx.fillStyle = '#ff4d6d';
                ctx.shadowColor = '#ff4d6d';
                ctx.shadowBlur = 7;
                ctx.beginPath();
                ctx.moveTo(0, -6.5);
                ctx.lineTo(4.5, 5.5);
                ctx.lineTo(0, 2.5);
                ctx.lineTo(-4.5, 5.5);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            }

            // Player directional chevron
            const [px, py] = toMap(vehicle.position.x, vehicle.position.z);
            const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(vehicle.quaternion);
            const headingAngle = Math.atan2(-fwd.x, -fwd.z);

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(headingAngle);
            ctx.fillStyle = '#00e5ff';
            ctx.shadowColor = '#00e5ff';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.moveTo(0, -7);
            ctx.lineTo(5, 6);
            ctx.lineTo(0, 3);
            ctx.lineTo(-5, 6);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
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
