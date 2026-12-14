// Photo Mode - Free camera, screenshot capture, filters
import * as THREE from 'three';

export class PhotoMode {
    constructor(game, options = {}) {
        this.game = game;
        this.options = {
            enabled: options.enabled !== false,
            ...options,
        };

        this.active = false;
        this.cameraPos = new THREE.Vector3(0, 5, -12);
        this.cameraTarget = new THREE.Vector3(0, 0, 0);
        this.cameraMode = 'orbit'; // orbit, free, follow, dolly
        this.orbitAngle = 0;
        this.orbitHeight = 5;
        this.orbitDistance = 12;
        this.fov = 70;
        this.exposure = 1.2;
        this.filter = 'none'; // none, warm, cool, cinematic, noir, vintage
        this.showHUD = false;
        this.showGrid = true;

        // Depth of Field
        this.dofEnabled = true;
        this.dofFocusDistance = 10;
        this.dofAperture = 2.8; // f-stop
        this.dofFocalLength = 50; // mm

        // Car posing
        this.poseEnabled = false;
        this.poseSteering = 0;
        this.poseWheelSpin = 0;
        this.poseSuspension = 0; // -1 to 1 (compressed to extended)
        this.poseBodyRoll = 0;

        // Camera dolly
        this.dollyPath = [];
        this.dollyProgress = 0;
        this.dollySpeed = 1;

        this.originalCamera = null;
        this.originalRenderer = null;
        this.originalPostProcessing = null;
    }

    activate() {
        if (!this.options.enabled) {
            return;
        }
        this.active = true;
        const vehicle = this.game.physics.getVehicle();
        if (vehicle && vehicle.position) {
            this.cameraPos.copy(vehicle.position).add(new THREE.Vector3(0, 5, -12));
            this.cameraTarget.copy(vehicle.position);
            this.dofFocusDistance = this.cameraPos.distanceTo(this.cameraTarget);
        }
        if (this.game.camera && this.game.renderer) {
            this.originalCamera = this.game.camera.clone();
            this.originalRenderer = { ...this.game.renderer };
            this.originalPostProcessing = this.game.postProcessing;
            this.originalBackground = this.game.scene.background;
            this.game.renderer.toneMappingExposure = this.exposure;
        }
        this.applyFilter();
        this.game.sessionActive = false;

        // Enable post-processing DOF if available
        if (this.game.postProcessing && this.game.postProcessing.enableDOF) {
            this.game.postProcessing.enableDOF(true);
            this.game.postProcessing.setDOFParams(
                this.dofFocusDistance,
                this.dofAperture,
                this.dofFocalLength
            );
        }
    }

    deactivate() {
        this.active = false;
        this.poseEnabled = false;
        if (this.originalCamera && this.game.camera) {
            this.game.camera.copy(this.originalCamera);
        }
        if (this.game.camera && this.game.renderer) {
            this.game.renderer.toneMappingExposure = 1.3;
        }
        if (this.game.scene) {
            if (this.originalBackground !== undefined) {
                this.game.scene.background = this.originalBackground;
            } else {
                this.game.scene.background = new THREE.Color(0x0a0a0f);
            }
        }

        // Disable post-processing DOF
        if (this.game.postProcessing && this.game.postProcessing.enableDOF) {
            this.game.postProcessing.enableDOF(false);
        }

        // Reset car pose
        const vehicle = this.game.physics.getVehicle();
        if (vehicle) {
            vehicle.steeringAngle = 0;
            vehicle.wheels.fl.steering = 0;
            vehicle.wheels.fr.steering = 0;
        }

        this.game.sessionActive = true;
    }

    toggle() {
        if (this.active) {
            this.deactivate();
        } else {
            this.activate();
        }
    }

