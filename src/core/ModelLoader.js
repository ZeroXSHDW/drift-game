// Model Loader - GLTF car and track model loading with fallback to procedural meshes
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export class ModelLoader {
    constructor(options = {}) {
        this.options = {
            modelsPath: options.modelsPath || '/assets/models/',
            enableDRACO: options.enableDRACO !== false,
            ...options,
        };

        this.loader = new GLTFLoader();
        this.cache = new Map();
        this.loading = new Map();

        if (this.options.enableDRACO) {
            const dracoLoader = new DRACOLoader();
            dracoLoader.setDecoderPath(
                'https://unpkg.com/three@0.160.0/examples/jsm/libs/draco/gltf/'
            );
            this.loader.setDRACOLoader(dracoLoader);
        }
    }

    load(url) {
        if (this.cache.has(url)) {
            return Promise.resolve(this.cache.get(url));
        }

        if (this.loading.has(url)) {
            return this.loading.get(url);
        }

        const promise = new Promise((resolve, reject) => {
            this.loader.load(
                url,
                gltf => {
                    this.cache.set(url, gltf);
                    this.loading.delete(url);
                    resolve(gltf);
                },
                undefined,
                err => {
                    this.loading.delete(url);
                    reject(err);
                }
            );
        });

        this.loading.set(url, promise);
        return promise;
    }

    loadCarModel(carId) {
        const candidates = [
            `${this.options.modelsPath}cars/${carId}.glb`,
            `${this.options.modelsPath}cars/${carId}.gltf`,
        ];

        return this.tryLoadCandidates(candidates);
    }

    loadTrackModel(trackId) {
        const candidates = [
            `${this.options.modelsPath}tracks/${trackId}.glb`,
            `${this.options.modelsPath}tracks/${trackId}.gltf`,
        ];

        return this.tryLoadCandidates(candidates);
    }

    async tryLoadCandidates(candidates) {
        for (const url of candidates) {
            try {
                return await this.load(url);
            } catch (e) {
                // Try next candidate
            }
        }
        return null;
    }

    getCached(url) {
        return this.cache.get(url) || null;
    }

    clearCache() {
        this.cache.clear();
    }

    dispose() {
        this.clearCache();
        this.loader.dispose();
    }
}

export class CarModelManager {
    constructor(scene, modelLoader) {
        this.scene = scene;
        this.modelLoader = modelLoader;
        this.carModels = new Map();
    }

    async loadCarModel(carId) {
        if (this.carModels.has(carId)) {
            return this.carModels.get(carId);
        }

        const gltf = await this.modelLoader.loadCarModel(carId);
        if (!gltf) {
            return null;
        }

        const model = gltf.scene.clone();
        model.name = `car_${carId}`;
        this.scene.add(model);

        this.carModels.set(carId, model);
        return model;
    }

    getCarModel(carId) {
        return this.carModels.get(carId) || null;
    }

    dispose() {
        for (const model of this.carModels.values()) {
            this.scene.remove(model);
            model.traverse(child => {
                if (child.geometry) {
                    child.geometry.dispose();
                }
                if (child.material) {
                    child.material.dispose();
                }
            });
        }
        this.carModels.clear();
    }
}
