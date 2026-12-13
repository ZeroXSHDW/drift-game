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
        this.cameraMode = 'orbit'; // orbit, free, follow
        this.orbitAngle = 0;
        this.orbitHeight = 5;
        this.orbitDistance = 12;
        this.fov = 70;
        this.exposure = 1.2;
        this.filter = 'none'; // none, warm, cool, cinematic, noir, vintage
        this.showHUD = false;
        this.showGrid = true;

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
    }

    deactivate() {
        this.active = false;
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

        if (this.cameraMode === 'orbit' && vehicle && vehicle.position) {
            this.orbitAngle += 0.5 * delta;
            const x = vehicle.position.x + Math.cos(this.orbitAngle) * this.orbitDistance;
            const z = vehicle.position.z + Math.sin(this.orbitAngle) * this.orbitDistance;
            const y = vehicle.position.y + this.orbitHeight;
            this.cameraPos.set(x, y, z);
            this.cameraTarget.copy(vehicle.position);
        }

        if (this.game.camera) {
            this.game.camera.position.copy(this.cameraPos);
            this.game.camera.lookAt(this.cameraTarget);
            this.game.camera.fov = this.fov;
            this.game.camera.updateProjectionMatrix();
        }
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
