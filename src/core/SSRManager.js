// Screen-Space Reflections Manager - Real-time reflections on wet surfaces and car body
import * as THREE from 'three';
import { CopyShader } from 'three/examples/jsm/shaders/CopyShader.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export class SSRManager {
    constructor(renderer, scene, camera, options = {}) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.options = {
            enabled: true,
            maxSteps: 32,
            stepSize: 0.5,
            depthThreshold: 0.01,
            intensity: 0.6,
            ...options
        };

        this.ssrPass = null;
        this.depthTexture = null;
        this.init();
    }

    init() {
        // Create depth texture for the main render target
        this.depthTexture = new THREE.DepthTexture();
        this.depthTexture.type = THREE.UnsignedShortType;

        // SSR shader pass
        const ssrShader = {
            uniforms: THREE.UniformsUtils.merge([
                THREE.UniformsLib['common'],
                {
                    tDepth: { value: this.depthTexture },
                    cameraNear: { value: this.camera.near },
                    cameraFar: { value: this.camera.far },
                    resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
                    maxSteps: { value: this.options.maxSteps },
                    stepSize: { value: this.options.stepSize },
                    intensity: { value: this.options.intensity },
                    depthThreshold: { value: this.options.depthThreshold },
                    time: { value: 0.0 }
                }
            ]),
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform sampler2D tDepth;
                uniform float cameraNear;
                uniform float cameraFar;
                uniform vec2 resolution;
                uniform int maxSteps;
                uniform float stepSize;
                uniform float intensity;
                uniform float depthThreshold;
                uniform float time;
                varying vec2 vUv;

                float getDepth(vec2 uv) {
                    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 1.0;
                    return texture2D(tDepth, uv).r;
                }

                vec3 reconstructPosition(vec2 uv, float depth) {
                    vec2 ndc = uv * 2.0 - 1.0;
                    vec4 clip = vec4(ndc, depth * 2.0 - 1.0, 1.0);
                    vec4 view = inverseProjectionMatrix * clip;
                    view /= view.w;
                    vec4 world = inverseViewMatrix * view;
                    return world.xyz / world.w;
                }

                void main() {
                    vec2 uv = vUv;
                    float depth = getDepth(uv);
                    if (depth >= 1.0 - 0.001) {
                        gl_FragColor = vec4(0.0);
                        return;
                    }

                    // Reconstruct view position
                    vec2 ndc = uv * 2.0 - 1.0;
                    vec4 clip = vec4(ndc, depth * 2.0 - 1.0, 1.0);
                    vec4 view = inverseProjectionMatrix * clip;
                    view /= view.w;
                    vec3 viewPos = view.xyz;

                    // View direction
                    vec3 viewDir = normalize(-viewPos);

                    // Get normal from depth derivatives (approximate)
                    float depthDX = getDepth(uv + vec2(1.0 / resolution.x, 0.0)) - depth;
                    float depthDY = getDepth(uv + vec2(0.0, 1.0 / resolution.y)) - depth;
                    vec3 normal = normalize(vec3(-depthDX, -depthDY, 1.0));

                    // Reflect view direction
                    vec3 reflectDir = reflect(viewDir, normal);
                    reflectDir = normalize(reflectDir);

                    // March along reflection ray in view space
                    vec3 rayOrigin = viewPos;
                    vec3 rayDir = reflectDir;

                    float currentDepth = depth;
                    vec2 currentUV = uv;

                    bool hit = false;
                    vec2 hitUV = vec2(0.0);
                    float hitDepth = 0.0;

                    for (int i = 0; i < maxSteps; i++) {
                        // Project current position back to screen
                        vec4 clipPos = projectionMatrix * vec4(rayOrigin, 1.0);
                        if (clipPos.w == 0.0) break;
                        vec3 ndcPos = clipPos.xyz / clipPos.w;
                        currentUV = ndcPos.xy * 0.5 + 0.5;

                        if (currentUV.x < 0.0 || currentUV.x > 1.0 || currentUV.y < 0.0 || currentUV.y > 1.0) {
                            break;
                        }

                        float sampleDepth = getDepth(currentUV);
                        if (sampleDepth >= 1.0) break;

                        vec3 samplePos = reconstructPosition(currentUV, sampleDepth);
                        vec3 sampleViewPos = samplePos; // already in view space from reconstruct

                        float distToRay = length(sampleViewPos - rayOrigin - rayDir * dot(sampleViewPos - rayOrigin, rayDir));
                        float depthDiff = sampleViewPos.z - rayOrigin.z - rayDir.z * dot(sampleViewPos - rayOrigin, rayDir);

                        if (distToRay < 0.05 && depthDiff > depthThreshold && depthDiff < stepSize * 4.0) {
                            hit = true;
                            hitDepth = sampleDepth;
                            hitUV = currentUV;
                            break;
                        }

                        rayOrigin += rayDir * stepSize;
                    }

                    if (hit) {
                        vec3 reflectedColor = texture2D(tDiffuse, hitUV).rgb;
                        gl_FragColor = vec4(reflectedColor * intensity, 1.0);
                    } else {
                        gl_FragColor = vec4(0.0);
                    }
                }
            `
        };

        this.ssrPass = new ShaderPass(ssrShader);
        this.ssrPass.enabled = this.options.enabled;

        // Store inverse matrices for the shader
        this.updateMatrices();
    }

    updateMatrices() {
        if (this.ssrPass && this.ssrPass.material.uniforms) {
            this.ssrPass.material.uniforms['inverseProjectionMatrix'] = { value: this.camera.projectionMatrixInverse };
            this.ssrPass.material.uniforms['inverseViewMatrix'] = { value: this.camera.matrixWorldInverse };
            this.ssrPass.material.uniforms['projectionMatrix'] = { value: this.camera.projectionMatrix };
            this.ssrPass.material.uniforms['cameraNear'].value = this.camera.near;
            this.ssrPass.material.uniforms['cameraFar'].value = this.camera.far;
            this.ssrPass.material.uniforms['resolution'].value.set(window.innerWidth, window.innerHeight);
            this.ssrPass.material.uniforms['maxSteps'].value = this.options.maxSteps;
            this.ssrPass.material.uniforms['stepSize'].value = this.options.stepSize;
            this.ssrPass.material.uniforms['intensity'].value = this.options.intensity;
            this.ssrPass.material.uniforms['depthThreshold'].value = this.options.depthThreshold;
        }
    }

    update(delta) {
        if (!this.options.enabled) {
            if (this.ssrPass) this.ssrPass.enabled = false;
            return;
        }
        if (this.ssrPass) this.ssrPass.enabled = true;
        this.updateMatrices();
        if (this.ssrPass.material.uniforms['time']) {
            this.ssrPass.material.uniforms['time'].value += delta;
        }
    }

    setDepthTexture(texture) {
        this.depthTexture = texture;
        if (this.ssrPass && this.ssrPass.material.uniforms['tDepth']) {
            this.ssrPass.material.uniforms['tDepth'].value = texture;
        }
    }

    setIntensity(intensity) {
        this.options.intensity = intensity;
    }

    setEnabled(enabled) {
        this.options.enabled = enabled;
    }

    dispose() {
        if (this.depthTexture) this.depthTexture.dispose();
    }
}
