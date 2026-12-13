// Ghost Racing - Replay ghost cars from recorded telemetry
import * as THREE from 'three';

export class GhostCar {
    constructor(id, frames, carSpecs, color = 0x00ffff, scene = null) {
        this.id = id;
        this.frames = frames;
        this.currentFrame = 0;
        this.carSpecs = carSpecs;
        this.color = color;
        this.scene = scene;
        this.mesh = null;
        this.active = false;
        this.finished = false;

        // State
        this.position = new THREE.Vector3();
        this.quaternion = new THREE.Quaternion();
        this.velocity = new THREE.Vector3();
        this.engineRPM = 800;
        this.gear = 1;
        this.speed = 0;
        this.driftAngle = 0;

        this.createMesh();
    }

    createMesh() {
        if (!this.scene) {
            return;
        }
        const group = new THREE.Group();
        group.name = `ghost_${this.id}`;

        // Body - simple ghost car
        const bodyGeo = new THREE.BoxGeometry(2, 1.2, 4.6);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: this.color,
            metalness: 0.8,
            roughness: 0.2,
            transparent: true,
            opacity: 0.6,
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        // Ghost effect - emissive
        const emissiveGeo = new THREE.BoxGeometry(2.1, 1.3, 4.7);
        const emissiveMat = new THREE.MeshBasicMaterial({
            color: this.color,
            transparent: true,
            opacity: 0.3,
        });
        const emissive = new THREE.Mesh(emissiveGeo, emissiveMat);
        group.add(emissive);

        // Wheels
        const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.22, 12);
        wheelGeo.rotateZ(Math.PI / 2);
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
        const wheelPositions = [
            [-1.2, 0.35, 1.5],
            [1.2, 0.35, 1.5],
            [-1.2, 0.35, -1.5],
            [1.2, 0.35, -1.5],
        ];
        wheelPositions.forEach((pos, i) => {
            const wheel = new THREE.Mesh(wheelGeo, wheelMat);
            wheel.position.set(pos[0], pos[1], pos[2]);
            wheel.castShadow = true;
            group.add(wheel);
        });

        this.scene.add(group);
        this.mesh = group;
        this.mesh.visible = false;
    }

    update(delta) {
        if (!this.active || this.finished || !this.mesh) {
            return;
        }

        this.currentFrame += delta * 60;
        const frameIndex = Math.floor(this.currentFrame);
        const t = this.currentFrame - frameIndex;

        if (frameIndex >= this.frames.length) {
            this.finished = true;
            this.mesh.visible = false;
            this.currentFrame = frameIndex;
            return;
        }

        const frame = this.frames[frameIndex];
        const nextFrame = this.frames[Math.min(frameIndex + 1, this.frames.length - 1)];

        this.position.x = frame.position.x + (nextFrame.position.x - frame.position.x) * t;
        this.position.y = frame.position.y + (nextFrame.position.y - frame.position.y) * t;
        this.position.z = frame.position.z + (nextFrame.position.z - frame.position.z) * t;

        if (frame.quaternion && nextFrame.quaternion) {
            this.quaternion.x =
                frame.quaternion.x + (nextFrame.quaternion.x - frame.quaternion.x) * t;
            this.quaternion.y =
                frame.quaternion.y + (nextFrame.quaternion.y - frame.quaternion.y) * t;
            this.quaternion.z =
                frame.quaternion.z + (nextFrame.quaternion.z - frame.quaternion.z) * t;
            this.quaternion.w =
                frame.quaternion.w + (nextFrame.quaternion.w - frame.quaternion.w) * t;
            this.quaternion.normalize();
        }

        this.speed = frame.speed + (nextFrame.speed - frame.speed) * t;
        this.engineRPM = frame.engineRPM;
        this.gear = frame.gear;
        this.driftAngle = frame.driftAngle;

        this.mesh.position.copy(this.position);
        this.mesh.quaternion.copy(this.quaternion);
        this.mesh.visible = true;
    }

    start() {
        this.active = true;
        this.currentFrame = 0;
        this.finished = false;
        if (this.mesh) {
            this.mesh.visible = true;
        }
    }

    stop() {
        this.active = false;
        if (this.mesh) {
            this.mesh.visible = false;
        }
    }

    dispose() {
        if (this.mesh && this.scene) {
            this.scene.remove(this.mesh);
            this.mesh.traverse(child => {
                if (child.geometry) {
                    child.geometry.dispose();
                }
                if (child.material) {
                    child.material.dispose();
                }
            });
        }
    }
}

export class GhostManager {
    constructor(scene, telemetry, options = {}) {
        this.scene = scene;
        this.telemetry = telemetry;
        this.ghosts = [];
        this.options = {
            maxGhosts: options.maxGhosts || 3,
            ...options,
        };
    }

    loadGhostFromReplay(replay, carSpecs, color) {
        const ghost = new GhostCar(replay.id, replay.frames, carSpecs, color, this.scene);
        this.ghosts.push(ghost);
        if (this.ghosts.length > this.options.maxGhosts) {
            const old = this.ghosts.shift();
            old.dispose();
        }
        return ghost;
    }

    startAll() {
        this.ghosts.forEach(g => g.start());
    }

    stopAll() {
        this.ghosts.forEach(g => g.stop());
    }

    update(delta) {
        this.ghosts.forEach(g => g.update(delta));
    }

    getActiveGhosts() {
        return this.ghosts.filter(g => g.active && !g.finished);
    }

    dispose() {
        this.ghosts.forEach(g => g.dispose());
        this.ghosts = [];
    }
}
