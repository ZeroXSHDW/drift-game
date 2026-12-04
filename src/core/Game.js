// Core Game Engine - Hyper-Realistic Drift Game
import * as THREE from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { PostProcessingManager } from './PostProcessingManager.js';
import { ParticleSystem } from './ParticleSystem.js';
import { WeatherSystem } from './WeatherSystem.js';
import { AudioEngine } from './AudioEngine.js';
import { TelemetrySystem } from '../telemetry/TelemetrySystem.js';
import { EnvironmentMap } from './EnvironmentMap.js';
import { PhotoMode } from './PhotoMode.js';
import { GhostManager } from '../racing/GhostManager.js';
import { PerformanceManager } from './PerformanceManager.js';

export class Game {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.physics = null;
        this.postProcessing = null;
        this.particles = null;
        this.weather = null;
        this.audio = null;
        this.telemetry = null;
        this.environment = null;
        this.photo = null;
        this.ghosts = null;
        this.performance = null;
        this.rubberMarks = null;
        this.rubberMarkMesh = null;
        this.driftTrail = null;
        this.career = null;
        this._driftTrailPoints = [];
        this.clock = new THREE.Clock();
        this.running = false;
        this.sessionActive = false;

        // Camera modes
        this.cameraMode = 0;
        this.cameraOffset = new THREE.Vector3(0, 3, -8);
        this.cameraTarget = new THREE.Vector3();

        // Game state
        this.score = 0;
        this.driftScore = 0;
        this.comboMultiplier = 1;
        this.lastDriftTime = 0;
        this.conesHit = 0;
        this.lapTime = 0;
        this.bestLap = Infinity;
        this.currentLap = 0;
        this.maxLaps = 3;

