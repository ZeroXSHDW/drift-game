// VR/WebXR Support System for Drift Game
// Immersive VR driving with hand tracking, cockpit view, comfort options

import * as THREE from 'three';

export class VRSystem {
    constructor(game, options = {}) {
        this.game = game;
        this.options = {
            enabled: true,
            autoEnter: false,
            // Rendering
            framebufferScale: 1.0,
            foveation: 0.5, // 0-1, center sharpness
            // Comfort
            vignetteEnabled: true,
            vignetteIntensity: 0.3,
            snapTurnEnabled: true,
            snapTurnAngle: 45, // degrees
            snapTurnCooldown: 0.3,
            // Cockpit
            cockpitCamera: true,
            headPositionOffset: new THREE.Vector3(0, 1.1, 0.2),
            // Controllers
            handModels: true,
            steeringWheelModel: true,
            hapticFeedback: true,
            // UI
            vrUIEnabled: true,
            uiDistance: 2.0,
            uiScale: 0.001,
            // Performance
            maxFrameRate: 90,
            adaptiveQuality: true,
            ...options,
        };

        this.renderer = game.renderer;
        this.scene = game.scene;
        this.camera = game.camera;

        // XR state
        this.xrSession = null;
        this.xrReferenceSpace = null;
        this.xrInputSources = [];
        this.isPresenting = false;
        this.isSupported = false;

        // VR Camera
        this.vrCamera = null;
        this.vrCameraRig = null;

        // Controllers
        this.controllers = [];
        this.controllerGrips = [];
        this.controllerModels = [];

        // Cockpit
        this.cockpitCamera = null;
        this.steeringWheel = null;
        this.dashboard = null;

        // Comfort
        this.vignetteMesh = null;
        this.lastSnapTurn = 0;
        this.snapTurnDirection = 0;

        // UI
        this.vrUI = null;
        this.uiPanels = new Map();

        // Telemetry for VR
        this.vrTelemetry = {
            frameTime: 0,
            gpuTime: 0,
            cpuTime: 0,
            fps: 0,
            reprojectionRate: 0,
        };

        // Callbacks
        this.onSessionStart = null;
        this.onSessionEnd = null;
        this.onInputSourceChange = null;
    }

    async init() {
        if (!this.options.enabled) {
            return false;
        }

        // Check WebXR support
        if (!navigator.xr) {
            console.warn('WebXR not supported in this browser');
            return false;
        }

        try {
            this.isSupported = await navigator.xr.isSessionSupported('immersive-vr');
            if (!this.isSupported) {
                console.warn('Immersive VR not supported');
                return false;
            }

            // Configure renderer for XR
            this.renderer.xr.enabled = true;
            this.renderer.xr.setReferenceSpaceType('local-floor');
            this.renderer.xr.setFramebufferScaleFactor(this.options.framebufferScale);
            this.renderer.xr.foveation = this.options.foveation;

            // Create VR camera rig
            this.createVRCameraRig();

            // Create comfort vignette
            this.createComfortVignette();

            // Create VR UI
            this.createVRUI();

            // Event listeners
            this.setupEventListeners();

            console.warn('VRSystem initialized successfully');
            return true;
        } catch (error) {
            console.error('VRSystem initialization failed:', error);
            return false;
        }
    }

    createVRCameraRig() {
        // VR Camera rig (parent of XR camera)
        this.vrCameraRig = new THREE.Group();
        this.vrCameraRig.name = 'VRCameraRig';
        this.scene.add(this.vrCameraRig);

        // The XR camera will be created by renderer.xr.getCamera()
        // We just need to ensure our scene is rendered from it

        // Cockpit camera (for seated experience)
        this.cockpitCamera = new THREE.PerspectiveCamera(
            90, // Wide FOV for VR
            this.renderer.domElement.width / this.renderer.domElement.height,
            0.05, // Very close near plane for dashboard
            1000
        );
        this.cockpitCamera.name = 'VRCockpitCamera';
    }

