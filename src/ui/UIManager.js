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
                    this.driftScoreUI.update(driftAngle, speed);
                    this.driftScoreUI.updateAngleDisplay(driftAngle);
                }
            }

            requestAnimationFrame(update);
        };
        update();
    }

    updateTelemetryHUD(vehicle) {
        // Tire temperatures
        const temps = vehicle.getTireTemperatures?.() || { fl: 80, fr: 80, rl: 80, rr: 80 };
        const wears = vehicle.getWheelData ? vehicle.getWheelData() : { fl: 0, fr: 0, rl: 0, rr: 0 };
        const brakeTemps = vehicle.getBrakeTemperatures?.() || [20, 20, 20, 20];

        // Create/update telemetry elements
        this.ensureTelemetryElements();

        // Set tire temperatures with CSS class toggles
        this.setTelemetryClass('tire-fl-temp', temps.fl);
        this.setTelemetryClass('tire-fr-temp', temps.fr);
        this.setTelemetryClass('tire-rl-temp', temps.rl);
        this.setTelemetryClass('tire-rr-temp', temps.rr);

        // Set brake temperatures with CSS class toggles
        this.setBrakeClass('brake-fl-temp', brakeTemps[0]);
        this.setBrakeClass('brake-fr-temp', brakeTemps[1]);
        this.setBrakeClass('brake-rl-temp', brakeTemps[2]);
        this.setBrakeClass('brake-rr-temp', brakeTemps[3]);

        // Drift quality grade - uses data-grade attribute for CSS color selection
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

        // Drift angle meter - only width is inline, background color via data-zone attribute
        const driftMeter = document.getElementById('drift-angle-meter');
        if (driftMeter) {
            const angle = Math.abs(vehicle.getDriftAngle());
            const normalized = Math.min(angle / 90, 1);
            driftMeter.style.width = (normalized * 100) + '%';
            // Set data-zone for CSS color selection: ok < 0.4, warn > 0.4, danger > 0.7
            if (normalized > 0.7) {
                driftMeter.dataset.zone = 'danger';
            } else if (normalized > 0.4) {
                driftMeter.dataset.zone = 'warn';
            } else {
                driftMeter.dataset.zone = 'ok';
            }
        }
    }

    ensureTelemetryElements() {
        let container = document.getElementById('telemetry-hud');
        if (!container) {
            container = document.createElement('div');
            container.id = 'telemetry-hud';
            document.body.appendChild(container);
            container.innerHTML = `
                <div class="tele-container">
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
                <div class="hud-footer">
                    <div>
                        <div class="tele-label">DRIFT GRADE</div>
                        <div class="tele-value drift-grade" id="drift-grade">--</div>
                    </div>
                    <div>
                        <div class="tele-label">SHIFT LIGHTS</div>
                        <div id="shift-lights" class="shift-lights-container">
                            <div class="shift-light" id="shift-light-1"></div>
                            <div class="shift-light" id="shift-light-2"></div>
                            <div class="shift-light" id="shift-light-3"></div>
                            <div class="shift-light" id="shift-light-4"></div>
                            <div class="shift-light" id="shift-light-5"></div>
                        </div>
                    </div>
                </div>
                <div class="angle-meter-container">
                    <div class="tele-label">DRIFT ANGLE</div>
                    <div id="drift-angle-meter" class="drift-angle-meter"></div>
                </div>
            `;
        }
    }

    // Helper for tire temperature CSS class toggling based on temperature
    setTelemetryClass(id, temp) {
        const el = document.getElementById(id);
        if (!el) return;
        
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
        
        el.textContent = Math.round(temp) + '°C';
    }

    // Helper for brake temperature CSS class toggling based on temperature
    setBrakeClass(id, temp) {
        const el = document.getElementById(id);
        if (!el) return;
        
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
        
        el.textContent = Math.round(temp) + '°C';
    }

    calculateDriftGrade(angle, speed) {
        // Grade based on angle and speed - returns only the letter, CSS handles color via data-grade attribute
        const score = angle * speed * 0.02;
        if (score >= 80) return 'S';
        if (score >= 60) return 'A';
        if (score >= 40) return 'B';
        if (score >= 25) return 'C';
        if (score >= 15) return 'D';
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
                const card = document.createElement('div');
                card.className = 'car-card' + (active ? ' active' : '');
                card.innerHTML = `
                    <div class="car-card-thumb">${this.generateCarThumbnail(car)}</div>
                    <span class="car-card-name">${car.name}</span>
                    <span class="car-card-meta"><span class="category-label">${car.category}</span>·<span class="drivetrain-label">${car.drivetrain}</span></span>
                `;
                card.addEventListener('click', () => {
                    this.game.changeCar(id);
                    this.renderPreviewCar();
                    // Update hint with new car info
                    const hint = document.getElementById('menu-car-hint');
                    if (hint) {
                        const car = this.game.cars.getCar(id);
                        hint.textContent = car ? `${car.name} · ${car.specs.power} kW / ${car.specs.torque} Nm` : '';
                    }
                });
                carContainer.appendChild(card);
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
                const card = document.createElement('div');
                card.className = 'track-card' + (active ? ' active' : '');
                card.innerHTML = `
                    <div class="track-card-thumb">${this.generateTrackThumbnail(track)}</div>
                    <span class="track-card-name">${track.name}</span>
                    <span class="track-card-desc">${track.description}</span>
                    <span class="track-card-diff ${track.difficulty}">${track.difficulty}</span>
                `;
                card.addEventListener('click', () => {
                    this.game.changeTrack(id);
                    this.renderStartScreen();
                });
                trackContainer.appendChild(card);
            });

            const hint = document.getElementById('menu-track-hint');
            if (hint) {
                const track = this.game.tracks.tracks[this.game.tracks.getCurrentTrackId()];
                hint.textContent = track ? `${track.layout} · ${track.timeOfDay}` : '';
            }
        }
    }
    
    // --- 3D Preview Canvas Management ---
    createPreviewCanvas() {
        if (this.previewCanvas) return;
        
        this.previewCanvas = document.createElement('canvas');
        this.previewCanvas.id = 'car-preview-canvas';
        this.previewCanvas.width = 800;
        this.previewCanvas.height = 600;
        this.previewCanvas.style.cssText = `
            position: absolute;
            width: 400px;
            height: 300px;
            border-radius: 12px;
            box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
            pointer-events: none;
            z-index: 1500;
        `;
        
        // Append to body so it renders behind menu (z-index 2000) but is visible
        document.body.appendChild(this.previewCanvas);
        
        // Create Three.js renderer for preview
        this.previewRenderer = new THREE.WebGLRenderer({ 
            canvas: this.previewCanvas,
            antialias: true,
            alpha: true 
        });
        this.previewRenderer.setSize(400, 300);
        this.previewRenderer.setPixelRatio(window.devicePixelRatio);
        this.previewRenderer.shadowMap.enabled = true;
        this.previewRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
        
        // Create preview scene
        this.previewScene = new THREE.Scene();
        this.previewScene.background = new THREE.Color(0x0a0a0f);
        this.previewScene.fog = new THREE.FogExp2(0x0a0a0f, 0.002);
        
        // Create preview camera
        this.previewCamera = new THREE.PerspectiveCamera(
            65,
            400 / 300,
            0.1,
            1000
        );
        
        // Add lights
        const ambientLight = new THREE.AmbientLight(0x444466, 0.6);
        this.previewScene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffeecc, 2);
        directionalLight.position.set(50, 100, 50);
        directionalLight.castShadow = true;
        directionalLight.shadow.camera.near = 0.1;
        directionalLight.shadow.camera.far = 200;
        directionalLight.shadow.camera.left = -50;
        directionalLight.shadow.camera.right = 50;
        directionalLight.shadow.camera.top = 50;
        directionalLight.shadow.camera.bottom = -50;
        this.previewScene.add(directionalLight);
        
        // Add ground plane
        const groundGeometry = new THREE.PlaneGeometry(100, 100);
        const groundMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x1a1a2e,
            roughness: 0.8,
            metalness: 0.2 
        });
        const ground = new THREE.Mesh(groundGeometry, groundMaterial);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -2;
        ground.receiveShadow = true;
        this.previewScene.add(ground);
        
        // Start render loop
        this.animatePreview();
    }
    
    destroyPreviewCanvas() {
        // Cancel any pending animation frame
        if (this.previewAnimationFrame !== null) {
            cancelAnimationFrame(this.previewAnimationFrame);
            this.previewAnimationFrame = null;
        }
        if (this.previewCanvas) {
            this.previewCanvas.remove();
            this.previewCanvas = null;
        }
        if (this.previewRenderer) {
            this.previewRenderer.dispose();
            this.previewRenderer = null;
        }
        if (this.previewScene) {
            // Clean up meshes
            while (this.previewScene.children.length > 0) {
                const child = this.previewScene.children[0];
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) {
                        child.material.forEach(mat => mat.dispose());
                    } else {
                        child.material.dispose();
                    }
                }
                this.previewScene.remove(child);
            }
            this.previewScene = null;
        }
        if (this.previewCamera) {
            this.previewCamera = null;
        }
    }
    
    renderPreviewCar() {
        if (!this.previewScene || !this.previewCamera) return;
        
        // Clear previous car
        const carMeshes = this.previewScene.children.filter(child => 
            child.userData.isPreviewCar
        );
        carMeshes.forEach(mesh => {
            if (mesh.geometry) mesh.geometry.dispose();
            if (mesh.material) {
                if (Array.isArray(mesh.material)) {
                    mesh.material.forEach(mat => mat.dispose());
                } else {
                    mesh.material.dispose();
                }
            }
            this.previewScene.remove(mesh);
        });
        
        // Get current car
        const currentCarId = this.game.cars.getCurrentCarId();
        const carMesh = this.game.cars.getCarMesh();
        
        if (!carMesh) return;
        
        // Clone the car mesh for preview
        const previewCar = carMesh.clone(true);
        previewCar.userData.isPreviewCar = true;
        
        // Position and scale for preview
        previewCar.position.set(0, 0, 0);
        previewCar.scale.set(0.8, 0.8, 0.8);
        previewCar.castShadow = true;
        previewCar.receiveShadow = true;
        
        // Add to preview scene
        this.previewScene.add(previewCar);
        
        // Position camera to frame the car
        this.positionCameraForCar(previewCar);
    }
    
    positionCameraForCar(carMesh) {
        if (!this.previewCamera || !carMesh) return;
        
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
        if (!this.previewCanvas || !this.previewRenderer || !this.previewScene || !this.previewCamera) return;
        
        // Update preview camera with subtle rotation
        if (this.previewAngle !== undefined) {
            this.previewAngle += 0.01;
            const carMesh = this.previewScene.children.find(child => 
                child.userData.isPreviewCar
            );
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
        if (typeof value === 'string') return value;
        return '#' + ((value & 0xffffff).toString(16).padStart(6, '0'));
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
        
        // Restore telemetry HUD visibility when menu is closed
        const hud = document.getElementById('telemetry-hud');
        if (hud) {
            hud.style.display = '';
        }
        
        this.menuVisible = false;
        document.getElementById('game-container')?.focus();
        
        // Restore camera position
        if (this.cameraSnapshot && this.game.camera) {
            this.game.camera.position.copy(this.cameraSnapshot.position);
            this.game.camera.quaternion.copy(this.cameraSnapshot.quaternion);
            this.game.camera.fov = this.cameraSnapshot.fov;
            this.game.camera.updateProjectionMatrix();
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
        
        // Hide telemetry HUD so it doesn't overlap the menu
        const hud = document.getElementById('telemetry-hud');
        if (hud) {
            hud.style.display = 'none';
        }
        
        // Save camera position before showing menu
        if (this.game.camera) {
            this.cameraSnapshot = this.game.camera.clone();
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
    
    setupSettingsInputs(settings) {
        // Range input value displays
        const rangeInputs = document.querySelectorAll('input[type="range"]');
        rangeInputs.forEach(input => {
            const valueEl = document.getElementById(`${input.id}-value`);
            if (valueEl) {
                input.addEventListener('input', () => {
                    if (input.id.includes('renderScale') || input.id.includes('particles') || 
                        input.id.includes('countersteer') || input.id.includes('roadfeel') ||
                        input.id.includes('slipvibe') || input.id.includes('aiaggression') ||
                        input.id.includes('tirewear') || input.id.includes('fuel') ||
                        input.id.includes('uiscale') || input.id.includes('textsize') ||
                        input.id.includes('mastervol') || input.id.includes('enginevol') ||
                        input.id.includes('tirevol') || input.id.includes('ambientvol') ||
                        input.id.includes('uivol') || input.id.includes('musicvol')) {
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
            renderScale: parseFloat(document.getElementById('setting-renderScale')?.value),
            shadows: document.getElementById('setting-shadows')?.value,
            aa: document.getElementById('setting-aa')?.value,
            postprocessing: document.getElementById('setting-postprocessing')?.value,
            particles: parseFloat(document.getElementById('setting-particles')?.value),
            vsync: document.getElementById('setting-vsync')?.checked,
            fpscap: parseInt(document.getElementById('setting-fpscap')?.value),
            
            // Controls
            steeringSensitivity: parseFloat(document.getElementById('setting-steering')?.value),
            linearity: parseFloat(document.getElementById('setting-linearity')?.value),
            countersteer: parseFloat(document.getElementById('setting-countersteer')?.value),
            autoReturn: parseFloat(document.getElementById('setting-autoret')?.value),
            throttleSensitivity: parseFloat(document.getElementById('setting-throttle')?.value),
            brakeSensitivity: parseFloat(document.getElementById('setting-brake')?.value),
            forceFeedback: document.getElementById('setting-ffb')?.checked,
            ffbStrength: parseFloat(document.getElementById('setting-ffb-strength')?.value),
            roadFeel: parseFloat(document.getElementById('setting-roadfeel')?.value),
            slipVibration: parseFloat(document.getElementById('setting-slipvibe')?.value),
            
            // Accessibility
            colorblind: document.getElementById('setting-colorblind')?.value,
            highContrast: document.getElementById('setting-highcontrast')?.checked,
            uiScale: parseFloat(document.getElementById('setting-uiscale')?.value),
            textSize: parseFloat(document.getElementById('setting-textsize')?.value),
            reduceMotion: document.getElementById('setting-reducemotion')?.checked,
            noScreenShake: document.getElementById('setting-noshake')?.checked,
            noChromaticAberration: document.getElementById('setting-noca')?.checked,
            noFilmGrain: document.getElementById('setting-nograin')?.checked,
            noVignette: document.getElementById('setting-novignette')?.checked,
            noLensFlares: document.getElementById('setting-noflares')?.checked,
            
            // Gameplay
            aiDifficulty: document.getElementById('setting-aidifficulty')?.value,
            aiAggression: parseFloat(document.getElementById('setting-aiaggression')?.value),
            tireWearRate: parseFloat(document.getElementById('setting-tirewear')?.value),
            fuelRate: parseFloat(document.getElementById('setting-fuel')?.value),
            tractionControl: document.getElementById('setting-tc')?.checked,
            abs: document.getElementById('setting-abs')?.checked,
            stabilityControl: document.getElementById('setting-sc')?.checked,
            autoShift: document.getElementById('setting-autoshift')?.checked,
            showGhost: document.getElementById('setting-ghost')?.checked,
            racingLine: document.getElementById('setting-racingline')?.checked,
            
            // Audio
            masterVolume: parseFloat(document.getElementById('setting-mastervol')?.value),
            engineVolume: parseFloat(document.getElementById('setting-enginevol')?.value),
            tireVolume: parseFloat(document.getElementById('setting-tirevol')?.value),
            ambientVolume: parseFloat(document.getElementById('setting-ambientvol')?.value),
            uiVolume: parseFloat(document.getElementById('setting-uivol')?.value),
            musicVolume: parseFloat(document.getElementById('setting-musicvol')?.value),
            sampleRate: parseInt(document.getElementById('setting-samplerate')?.value),
            spatialAudio: document.getElementById('setting-spatial')?.checked,
            dynamicRangeCompression: document.getElementById('setting-drc')?.checked,
            engineQuality: document.getElementById('setting-enginequality')?.value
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
                this.game.eccPostProcessing.setChromaticAberration(!settings.noChromaticAberration, 0.002);
            }
            if (settings.noFilmGrain !== undefined) {
                this.game.eccPostProcessing.setFilmGrain(!settings.noFilmGrain, 0.025);
            }
            if (settings.noVignette !== undefined) {
                this.game.eccPostProcessing.setVignette(!settings.noVignette, 0.4, 1.1, 1.2);
            }
            if (settings.noLensFlares !== undefined && this.game.eccPostProcessing.customPasses.lensFlare) {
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
        if (existingFilter) existingFilter.remove();
        
        if (mode === 'off') return;
        
        // Color blind correction matrices
        const filters = {
            protanopia: 'url(#protanopia-filter)',
            deuteranopia: 'url(#deuteranopia-filter)',
            tritanopia: 'url(#tritanopia-filter)',
            achromatopsia: 'url(#achromatopsia-filter)'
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
        if (!vehicle.position) return;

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