    update(delta) {
        if (!this.active) {
            return;
        }

        const vehicle = this.game.physics.getVehicle();

        // Camera modes
        if (this.cameraMode === 'orbit' && vehicle && vehicle.position) {
            this.orbitAngle += 0.3 * delta;
            const x = vehicle.position.x + Math.cos(this.orbitAngle) * this.orbitDistance;
            const z = vehicle.position.z + Math.sin(this.orbitAngle) * this.orbitDistance;
            const y = vehicle.position.y + this.orbitHeight;
            this.cameraPos.set(x, y, z);
            this.cameraTarget.copy(vehicle.position);
            this.dofFocusDistance = this.cameraPos.distanceTo(this.cameraTarget);
        } else if (this.cameraMode === 'follow' && vehicle && vehicle.position) {
            // Follow behind vehicle
            const back = new THREE.Vector3(0, 0, 1).applyQuaternion(vehicle.quaternion).negate();
            const up = new THREE.Vector3(0, 1, 0);
            this.cameraPos
                .copy(vehicle.position)
                .addScaledVector(back, this.orbitDistance)
                .addScaledVector(up, this.orbitHeight);
            this.cameraTarget.copy(vehicle.position).addScaledVector(back.negate(), 5);
            this.dofFocusDistance = 5;
        } else if (this.cameraMode === 'dolly' && this.dollyPath.length > 0) {
            // Smooth dolly along path
            this.dollyProgress = (this.dollyProgress + delta * this.dollySpeed) % 1;
            const pathIdx = this.dollyProgress * (this.dollyPath.length - 1);
            const idx0 = Math.floor(pathIdx);
            const idx1 = Math.min(idx0 + 1, this.dollyPath.length - 1);
            const t = pathIdx - idx0;
            this.cameraPos.lerpVectors(this.dollyPath[idx0], this.dollyPath[idx1], t);
            // Target slightly ahead on path
            const lookIdx = Math.min(idx1 + 5, this.dollyPath.length - 1);
            this.cameraTarget.copy(this.dollyPath[lookIdx]);
            this.dofFocusDistance = this.cameraPos.distanceTo(this.dollyPath[idx1]);
        } else if (this.cameraMode === 'free' && vehicle) {
            // Free camera - target vehicle but allow manual control
            this.cameraTarget.lerp(vehicle.position, delta * 2);
            this.dofFocusDistance = this.cameraPos.distanceTo(this.cameraTarget);
        }

        // Car posing
        if (this.poseEnabled && vehicle) {
            this.applyCarPose(vehicle);
        }

        // Update depth of field
        if (this.game.postProcessing && this.game.postProcessing.setDOFParams) {
            this.game.postProcessing.setDOFParams(
                this.dofFocusDistance,
                this.dofAperture,
                this.dofFocalLength
            );
        }

        if (this.game.camera) {
            this.game.camera.position.copy(this.cameraPos);
            this.game.camera.lookAt(this.cameraTarget);
            this.game.camera.fov = this.fov;
            this.game.camera.updateProjectionMatrix();
        }
    }

    // Apply pose to vehicle visual mesh
    applyCarPose(vehicle) {
        if (!this.game.cars || !this.game.cars.getCarMesh()) {
            return;
        }
        const mesh = this.game.cars.getCarMesh();

        // Steering pose
        vehicle.steeringAngle = this.poseSteering;
        vehicle.wheels.fl.steering = this.poseSteering;
        vehicle.wheels.fr.steering = this.poseSteering;

        // Wheel spin (visual only)
        vehicle.wheels.fl.rotation += this.poseWheelSpin * 0.1;
        vehicle.wheels.fr.rotation += this.poseWheelSpin * 0.1;
        vehicle.wheels.rl.rotation += this.poseWheelSpin * 0.1;
        vehicle.wheels.rr.rotation += this.poseWheelSpin * 0.1;

        // Body roll (chassis group)
        const chassisGroup = mesh.getObjectByName('sprung_chassis');
        if (chassisGroup) {
            chassisGroup.rotation.z = this.poseBodyRoll;
        }

        // Suspension compression/extension
        const suspensionTravel = this.poseSuspension; // -1 to 1
        if (mesh.userData?.wheels) {
            mesh.userData.wheels.forEach(wheel => {
                if (wheel) {
                    wheel.position.y += suspensionTravel * 0.05;
                }
            });
        }
    }

