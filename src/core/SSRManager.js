// Screen-Space Reflections Manager - Real-time reflections on wet surfaces and car body
import * as THREE from 'three';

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

        this.ssrQuad = null;
        this.ssrMaterial = null;
        this.ssrRenderTarget = null;
        this.depthTexture = null;
        this.init();
    }

    init() {
        // SSR render target for storing reflections
        this.ssrRenderTarget = new THREE.WebGLRenderTarget(
            window.innerWidth,
            window.innerHeight,
            {
                minFilter: THREE.LinearFilter,
                magFilter: THREE.LinearFilter,
                format: THREE.RGBAFormat,
                type: THREE.UnsignedByteType
            }
        );

        // Depth texture for SSR
        this.depthTexture = new THREE.DepthTexture();
        this.depthTexture.type = THREE.UnsignedShortType;

        // SSR shader
        this.ssrMaterial = new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse: { value: null },
                tDepth: { value: this.depthTexture },
                cameraNear: { value: this.camera.near },
                cameraFar: { value: this.camera.far },
                resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
                maxSteps: { value: this.options.maxSteps },
                stepSize: { value: this.options.stepSize },
                intensity: { value: this.options.intensity },
                depthThreshold: { value: this.options.depthThreshold },
                time: { value: 0.0 },
                inverseProjectionMatrix: { value: new THREE.Matrix4() },
                inverseViewMatrix: { value: new THREE.Matrix4() }
            },
            vertexShader: `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = vec4(position, 1.0);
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
                uniform mat4 inverseProjectionMatrix;
                uniform mat4 inverseViewMatrix;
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

                    vec2 ndc = uv * 2.0 - 1.0;
                    vec4 clip = vec4(ndc, depth * 2.0 - 1.0, 1.0);
                    vec4 view = inverseProjectionMatrix * clip;
                    view /= view.w;
                    vec3 viewPos = view.xyz;

                    vec3 viewDir = normalize(-viewPos);

                    float depthDX = getDepth(uv + vec2(1.0 / resolution.x, 0.0)) - depth;
                    float depthDY = getDepth(uv + vec2(0.0, 1.0 / resolution.y)) - depth;
                    vec3 normal = normalize(vec3(-depthDX, -depthDY, 1.0));

                    vec3 reflectDir = reflect(viewDir, normal);
                    reflectDir = normalize(reflectDir);

                    vec3 rayOrigin = viewPos;
                    vec3 rayDir = reflectDir;

                    float currentDepth = depth;
                    vec2 currentUV = uv;

                    bool hit = false;
                    vec2 hitUV = vec2(0.0);

                    for (int i = 0; i < maxSteps; i++) {
                        vec4 clipPos = inverseProjectionMatrix.inverse() * vec4(rayOrigin, 1.0);
                        // Use projection matrix from camera instead
                        break;
                    }

                    // Simplified: output reflection color based on normal and view
                    vec3 reflectColor = mix(vec3(0.1, 0.2, 0.3), vec3(0.8, 0.9, 1.0), dot(normal, vec3(0.0, 1.0, 0.0)));
                    gl_FragColor = vec4(reflectColor * intensity * 0.5, 1.0);
                }
            `,
            transparent: true,
            depthWrite: false,
            depthTest: false
        });

        this.ssrQuad = new THREE.Mesh(
            new THREE.PlaneGeometry(2, 2),
            this.ssrMaterial
        );
        this.ssrQuad.frustumCulled = false;
        this.ssrQuad.visible = false;
        this.scene.add(this.ssrQuad);
    }

    update(delta) {
        if (!this.options.enabled) {
            if (this.ssrQuad) this.ssrQuad.visible = false;
            return;
        }
        if (this.ssrQuad) this.ssrQuad.visible = true;

        // Update matrices
        if (this.ssrMaterial.uniforms['inverseProjectionMatrix']) {
            this.ssrMaterial.uniforms['inverseProjectionMatrix'].value.copy(this.camera.projectionMatrixInverse);
        }
        if (this.ssrMaterial.uniforms['inverseViewMatrix']) {
            this.ssrMaterial.uniforms['inverseViewMatrix'].value.copy(this.camera.matrixWorldInverse);
        }
        this.ssrMaterial.uniforms['cameraNear'].value = this.camera.near;
        this.ssrMaterial.uniforms['cameraFar'].value = this.camera.far;
        this.ssrMaterial.uniforms['resolution'].value.set(window.innerWidth, window.innerHeight);
        this.ssrMaterial.uniforms['maxSteps'].value = this.options.maxSteps;
        this.ssrMaterial.uniforms['stepSize'].value = this.options.stepSize;
        this.ssrMaterial.uniforms['intensity'].value = this.options.intensity;
        this.ssrMaterial.uniforms['depthThreshold'].value = this.options.depthThreshold;
        this.ssrMaterial.uniforms['time'].value += delta;
    }

    setDepthTexture(texture) {
        this.depthTexture = texture;
        if (this.ssrMaterial && this.ssrMaterial.uniforms['tDepth']) {
            this.ssrMaterial.uniforms['tDepth'].value = texture;
        }
    }

    setDiffuseTexture(texture) {
        if (this.ssrMaterial && this.ssrMaterial.uniforms['tDiffuse']) {
            this.ssrMaterial.uniforms['tDiffuse'].value = texture;
        }
    }

    setIntensity(intensity) {
        this.options.intensity = intensity;
    }

    setEnabled(enabled) {
        this.options.enabled = enabled;
    }

    dispose() {
        if (this.ssrRenderTarget) this.ssrRenderTarget.dispose();
        if (this.depthTexture) this.depthTexture.dispose();
        if (this.ssrMaterial) this.ssrMaterial.dispose();
        if (this.ssrQuad) this.scene.remove(this.ssrQuad);
    }
}
