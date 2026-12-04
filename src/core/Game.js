// Core Game Engine - Hyper-Realistic Drift Game with ECC Visuals
import * as THREE from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { ECCPostProcessingManager } from './ECCPostProcessingManager.js';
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
        this.eccPostProcessing = null;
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

        // Skybox / environment
        this.skySphere = null;
        this.sunMesh = null;
        this.trackBarriers = null;
        this.trackLights = null;
        this.environmentProps = null;

        // ECC visual settings
        this.eccEnabled = true;
    }

    async init() {
        this.createRenderer();
        this.createScene();
        this.createCamera();
        this.createLights();
        this.createSkybox();
        this.createGround();
        this.createTrackEnvironment();
        this.physics = new PhysicsWorld();
        await this.physics.init();

        // ECC Post-processing (primary)
        this.eccPostProcessing = new ECCPostProcessingManager(
            this.renderer, this.scene, this.camera,
            {
                bloom: { strength: 1.4, radius: 0.7, threshold: 0.04 },
                chromaticAberration: { enabled: true, offset: 0.0025 },
                motionBlur: { enabled: true, intensity: 0.45, samples: 14 },
                colorGrade: { exposure: 1.15, contrast: 1.2, saturation: 1.2, warmth: 0.04 },
                vignette: { enabled: true, intensity: 0.45, radius: 1.15, feather: 1.3 },
                filmGrain: { enabled: true, intensity: 0.03 },
                depthOfField: { enabled: false, focalDistance: 20, focalLength: 0.05, aperture: 0.02 },
                ssao: { enabled: true, radius: 10, bias: 0.03, samples: 24 }
            }
        );

        // Fallback post-processing
        this.postProcessing = new PostProcessingManager(
            this.renderer, this.scene, this.camera,
            { bloomStrength: 1.3, bloomRadius: 0.5, bloomThreshold: 0.1 }
        );

        // Particle system
        this.particles = new ParticleSystem(this.scene, { maxParticles: 1500 });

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

        // Connect environment map to cars for reflections
        if (this.cars) {
            this.cars.setEnvironmentMap(this.environment.getTexture());
        }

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
            powerPreference: 'high-performance',
            precision: 'highp'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.shadowMap.autoUpdate = false;
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.4;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        document.getElementById('game-container').appendChild(this.renderer.domElement);
    }

    createScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a0f);
        this.scene.fog = new THREE.FogExp2(0x0a0a0f, 0.0025);
    }

    createCamera() {
        this.camera = new THREE.PerspectiveCamera(
            65,
            window.innerWidth / window.innerHeight,
            0.1,
            3000
        );
        this.camera.position.set(0, 6, -12);
    }

    createLights() {
        // Ambient light - soft base
        this.ambientLight = new THREE.AmbientLight(0x444466, 0.4);
        this.scene.add(this.ambientLight);

        // Sun / directional light - strong, high quality shadows
        this.sunLight = new THREE.DirectionalLight(0xffeecc, 3.0);
        this.sunLight.position.set(100, 200, 50);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.width = 4096;
        this.sunLight.shadow.mapSize.height = 4096;
        this.sunLight.shadow.camera.near = 0.5;
        this.sunLight.shadow.camera.far = 1500;
        this.sunLight.shadow.camera.left = -300;
        this.sunLight.shadow.camera.right = 300;
        this.sunLight.shadow.camera.top = 300;
        this.sunLight.shadow.camera.bottom = -300;
        this.sunLight.shadow.bias = -0.0005;
        this.sunLight.shadow.normalBias = 0.02;
        this.sunLight.shadow.autoUpdate = false;
        this.scene.add(this.sunLight);

        // Sun visual (glowing orb)
        const sunGeo = new THREE.SphereGeometry(8, 32, 32);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xffeecc });
        this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
        this.sunMesh.position.copy(this.sunLight.position);
        this.scene.add(this.sunMesh);

        // Fill lights for softer shadows
        const fill1 = new THREE.DirectionalLight(0x4466ff, 0.25);
        fill1.position.set(-100, 80, -100);
        this.scene.add(fill1);

        const fill2 = new THREE.DirectionalLight(0xff4444, 0.15);
        fill2.position.set(100, 80, 100);
        this.scene.add(fill2);

        // Hemisphere light for environment bounce
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444466, 0.6);
        this.scene.add(hemiLight);

        // Practical area lights for atmosphere
        const areaLight = new THREE.RectAreaLight(0xffffff, 8, 80, 50);
        areaLight.position.set(0, 40, -60);
        areaLight.lookAt(0, 0, 0);
        this.scene.add(areaLight);

        // Track floodlights (night racing)
        this.trackLights = [];
        const lightPositions = [
            [-80, 25, -80], [80, 25, -80], [-80, 25, 80], [80, 25, 80],
            [-120, 25, 0], [120, 25, 0], [0, 25, -120], [0, 25, 120]
        ];
        lightPositions.forEach((pos, i) => {
            const light = new THREE.SpotLight(0xffffff, 2, 200, Math.PI / 6, 0.5, 1);
            light.position.set(pos[0], pos[1], pos[2]);
            light.lookAt(0, 0, 0);
            light.castShadow = true;
            light.shadow.mapSize.width = 1024;
            light.shadow.mapSize.height = 1024;
            this.scene.add(light);

            // Light fixture visual
            const fixtureGeo = new THREE.CylinderGeometry(0.5, 0.3, 1, 8);
            const fixtureMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
            const fixture = new THREE.Mesh(fixtureGeo, fixtureMat);
            fixture.position.set(pos[0], pos[1], pos[2]);
            fixture.lookAt(0, 0, 0);
            this.scene.add(fixture);

            this.trackLights.push({ light, fixture });
        });
    }

    createSkybox() {
        // Procedural sky sphere with gradient
        const skyGeo = new THREE.SphereGeometry(1000, 64, 64);
        skyGeo.scale(-1, 1, 1);

        // Create gradient material using vertex colors
        const skyVert = `
            varying vec3 vWorldPosition;
            void main() {
                vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `;

        const skyFrag = `
            uniform vec3 topColor;
            uniform vec3 bottomColor;
            uniform float offset;
            uniform float sunIntensity;
            varying vec3 vWorldPosition;
            void main() {
                float h = normalize(vWorldPosition).y;
                float t = smoothstep(-0.2, 0.8, h * 1.5 + offset);
                vec3 color = mix(bottomColor, topColor, t);
                
                // Sun glow
                vec3 sunDir = normalize(vec3(0.4, 0.8, 0.3));
                float sunGlow = pow(max(dot(normalize(vWorldPosition), sunDir), 0.0), 64.0);
                color += sunGlow * sunIntensity * 3.0;
                
                gl_FragColor = vec4(color, 1.0);
            }
        `;

        const skyMat = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(0x446688) },
                bottomColor: { value: new THREE.Color(0x0a0a0f) },
                offset: { value: 0.0 },
                sunIntensity: { value: 1.0 }
            },
            vertexShader: skyVert,
            fragmentShader: skyFrag,
            side: THREE.BackSide,
            depthWrite: false
        });

        this.skySphere = new THREE.Mesh(skyGeo, skyMat);
        this.scene.add(this.skySphere);
    }

    createGround() {
        const groundGeo = new THREE.PlaneGeometry(4000, 4000, 256, 256);
        const groundMat = new THREE.MeshStandardMaterial({
            color: 0x161625,
            roughness: 0.85,
            metalness: 0.1,
            envMapIntensity: 1.0
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        ground.name = 'ground';
        this.scene.add(ground);

        // Track surface markings
        const trackMarkGeo = new THREE.RingGeometry(50, 480, 64);
        trackMarkGeo.rotateX(-Math.PI / 2);
        const trackMarkMat = new THREE.MeshBasicMaterial({
            color: 0x3a3a4a,
            transparent: true,
            opacity: 0.6
        });
        const trackMark = new THREE.Mesh(trackMarkGeo, trackMarkMat);
        trackMark.position.y = 0.05;
        trackMark.name = 'track-marks';
        this.scene.add(trackMark);

        // Kerbs / curbing
        const kerbGeo = new THREE.RingGeometry(480, 495, 128);
        kerbGeo.rotateX(-Math.PI / 2);
        const kerbMat = new THREE.MeshStandardMaterial({
            color: 0xff0000,
            roughness: 0.6,
            metalness: 0.1
        });
        const kerb = new THREE.Mesh(kerbGeo, kerbMat);
        kerb.position.y = 0.02;
        kerb.name = 'kerb';
        this.scene.add(kerb);

        const gridHelper = new THREE.GridHelper(4000, 400, 0x333355, 0x1a1a2e);
        gridHelper.position.y = 0.02;
        this.scene.add(gridHelper);
    }

    createTrackEnvironment() {
        // Track barriers / tire walls
        const barrierGroup = new THREE.Group();
        const barrierGeo = new THREE.BoxGeometry(2, 1, 4);
        const barrierMat = new THREE.MeshStandardMaterial({
            color: 0x222222,
            roughness: 0.8,
            metalness: 0.2
        });

        // Place barriers around track perimeter
        const barrierCount = 64;
        const trackRadius = 450;
        for (let i = 0; i < barrierCount; i++) {
            const angle = (i / barrierCount) * Math.PI * 2;
            const x = Math.cos(angle) * trackRadius;
            const z = Math.sin(angle) * trackRadius;

            const barrier = new THREE.Mesh(barrierGeo, barrierMat);
            barrier.position.set(x, 0.5, z);
            barrier.rotation.y = angle;
            barrier.castShadow = true;
            barrier.receiveShadow = true;
            barrierGroup.add(barrier);

            // Tire stack on top
            const tireGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.4, 16);
            const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
            const tire = new THREE.Mesh(tireGeo, tireMat);
            tire.position.set(0, 0.7, 0);
            tire.castShadow = true;
            barrier.add(tire);
        }
        this.trackBarriers = barrierGroup;
        this.scene.add(barrierGroup);

        // Environment props (cones, signs, etc.)
        const propsGroup = new THREE.Group();
        for (let i = 0; i < 40; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = 300 + Math.random() * 100;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;

            // Random prop: cone or light pole
            if (Math.random() > 0.5) {
                // Traffic cone
                const coneGeo = new THREE.ConeGeometry(0.4, 1, 8);
                coneGeo.translate(0, 0.5, 0);
                const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6600 });
                const cone = new THREE.Mesh(coneGeo, coneMat);
                cone.position.set(x, 0.5, z);
                cone.castShadow = true;
                propsGroup.add(cone);
            } else {
                // Light pole
                const poleGeo = new THREE.CylinderGeometry(0.15, 0.15, 8, 8);
                const poleMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
                const pole = new THREE.Mesh(poleGeo, poleMat);
                pole.position.set(x, 4, z);
                pole.castShadow = true;
                propsGroup.add(pole);
            }
        }
        this.environmentProps = propsGroup;
        this.scene.add(propsGroup);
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

        // Update skybox colors based on time of day
        this.updateSkybox(delta);

        // Update track lights based on time of day
        this.updateTrackLights();

        // Update environment map for reflections
        if (this.environment) {
            this.environment.update();
        }

        // Update sun mesh position
        if (this.sunMesh && this.sunLight) {
            this.sunMesh.position.copy(this.sunLight.position);
        }

        this.render();
    }

    updateSkybox(delta) {
        if (!this.skySphere) return;

        const timeOfDay = this.weather.getTimeOfDay();
        const skyMat = this.skySphere.material;

        let topColor, bottomColor, sunIntensity, offset;
        switch (timeOfDay) {
            case 'day':
                topColor = new THREE.Color(0x446688);
                bottomColor = new THREE.Color(0x1a2a4a);
                sunIntensity = 1.0;
                offset = 0.1;
                break;
            case 'sunset':
                topColor = new THREE.Color(0xff6644);
                bottomColor = new THREE.Color(0x2a1a1a);
                sunIntensity = 0.6;
                offset = 0.3;
                break;
            case 'night':
                topColor = new THREE.Color(0x0a0a1a);
                bottomColor = new THREE.Color(0x05050a);
                sunIntensity = 0.05;
                offset = 0.0;
                break;
            case 'dawn':
            default:
                topColor = new THREE.Color(0xffaa66);
                bottomColor = new THREE.Color(0x1a2a4a);
                sunIntensity = 0.4;
                offset = 0.2;
                break;
        }

        skyMat.uniforms['topColor'].value.lerp(topColor, delta * 0.5);
        skyMat.uniforms['bottomColor'].value.lerp(bottomColor, delta * 0.5);
        skyMat.uniforms['sunIntensity'].value = sunIntensity;
        skyMat.uniforms['offset'].value = offset;
    }

    updateTrackLights() {
        const timeOfDay = this.weather.getTimeOfDay();
        const isNight = timeOfDay === 'night';
        const intensity = isNight ? 3.0 : 0.1;

        this.trackLights.forEach(({ light }) => {
            light.intensity = intensity;
        });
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
        if (this.eccEnabled && this.eccPostProcessing) {
            this.eccPostProcessing.render(this.clock.getDelta());
        } else if (this.postProcessing) {
            this.postProcessing.render(this.clock.getDelta());
        } else {
            this.renderer.render(this.scene, this.camera);
        }
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        if (this.eccPostProcessing) {
            this.eccPostProcessing.setSize(window.innerWidth, window.innerHeight);
        }
        if (this.postProcessing) {
            this.postProcessing.setSize(window.innerWidth, window.innerHeight);
        }
    }

    initRubberMarks() {
        const markGeo = new THREE.PlaneGeometry(0.8, 1.6);
        markGeo.rotateX(-Math.PI / 2);
        const markMat = new THREE.MeshBasicMaterial({
            color: 0x1a1a1a,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
            depthTest: false
        });
        this.rubberMarkMesh = new THREE.InstancedMesh(markGeo, markMat, 1000);
        this.rubberMarkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        this.rubberMarkMesh.frustumCulled = false;
        this.scene.add(this.rubberMarkMesh);

        this._markDummy = new THREE.Object3D();
        this._markCount = 0;
    }

    initDriftTrail() {
        const trailGeo = new THREE.BufferGeometry();
        const maxPoints = 300;
        const positions = new Float32Array(maxPoints * 3);
        const colors = new Float32Array(maxPoints * 3);
        trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        trailGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const trailMat = new THREE.LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: 0.8,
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
            if (!this._trailLastPoint || pos.distanceTo(this._trailLastPoint) > 0.5) {
                this._driftTrailPoints.push({ x: pos.x, y: pos.y + 0.15, z: pos.z });
                this._trailLastPoint = pos.clone();
            }
        } else {
            if (this._driftTrailPoints.length > 0) {
                this._driftTrailPoints.shift();
            }
        }

        const maxLen = 150;
        while (this._driftTrailPoints.length > maxLen) {
            this._driftTrailPoints.shift();
        }

        const count = this._driftTrailPoints.length;
        this._trailPointCount = count;
        if (count > 1) {
            for (let i = 0; i < count; i++) {
                const p = this._driftTrailPoints[i];
                const i3 = i * 3;
                this._trailPositions[i3] = p.x;
                this._trailPositions[i3 + 1] = p.y;
                this._trailPositions[i3 + 2] = p.z;

                const t = i / (count - 1);
                const intensity = isDrifting ? 1 : t * 0.3;
                this._trailColors[i3] = 0 * intensity;
                this._trailColors[i3 + 1] = 1 * intensity;
                this._trailColors[i3 + 2] = 1 * intensity;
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

            dummy.position.set(mark.x, 0.02, mark.z);
            dummy.rotation.y = (Math.random() - 0.5) * 0.3;
            dummy.scale.setScalar(mark.intensity * 0.8 + 0.2);
            dummy.updateMatrix();
            this.rubberMarkMesh.setMatrixAt(count, dummy.matrix);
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
        this.lastDriftTime = 0;
        this.conesHit = 0;
        this.currentLap = 0;
        this.lapTime = 0;

        if (this.audio) this.audio.init();
        if (this.telemetry) this.telemetry.start();
    }

    endSession() {
        this.sessionActive = false;
        if (this.telemetry) this.telemetry.stop();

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
        if (this.eccPostProcessing) this.eccPostProcessing.dispose();
        if (this.postProcessing) this.postProcessing.dispose();
        if (this.particles) this.particles.dispose();
        if (this.weather) this.weather.dispose();
        if (this.audio) this.audio.dispose();
        if (this.renderer) this.renderer.dispose();
    }
}
