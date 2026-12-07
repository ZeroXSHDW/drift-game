// Advanced Screen Space Reflections with Temporal Accumulation
// Optimized for wet track surfaces with puddle reflections
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const SSR_VERTEX_SHADER = `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const SSR_FRAGMENT_SHADER = `
    varying vec2 vUv;
    
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform sampler2D tNormal;
    uniform sampler2D tMetalness;
    uniform sampler2D tRoughness;
    uniform sampler2D tVelocity; // For temporal reprojection
    uniform sampler2D tHistory;  // Previous frame SSR result
    
    uniform mat4 cameraProjection;
    uniform mat4 cameraView;
    uniform mat4 cameraPrevViewProj;
    uniform mat4 cameraViewProj;
    uniform vec2 resolution;
    uniform float time;
    uniform float frameIndex;
    
    uniform int maxSteps;
    uniform int numRays;
    uniform float maxDistance;
    uniform float thickness;
    uniform float fadeDistance;
    uniform float fadeStrength;
    uniform float temporalWeight;
    uniform float roughnessThreshold;
    uniform float metalnessThreshold;
    uniform float normalBias;
    uniform float viewBias;
    uniform bool bilateralUpsample;
    uniform float bilateralSigma;
    
    // Temporal accumulation
    uniform float temporalStability;
    uniform float historyRejectionThreshold;
    uniform int historySamples;
    
    // Puddle/ground plane detection
    uniform float groundPlaneY;
    uniform float puddleMaskThreshold;
    
    #include <packing>
    
    // Pseudo-random for ray marching jitter
    float rand(vec2 co) {
        return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }
    
    vec2 hammersley(int i, int n) {
        float f = 0.0;
        float d = 0.5;
        float pos = float(i);
        for (int m = 0; m < 32; m++) {
            if ((pos / 2.0) >= 1.0) break;
            if (mod(pos, 2.0) > 0.5) f += d;
            pos = floor(pos * 0.5);
            d *= 0.5;
        }
        return vec2(float(i) / float(n), f);
    }
    
    // Reconstruct view-space position from depth
    vec3 getViewPosition(vec2 uv, float depth) {
        vec4 clipPos = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
        vec4 viewPos = cameraProjection.inverse() * clipPos;
        return viewPos.xyz / viewPos.w;
    }
    
    vec3 getWorldPosition(vec2 uv, float depth) {
        vec3 viewPos = getViewPosition(uv, depth);
        return (cameraView.inverse() * vec4(viewPos, 1.0)).xyz;
    }
    
    // Get view-space normal
    vec3 getViewNormal(vec2 uv) {
        vec3 normal = texture2D(tNormal, uv).xyz * 2.0 - 1.0;
        // Transform from view to world
        mat3 normalMatrix = mat3(cameraView);
        return normalize(normalMatrix * normal);
    }
    
    // Trace reflection ray in screen space
    vec3 traceSSR(vec3 origin, vec3 dir, vec3 viewPos, vec3 viewNormal, float roughness, float metalness) {
        // Skip if surface isn't reflective enough
        float reflectivity = mix(0.04, 1.0, metalness);
        float effectiveRoughness = max(roughness, 0.01);
        
        // Fresnel term
        float VdotN = max(dot(-normalize(viewPos), viewNormal), 0.0);
        float fresnel = pow(1.0 - VdotN, 5.0);
        reflectivity = mix(reflectivity, 1.0, fresnel);
        
        if (reflectivity < 0.02) return vec3(0.0);
        
        // World space ray
        vec3 worldOrigin = (cameraView.inverse() * vec4(origin, 1.0)).xyz;
        vec3 worldDir = (cameraView.inverse() * vec4(dir, 0.0)).xyz;
        
        // Intersect with ground plane for puddle reflections
        if (abs(worldDir.y) > 0.001) {
            float t = (groundPlaneY - worldOrigin.y) / worldDir.y;
            if (t > 0.0 && t < maxDistance) {
                vec3 hitPos = worldOrigin + worldDir * t;
                // Check if hit position is in puddle
                vec2 hitUv = (hitPos.xz * 0.5 + 0.5); // Simplified - would need proper UV mapping
                // For now, assume puddle if ground is wet
                if (t < maxDistance * 0.5) {
                    // Convert back to view space for screen-space sampling
                    vec4 clipPos = cameraProjection * cameraView * vec4(hitPos, 1.0);
                    vec2 hitScreenUv = clipPos.xy / clipPos.w * 0.5 + 0.5;
                    
                    if (hitScreenUv.x >= 0.0 && hitScreenUv.x <= 1.0 &&
                        hitScreenUv.y >= 0.0 && hitScreenUv.y <= 1.0) {
                        return texture2D(tColor, hitScreenUv).rgb;
                    }
                }
            }
        }
        
        // Standard screen-space ray march
        vec3 currentPos = origin;
        vec3 stepDir = dir * thickness;
        
        for (int i = 0; i < 128; i++) {
            if (i >= maxSteps) break;
            
            currentPos += stepDir;
            
            vec2 sampleUv = currentPos.xy;
            if (sampleUv.x < 0.0 || sampleUv.x > 1.0 ||
                sampleUv.y < 0.0 || sampleUv.y > 1.0) break;
            
            float sampleDepth = texture2D(tDepth, sampleUv).r;
            if (sampleDepth >= 1.0) continue;
            
            vec3 sampleViewPos = getViewPosition(sampleUv, sampleDepth);
            
            // Check if we're behind the surface
            float depthDiff = sampleViewPos.z - currentPos.z;
            if (depthDiff > normalBias) {
                // Hit!
                // Apply roughness-based blur
                if (effectiveRoughness > roughnessThreshold) {
                    // Sample neighborhood for glossy reflection
                    vec3 color = vec3(0.0);
                    float weightSum = 0.0;
                    int samples = int(4.0 + effectiveRoughness * 12.0);
                    for (int s = 0; s < 16; s++) {
                        if (s >= samples) break;
                        vec2 offset = hammersley(s, samples) * effectiveRoughness * 0.02;
                        vec2 sUv = sampleUv + offset;
                        if (sUv.x >= 0.0 && sUv.x <= 1.0 &&
                            sUv.y >= 0.0 && sUv.y <= 1.0) {
                            float w = exp(-length(offset) * 50.0);
                            color += texture2D(tColor, sUv).rgb * w;
                            weightSum += w;
                        }
                    }
                    if (weightSum > 0.0) color /= weightSum;
                    return color * reflectivity;
                }
                return texture2D(tColor, sampleUv).rgb * reflectivity;
            }
        }
        
        return vec3(0.0);
    }
    
    void main() {
        vec4 color = texture2D(tColor, vUv);
        float depth = texture2D(tDepth, vUv).r;
        
        if (depth >= 1.0) {
            gl_FragColor = color;
            return;
        }
        
        // Get surface properties
        float metalness = texture2D(tMetalness, vUv).r;
        float roughness = texture2D(tRoughness, vUv).r;
        
        // Skip non-reflective surfaces
        if (metalness < metalnessThreshold && roughness > roughnessThreshold) {
            // Still apply temporal for stability
            if (frameIndex > 0.0) {
                vec3 history = texture2D(tHistory, vUv).rgb;
                gl_FragColor = vec4(mix(color.rgb, history, temporalStability), color.a);
            } else {
                gl_FragColor = color;
            }
            return;
        }
        
        vec3 viewPos = getViewPosition(vUv, depth);
        vec3 viewNormal = getViewNormal(vUv);
        
        // View direction
        vec3 viewDir = normalize(-viewPos);
        
        // Reflection direction
        vec3 reflDir = reflect(viewDir, viewNormal);
        
        // Project to clip space
        vec4 reflClip = cameraProjection * vec4(reflDir, 0.0);
        vec2 reflDirScreen = reflClip.xy / reflClip.w;
        
        // Jitter for temporal AA
        vec2 jitter = vec2(rand(vUv + time * 0.01), rand(vUv + time * 0.01 + 100.0)) - 0.5;
        jitter /= resolution * 2.0;
        
        // Multiple rays for roughness
        vec3 ssrColor = vec3(0.0);
        float totalWeight = 0.0;
        
        int rayCount = numRays;
        if (roughness > 0.3) rayCount = max(rayCount / 2, 1);
        
        for (int i = 0; i < 8; i++) {
            if (i >= rayCount) break;
            
            vec2 rayJitter = hammersley(i, rayCount) - 0.5;
            vec2 rayOffset = rayJitter * roughness * 0.01 + jitter * 0.005;
            
            vec2 stepDir = reflDirScreen + rayOffset;
            
            vec3 rayColor = traceSSR(vUv, stepDir, viewPos, viewNormal, roughness, metalness);
            
            float weight = 1.0 / float(rayCount);
            ssrColor += rayColor * weight;
            totalWeight += weight;
        }
        
        // Temporal accumulation
        vec3 finalColor = ssrColor;
        if (frameIndex > 0.0 && temporalWeight > 0.0) {
            vec3 history = texture2D(tHistory, vUv).rgb;
            
            // Reproject history using velocity
            vec2 velocity = texture2D(tVelocity, vUv).rg * 2.0 - 1.0;
            vec2 historyUv = vUv - velocity * (1.0 / 60.0);
            
            if (historyUv.x >= 0.0 && historyUv.x <= 1.0 &&
                historyUv.y >= 0.0 && historyUv.y <= 1.0) {
                vec3 reprojectedHistory = texture2D(tHistory, historyUv).rgb;
                
                // History rejection (ghosting prevention)
                float diff = length(ssrColor - reprojectedHistory);
                if (diff < historyRejectionThreshold) {
                    finalColor = mix(ssrColor, reprojectedHistory, temporalWeight);
                }
            }
        }
        
        // Fade based on distance and view angle
        float fade = 1.0;
        fade *= smoothstep(fadeDistance * 0.5, fadeDistance, length(viewPos));
        fade *= pow(max(dot(viewNormal, viewDir), 0.0), viewBias);
        
        // Bilateral upsampling for low-res SSR
        if (bilateralUpsample && resolution.x < 1920.0) {
            // Sample neighbors for edge-aware upsampling
            vec3 bilateralColor = finalColor;
            float bilateralWeight = 1.0;
            vec3 centerNormal = viewNormal;
            vec3 centerPos = viewPos;
            
            for (int y = -1; y <= 1; y++) {
                for (int x = -1; x <= 1; x++) {
                    if (x == 0 && y == 0) continue;
                    vec2 offset = vec2(float(x), float(y)) / resolution;
                    vec2 nUv = vUv + offset;
                    if (nUv.x >= 0.0 && nUv.x <= 1.0 &&
                        nUv.y >= 0.0 && nUv.y <= 1.0) {
                        vec3 nNormal = getViewNormal(nUv);
                        float nDepth = texture2D(tDepth, nUv).r;
                        vec3 nPos = getViewPosition(nUv, nDepth);
                        
                        float w = exp(-length(nNormal - centerNormal) * bilateralSigma -
                                      length(nPos - centerPos) * bilateralSigma * 0.1);
                        bilateralColor += texture2D(tHistory, nUv).rgb * w;
                        bilateralWeight += w;
                    }
                }
            }
            if (bilateralWeight > 0.0) finalColor = bilateralColor / bilateralWeight;
        }
        
        // Combine with base color
        vec3 outputColor = mix(color.rgb, finalColor, fade * reflectivity);
        
        gl_FragColor = vec4(outputColor, color.a);
    }
