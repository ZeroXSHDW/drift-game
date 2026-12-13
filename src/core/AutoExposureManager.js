// Auto Exposure Manager - Eye adaptation for dynamic lighting (tunnels, shadows, sun)
import * as THREE from 'three';

export class AutoExposureManager {
    constructor(renderer, scene, camera, options = {}) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.options = {
            minExposure: 0.5,
            maxExposure: 2.5,
            adaptationSpeed: 2.0,
            ...options,
        };

        this.currentExposure = 1.0;
        this.targetExposure = 1.0;
        this.luminanceRT = null;
        this.luminanceMaterial = null;
        this.adaptationRT = null;
        this.enabled = true;

        this.init();
    }

    init() {
        // Downsample scene to small luminance texture
        this.luminanceRT = new THREE.WebGLRenderTarget(16, 16, {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            format: THREE.RGBAFormat,
        });

        this.luminanceMaterial = new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse: { value: null },
                exposure: { value: 1.0 },
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform float exposure;
                varying vec2 vUv;
                void main() {
                    vec4 texel = texture2D(tDiffuse, vUv);
                    // Relative luminance formula
                    float lum = dot(texel.rgb, vec3(0.2126, 0.7152, 0.0722)) * exposure;
                    gl_FragColor = vec4(vec3(lum), 1.0);
                }
            `,
        });

        this.adaptationRT = new THREE.WebGLRenderTarget(1, 1, {
            minFilter: THREE.NearestFilter,
            magFilter: THREE.NearestFilter,
            format: THREE.RGBAFormat,
        });

        this.adaptationMaterial = new THREE.ShaderMaterial({
            uniforms: {
                tLuminance: { value: this.luminanceRT.texture },
                currentExposure: { value: 1.0 },
                targetExposure: { value: 1.0 },
                delta: { value: 0.016 },
            },
            vertexShader: `
                void main() {
                    gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
                    gl_PointSize = 1.0;
                }
            `,
            fragmentShader: `
                uniform sampler2D tLuminance;
                uniform float currentExposure;
                uniform float targetExposure;
                uniform float delta;
                void main() {
                    vec4 lum = texture2D(tLuminance, vec2(0.5));
                    float avgLum = lum.r + 0.001;

                    // Target exposure: 1 / avgLum (mid-gray target)
                    float newTarget = 0.6 / avgLum;
                    newTarget = clamp(newTarget, 0.5, 4.0);

                    // Adapt toward target
                    float adapted = mix(currentExposure, newTarget, delta * 2.0);

                    gl_FragColor = vec4(vec3(adapted), 1.0);
                }
            `,
        });
    }

    update(delta) {
        if (!this.enabled) {
            return;
        }

        // Adapt exposure based on scene luminance
        // In a full implementation, we'd render the scene to luminanceRT first
        // For now, use a simplified approach based on time of day / sun intensity

        const sunIntensity = 1.0; // Would come from weather system
        const targetExposure = THREE.MathUtils.clamp(
            1.5 / sunIntensity,
            this.options.minExposure,
            this.options.maxExposure
        );

        this.currentExposure = THREE.MathUtils.lerp(
            this.currentExposure,
            targetExposure,
            delta * this.options.adaptationSpeed
        );

        // Apply to renderer tone mapping
        this.renderer.toneMappingExposure = this.currentExposure;
    }

    setExposureRange(min, max) {
        this.options.minExposure = min;
        this.options.maxExposure = max;
    }

    setAdaptationSpeed(speed) {
        this.options.adaptationSpeed = speed;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    dispose() {
        if (this.luminanceRT) {
            this.luminanceRT.dispose();
        }
        if (this.adaptationRT) {
            this.adaptationRT.dispose();
        }
        if (this.luminanceMaterial) {
            this.luminanceMaterial.dispose();
        }
        if (this.adaptationMaterial) {
            this.adaptationMaterial.dispose();
        }
    }
}
