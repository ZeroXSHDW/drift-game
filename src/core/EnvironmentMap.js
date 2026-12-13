// Environment Map System - Procedural cubemap for reflections & PBR with dynamic skybox
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export class EnvironmentMap {
    constructor(scene, renderer, options = {}) {
        this.scene = scene;
        this.renderer = renderer;
        this.options = {
            size: Math.min(256, options.resolution || options.size || 256),
            ...options,
        };
        this._lastBakedTod = null;
        this._bakeCount = 0;

        this.renderTarget = null;
        this.cubeCamera = null;
        this.envMap = null;
        this.envScene = null;
        this.starField = null;
        this.sunMesh = null;

        this.init();
    }

    init() {
        this.renderTarget = new THREE.WebGLCubeRenderTarget(this.options.size, {
            format: THREE.RGBAFormat,
            generateMipmaps: true,
            minFilter: THREE.LinearMipmapLinearFilter,
            colorSpace: THREE.SRGBColorSpace,
        });

        this.cubeCamera = new THREE.CubeCamera(0.1, 2000, this.renderTarget);

        this.envScene = new THREE.Scene();

        // Sky gradient sphere
        const skyGeo = new THREE.SphereGeometry(500, 64, 64);
        this.skyMat = new THREE.ShaderMaterial({
            uniforms: {
                topColor: { value: new THREE.Color(0x2563eb) },
                bottomColor: { value: new THREE.Color(0x9ec5e8) },
                sunIntensity: { value: 1.0 },
                starIntensity: { value: 0.0 },
                time: { value: 0.0 },
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                void main() {
                    vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 topColor;
                uniform vec3 bottomColor;
                uniform float sunIntensity;
                uniform float starIntensity;
                uniform float time;
                varying vec3 vWorldPosition;

                vec3 palette(float t) {
                    vec3 a = vec3(0.5, 0.5, 0.5);
                    vec3 b = vec3(0.5, 0.5, 0.5);
                    vec3 c = vec3(1.0, 1.0, 1.0);
                    vec3 d = vec3(0.263, 0.416, 0.558);
                    return a + b * cos(6.28318 * (c * t + d));
                }

                void main() {
                    vec3 dir = normalize(vWorldPosition);
                    float h = dir.y;
                    float t = smoothstep(-0.3, 0.9, h * 1.4);
                    vec3 skyColor = mix(bottomColor, topColor, t);

                    // Sun glow
                    vec3 sunDir = normalize(vec3(0.4, 0.7, 0.2));
                    float sunGlow = pow(max(dot(dir, sunDir), 0.0), 128.0);
                    skyColor += sunGlow * sunIntensity * 4.0;

                    // Stars at night
                    float star = starIntensity * pow(max(dot(dir, normalize(vec3(0.3, 0.6, 0.9))), 0.0), 200.0);
                    star += starIntensity * 0.3 * fract(sin(dir.x * 127.1 + dir.y * 311.7 + dir.z * 73.4) * 43758.5453);
                    star += starIntensity * 0.2 * fract(sin(dir.x * 83.4 + dir.y * 219.3 + dir.z * 173.1) * 43758.5453);
                    skyColor += star * 3.0;

                    gl_FragColor = vec4(skyColor, 1.0);
                }
            `,
            side: THREE.BackSide,
            depthWrite: false,
        });

        const sky = new THREE.Mesh(skyGeo, this.skyMat);
        this.envScene.add(sky);

        // Sun visual
        const sunGeo = new THREE.SphereGeometry(15, 32, 32);
        const sunMat = new THREE.MeshBasicMaterial({ color: 0xffeecc });
        this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
        this.sunMesh.position.set(100, 200, 50);
        this.envScene.add(this.sunMesh);

        // Clouds
        for (let i = 0; i < 40; i++) {
            const cloudGeo = new THREE.BoxGeometry(
                50 + Math.random() * 80,
                12 + Math.random() * 30,
                50 + Math.random() * 80
            );
            const cloudMat = new THREE.MeshBasicMaterial({
                color: 0xdbeafe,
                transparent: true,
                opacity: 0.26,
            });
            const cloud = new THREE.Mesh(cloudGeo, cloudMat);
            cloud.position.set(
                (Math.random() - 0.5) * 1000,
                120 + Math.random() * 150,
                (Math.random() - 0.5) * 1000
            );
            cloud.rotation.y = Math.random() * Math.PI;
            this.envScene.add(cloud);
        }

        this.update();

        this.envMap = this.renderTarget.texture;
        this.envMap.colorSpace = THREE.SRGBColorSpace;
        this.scene.environment = this.envMap;
    }

    async loadHDRI(url = 'assets/hdri/royopark_field_2k.hdr') {
        // Try to load HDRI; fall back to procedural sky on error
        try {
            const rgbeLoader = new RGBELoader();
            const hdrTexture = await rgbeLoader.loadAsync(url);
            hdrTexture.colorSpace = THREE.SRGBColorSpace;
            // Set as scene environment and background
            this.scene.environment = hdrTexture;
            this.scene.background = hdrTexture;
            // Replace procedural sky with HDRI sky
            this.envScene.traverse(child => {
                if (child.isMesh && child !== this.sunMesh && child !== this.clouds) {
                    child.visible = false;
                }
            });
            // Add HDRI equirect sphere as overlay
            const equirectGeo = new THREE.SphereGeometry(500, 32, 32);
            equirectGeo.scale(-1, 1, 1);
            const equirectMat = new THREE.MeshBasicMaterial({ map: hdrTexture });
            const equirectMesh = new THREE.Mesh(equirectGeo, equirectMat);
            equirectMesh.position.set(0, 0, 0);
            this.envScene.add(equirectMesh);
            this.hdriTexture = hdrTexture;
            return hdrTexture;
        } catch (e) {
            console.warn('HDRI load failed, falling back to procedural sky:', e.message);
            // Ensure procedural sky is visible
            this.envScene.traverse(child => {
                if (child.isMesh && child !== this.sunMesh && child !== this.clouds) {
                    child.visible = true;
                }
            });
            return null;
        }
    }

    update(time = 0, weatherTimeOfDay = 'day') {
        // Only re-bake the 6-face cubemap on initial load or when time-of-day actually changes!
        // Baking 6 faces + mipmaps every frame previously burned >90% of frame time on software/integrated GPUs.
        if (this.cubeCamera && this.renderer) {
            const todChanged = this._lastBakedTod !== weatherTimeOfDay;
            if (!todChanged && this._bakeCount >= 2) {
                return;
            }
            this._lastBakedTod = weatherTimeOfDay;
            this._bakeCount++;

            if (this.skyMat) {
                let topColor, bottomColor, sunIntensity, starIntensity;
                switch (weatherTimeOfDay) {
                    case 'day':
                        topColor = new THREE.Color(0x2563eb);
                        bottomColor = new THREE.Color(0x9ec5e8);
                        sunIntensity = 1.0;
                        starIntensity = 0.0;
                        break;
                    case 'sunset':
                        topColor = new THREE.Color(0x312e81);
                        bottomColor = new THREE.Color(0xf97316);
                        sunIntensity = 0.75;
                        starIntensity = 0.12;
                        break;
                    case 'night':
                        topColor = new THREE.Color(0x050914);
                        bottomColor = new THREE.Color(0x13203b);
                        sunIntensity = 0.03;
                        starIntensity = 1.0;
                        break;
                    case 'dawn':
                    default:
                        topColor = new THREE.Color(0x3b4d7a);
                        bottomColor = new THREE.Color(0xf6ad7b);
                        sunIntensity = 0.55;
                        starIntensity = 0.22;
                        break;
                }
                this.skyMat.uniforms['topColor'].value.copy(topColor);
                this.skyMat.uniforms['bottomColor'].value.copy(bottomColor);
                this.skyMat.uniforms['sunIntensity'].value = sunIntensity;
                this.skyMat.uniforms['starIntensity'].value = starIntensity;
                this.skyMat.uniforms['time'].value = time;
            }

            if (this.sunMesh) {
                this.sunMesh.position.set(100, 200, 50);
            }

            this.cubeCamera.position.set(0, 5, 0);
            this.cubeCamera.update(this.renderer, this.envScene);
        }
    }

    getTexture() {
        return this.envMap;
    }

    dispose() {
        if (this.renderTarget) {
            this.renderTarget.dispose();
        }
        if (this.cubeCamera) {
            this.cubeCamera.dispose();
        }
    }
}
