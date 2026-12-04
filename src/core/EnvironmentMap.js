// Environment Map System - Procedural cubemap for reflections & PBR
import * as THREE from 'three';

export class EnvironmentMap {
    constructor(scene, renderer, options = {}) {
        this.scene = scene;
        this.renderer = renderer;
        this.options = {
            size: options.size || 512,
            ...options
        };

        this.renderTarget = null;
        this.cubeCamera = null;
        this.envMap = null;

        this.init();
    }

    init() {
        // Create a render target for the cubemap
        this.renderTarget = new THREE.WebGLCubeRenderTarget(this.options.size, {
            format: THREE.RGBAFormat,
            generateMipmaps: true,
            minFilter: THREE.LinearMipmapLinearFilter,
            encoding: THREE.sRGBEncoding
        });

        // Create cube camera to render the environment
        this.cubeCamera = new THREE.CubeCamera(0.1, 1000, this.renderTarget);

        // Create a dummy scene with environment geometry
        this.envScene = new THREE.Scene();

        // Sky gradient
        const skyGeo = new THREE.SphereGeometry(500, 32, 32);
        skyGeo.scale(-1, 1, 1);
        const skyMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0f });
        const sky = new THREE.Mesh(skyGeo, skyMat);
        this.envScene.add(sky);

        // Sun
        const sunGeo = new THREE.SphereGeometry(20, 32, 32);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xffeecc });
        const sun = new THREE.Mesh(sunGeo, sunMat);
        sun.position.set(100, 200, 50);
        this.envScene.add(sun);

        // Clouds (procedural)
        for (let i = 0; i < 30; i++) {
            const cloudGeo = new BoxGeometry(40 + Math.random() * 60, 10 + Math.random() * 20, 40 + Math.random() * 60);
            const cloudMat = new THREE.MeshBasicMaterial({ color: 0x333344, transparent: true, opacity: 0.3 });
            const cloud = new THREE.Mesh(cloudGeo, cloudMat);
            cloud.position.set(
                (Math.random() - 0.5) * 800,
                150 + Math.random() * 100,
                (Math.random() - 0.5) * 800
            );
            this.envScene.add(cloud);
        }

        // Render environment
        this.update();

        // Set scene environment
        this.envMap = this.renderTarget.texture;
        this.envMap.encoding = THREE.sRGBEncoding;
        this.scene.environment = this.envMap;
        this.scene.background = this.envMap;
    }

    update() {
        if (this.cubeCamera && this.renderer) {
            this.cubeCamera.position.set(0, 5, 0);
            this.cubeCamera.update(this.renderer, this.envScene);
        }
    }

    getTexture() {
        return this.envMap;
    }

    dispose() {
        if (this.renderTarget) this.renderTarget.dispose();
        if (this.cubeCamera) this.cubeCamera.dispose();
    }
}