    // Setters for photo mode controls
    setDOF(focusDistance, aperture, focalLength) {
        this.dofFocusDistance = focusDistance;
        this.dofAperture = aperture;
        this.dofFocalLength = focalLength;
        if (this.game.postProcessing && this.game.postProcessing.setDOFParams) {
            this.game.postProcessing.setDOFParams(focusDistance, aperture, focalLength);
        }
    }

    setCameraMode(mode) {
        this.cameraMode = mode; // 'orbit', 'free', 'follow', 'dolly'
        if (mode === 'dolly') {
            this.generateDollyPath();
        }
    }

    generateDollyPath() {
        // Generate a smooth path around the current vehicle
        const vehicle = this.game.physics.getVehicle();
        if (!vehicle || !vehicle.position) {
            return;
        }
        this.dollyPath = [];
        const segments = 32;
        const radius = this.orbitDistance * 1.5;
        const height = this.orbitHeight;
        const center = vehicle.position.clone();
        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            const point = new THREE.Vector3(
                center.x + Math.cos(angle) * radius,
                center.y + height + Math.sin(angle * 2) * 1.5,
                center.z + Math.sin(angle) * radius
            );
            this.dollyPath.push(point);
        }
        this.dollyProgress = 0;
    }

    togglePose() {
        this.poseEnabled = !this.poseEnabled;
        if (!this.poseEnabled) {
            // Reset pose
            this.poseSteering = 0;
            this.poseWheelSpin = 0;
            this.poseSuspension = 0;
            this.poseBodyRoll = 0;
        }
    }

    setPoseSteering(val) {
        this.poseSteering = THREE.MathUtils.clamp(val, -0.82, 0.82); // Max drift lock
    }

    setPoseWheelSpin(val) {
        this.poseWheelSpin = THREE.MathUtils.clamp(val, -1, 1);
    }

    setPoseSuspension(val) {
        this.poseSuspension = THREE.MathUtils.clamp(val, -1, 1);
    }

    setPoseBodyRoll(val) {
        this.poseBodyRoll = THREE.MathUtils.clamp(val, -0.3, 0.3); // ~17 degrees max
    }

    /**
     * Photo filters tint the backdrop, but the scene background may be a
     * texture/skybox (or null) rather than a THREE.Color. Only touch real
     * colors so filters never throw.
     */
    _setBackgroundHex(hex) {
        const scene = this.game.scene;
        if (!scene) {
            return;
        }
        const bg = scene.background;
        if (bg && typeof bg.setHex === 'function') {
            bg.setHex(hex);
        } else if (!bg) {
            scene.background = new THREE.Color(hex);
        }
    }

    applyFilter() {
        if (!this.game.renderer) {
            return;
        }
        switch (this.filter) {
            case 'warm':
                this.game.renderer.toneMappingExposure = 1.4;
                this._setBackgroundHex(0x1a1010);
                break;
            case 'cool':
                this.game.renderer.toneMappingExposure = 1.0;
                this._setBackgroundHex(0x101a1a);
                break;
            case 'cinematic':
                this.game.renderer.toneMappingExposure = 1.1;
                this._setBackgroundHex(0x0a0a0f);
                break;
            case 'noir':
                this.game.renderer.toneMappingExposure = 1.5;
                this._setBackgroundHex(0x050505);
                break;
            case 'vintage':
                this.game.renderer.toneMappingExposure = 0.9;
                this._setBackgroundHex(0x1a1a10);
                break;
            default:
                this.game.renderer.toneMappingExposure = this.exposure;
                this._setBackgroundHex(0x0a0a0f);
        }
    }

    setFilter(filter) {
        this.filter = filter;
        this.applyFilter();
    }

    setExposure(val) {
        this.exposure = val;
        if (this.game.renderer) {
            this.game.renderer.toneMappingExposure = val;
        }
    }

    capture() {
        if (!this.active) {
            return null;
        }
        const dataURL = this.game.renderer.domElement.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `drift-game-photo-${Date.now()}.png`;
        link.href = dataURL;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return dataURL;
    }

    isActive() {
        return this.active;
    }
}