        // Environmental
        this.envTime = 0;
    }

    async init() {
        this.createRenderer();
        this.createScene();
        this.createCamera();
        this.createLights();
        this.createGround();
        this.physics = new PhysicsWorld();
        await this.physics.init();

        // Post-processing
        this.postProcessing = new PostProcessingManager(
            this.renderer, this.scene, this.camera,
            { bloomStrength: 1.3, bloomRadius: 0.5, bloomThreshold: 0.1 }
        );

        // Particle system
        this.particles = new ParticleSystem(this.scene, { maxParticles: 800 });

        // Weather system
        this.weather = new WeatherSystem(this.scene, {
            rainEnabled: true,
            wetness: 0,
            timeOfDay: 'day'
        });
        this.weather.setSunLight(this.sunLight);
        this.weather.setAmbientLight(this.ambientLight);

        // Audio engine
        this.audio = new AudioEngine({ enabled: true, masterVolume: 0.4 });

        // Environment map (reflections/PBR)
        this.environment = new EnvironmentMap(this.scene, this.renderer);

        // Rubber mark system (tire marks from drifting)
        this.initRubberMarks();

        // Drift trail (visual drift path)
        this.initDriftTrail();

        // Photo mode
        this.photo = new PhotoMode(this);

        // Ghost racing
        this.ghosts = new GhostManager(this.scene, this.telemetry);

        // Performance manager
        this.performance = new PerformanceManager(this.renderer, this.scene, this.camera);

        // Telemetry
        this.telemetry = new TelemetrySystem({ maxFrames: 7200 });

        // Start render loop
        this.animate();
    }

    createRenderer() {
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.shadowMap.autoUpdate = false;
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.3;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        document.getElementById('game-container').appendChild(this.renderer.domElement);
    }

    createScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a0f);
        this.scene.fog = new THREE.FogExp2(0x0a0a0f, 0.003);
    }

    createCamera() {
        this.camera = new THREE.PerspectiveCamera(
            65,
            window.innerWidth / window.innerHeight,
            0.1,
            2000
        );
        this.camera.position.set(0, 6, -12);
    }

    createLights() {
        // Ambient light - soft base
        this.ambientLight = new THREE.AmbientLight(0x444466, 0.35);
        this.scene.add(this.ambientLight);

        // Sun / directional light - strong, high quality shadows
        this.sunLight = new THREE.DirectionalLight(0xffeecc, 2.5);
        this.sunLight.position.set(100, 200, 50);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = 4096;
        this.sunLight.shadow.mapSize.height = 4096;
        this.sunLight.shadow.camera.near = 0.5;
        this.sunLight.shadow.camera.far = 1000;
        this.sunLight.shadow.camera.left = -200;
        this.sunLight.shadow.camera.right = 200;
        this.sunLight.shadow.camera.top = 200;
        this.sunLight.shadow.camera.bottom = -200;
        this.sunLight.shadow.bias = -0.0005;
        this.sunLight.shadow.normalBias = 0.02;
        this.sunLight.shadow.autoUpdate = false;
        this.scene.add(this.sunLight);

        // Fill lights for softer shadows
        const fill1 = new THREE.DirectionalLight(0x4466ff, 0.2);
        fill1.position.set(-80, 60, -80);
        this.scene.add(fill1);

        const fill2 = new THREE.DirectionalLight(0xff4444, 0.1);
        fill2.position.set(80, 60, 80);
        this.scene.add(fill2);

        // Hemisphere light for environment bounce
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444466, 0.5);
        this.scene.add(hemiLight);

        // Practical area lights for atmosphere
        const areaLight = new THREE.RectAreaLight(0xffffff, 5, 50, 30);
        areaLight.position.set(0, 30, -50);
        areaLight.lookAt(0, 0, 0);
        this.scene.add(areaLight);
    }

    createGround() {
        const groundGeo = new THREE.PlaneGeometry(4000, 4000, 200, 200);
        const groundMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a2e,
            roughness: 0.85,
            metalness: 0.1,
            envMapIntensity: 1
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        ground.name = 'ground';
        this.scene.add(ground);

        const gridHelper = new THREE.GridHelper(4000, 400, 0x333355, 0x1a1a2e);
        gridHelper.position.y = 0.02;
        this.scene.add(gridHelper);
    }

    animate() {
        if (!this.running) return;

        requestAnimationFrame(() => this.animate());

        const delta = Math.min(this.clock.getDelta(), 1 / 30);

        if (this.sessionActive) {
            this.update(delta);
        }

        // Always update weather (day/night cycle, rain)
        this.envTime += delta;
        this.weather.update(delta, this.camera);

        // Update environment map for reflections
        if (this.environment) {
            this.environment.update();
        }

        this.render();
    }

    update(delta) {
        this.physics.update(delta);

        const vehicle = this.physics.getVehicle();
        if (vehicle) {
            // Audio
            this.audio.setRPM(vehicle.engineRPM, vehicle.redline);
            this.audio.setThrottle(vehicle.throttle);
            this.audio.setSquel(Math.abs(vehicle.driftAngle), vehicle.getSpeedKmh());
            this.audio.setWind(vehicle.getSpeedKmh());

            // Particles - tire smoke when drifting
            if (vehicle.isDrifting && vehicle.getSpeedKmh() > 30) {
                const smokePos = new THREE.Vector3(
                    vehicle.position.x,
                    0.4,
                    vehicle.position.z
                );
                const smokeVel = new THREE.Vector3(
                    -vehicle.velocity.x * 0.3,
                    0,
                    -vehicle.velocity.z * 0.3
                );
                // Get hottest rear tire temp for smoke color
                const temps = vehicle.getTireTemperatures?.() || { rl: 80, rr: 80 };
                const hotTemp = Math.max(temps.rl, temps.rr);
                this.particles.spawnTireSmoke(smokePos, smokeVel, 1.5, hotTemp);
            }

            // Update camera
            this.updateCamera(delta);

            // Update drift trail visual
            this.updateDriftTrail(vehicle, delta);
        }

        // Update particles
        this.particles.update(delta);

        // Update photo mode
        if (this.photo && this.photo.isActive()) {
            this.photo.update(delta);
        }

        // Update ghosts
        if (this.ghosts) {
            this.ghosts.update(delta);
        }

        // Update performance manager
        if (this.performance) {
            this.performance.update(delta);
        }

        // Update rubber marks (tire marks from drifting)
        this.updateRubberMarks();

        // Telemetry recording
        if (this.telemetry.isRecording() && vehicle) {
            const input = {
                throttle: vehicle.throttle,
                brake: vehicle.brake,
                handbrake: vehicle.handbrake,
                steering: vehicle.steeringAngle
            };
            this.telemetry.recordFrame(vehicle, input, delta);
        }
    }

    updateCamera(delta) {
        const vehicle = this.physics.getVehicle();
        if (!vehicle) return;

        const chassis = vehicle.chassisBody;
        const pos = new THREE.Vector3().copy(chassis.position);
        const quat = new THREE.Quaternion().copy(chassis.quaternion);

        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(quat);
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(quat);

        let targetPos, targetLook;

        switch (this.cameraMode) {
            case 0:
                targetPos = pos.clone().sub(forward.multiplyScalar(10)).add(up.multiplyScalar(4));
                targetLook = pos.clone().add(forward.multiplyScalar(15));
                break;
            case 1:
                targetPos = pos.clone().add(up.multiplyScalar(1.8)).add(forward.multiplyScalar(1.5));
                targetLook = pos.clone().add(forward.multiplyScalar(25));
                break;
            case 2:
                targetPos = pos.clone().add(up.multiplyScalar(1.4)).add(right.multiplyScalar(0.4)).add(forward.multiplyScalar(0.6));
                targetLook = pos.clone().add(forward.multiplyScalar(25)).add(up.multiplyScalar(0.6));
                break;
            case 3:
                targetPos = pos.clone().add(new THREE.Vector3(0, 45, 0));
                targetLook = pos.clone();
                break;
        }

        const lerpFactor = 0.08 + Math.abs(vehicle.driftAngle) * 0.02;
        this.camera.position.lerp(targetPos, lerpFactor);
        this.camera.lookAt(targetLook);

        // Camera shake based on drift intensity
        if (Math.abs(vehicle.driftAngle) > 0.3) {
            const shakeX = (Math.random() - 0.5) * Math.abs(vehicle.driftAngle) * 0.1;
            const shakeY = (Math.random() - 0.5) * Math.abs(vehicle.driftAngle) * 0.1;
            this.camera.position.x += shakeX;
            this.camera.position.y += shakeY;
        }
    }

    updateHUD() {
        const vehicle = this.physics.getVehicle();
        if (!vehicle) return;

        const speed = vehicle.getSpeedKmh();
        const rpm = vehicle.getRPM();
        const gear = vehicle.getGear();
        const driftAngle = Math.abs(vehicle.getDriftAngle());

        const speedEl = document.getElementById('speed-value');
        const rpmEl = document.getElementById('rpm-value');
        const gearEl = document.getElementById('gear-value');
        const driftEl = document.getElementById('drift-angle');
        const scoreEl = document.getElementById('score-value');

        if (speedEl) speedEl.innerHTML = Math.round(speed) + '<span class="hud-unit">km/h</span>';
        if (rpmEl) rpmEl.innerHTML = (rpm / 1000).toFixed(1) + '<span class="hud-unit">k</span>';
        if (gearEl) gearEl.textContent = gear === 0 ? 'N' : gear === -1 ? 'R' : gear;
        if (driftEl) driftEl.textContent = Math.round(driftAngle) + '°';
        if (scoreEl) scoreEl.textContent = this.score;

        if (this.ui && this.ui.updateComboDisplay) {
            this.ui.updateComboDisplay(this.comboMultiplier);
        }
    }

    render() {
        if (this.postProcessing) {
            this.postProcessing.render(this.clock.getDelta());
        } else {
            this.renderer.render(this.scene, this.camera);
        }
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        if (this.postProcessing) {
            this.postProcessing.setSize(window.innerWidth, window.innerHeight);
        }
    }

    initRubberMarks() {
        // Instanced mesh for rubber/tire marks on the ground
        const markGeo = new THREE.PlaneGeometry(0.8, 1.6);
        markGeo.rotateX(-Math.PI / 2);
        const markMat = new THREE.MeshBasicMaterial({
            color: 0x1a1a1a,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
            depthTest: false
        });
        this.rubberMarkMesh = new THREE.InstancedMesh(markGeo, markMat, 500);
        this.rubberMarkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.rubberMarkMesh.frustumCulled = false;
        this.scene.add(this.rubberMarkMesh);

        // Dummy for matrix updates
        this._markDummy = new THREE.Object3D();
        this._markCount = 0;
    }

    initDriftTrail() {
        // Line that follows the car during drifts, fading over time
        const trailGeo = new THREE.BufferGeometry();
        const maxPoints = 200;
        const positions = new Float32Array(maxPoints * 3);
        const colors = new Float32Array(maxPoints * 3);
        trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        trailGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const trailMat = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.6,
            blending: THREE.AdditiveBlending
        });

        this.driftTrail = new THREE.Line(trailGeo, trailMat);
        this.driftTrail.frustumCulled = false;
        this.scene.add(this.driftTrail);

        this._trailPositions = positions;
        this._trailColors = colors;
        this._trailMaxPoints = maxPoints;
        this._trailPointCount = 0;
        this._trailLastPoint = null;
    }

    updateDriftTrail(vehicle, delta) {
        if (!this.driftTrail) return;

        const isDrifting = vehicle.isDrifting && vehicle.getSpeedKmh() > 30;
        const pos = vehicle.position;

        if (isDrifting) {
            // Add point to trail
            if (!this._trailLastPoint || pos.distanceTo(this._trailLastPoint) > 0.5) {
                this._driftTrailPoints.push({ x: pos.x, y: pos.y + 0.1, z: pos.z });
                this._trailLastPoint = pos.clone();
            }
        } else {
            // Fade out trail when not drifting
            if (this._driftTrailPoints.length > 0) {
                this._driftTrailPoints.shift();
            }
        }

        // Cap trail length
        const maxLen = 100;
        while (this._driftTrailPoints.length > maxLen) {
            this._driftTrailPoints.shift();
        }

        // Update geometry
        const count = this._driftTrailPoints.length;
        this._trailPointCount = count;
        if (count > 1) {
            for (let i = 0; i < count; i++) {
                const p = this._driftTrailPoints[i];
                const i3 = i * 3;
                this._trailPositions[i3] = p.x;
                this._trailPositions[i3 + 1] = p.y;
                this._trailPositions[i3 + 2] = p.z;

                // Color fades from bright (recent) to dim (old)
                const t = i / (count - 1);
                const intensity = isDrifting ? 1 : t * 0.3;
                this._trailColors[i3] = 0 * intensity;        // R
                this._trailColors[i3 + 1] = 1 * intensity;    // G (cyan trail)
                this._trailColors[i3 + 2] = 1 * intensity;    // B
            }
            this.driftTrail.geometry.attributes.position.needsUpdate = true;
            this.driftTrail.geometry.attributes.color.needsUpdate = true;
            this.driftTrail.visible = true;
        } else {
            this.driftTrail.visible = false;
        }
    }

    updateRubberMarks() {
        if (!this.rubberMarkMesh) return;

        const marks = this.physics.getRubberMarks();
        const dummy = this._markDummy;
        let count = 0;

        const now = Date.now();
        marks.forEach((mark, i) => {
            const age = now - mark.time;
            const life = mark.life * 1000;
            const alpha = Math.max(0, 1 - age / life);
            if (alpha <= 0) return;

            // Rotate mark to face slightly random direction
            dummy.position.set(mark.x, 0.02, mark.z);
            dummy.rotation.y = (Math.random() - 0.5) * 0.3;
            dummy.scale.setScalar(mark.intensity * 0.8 + 0.2);
            dummy.updateMatrix();
            this.rubberMarkMesh.setMatrixAt(count, dummy.matrix);

            // Update color opacity via instance color would need InstancedBufferAttribute
            // For now use per-instance visibility via scale fading
            count++;
        });

        this._markCount = count;
        this.rubberMarkMesh.count = count;
        this.rubberMarkMesh.instanceMatrix.needsUpdate = true;
    }

    start() {
        this.running = true;
    }

    stop() {
        this.running = false;
    }

    startSession() {
        this.sessionActive = true;
        this.score = 0;
        this.driftScore = 0;
        this.comboMultiplier = 1;
        this.conesHit = 0;
        this.currentLap = 0;
        this.lapTime = 0;

        // Start audio
        if (this.audio) this.audio.init();

        // Start telemetry recording
        if (this.telemetry) this.telemetry.start();
    }

    endSession() {
        this.sessionActive = false;
        if (this.telemetry) this.telemetry.stop();

        // Record session with career mode
        if (this.career) {
            const driftDistance = this.physics.getVehicle()?.getSpeedKmh() * 0.1 || 0;
            this.career.recordSession(
                this.score,
                driftDistance,
                this.conesHit,
                this.lapTime,
                Date.now() - this.lastDriftTime
            );
        }
    }

    addDriftPoints(angle, speed) {
        const basePoints = Math.floor(angle * speed * 0.1);
        this.driftScore += basePoints * this.comboMultiplier;
        this.score = this.driftScore;
        this.lastDriftTime = Date.now();

        // Career rewards for drifting
        if (this.career) {
            const expGain = Math.floor(basePoints / 10);
            const moneyGain = Math.floor(basePoints / 20);
            this.career.addExperience(expGain);
            this.career.addMoney(moneyGain);
        }
    }

    onConeHit(cone) {
        this.conesHit++;
        this.comboMultiplier = Math.min(this.comboMultiplier + 0.5, 10);
        this.addDriftPoints(cone.driftAngle || 30, 60);

        // Particles on cone hit
        if (this.particles && cone.position) {
            this.particles.spawnSparks(cone.position, new THREE.Vector3(0, 2, 0), 1);
        }
    }

    onConeMiss() {
        this.comboMultiplier = 1;
    }

    nextCameraMode() {
        this.cameraMode = (this.cameraMode + 1) % 4;
    }

    dispose() {
        if (this.postProcessing) this.postProcessing.dispose();
        if (this.particles) this.particles.dispose();
        if (this.weather) this.weather.dispose();
        if (this.audio) this.audio.dispose();
        if (this.renderer) this.renderer.dispose();
    }
}
