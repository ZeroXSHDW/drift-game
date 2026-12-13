// Lens Flare Manager - Sun glare and lens flare effects for hyper-realism
import * as THREE from 'three';

export class LensFlareManager {
    constructor(renderer, scene, camera, sunLight) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.sunLight = sunLight;
        this.flares = [];
        this.enabled = true;
        this.intensity = 1.0;

        this.init();
    }

    init() {
        // Create lens flare elements using additive sprites
        const flareColors = [
            0xffeecc, // main sun
            0xffdd99, // primary flare
            0xffaa66, // secondary flare
            0xff8844, // tertiary flare
            0xffffff, // ghost flare
        ];

        const flareSizes = [0.8, 0.4, 0.25, 0.15, 0.1];
        const flareOpacities = [1.0, 0.6, 0.4, 0.25, 0.15];

        this.flareData = flareColors.map((color, i) => ({
            color,
            size: flareSizes[i],
            opacity: flareOpacities[i],
            mesh: null,
        }));

        this.flareData.forEach(data => {
            const spriteMat = new THREE.SpriteMaterial({
                color: data.color,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthTest: false,
                depthWrite: false,
            });
            const sprite = new THREE.Sprite(spriteMat);
            sprite.scale.set(data.size * 20, data.size * 20, 1);
            sprite.visible = false;
            this.scene.add(sprite);
            data.mesh = sprite;
            data.material = spriteMat;
        });

        // Sun glow halo
        this.haloGeo = new THREE.CircleGeometry(1, 64);
        this.haloMat = new THREE.SpriteMaterial({
            color: 0xffeecc,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthTest: false,
            depthWrite: false,
        });
        this.halo = new THREE.Sprite(this.haloMat);
        this.halo.scale.set(200, 200, 1);
        this.halo.visible = false;
        this.scene.add(this.halo);
    }

    update(delta) {
        if (!this.enabled || !this.sunLight) {
            return;
        }

        // Calculate sun position in screen space
        const sunScreenPos = this.getSunScreenPosition();
        if (!sunScreenPos) {
            this.hideAll();
            return;
        }

        const { x, y, visible } = sunScreenPos;

        if (!visible) {
            this.hideAll();
            return;
        }

        // Get sun intensity based on time of day / weather
        const sunIntensity = this.sunLight.intensity || 1.0;
        const flareStrength = Math.min(1.0, sunIntensity / 4.0) * this.intensity;

        // Show sun halo
        this.halo.position.set(x, y, 0);
        this.halo.scale.setScalar(150 + flareStrength * 100);
        this.halo.material.opacity = flareStrength * 0.6;
        this.halo.visible = true;

        // Position flares along the line from sun to center of screen
        const centerX = 0;
        const centerY = 0;
        const dirX = centerX - x;
        const dirY = centerY - y;
        const dist = Math.sqrt(dirX * dirX + dirY * dirY);

        this.flareData.forEach((data, i) => {
            // Place flares between sun and screen center, with some offset
            const t = 0.15 + i * 0.18; // position along the line
            const fx = x + dirX * t;
            const fy = y + dirY * t;

            data.mesh.position.set(fx, fy, 0);
            data.mesh.scale.setScalar(data.size * 20 * (1 + flareStrength * 0.5));
            data.mesh.material.opacity = data.opacity * flareStrength * 0.8;
            data.mesh.visible = true;
        });
    }

    getSunScreenPosition() {
        if (!this.sunLight) {
            return null;
        }

        // Project sun position to screen space
        const sunPos = new THREE.Vector3().copy(this.sunLight.position);
        sunPos.project(this.camera);

        // Convert NDC to screen space (-1 to 1 -> 0 to width/height)
        // We work in normalized device coordinates for simplicity
        const x = sunPos.x; // -1 to 1
        const y = -sunPos.y; // flip Y (screen space)

        // Check if sun is in front of camera (visible)
        // Sun is visible if it's within the view frustum
        const visible = Math.abs(x) <= 1.1 && Math.abs(y) <= 1.1;

        return { x, y, visible };
    }

    hideAll() {
        this.flareData.forEach(data => {
            data.mesh.visible = false;
        });
        this.halo.visible = false;
    }

    setIntensity(intensity) {
        this.intensity = intensity;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    dispose() {
        this.flareData.forEach(data => {
            if (data.mesh) {
                this.scene.remove(data.mesh);
            }
            if (data.material) {
                data.material.dispose();
            }
        });
        if (this.halo) {
            this.scene.remove(this.halo);
        }
        if (this.haloMat) {
            this.haloMat.dispose();
        }
    }
}
