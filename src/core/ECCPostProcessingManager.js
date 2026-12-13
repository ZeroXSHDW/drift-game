// ECC Post-Processing Manager - Advanced Cinematic Compositing
// HDR, Bloom, Motion Blur, Chromatic Aberration, Color Grade, Vignette, Film Grain, DOF, Lens Flares, SSR
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import {
    ChromaticAberrationShader,
    MotionBlurShader,
    ColorGradeShader,
    BloomCompositeShader,
    VignetteShader,
    FilmGrainShader,
    DepthOfFieldShader,
    VolumetricFogShader,
    LensFlareShader,
    SSRShader,
} from '../shaders/ECCShaders.js';

export class ECCPostProcessingManager {
    constructor(renderer, scene, camera, options = {}) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        const DEFAULT_OPTIONS = {
            enabled: options ? options.enabled !== false : true,
            chromaticAberration: { enabled: true, offset: 0.0, radialOffset: 0.0006 },
            motionBlur: { enabled: false, intensity: 0.25, samples: 4, shutterAngle: 180.0 },
            colorGrade: {
                exposure: 1.0,
                contrast: 1.06,
                saturation: 1.08,
                warmth: 0.015,
                lift: new THREE.Vector3(0, 0, 0),
                gamma: new THREE.Vector3(1, 1, 1),
                gain: new THREE.Vector3(1, 1, 1),
                filmCurve: 0.0,
                tint: 0,
                shadows: 0,
                highlights: 0,
                vignetteAmount: 0.18,
                vignetteRadius: 1.08,
                vignetteFeather: 0.65,
            },
            vignette: {
                enabled: false,
                intensity: 0.24,
                radius: 1.15,
                feather: 1.2,
                shape: 0.0,
                color: new THREE.Vector3(0, 0, 0),
            },
            filmGrain: {
                enabled: false,
                intensity: 0.018,
                size: 1.0,
                grainType: 0,
                temporalJitter: 0.5,
            },
            depthOfField: {
                enabled: false,
                focalDistance: 15,
                focalLength: 0.04,
                aperture: 0.015,
                bokehShape: 0.0,
                maxBlur: 0.02,
                nearBlurMax: 0.015,
                farBlurMax: 0.02,
            },
            ssao: {
                enabled: false,
                kernelSize: 8,
                kernelRadius: 8,
                radius: 8,
                bias: 0.025,
                samples: 16,
            },
            bloom: { strength: 0.24, radius: 0.35, threshold: 0.9, mips: 3 },
            volumetricFog: {
                enabled: false,
                fogDensity: 0.03,
                fogHeight: 50.0,
                lightIntensity: 1.0,
                sunIntensity: 0.8,
                mieScattering: 0.005,
                rayleighScattering: 0.003,
                windStrength: 0.3,
            },
            lensFlare: {
                enabled: false,
                threshold: 0.92,
                ghostCount: 5,
                anamorphicRatio: 2.39,
                flareTint: new THREE.Vector3(1.0, 0.8, 0.5),
            },
            ssr: {
                enabled: false,
                thickness: 0.5,
                maxSteps: 24,
                fadeDistance: 50.0,
                fresnel: 0.025,
            },
        };

        this.options = { ...DEFAULT_OPTIONS };
        // Merge nested option groups so partial overrides (e.g. a colorGrade
        // with only exposure) do not wipe sibling defaults.
        for (const key of Object.keys(DEFAULT_OPTIONS)) {
            const override = (options && options[key]) || null;
            if (override && typeof override === 'object') {
                this.options[key] = { ...DEFAULT_OPTIONS[key], ...override };
            }
        }

        this.composer = null;
        this.passes = {};
        this.customPasses = {};
        this.depthTexture = null;
        this.velocityTexture = null;
        this.normalTexture = null;
        this.clock = new THREE.Clock();

