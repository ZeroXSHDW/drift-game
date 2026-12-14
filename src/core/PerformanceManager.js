// Performance Manager - LOD, instancing, frame budget, quality scaling
import * as THREE from 'three';
import { PerformanceUtils } from '../utils/Utils.js';

export class PerformanceManager {
    constructor(renderer, scene, camera, options = {}) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.options = {
            targetFPS: options.targetFPS || 60,
            lodEnabled: options.lodEnabled !== false,
            instancingEnabled: options.instancingEnabled !== false,
            maxCones: options.maxCones || 200,
            quality: options.quality || 'high', // low, medium, high, ultra
            ...options,
        };

        this.lodObjects = [];
        this.instancedMeshes = new Map();
        this.lastFpsCheck = 0;
        this.fps = 60;
        this.autoQuality = true;
    }

    registerLOD(object, levels) {
        if (!this.options.lodEnabled) {
            return;
        }
        const lod = new THREE.LOD();
        levels.forEach(({ mesh, distance }) => {
            lod.addLevel(mesh, distance);
        });
        lod.position.copy(object.position);
        this.scene.add(lod);
        this.lodObjects.push(lod);
        return lod;
    }

    createInstancedCones(count, geometry, material, colors) {
        if (!this.options.instancingEnabled) {
            return null;
        }
        const instanced = new THREE.InstancedMesh(geometry, material, count);
        const dummy = new THREE.Object3D();
        const color = new THREE.Color();

        for (let i = 0; i < count; i++) {
            const type = i % colors.length;
            color.setHex(colors[type]);
            dummy.position.set((Math.random() - 0.5) * 200, 0.4, (Math.random() - 0.5) * 200);
            dummy.rotation.y = Math.random() * Math.PI;
            dummy.scale.setScalar(0.8 + Math.random() * 0.4);
            dummy.updateMatrix();
            instanced.setMatrixAt(i, dummy.matrix);
            instanced.setColorAt(i, color);
        }

        instanced.instanceMatrix.needsUpdate = true;
        instanced.instanceColor.needsUpdate = true;
        this.scene.add(instanced);
        this.instancedMeshes.set('cones', instanced);
        return instanced;
    }

    updateInstancedCones(cones, instancedMesh) {
        if (!instancedMesh) {
            return;
        }
        const dummy = new THREE.Object3D();
        const color = new THREE.Color();

        cones.forEach((cone, i) => {
            if (i >= instancedMesh.count) {
                return;
            }
            if (cone.hit) {
                dummy.position.set(0, -1000, 0);
            } else {
                dummy.position.copy(cone.position);
                dummy.rotation.y = cone.rotation !== undefined ? cone.rotation.y : 0;
            }
            dummy.updateMatrix();
            instancedMesh.setMatrixAt(i, dummy.matrix);

            const typeColor =
                cone.type === 'apex' ? 0xffff00 : cone.type === 'transition' ? 0x00ff88 : 0xff6600;
            color.setHex(typeColor);
            instancedMesh.setColorAt(i, color);
        });

        instancedMesh.instanceMatrix.needsUpdate = true;
        instancedMesh.instanceColor.needsUpdate = true;
    }

    update(_delta) {
        // Update FPS
        const now = performance.now();
        if (now - this.lastFpsCheck >= 1000) {
            this.fps = PerformanceUtils.getFPS();
            this.lastFpsCheck = now;
            this.adjustQuality();
        }

        // Update LOD objects (Three.js handles this automatically based on camera)
        // But we can force update for custom logic
    }

    adjustQuality() {
        if (!this.autoQuality) {
            return;
        }
        const pixelRatio = this.renderer.getPixelRatio();
        let newRatio = pixelRatio;

        if (this.fps < 45 && pixelRatio > 1) {
            newRatio = Math.max(1, pixelRatio - 0.25);
        } else if (this.fps > 55 && pixelRatio < 2) {
            newRatio = Math.min(2, pixelRatio + 0.25);
        }

        if (newRatio !== pixelRatio && this.renderer) {
            this.renderer.setPixelRatio(newRatio);
        }
    }

    getFPS() {
        return this.fps;
    }

    setQuality(quality) {
        if (!this.renderer) {
            return;
        }
        this.options.quality = quality;
        this.autoQuality = false;
        const ratio = { low: 0.75, medium: 1, high: 1.5, ultra: 2 }[quality] || 1;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio * ratio, 2));
        this.renderer.shadowMap.enabled = quality !== 'low';
        this.renderer.shadowMap.type =
            quality === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    }

    dispose() {
        this.lodObjects.forEach(lod => {
            if (lod.parent) {
                lod.parent.remove(lod);
            }
        });
        this.lodObjects = [];
        this.instancedMeshes.forEach(mesh => {
            if (mesh.parent) {
                mesh.parent.remove(mesh);
            }
            mesh.geometry.dispose();
            mesh.material.dispose();
        });
        this.instancedMeshes.clear();
    }
}