    createComfortVignette() {
        // Vignette shader for comfort (reduces motion sickness)
        const vignetteGeo = new THREE.PlaneGeometry(2, 2);
        const vignetteMaterial = new THREE.ShaderMaterial({
            uniforms: {
                intensity: { value: this.options.vignetteIntensity },
                center: { value: new THREE.Vector2(0.5, 0.5) },
                radius: { value: 0.8 },
                feather: { value: 0.3 },
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float intensity;
                uniform vec2 center;
                uniform float radius;
                uniform float feather;
                varying vec2 vUv;
                void main() {
                    float dist = length(vUv - center);
                    float vignette = smoothstep(radius, radius + feather, dist);
                    gl_FragColor = vec4(0.0, 0.0, 0.0, vignette * intensity);
                }
            `,
            transparent: true,
            depthWrite: false,
            depthTest: false,
        });

        this.vignetteMesh = new THREE.Mesh(vignetteGeo, vignetteMaterial);
        this.vignetteMesh.renderOrder = 999; // Render last
        this.vignetteMesh.visible = this.options.vignetteEnabled;
    }

    createVRUI() {
        // VR UI system - panels that float in space
        this.vrUI = new THREE.Group();
        this.vrUI.name = 'VRUI';

        // Main menu panel
        this.createUIPanel('mainMenu', {
            width: 1.2,
            height: 0.9,
            position: new THREE.Vector3(0, -0.2, -1.5),
            rotation: new THREE.Euler(0.2, 0, 0),
        });

        // HUD panel (speed, rpm, gear)
        this.createUIPanel('hud', {
            width: 0.8,
            height: 0.4,
            position: new THREE.Vector3(-0.5, -0.3, -0.8),
            rotation: new THREE.Euler(0.3, 0, 0),
        });

        // Telemetry panel
        this.createUIPanel('telemetry', {
            width: 1.0,
            height: 1.2,
            position: new THREE.Vector3(0.7, 0, -1.0),
            rotation: new THREE.Euler(0, -0.3, 0),
        });

        // Settings panel
        this.createUIPanel('settings', {
            width: 1.0,
            height: 1.0,
            position: new THREE.Vector3(0, 0, -1.5),
            rotation: new THREE.Euler(0.1, 0, 0),
        });

        this.vrUI.visible = false;
        this.scene.add(this.vrUI);
    }

    createUIPanel(id, options) {
        const { width = 1, height = 1, position, rotation } = options;

        const panel = new THREE.Group();
        panel.name = `UIPanel_${id}`;

        // Background
        const bgGeo = new THREE.PlaneGeometry(width, height);
        const bgMat = new THREE.MeshStandardMaterial({
            color: 0x111111,
            roughness: 0.2,
            metalness: 0.8,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
        });
        const bg = new THREE.Mesh(bgGeo, bgMat);
        panel.add(bg);

        // Border
        const borderGeo = new THREE.EdgesGeometry(bgGeo);
        const borderMat = new THREE.LineBasicMaterial({ color: 0xff6b35, linewidth: 2 });
        const border = new THREE.LineSegments(borderGeo, borderMat);
        panel.add(border);

        // Content canvas (for dynamic content)
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = Math.round((1024 * height) / width);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;

        const contentGeo = new THREE.PlaneGeometry(width * 0.95, height * 0.95);
        const contentMat = new THREE.MeshBasicMaterial({
            map: texture,
            transparent: true,
            side: THREE.DoubleSide,
        });
        const content = new THREE.Mesh(contentGeo, contentMat);
        content.position.z = 0.01;
        panel.add(content);

        panel.userData = {
            canvas,
            context: canvas.getContext('2d'),
            texture,
            contentMesh: content,
            width,
            height,
            visible: false,
        };

        if (position) {
            panel.position.copy(position);
        }
        if (rotation) {
            panel.rotation.copy(rotation);
        }

        this.vrUI.add(panel);
        this.uiPanels.set(id, panel);

        return panel;
    }

    updateUIPanel(id, drawFn) {
        const panel = this.uiPanels.get(id);
        if (!panel) {
            return;
        }

        const { context, texture, canvas } = panel.userData;
        if (drawFn) {
            drawFn(context, canvas.width, canvas.height);
        }
        texture.needsUpdate = true;
    }

    showUIPanel(id, visible = true) {
        const panel = this.uiPanels.get(id);
        if (panel) {
            panel.visible = visible;
            panel.userData.visible = visible;
        }
    }

    setupEventListeners() {
        // Renderer XR events
        this.renderer.xr.addEventListener('sessionstart', e => this.onSessionStartHandler(e));
        this.renderer.xr.addEventListener('sessionend', e => this.onSessionEndHandler(e));
        this.renderer.xr.addEventListener('inputsourceschange', e => this.onInputSourcesChange(e));

        // Window events
        window.addEventListener('vrdisplayactivate', () => this.onDisplayActivate());
        window.addEventListener('vrdisplaydeactivate', () => this.onDisplayDeactivate());
    }

    async startSession() {
        if (!this.isSupported || this.isPresenting) {
            return false;
        }

        try {
            this.xrSession = await navigator.xr.requestSession('immersive-vr', {
                requiredFeatures: ['local-floor', 'hand-tracking'],
                optionalFeatures: ['bounded-floor', 'layers', 'depth-sensing', 'hit-test'],
                depthSensing: {
                    usagePreference: ['cpu-optimized'],
                    dataFormatPreference: ['luminance-alpha'],
                },
            });

            this.renderer.xr.setSession(this.xrSession);
            this.isPresenting = true;

            // Get reference space
            this.xrReferenceSpace = await this.xrSession.requestReferenceSpace('local-floor');

            // Setup controllers
            this.setupControllers();

            // Add vignette to XR camera
            const xrCamera = this.renderer.xr.getCamera();
            if (xrCamera) {
                xrCamera.add(this.vignetteMesh);
            }

            // Show VR UI
            this.vrUI.visible = true;
            this.showUIPanel('mainMenu', true);

            if (this.onSessionStart) {
                this.onSessionStart(this.xrSession);
            }

            console.warn('VR Session started');
            return true;
        } catch (error) {
            console.error('Failed to start VR session:', error);
            return false;
        }
    }

    async endSession() {
        if (!this.isPresenting || !this.xrSession) {
            return;
        }

        try {
            await this.xrSession.end();
            this.renderer.xr.setSession(null);
            this.isPresenting = false;
            this.xrSession = null;
            this.xrReferenceSpace = null;

            // Remove vignette
            const xrCamera = this.renderer.xr.getCamera();
            if (xrCamera && this.vignetteMesh.parent === xrCamera) {
                xrCamera.remove(this.vignetteMesh);
            }

            // Hide VR UI
            this.vrUI.visible = false;
            this.uiPanels.forEach(panel => (panel.visible = false));

            // Cleanup controllers
            this.cleanupControllers();

            if (this.onSessionEnd) {
                this.onSessionEnd();
            }

            console.warn('VR Session ended');
        } catch (error) {
            console.error('Failed to end VR session:', error);
        }
    }

    setupControllers() {
        this.xrInputSources = this.renderer.xr.getSession().inputSources;

        this.xrInputSources.forEach(source => this.addController(source));
    }

    addController(inputSource) {
        const controller = this.renderer.xr.getController(
            inputSource.gamepad ? 0 : this.controllers.length
        );
        controller.userData.inputSource = inputSource;
        controller.userData.handedness = inputSource.handedness; // 'left', 'right', 'none'

        // Add grip (for hand models)
        const grip = this.renderer.xr.getControllerGrip(
            inputSource.gamepad ? 0 : this.controllerGrips.length
        );
        grip.userData.inputSource = inputSource;

        // Create controller model
        if (this.options.handModels) {
            this.createControllerModel(controller, inputSource.handedness);
        }

        // Create steering wheel for right hand (or both)
        if (
            this.options.steeringWheelModel &&
            (inputSource.handedness === 'right' || inputSource.handedness === 'none')
        ) {
            this.createSteeringWheel(controller);
        }

        // Add event listeners
        controller.addEventListener('selectstart', e => this.onSelectStart(e));
        controller.addEventListener('selectend', e => this.onSelectEnd(e));
        controller.addEventListener('squeezestart', e => this.onSqueezeStart(e));
        controller.addEventListener('squeezeend', e => this.onSqueezeEnd(e));
        controller.addEventListener('thumbstick', e => this.onThumbstick(e));
        controller.addEventListener('touchpad', e => this.onTouchpad(e));

        this.scene.add(controller);
        this.scene.add(grip);

        this.controllers.push(controller);
        this.controllerGrips.push(grip);

        if (this.onInputSourceChange) {
            this.onInputSourceChange('add', inputSource);
        }
    }

    createControllerModel(controller, handedness) {
        // Simple controller model (can be replaced with glTF models)
        const model = new THREE.Group();
        model.name = `ControllerModel_${handedness}`;

        // Main body
        const bodyGeo = new THREE.BoxGeometry(0.04, 0.14, 0.06);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x222222,
            roughness: 0.3,
            metalness: 0.7,
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.set(0, -0.05, 0);
        model.add(body);

        // Trigger
        const triggerGeo = new THREE.BoxGeometry(0.015, 0.04, 0.02);
        const trigger = new THREE.Mesh(triggerGeo, bodyMat);
        trigger.position.set(handedness === 'left' ? -0.02 : 0.02, 0.01, 0.04);
        trigger.rotation.x = -0.3;
        trigger.userData.isTrigger = true;
        model.add(trigger);

        // Grip button
        const gripBtnGeo = new THREE.CylinderGeometry(0.01, 0.01, 0.02, 8);
        const gripBtn = new THREE.Mesh(gripBtnGeo, bodyMat);
        gripBtn.position.set(handedness === 'left' ? -0.03 : 0.03, -0.03, 0.01);
        gripBtn.rotation.x = Math.PI / 2;
        gripBtn.userData.isGrip = true;
        model.add(gripBtn);

        // Thumbstick
        const stickGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.025, 8);
        const stickMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
        const stick = new THREE.Mesh(stickGeo, stickMat);
        stick.position.set(0, 0.08, -0.01);
        stick.userData.isThumbstick = true;
        model.add(stick);

        // Buttons (A, B, X, Y)
        const buttonGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.004, 16);
        const buttonMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
        ['A', 'B', 'X', 'Y'].forEach((label, i) => {
            const btn = new THREE.Mesh(buttonGeo, buttonMat);
            const angle = (i - 1.5) * 0.5;
            btn.position.set(Math.sin(angle) * 0.025, 0.06, Math.cos(angle) * 0.025);
            btn.userData.buttonLabel = label;
            model.add(btn);
        });

        // Haptic feedback visual
        const hapticRingGeo = new THREE.RingGeometry(0.015, 0.02, 16);
        const hapticRingMat = new THREE.MeshBasicMaterial({
            color: 0xff6b35,
            transparent: true,
            opacity: 0,
            side: THREE.DoubleSide,
        });
        const hapticRing = new THREE.Mesh(hapticRingGeo, hapticRingMat);
        hapticRing.position.set(0, -0.07, 0.031);
        hapticRing.rotation.x = -Math.PI / 2;
        hapticRing.userData.isHapticRing = true;
        model.add(hapticRing);

        controller.add(model);
        this.controllerModels.push({ controller, model, handedness });
    }

    createSteeringWheel(controller) {
        // Virtual steering wheel attached to controller
        const wheelGroup = new THREE.Group();
        wheelGroup.name = 'VirtualSteeringWheel';

        // Wheel rim
        const rimGeo = new THREE.TorusGeometry(0.18, 0.015, 8, 32);
        const rimMat = new THREE.MeshStandardMaterial({
            color: 0x111111,
            roughness: 0.4,
            metalness: 0.6,
        });
        const rim = new THREE.Mesh(rimGeo, rimMat);
        wheelGroup.add(rim);

        // Center hub
        const hubGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16);
        const hubMat = new THREE.MeshStandardMaterial({
            color: 0x333333,
            roughness: 0.3,
            metalness: 0.8,
        });
        const hub = new THREE.Mesh(hubGeo, hubMat);
        hub.rotation.x = Math.PI / 2;
        wheelGroup.add(hub);

        // Spokes
        for (let i = 0; i < 3; i++) {
            const spokeGeo = new THREE.BoxGeometry(0.01, 0.14, 0.01);
            const spoke = new THREE.Mesh(spokeGeo, hubMat);
            spoke.position.set(0, 0, 0);
            spoke.rotation.z = (i * Math.PI * 2) / 3;
            wheelGroup.add(spoke);
        }

        // Paddle shifters
        const paddleGeo = new THREE.BoxGeometry(0.05, 0.04, 0.008);
        const paddleMat = new THREE.MeshStandardMaterial({
            color: 0x222222,
            roughness: 0.2,
            metalness: 0.9,
        });
        ['left', 'right'].forEach((side, _i) => {
            const paddle = new THREE.Mesh(paddleGeo, paddleMat);
            paddle.position.set(side === 'left' ? -0.12 : 0.12, 0.16, 0);
            paddle.rotation.x = -0.3;
            paddle.userData.paddleSide = side;
            wheelGroup.add(paddle);
        });

        // Position wheel in front of controller
        wheelGroup.position.set(0, 0, -0.25);
        wheelGroup.rotation.x = -Math.PI / 2; // Horizontal

        controller.add(wheelGroup);
        this.steeringWheel = wheelGroup;
    }

    cleanupControllers() {
        this.controllers.forEach(controller => {
            this.scene.remove(controller);
        });
        this.controllerGrips.forEach(grip => {
            this.scene.remove(grip);
        });
        this.controllers = [];
        this.controllerGrips = [];
        this.controllerModels = [];
        this.steeringWheel = null;
    }

    onSelectStart(event) {
        const controller = event.target;
        const _handedness = controller.userData.handedness;

        // Trigger haptic
        if (this.options.hapticFeedback && controller.gamepad) {
            controller.gamepad.hapticActuators?.[0]?.pulse(0.3, 50);
            this.showHapticRing(controller, 0.3);
        }

        // UI interaction
        this.checkUIInteraction(controller);
    }

    onSelectEnd(_event) {
        // Release
    }

    onSqueezeStart(event) {
        const controller = event.target;
        // Grip button - could be used for handbrake
        if (controller.userData.handedness === 'left') {
            this.game.input?.setHandbrake?.(true);
        }
    }

    onSqueezeEnd(event) {
        const controller = event.target;
        if (controller.userData.handedness === 'left') {
            this.game.input?.setHandbrake?.(false);
        }
    }

    onThumbstick(event) {
        const controller = event.target;
        const { x, y } = event.values;

        // Right thumbstick - snap turning
        if (controller.userData.handedness === 'right' && this.options.snapTurnEnabled) {
            const now = performance.now() / 1000;
            if (Math.abs(x) > 0.7 && now - this.lastSnapTurn > this.options.snapTurnCooldown) {
                this.snapTurnDirection = x > 0 ? 1 : -1;
                this.performSnapTurn();
                this.lastSnapTurn = now;
            }
        }

        // Left thumbstick - throttle/brake (alternative to triggers)
        if (controller.userData.handedness === 'left') {
            this.game.input?.setThrottle?.(Math.max(0, y));
            this.game.input?.setBrake?.(Math.max(0, -y));
        }
    }

    onTouchpad(event) {
        // Touchpad for UI navigation
        this.checkUIInteraction(event.target, event.values);
    }

    performSnapTurn() {
        if (!this.vrCameraRig) {
            return;
        }

        const angle = THREE.MathUtils.degToRad(this.options.snapTurnAngle * this.snapTurnDirection);
        this.vrCameraRig.rotation.y += angle;

        // Haptic feedback
        this.controllers.forEach(c => {
            if (c.userData.handedness === 'right' && c.gamepad) {
                c.gamepad.hapticActuators?.[0]?.pulse(0.2, 30);
            }
        });

        // Comfort vignette pulse
        if (this.vignetteMesh) {
            this.vignetteMesh.material.uniforms.intensity.value =
                this.options.vignetteIntensity * 2;
            setTimeout(() => {
                if (this.vignetteMesh) {
                    this.vignetteMesh.material.uniforms.intensity.value =
                        this.options.vignetteIntensity;
                }
            }, 100);
        }
    }

    showHapticRing(controller, intensity) {
        controller.traverse(obj => {
            if (obj.userData.isHapticRing) {
                obj.material.opacity = intensity;
                obj.material.color.setHSL(0.05, 1, 0.5);
                setTimeout(() => {
                    obj.material.opacity = 0;
                }, 100);
            }
        });
    }

    checkUIInteraction(controller, _touchpad = null) {
        // Raycast from controller to UI panels
        const tempMatrix = new THREE.Matrix4();
        tempMatrix.identity().extractRotation(controller.matrixWorld);
        const raycaster = new THREE.Raycaster();
        raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
        raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);

        this.uiPanels.forEach((panel, id) => {
            if (!panel.visible) {
                return;
            }
            const intersects = raycaster.intersectObject(panel, true);
            if (intersects.length > 0) {
                // Hit UI panel
                const uv = intersects[0].uv;
                this.handleUIInteraction(id, uv, controller, intersects[0].object);
            }
        });
    }

    handleUIInteraction(panelId, uv, _controller, _target) {
        // Handle UI button presses, sliders, etc.
        console.warn(`UI Interaction: ${panelId}`, uv);
    }

    updateUIPanels(_delta) {
        // Update HUD panel with real-time data
        this.updateUIPanel('hud', (ctx, w, h) => {
            const vehicle = this.game.physics?.getVehicle?.();
            if (!vehicle) {
                return;
            }

            ctx.clearRect(0, 0, w, h);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 48px Arial';

            const speed = vehicle.getSpeedKmh?.() || 0;
            ctx.fillText(`${Math.round(speed)}`, 20, 60);
            ctx.font = '24px Arial';
            ctx.fillStyle = '#888';
            ctx.fillText('km/h', 20, 90);

            const rpm = vehicle.getRPM?.() || 0;
            ctx.fillStyle = '#ff6b35';
            ctx.font = 'bold 36px Arial';
            ctx.fillText(`${(rpm / 1000).toFixed(1)}k`, w - 150, 60);

            const gear = vehicle.getGear?.() || 0;
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 60px Arial';
            ctx.fillText(gear === 0 ? 'N' : gear === -1 ? 'R' : gear.toString(), w / 2 - 15, 80);
        });

        // Update telemetry panel
        this.updateUIPanel('telemetry', (ctx, w, h) => {
            ctx.clearRect(0, 0, w, h);
            ctx.fillStyle = '#fff';
            ctx.font = '18px Arial';
            ctx.fillText('VR Telemetry', 20, 30);
            ctx.fillStyle = '#888';
            ctx.font = '16px Arial';
            ctx.fillText(`FPS: ${Math.round(this.vrTelemetry.fps)}`, 20, 60);
            ctx.fillText(`Frame: ${this.vrTelemetry.frameTime.toFixed(1)}ms`, 20, 85);
            ctx.fillText(
                `Reproj: ${(this.vrTelemetry.reprojectionRate * 100).toFixed(1)}%`,
                20,
                110
            );
        });
    }

    update(delta) {
        if (!this.isPresenting) {
            return;
        }

        // Update controllers
        this.updateControllers(delta);

        // Update steering wheel visual
        this.updateSteeringWheel();

        // Update UI panels
        this.updateUIPanels(delta);

        // Update vignette based on speed/acceleration
        this.updateComfortVignette(delta);

        // Update VR telemetry
        this.updateVRTelemetry(delta);
    }

    updateControllers(_delta) {
        this.controllers.forEach(controller => {
            const inputSource = controller.userData.inputSource;
            if (!inputSource || !inputSource.gamepad) {
                return;
            }

            const gamepad = inputSource.gamepad;

            // Update thumbstick visual
            if (gamepad.axes.length >= 2) {
                controller.traverse(obj => {
                    if (obj.userData.isThumbstick) {
                        obj.position.x = gamepad.axes[0] * 0.01;
                        obj.position.y = 0.08 + gamepad.axes[1] * 0.005;
                    }
                });
            }

            // Update trigger visual
            if (gamepad.buttons.length > 0) {
                const triggerValue = gamepad.buttons[0]?.value || 0; // Trigger
                controller.traverse(obj => {
                    if (obj.userData.isTrigger) {
                        obj.rotation.x = -0.3 - triggerValue * 0.5;
                    }
                });
            }

            // Update grip button
            if (gamepad.buttons.length > 1) {
                const gripValue = gamepad.buttons[1]?.value || 0; // Grip
                controller.traverse(obj => {
                    if (obj.userData.isGrip) {
                        obj.scale.y = 1 - gripValue * 0.3;
                    }
                });
            }

            // Update buttons
            controller.traverse(obj => {
                if (obj.userData.buttonLabel) {
                    const btnIndex = ['A', 'B', 'X', 'Y'].indexOf(obj.userData.buttonLabel);
                    if (btnIndex >= 0 && gamepad.buttons[btnIndex + 2]) {
                        obj.position.y = 0.08 - gamepad.buttons[btnIndex + 2].value * 0.005;
                    }
                }
            });
        });
    }

    updateSteeringWheel() {
        if (!this.steeringWheel) {
            return;
        }

        const vehicle = this.game.physics?.getVehicle?.();
        if (!vehicle) {
            return;
        }

        // Rotate steering wheel based on vehicle steering
        const steerAngle = vehicle.steeringAngle || 0;
        this.steeringWheel.rotation.z = -steerAngle; // Negative for correct direction

        // Update paddle shifter positions
        this.steeringWheel.traverse(obj => {
            if (obj.userData.paddleSide) {
                const gear = vehicle.gear || 1;
                const prevGear = this.steeringWheel.userData.prevGear || gear;

                if (gear !== prevGear) {
                    // Animate paddle
                    const direction = gear > prevGear ? 1 : -1;
                    const paddleSide = obj.userData.paddleSide;
                    if (
                        (direction > 0 && paddleSide === 'right') ||
                        (direction < 0 && paddleSide === 'left')
                    ) {
                        obj.rotation.x = -0.5; // Pulled
                        setTimeout(() => {
                            obj.rotation.x = -0.3;
                        }, 100);
                    }
                }
                this.steeringWheel.userData.prevGear = gear;
            }
        });
    }

    updateComfortVignette(_delta) {
        if (!this.vignetteMesh || !this.options.vignetteEnabled) {
            return;
        }

        const vehicle = this.game.physics?.getVehicle?.();
        if (!vehicle) {
            return;
        }

        const speed = vehicle.velocity?.length() || 0;
        const lateralAccel = Math.abs(vehicle.acceleration?.x || 0);

        // Increase vignette during high lateral acceleration
        const baseIntensity = this.options.vignetteIntensity;
        const speedFactor = THREE.MathUtils.clamp(speed / 50, 0, 0.5);
        const accelFactor = THREE.MathUtils.clamp(lateralAccel / 15, 0, 0.5);

        this.vignetteMesh.material.uniforms.intensity.value =
            baseIntensity + speedFactor + accelFactor;
    }

    updateVRTelemetry(delta) {
        this.vrTelemetry.frameTime = delta * 1000;
        this.vrTelemetry.fps = 1 / delta;

        // Get GPU/CPU timing if available
        if (this.renderer.xr.getFrame()?.getViewerPose?.(this.xrReferenceSpace)) {
            // Could extract detailed timing from XRFrame
        }
    }

    // Event handlers
    onSessionStartHandler(_event) {
        console.warn('XR Session started');
    }

    onSessionEndHandler(_event) {
        console.warn('XR Session ended');
        this.isPresenting = false;
        this.xrSession = null;
        this.cleanupControllers();
        this.vrUI.visible = false;
    }

    onInputSourcesChange(event) {
        event.added.forEach(source => this.addController(source));
        event.removed.forEach(source => this.removeController(source));
    }

    removeController(inputSource) {
        const index = this.controllers.findIndex(c => c.userData.inputSource === inputSource);
        if (index >= 0) {
            this.scene.remove(this.controllers[index]);
            this.scene.remove(this.controllerGrips[index]);
            this.controllers.splice(index, 1);
            this.controllerGrips.splice(index, 1);
        }
    }

    onDisplayActivate() {
        if (this.options.autoEnter && !this.isPresenting) {
            this.startSession();
        }
    }

    onDisplayDeactivate() {
        // Don't auto-exit, let user decide
    }

    // Public API
    toggleVR() {
        if (this.isPresenting) {
            this.endSession();
        } else {
            this.startSession();
        }
    }

    setComfortOptions(options) {
        Object.assign(this.options, options);
        if (this.vignetteMesh) {
            this.vignetteMesh.visible = this.options.vignetteEnabled;
            this.vignetteMesh.material.uniforms.intensity.value = this.options.vignetteIntensity;
        }
    }

    setFramebufferScale(scale) {
        this.options.framebufferScale = THREE.MathUtils.clamp(scale, 0.5, 2.0);
        this.renderer.xr.setFramebufferScaleFactor(this.options.framebufferScale);
    }

    setFoveation(level) {
        this.options.foveation = THREE.MathUtils.clamp(level, 0, 1);
        this.renderer.xr.foveation = this.options.foveation;
    }

    getStatus() {
        return {
            supported: this.isSupported,
            presenting: this.isPresenting,
            controllers: this.controllers.length,
            framebufferScale: this.options.framebufferScale,
            foveation: this.options.foveation,
            comfort: {
                vignette: this.options.vignetteEnabled,
                snapTurn: this.options.snapTurnEnabled,
            },
        };
    }

    dispose() {
        if (this.isPresenting) {
            this.endSession();
        }

        this.renderer.xr.removeEventListener('sessionstart', this.onSessionStartHandler);
        this.renderer.xr.removeEventListener('sessionend', this.onSessionEndHandler);
        this.renderer.xr.removeEventListener('inputsourceschange', this.onInputSourcesChange);

        this.cleanupControllers();

        if (this.vrUI) {
            this.scene.remove(this.vrUI);
        }
        if (this.vrCameraRig) {
            this.scene.remove(this.vrCameraRig);
        }
        if (this.vignetteMesh) {
            this.vignetteMesh.geometry.dispose();
            this.vignetteMesh.material.dispose();
        }
        this.uiPanels.forEach(panel => {
            panel.userData.texture.dispose();
            panel.userData.contentMesh.geometry.dispose();
            panel.userData.contentMesh.material.dispose();
        });
    }
}