        if (this.options.enabled) {
            this.init();
        }
    }

    init() {
        const width = window.innerWidth;
        const height = window.innerHeight;

        // Depth texture for DOF
        this.depthTexture = new THREE.DepthTexture(width, height);
        this.depthTexture.type = THREE.UnsignedShortType;

        // Normal texture for SSR
        this.normalTexture = new THREE.WebGLRenderTarget(width, height, {
            format: THREE.RGBAFormat,
            type: THREE.HalfFloatType,
            minFilter: THREE.NearestFilter,
            magFilter: THREE.NearestFilter,
        });

        // Velocity texture for motion blur (rendered from scene)
        this.velocityTexture = new THREE.WebGLRenderTarget(width, height, {
            format: THREE.RGBAFormat,
            type: THREE.UnsignedByteType,
            minFilter: THREE.NearestFilter,
            magFilter: THREE.NearestFilter,
        });

        const pr = Math.min(window.devicePixelRatio || 1, 1.75);
        this.pixelRatio = pr;
        const hdrTarget = new THREE.WebGLRenderTarget(
            Math.max(1, Math.floor(width * pr)),
            Math.max(1, Math.floor(height * pr)),
            {
                type: THREE.HalfFloatType,
                format: THREE.RGBAFormat,
                samples: 4,
            }
        );
        this.composer = new EffectComposer(this.renderer, hdrTarget);
        this.composer.setPixelRatio(pr);
        this.composer.setSize(width, height);

        // 1. Render pass - base scene
        this.passes.render = new RenderPass(this.scene, this.camera);
        this.composer.addPass(this.passes.render);

        // 2. SSAO - ambient occlusion (off by default: the pass re-renders
        // the scene for depth/normal buffers, i.e. 2 extra full scene passes)
        if (this.options.ssao.enabled) {
            // r160 API: kernelSize is a constructor arg; .samples/.radius/.bias
            // do not exist on SSAOPass (they were dead config before).
            const kernelSize = this.options.ssao.kernelSize ?? 8;
            this.passes.ssao = new SSAOPass(this.scene, this.camera, width, height, kernelSize);
            this.passes.ssao.kernelRadius =
                this.options.ssao.kernelRadius ?? this.options.ssao.radius ?? 8;
            this.composer.addPass(this.passes.ssao);
        }

        // 3. Bloom pass - glow for lights
        this.passes.bloom = new UnrealBloomPass(
            new THREE.Vector2(width, height),
            this.options.bloom.strength,
            this.options.bloom.radius,
            this.options.bloom.threshold
        );
        // nMips is only read at render/setSize time, so reducing it after
        // construction is safe and skips the 4th/5th blur mip pair.
        this.passes.bloom.nMips = this.options.bloom.mips ?? 3;
        this.composer.addPass(this.passes.bloom);

        // 4. Chromatic aberration - color fringing
        if (this.options.chromaticAberration.enabled) {
            this.customPasses.chromaticAberration = new ShaderPass(ChromaticAberrationShader);
            this.customPasses.chromaticAberration.uniforms['offset'].value =
                this.options.chromaticAberration.offset;
            this.customPasses.chromaticAberration.uniforms['radialOffset'].value =
                this.options.chromaticAberration.radialOffset;
            this.customPasses.chromaticAberration.uniforms['aspect'].value = width / height;
            this.composer.addPass(this.customPasses.chromaticAberration);
        }

        // 5. Color grade - cinematic LUT
        this.customPasses.colorGrade = new ShaderPass(ColorGradeShader);
        this.customPasses.colorGrade.uniforms['exposure'].value = this.options.colorGrade.exposure;
        this.customPasses.colorGrade.uniforms['contrast'].value = this.options.colorGrade.contrast;
        this.customPasses.colorGrade.uniforms['saturation'].value =
            this.options.colorGrade.saturation;
        this.customPasses.colorGrade.uniforms['warmth'].value = this.options.colorGrade.warmth;
        this.customPasses.colorGrade.uniforms['lift'].value = this.options.colorGrade.lift;
        this.customPasses.colorGrade.uniforms['gamma'].value = this.options.colorGrade.gamma;
        this.customPasses.colorGrade.uniforms['gain'].value = this.options.colorGrade.gain;
        this.customPasses.colorGrade.uniforms['filmCurve'].value =
            this.options.colorGrade.filmCurve;
        this.customPasses.colorGrade.uniforms['tint'].value = this.options.colorGrade.tint;
        this.customPasses.colorGrade.uniforms['shadows'].value = this.options.colorGrade.shadows;
        this.customPasses.colorGrade.uniforms['highlights'].value =
            this.options.colorGrade.highlights;
        this.customPasses.colorGrade.uniforms['vignetteAmount'].value =
            this.options.colorGrade.vignetteAmount;
        this.customPasses.colorGrade.uniforms['vignetteRadius'].value =
            this.options.colorGrade.vignetteRadius;
        this.customPasses.colorGrade.uniforms['vignetteFeather'].value =
            this.options.colorGrade.vignetteFeather;
        this.composer.addPass(this.customPasses.colorGrade);

        // 6. Volumetric fog - atmospheric scattering and light rays (only when enabled)
        if (this.options.volumetricFog.enabled) {
            this.customPasses.volumetricFog = new ShaderPass(VolumetricFogShader);
            this.customPasses.volumetricFog.uniforms['tDepth'].value = this.depthTexture;
            this.customPasses.volumetricFog.uniforms['fogColor'].value = new THREE.Color(0x446688);
            this.customPasses.volumetricFog.uniforms['fogDensity'].value =
                this.options.volumetricFog.fogDensity;
            this.customPasses.volumetricFog.uniforms['fogHeight'].value =
                this.options.volumetricFog.fogHeight;
            this.customPasses.volumetricFog.uniforms['lightPosition'].value = new THREE.Vector3(
                100,
                200,
                100
            );
            this.customPasses.volumetricFog.uniforms['lightIntensity'].value =
                this.options.volumetricFog.lightIntensity;
            this.customPasses.volumetricFog.uniforms['lightColor'].value = new THREE.Color(
                0xffeecc
            );
            this.customPasses.volumetricFog.uniforms['timeOfDay'].value = 0.5;
            this.customPasses.volumetricFog.uniforms['windDirection'].value = new THREE.Vector2(
                0.5,
                0.0
            );
            this.customPasses.volumetricFog.uniforms['windStrength'].value =
                this.options.volumetricFog.windStrength;
            this.customPasses.volumetricFog.uniforms['cameraNear'].value = this.camera.near;
            this.customPasses.volumetricFog.uniforms['cameraFar'].value = this.camera.far;
            this.customPasses.volumetricFog.uniforms['sunDirection'].value = new THREE.Vector3(
                0.5,
                0.7,
                0.3
            ).normalize();
            this.customPasses.volumetricFog.uniforms['sunIntensity'].value =
                this.options.volumetricFog.sunIntensity;
            this.customPasses.volumetricFog.uniforms['mieScattering'].value =
                this.options.volumetricFog.mieScattering;
            this.customPasses.volumetricFog.uniforms['rayleighScattering'].value =
                this.options.volumetricFog.rayleighScattering;
            this.composer.addPass(this.customPasses.volumetricFog);
        }

        // 7. Lens flares - anamorphic lens flares for bright lights
        if (this.options.lensFlare.enabled) {
            this.customPasses.lensFlare = new ShaderPass(LensFlareShader);
            this.customPasses.lensFlare.uniforms['threshold'].value =
                this.options.lensFlare.threshold;
            this.customPasses.lensFlare.uniforms['ghostCount'].value =
                this.options.lensFlare.ghostCount;
            this.customPasses.lensFlare.uniforms['anamorphicRatio'].value =
                this.options.lensFlare.anamorphicRatio;
            this.customPasses.lensFlare.uniforms['flareTint'].value =
                this.options.lensFlare.flareTint;
            this.composer.addPass(this.customPasses.lensFlare);
        }

        // 8. Motion blur - velocity-based
        if (this.options.motionBlur.enabled) {
            this.customPasses.motionBlur = new ShaderPass(MotionBlurShader);
            this.customPasses.motionBlur.uniforms['intensity'].value =
                this.options.motionBlur.intensity;
            this.customPasses.motionBlur.uniforms['samples'].value =
                this.options.motionBlur.samples;
            this.customPasses.motionBlur.uniforms['shutterAngle'].value =
                this.options.motionBlur.shutterAngle;
            this.composer.addPass(this.customPasses.motionBlur);
        }

        // 9. Depth of field - selective focus
        if (this.options.depthOfField.enabled) {
            this.customPasses.dof = new ShaderPass(DepthOfFieldShader);
            this.customPasses.dof.uniforms['tDepth'].value = this.depthTexture;
            this.customPasses.dof.uniforms['focalDistance'].value =
                this.options.depthOfField.focalDistance;
            this.customPasses.dof.uniforms['focalLength'].value =
                this.options.depthOfField.focalLength;
            this.customPasses.dof.uniforms['aperture'].value = this.options.depthOfField.aperture;
            this.customPasses.dof.uniforms['aspect'].value = width / height;
            this.customPasses.dof.uniforms['bokehShape'].value =
                this.options.depthOfField.bokehShape;
            this.customPasses.dof.uniforms['maxBlur'].value = this.options.depthOfField.maxBlur;
            this.customPasses.dof.uniforms['nearBlurMax'].value =
                this.options.depthOfField.nearBlurMax;
            this.customPasses.dof.uniforms['farBlurMax'].value =
                this.options.depthOfField.farBlurMax;
            this.composer.addPass(this.customPasses.dof);
        }

        // 10. Screen Space Reflections
        if (this.options.ssr.enabled) {
            this.customPasses.ssr = new ShaderPass(SSRShader);
            this.customPasses.ssr.uniforms['tDepth'].value = this.depthTexture;
            this.customPasses.ssr.uniforms['tNormal'].value = this.normalTexture.texture;
            this.customPasses.ssr.uniforms['cameraNear'].value = this.camera.near;
            this.customPasses.ssr.uniforms['cameraFar'].value = this.camera.far;
            this.customPasses.ssr.uniforms['cameraProjectionMatrix'].value =
                this.camera.projectionMatrix;
            this.customPasses.ssr.uniforms['cameraInverseProjectionMatrix'].value =
                this.camera.projectionMatrixInverse;
            this.customPasses.ssr.uniforms['resolution'].value = new THREE.Vector2(width, height);
            this.customPasses.ssr.uniforms['thickness'].value = this.options.ssr.thickness;
            this.customPasses.ssr.uniforms['maxSteps'].value = this.options.ssr.maxSteps;
            this.customPasses.ssr.uniforms['fadeDistance'].value = this.options.ssr.fadeDistance;
            this.customPasses.ssr.uniforms['fresnel'].value = this.options.ssr.fresnel;
            this.composer.addPass(this.customPasses.ssr);
        }

        // 11. Vignette - dark corners
        if (this.options.vignette.enabled) {
            this.customPasses.vignette = new ShaderPass(VignetteShader);
            this.customPasses.vignette.uniforms['intensity'].value =
                this.options.vignette.intensity;
            this.customPasses.vignette.uniforms['radius'].value = this.options.vignette.radius;
            this.customPasses.vignette.uniforms['feather'].value = this.options.vignette.feather;
            this.customPasses.vignette.uniforms['shape'].value = this.options.vignette.shape;
            this.customPasses.vignette.uniforms['color'].value = this.options.vignette.color;
            this.composer.addPass(this.customPasses.vignette);
        }

        // 12. Film grain - analog texture
        if (this.options.filmGrain.enabled) {
            this.customPasses.filmGrain = new ShaderPass(FilmGrainShader);
            this.customPasses.filmGrain.uniforms['intensity'].value =
                this.options.filmGrain.intensity;
            this.customPasses.filmGrain.uniforms['size'].value = this.options.filmGrain.size;
            this.customPasses.filmGrain.uniforms['grainType'].value =
                this.options.filmGrain.grainType;
            this.customPasses.filmGrain.uniforms['temporalJitter'].value =
                this.options.filmGrain.temporalJitter;
            this.composer.addPass(this.customPasses.filmGrain);
        }

        // 13. Output pass - final tone mapping
        this.passes.output = new OutputPass();
        this.composer.addPass(this.passes.output);
    }

    setSize(width, height) {
        const pr = Math.min(window.devicePixelRatio || 1, 1.75);
        this.pixelRatio = pr;
        if (this.composer) {
            this.composer.setPixelRatio(pr);
            this.composer.setSize(width, height);
        }
        if (this.passes.ssao) {
            this.passes.ssao.setSize(width, height);
        }
        if (this.depthTexture) {
            this.depthTexture.image.width = width;
            this.depthTexture.image.height = height;
            this.depthTexture.needsUpdate = true;
        }
        if (this.normalTexture) {
            this.normalTexture.setSize(width, height);
        }
        if (this.velocityTexture) {
            this.velocityTexture.setSize(width, height);
        }
        if (this.customPasses.chromaticAberration) {
            this.customPasses.chromaticAberration.uniforms['aspect'].value = width / height;
        }
        if (this.customPasses.dof) {
            this.customPasses.dof.uniforms['aspect'].value = width / height;
        }
        if (this.customPasses.ssr) {
            this.customPasses.ssr.uniforms['resolution'].value.set(width, height);
        }
    }

    setBloom(strength, radius, threshold) {
        if (this.passes.bloom) {
            this.passes.bloom.strength = strength;
            this.passes.bloom.radius = radius;
            this.passes.bloom.threshold = threshold;
        }
    }

    setColorGrade(exposure, contrast, saturation, warmth) {
        if (this.customPasses.colorGrade) {
            this.customPasses.colorGrade.uniforms['exposure'].value = exposure;
            this.customPasses.colorGrade.uniforms['contrast'].value = contrast;
            this.customPasses.colorGrade.uniforms['saturation'].value = saturation;
            this.customPasses.colorGrade.uniforms['warmth'].value = warmth;
        }
    }

    setChromaticAberration(enabled, offset) {
        // Cannot easily add/remove passes mid-composer; store for reinit
        this.options.chromaticAberration.enabled = enabled;
        this.options.chromaticAberration.offset = offset;
        if (this.customPasses.chromaticAberration) {
            this.customPasses.chromaticAberration.uniforms['offset'].value = offset;
        }
    }

    setMotionBlur(enabled, intensity, samples) {
        this.options.motionBlur.enabled = enabled;
        this.options.motionBlur.intensity = intensity;
        this.options.motionBlur.samples = samples;
        if (this.customPasses.motionBlur) {
            this.customPasses.motionBlur.uniforms['intensity'].value = intensity;
            this.customPasses.motionBlur.uniforms['samples'].value = samples;
        }
    }

    setFilmGrain(enabled, intensity) {
        this.options.filmGrain.enabled = enabled;
        this.options.filmGrain.intensity = intensity;
        if (this.customPasses.filmGrain) {
            this.customPasses.filmGrain.uniforms['intensity'].value = intensity;
        }
    }

    setVignette(enabled, intensity, radius, feather) {
        this.options.vignette.enabled = enabled;
        this.options.vignette.intensity = intensity;
        this.options.vignette.radius = radius;
        this.options.vignette.feather = feather;
        if (this.customPasses.vignette) {
            this.customPasses.vignette.uniforms['intensity'].value = intensity;
            this.customPasses.vignette.uniforms['radius'].value = radius;
            this.customPasses.vignette.uniforms['feather'].value = feather;
        }
    }

    setDepthOfField(enabled, focalDistance, aperture) {
        this.options.depthOfField.enabled = enabled;
        this.options.depthOfField.focalDistance = focalDistance;
        this.options.depthOfField.aperture = aperture;
        if (this.customPasses.dof) {
            this.customPasses.dof.uniforms['focalDistance'].value = focalDistance;
            this.customPasses.dof.uniforms['aperture'].value = aperture;
        }
    }

    setLensFlare(enabled, threshold, ghostCount) {
        this.options.lensFlare.enabled = enabled;
        this.options.lensFlare.threshold = threshold;
        this.options.lensFlare.ghostCount = ghostCount;
        if (this.customPasses.lensFlare) {
            this.customPasses.lensFlare.uniforms['threshold'].value = threshold;
            this.customPasses.lensFlare.uniforms['ghostCount'].value = ghostCount;
        }
    }

    setSSR(enabled, thickness, maxSteps, fadeDistance) {
        this.options.ssr.enabled = enabled;
        this.options.ssr.thickness = thickness;
        this.options.ssr.maxSteps = maxSteps;
        this.options.ssr.fadeDistance = fadeDistance;
        if (this.customPasses.ssr) {
            this.customPasses.ssr.uniforms['thickness'].value = thickness;
            this.customPasses.ssr.uniforms['maxSteps'].value = maxSteps;
            this.customPasses.ssr.uniforms['fadeDistance'].value = fadeDistance;
        }
    }

    setVolumetricFog(fogDensity, fogHeight, lightIntensity, sunIntensity) {
        this.options.volumetricFog.fogDensity = fogDensity;
        this.options.volumetricFog.fogHeight = fogHeight;
        this.options.volumetricFog.lightIntensity = lightIntensity;
        this.options.volumetricFog.sunIntensity = sunIntensity;
        if (this.customPasses.volumetricFog) {
            this.customPasses.volumetricFog.uniforms['fogDensity'].value = fogDensity;
            this.customPasses.volumetricFog.uniforms['fogHeight'].value = fogHeight;
            this.customPasses.volumetricFog.uniforms['lightIntensity'].value = lightIntensity;
            this.customPasses.volumetricFog.uniforms['sunIntensity'].value = sunIntensity;
        }
    }

    setTime(time) {
        if (this.customPasses.filmGrain) {
            this.customPasses.filmGrain.uniforms['time'].value = time;
        }
        if (this.customPasses.volumetricFog) {
            this.customPasses.volumetricFog.uniforms['timeOfDay'].value = time * 0.001;
        }
        if (this.customPasses.lensFlare) {
            this.customPasses.lensFlare.uniforms['time'].value = time;
        }
    }

    render(delta) {
        if (this.composer) {
            this.setTime(this.clock ? this.clock.getElapsedTime() : 0);
            this.composer.render(delta);
        } else {
            this.renderer.render(this.scene, this.camera);
        }
    }

    dispose() {
        if (this.composer) {
            this.composer.dispose();
        }
        if (this.depthTexture) {
            this.depthTexture.dispose();
        }
        if (this.normalTexture) {
            this.normalTexture.dispose();
        }
        if (this.velocityTexture) {
            this.velocityTexture.dispose();
        }
        Object.values(this.customPasses).forEach(pass => {
            if (pass.dispose) {
                pass.dispose();
            }
        });
    }
}