`;

// Blur pass for roughness filtering
const BLUR_VERTEX_SHADER = `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const BLUR_FRAGMENT_SHADER = `
    varying vec2 vUv;
    uniform sampler2D tInput;
    uniform sampler2D tDepth;
    uniform sampler2D tNormal;
    uniform vec2 resolution;
    uniform float radius;
    uniform float depthSigma;
    uniform float normalSigma;
    uniform bool horizontal;
    
    #include <packing>
    
    void main() {
        vec4 center = texture2D(tInput, vUv);
        float centerDepth = texture2D(tDepth, vUv).r;
        vec3 centerNormal = texture2D(tNormal, vUv).xyz * 2.0 - 1.0;
        
        vec3 color = center.rgb;
        float weightSum = 1.0;
        
        int steps = 8;
        float stepSize = radius / float(steps);
        
        for (int i = 1; i <= 8; i++) {
            if (i > steps) break;
            
            float offset = float(i) * stepSize;
            vec2 dir = horizontal ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
            
            for (int s = -1; s <= 1; s += 2) {
                vec2 sampleUv = vUv + dir * offset * float(s);
                if (sampleUv.x < 0.0 || sampleUv.x > 1.0 ||
                    sampleUv.y < 0.0 || sampleUv.y > 1.0) continue;
                
                float sampleDepth = texture2D(tDepth, sampleUv).r;
                vec3 sampleNormal = texture2D(tNormal, sampleUv).xyz * 2.0 - 1.0;
                
                float depthDiff = abs(sampleDepth - centerDepth);
                float normalDiff = length(sampleNormal - centerNormal);
                
                float w = exp(-depthDiff * depthSigma - normalDiff * normalSigma);
                color += texture2D(tInput, sampleUv).rgb * w;
                weightSum += w;
            }
        }
        
        gl_FragColor = vec4(color / weightSum, center.a);
    }
`;

export class SSRManager {
    constructor(renderer, scene, camera, options = {}) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        
        this.maxSteps = options.maxSteps || 64;
        this.numRays = options.numRays || 4;
        this.maxDistance = options.maxDistance || 100.0;
        this.thickness = options.thickness || 0.5;
        this.fadeDistance = options.fadeDistance || 50.0;
        this.fadeStrength = options.fadeStrength || 1.0;
        this.temporalWeight = options.temporalWeight || 0.9;
        this.roughnessThreshold = options.roughnessThreshold || 0.4;
        this.metalnessThreshold = options.metalnessThreshold || 0.1;
        this.normalBias = options.normalBias || 0.01;
        this.viewBias = options.viewBias || 2.0;
        this.bilateralUpsample = options.bilateralUpsample !== false;
        this.bilateralSigma = options.bilateralSigma || 10.0;
        this.temporalStability = options.temporalStability || 0.95;
        this.historyRejectionThreshold = options.historyRejectionThreshold || 0.1;
        this.historySamples = options.historySamples || 8;
        this.groundPlaneY = options.groundPlaneY || 0.0;
        this.puddleMaskThreshold = options.puddleMaskThreshold || 0.5;
        
        // Resolution scaling
        this.resolutionScale = options.resolutionScale || 0.5;
        
        this._init();
    }
    
    _init() {
        // SSR Material
        this.ssrMaterial = new THREE.ShaderMaterial({
            vertexShader: SSR_VERTEX_SHADER,
            fragmentShader: SSR_FRAGMENT_SHADER,
            uniforms: {
                tColor: { value: null },
                tDepth: { value: null },
                tNormal: { value: null },
                tMetalness: { value: null },
                tRoughness: { value: null },
                tVelocity: { value: null },
                tHistory: { value: null },
                cameraProjection: { value: this.camera.projectionMatrix },
                cameraView: { value: this.camera.matrixWorldInverse },
                cameraPrevViewProj: { value: new THREE.Matrix4() },
                cameraViewProj: { value: new THREE.Matrix4() },
                resolution: { value: new THREE.Vector2() },
                time: { value: 0 },
                frameIndex: { value: 0 },
                maxSteps: { value: this.maxSteps },
                numRays: { value: this.numRays },
                maxDistance: { value: this.maxDistance },
                thickness: { value: this.thickness },
                fadeDistance: { value: this.fadeDistance },
                fadeStrength: { value: this.fadeStrength },
                temporalWeight: { value: this.temporalWeight },
                roughnessThreshold: { value: this.roughnessThreshold },
                metalnessThreshold: { value: this.metalnessThreshold },
                normalBias: { value: this.normalBias },
                viewBias: { value: this.viewBias },
                bilateralUpsample: { value: this.bilateralUpsample },
                bilateralSigma: { value: this.bilateralSigma },
                temporalStability: { value: this.temporalStability },
                historyRejectionThreshold: { value: this.historyRejectionThreshold },
                historySamples: { value: this.historySamples },
                groundPlaneY: { value: this.groundPlaneY },
                puddleMaskThreshold: { value: this.puddleMaskThreshold }
            },
            depthWrite: false,
            depthTest: false
        });
        
        // Blur materials
        this.blurMaterialH = new THREE.ShaderMaterial({
            vertexShader: BLUR_VERTEX_SHADER,
            fragmentShader: BLUR_FRAGMENT_SHADER,
            uniforms: {
                tInput: { value: null },
                tDepth: { value: null },
                tNormal: { value: null },
                resolution: { value: new THREE.Vector2() },
                radius: { value: 4.0 },
                depthSigma: { value: 50.0 },
                normalSigma: { value: 10.0 },
                horizontal: { value: true }
            }
        });
        
        this.blurMaterialV = new THREE.ShaderMaterial({
            vertexShader: BLUR_VERTEX_SHADER,
            fragmentShader: BLUR_FRAGMENT_SHADER,
            uniforms: {
                tInput: { value: null },
                tDepth: { value: null },
                tNormal: { value: null },
                resolution: { value: new THREE.Vector2() },
                radius: { value: 4.0 },
                depthSigma: { value: 50.0 },
                normalSigma: { value: 10.0 },
                horizontal: { value: false }
            }
        });
        
        // Quad for rendering
        this.quad = new THREE.Mesh(
            new THREE.PlaneGeometry(2, 2),
            this.ssrMaterial
        );
        this.quad.frustumCulled = false;
        
        // Render targets
        this._createRenderTargets();
        
        // Frame counter
        this.frameIndex = 0;
        
        // Previous view-projection for temporal reprojection
        this.prevViewProj = new THREE.Matrix4();
    }
    
    _createRenderTargets() {
        const width = Math.floor(this.renderer.domElement.width * this.resolutionScale);
        const height = Math.floor(this.renderer.domElement.height * this.resolutionScale);
        
        const params = {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            format: THREE.RGBAFormat,
            type: THREE.HalfFloatType,
            depthBuffer: false,
            stencilBuffer: false
        };
        
        this.ssrTarget = new THREE.WebGLRenderTarget(width, height, params);
        this.ssrTarget.texture.name = 'SSR';
        
        this.blurTargetH = new THREE.WebGLRenderTarget(width, height, params);
        this.blurTargetH.texture.name = 'SSR_Blur_H';
        
        this.blurTargetV = new THREE.WebGLRenderTarget(width, height, params);
        this.blurTargetV.texture.name = 'SSR_Blur_V';
        
        this.historyTarget = new THREE.WebGLRenderTarget(width, height, params);
        this.historyTarget.texture.name = 'SSR_History';
        
        this.velocityTarget = new THREE.WebGLRenderTarget(width, height, {
            ...params,
            format: THREE.RGFormat,
            type: THREE.HalfFloatType
        });
        this.velocityTarget.texture.name = 'SSR_Velocity';
    }
    
    setSize(width, height) {
        const w = Math.floor(width * this.resolutionScale);
        const h = Math.floor(height * this.resolutionScale);
        
        this.ssrTarget.setSize(w, h);
        this.blurTargetH.setSize(w, h);
        this.blurTargetV.setSize(w, h);
        this.historyTarget.setSize(w, h);
        this.velocityTarget.setSize(w, h);
        
        this.ssrMaterial.uniforms.resolution.value.set(w, h);
        this.blurMaterialH.uniforms.resolution.value.set(w, h);
        this.blurMaterialV.uniforms.resolution.value.set(w, h);
    }
    
    setQuality(quality) {
        // quality: 'ultra', 'high', 'medium', 'low', 'potato'
        const settings = {
            ultra: { scale: 1.0, steps: 128, rays: 8, blur: 8 },
            high: { scale: 0.75, steps: 96, rays: 6, blur: 6 },
            medium: { scale: 0.5, steps: 64, rays: 4, blur: 4 },
            low: { scale: 0.35, steps: 32, rays: 2, blur: 2 },
            potato: { scale: 0.25, steps: 16, rays: 1, blur: 0 }
        };
        
        const s = settings[quality] || settings.medium;
        this.resolutionScale = s.scale;
        this.maxSteps = s.steps;
        this.numRays = s.rays;
        
        this.ssrMaterial.uniforms.maxSteps.value = this.maxSteps;
        this.ssrMaterial.uniforms.numRays.value = this.numRays;
        
        if (s.blur === 0) {
            this.bilateralUpsample = false;
            this.ssrMaterial.uniforms.bilateralUpsample.value = false;
        } else {
            this.bilateralUpsample = true;
            this.ssrMaterial.uniforms.bilateralUpsample.value = true;
            this.blurMaterialH.uniforms.radius.value = s.blur;
            this.blurMaterialV.uniforms.radius.value = s.blur;
        }
    }
    
    updateCamera(camera) {
        this.camera = camera;
        this.ssrMaterial.uniforms.cameraProjection.value.copy(camera.projectionMatrix);
        this.ssrMaterial.uniforms.cameraView.value.copy(camera.matrixWorldInverse);
    }
    
    render(gBuffer, velocityTexture) {
        // gBuffer: { color, depth, normal, metalness, roughness }
        
        this.frameIndex++;
        
        // Update uniforms
        this.ssrMaterial.uniforms.tColor.value = gBuffer.color;
        this.ssrMaterial.uniforms.tDepth.value = gBuffer.depth;
        this.ssrMaterial.uniforms.tNormal.value = gBuffer.normal;
        this.ssrMaterial.uniforms.tMetalness.value = gBuffer.metalness;
        this.ssrMaterial.uniforms.tRoughness.value = gBuffer.roughness;
        this.ssrMaterial.uniforms.tVelocity.value = velocityTexture || this.velocityTarget.texture;
        this.ssrMaterial.uniforms.tHistory.value = this.historyTarget.texture;
        this.ssrMaterial.uniforms.time.value = performance.now() * 0.001;
        this.ssrMaterial.uniforms.frameIndex.value = this.frameIndex;
        
        // Current view-projection
        const viewProj = new THREE.Matrix4().multiplyMatrices(
            this.camera.projectionMatrix,
            this.camera.matrixWorldInverse
        );
        this.ssrMaterial.uniforms.cameraViewProj.value.copy(viewProj);
        this.ssrMaterial.uniforms.cameraPrevViewProj.value.copy(this.prevViewProj);
        this.prevViewProj.copy(viewProj);
        
        // Render SSR
        this.renderer.setRenderTarget(this.ssrTarget);
        this.renderer.clear();
        this.quad.material = this.ssrMaterial;
        this.renderer.render(this.quad, this.camera);
        
        // Blur passes for roughness filtering
        if (this.bilateralUpsample) {
            // Horizontal blur
            this.blurMaterialH.uniforms.tInput.value = this.ssrTarget.texture;
            this.blurMaterialH.uniforms.tDepth.value = gBuffer.depth;
            this.blurMaterialH.uniforms.tNormal.value = gBuffer.normal;
            
            this.renderer.setRenderTarget(this.blurTargetH);
            this.renderer.clear();
            this.quad.material = this.blurMaterialH;
            this.renderer.render(this.quad, this.camera);
            
            // Vertical blur
            this.blurMaterialV.uniforms.tInput.value = this.blurTargetH.texture;
            this.blurMaterialV.uniforms.tDepth.value = gBuffer.depth;
            this.blurMaterialV.uniforms.tNormal.value = gBuffer.normal;
            
            this.renderer.setRenderTarget(this.blurTargetV);
            this.renderer.clear();
            this.quad.material = this.blurMaterialV;
            this.renderer.render(this.quad, this.camera);
            
            // Copy to history
            this._copyToHistory(this.blurTargetV.texture);
        } else {
            // Direct copy to history
            this._copyToHistory(this.ssrTarget.texture);
        }
        
        this.renderer.setRenderTarget(null);
        
        return this.getSSRTexture();
    }
    
    _copyToHistory(texture) {
        // Simple copy shader
        if (!this.copyMaterial) {
            this.copyMaterial = new THREE.ShaderMaterial({
                vertexShader: SSR_VERTEX_SHADER,
                fragmentShader: `
                    varying vec2 vUv;
                    uniform sampler2D tInput;
                    void main() {
                        gl_FragColor = texture2D(tInput, vUv);
                    }
                `,
                uniforms: { tInput: { value: null } }
            });
            this.copyQuad = new THREE.Mesh(
                new THREE.PlaneGeometry(2, 2),
                this.copyMaterial
            );
        }
        
        this.copyMaterial.uniforms.tInput.value = texture;
        this.renderer.setRenderTarget(this.historyTarget);
        this.renderer.clear();
        this.renderer.render(this.copyQuad, this.camera);
    }
    
    getSSRTexture() {
        if (this.bilateralUpsample) {
            return this.blurTargetV.texture;
        }
        return this.ssrTarget.texture;
    }
    
    getHistoryTexture() {
        return this.historyTarget.texture;
    }
    
    setGroundPlaneY(y) {
        this.groundPlaneY = y;
        this.ssrMaterial.uniforms.groundPlaneY.value = y;
    }
    
    setPuddleMask(threshold) {
        this.puddleMaskThreshold = threshold;
        this.ssrMaterial.uniforms.puddleMaskThreshold.value = threshold;
    }
    
    dispose() {
        this.ssrTarget.dispose();
        this.blurTargetH.dispose();
        this.blurTargetV.dispose();
        this.historyTarget.dispose();
        this.velocityTarget.dispose();
        
        this.ssrMaterial.dispose();
        this.blurMaterialH.dispose();
        this.blurMaterialV.dispose();
        
        if (this.copyMaterial) this.copyMaterial.dispose();
    }
}

// Export pass for composer integration
export class SSRPass extends Pass {
    constructor(renderer, scene, camera, options = {}) {
        super();
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        
        this.ssr = new SSRManager(renderer, scene, camera, options);
        this.needsSwap = true;
    }
    
    render(renderer, writeBuffer, readBuffer, deltaTime, maskActive) {
        // This expects G-Buffer textures to be bound externally
        // For full integration, would need a G-Buffer pass first
        this.ssr.render({
            color: readBuffer.texture,
            depth: null, // Would come from depth prepass
            normal: null,
            metalness: null,
            roughness: null
        }, null);
        
        if (this.renderToScreen) {
            renderer.setRenderTarget(null);
            this.quad.material = this.ssr.ssrMaterial;
            renderer.render(this.quad, this.camera);
        } else {
            renderer.setRenderTarget(writeBuffer);
            renderer.clear();
            this.quad.material = this.ssr.ssrMaterial;
            renderer.render(this.quad, this.camera);
        }
    }
    
    setSize(width, height) {
        this.ssr.setSize(width, height);
    }
    
    dispose() {
        this.ssr.dispose();
    }
}