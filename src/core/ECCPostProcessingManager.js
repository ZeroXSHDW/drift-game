// ECC Post-Processing Manager - Advanced Cinematic Compositing
// HDR, Bloom, Motion Blur, Chromatic Aberration, Color Grade, Vignette, Film Grain, DOF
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
    DepthOfFieldShader
} from '../shaders/ECCShaders.js';

export class ECCPostProcessingManager {
    constructor(renderer, scene, camera, options = {}) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.options = {
            enabled: options.enabled !== false,
            bloom: { strength: 1.3, radius: 0.6, threshold: 0.05 },
            chromaticAberration: { enabled: true, offset: 0.002 },
            motionBlur: { enabled: true, intensity: 0.4, samples: 12 },
            colorGrade: { exposure: 1.1, contrast: 1.15, saturation: 1.15, warmth: 0.03 },
            vignette: { enabled: true, intensity: 0.4, radius: 1.1, feather: 1.2 },
            filmGrain: { enabled: true, intensity: 0.025 },
            depthOfField: { enabled: false, focalDistance: 15, focalLength: 0.04, aperture: 0.015 },
            ssao: { enabled: true, radius: 8, bias: 0.025, samples: 16 },
            ...options
        };

        this.composer = null;
        this.passes = {};
        this.customPasses = {};
        this.depthTexture = null;
        this.velocityTexture = null;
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

        // Velocity texture for motion blur (rendered from scene)
        this.velocityTexture = new THREE.WebGLRenderTarget(width, height, {
            format: THREE.RGBAFormat,
            type: THREE.UnsignedByteType,
            minFilter: THREE.NearestFilter,
            magFilter: THREE.NearestFilter
        });

        this.composer = new EffectComposer(this.renderer);
        this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.composer.setSize(width, height);

        // 1. Render pass - base scene
        this.passes.render = new RenderPass(this.scene, this.camera);
        this.composer.addPass(this.passes.render);

        // 2. SSAO - ambient occlusion
        if (this.options.ssao.enabled) {
            this.passes.ssao = new SSAOPass(this.scene, this.camera, width, height);
            this.passes.ssao.radius = this.options.ssao.radius;
            this.passes.ssao.bias = this.options.ssao.bias;
            this.passes.ssao.samples = this.options.ssao.samples;
            this.passes.ssao.kernelRadius = this.options.ssao.radius;
            this.composer.addPass(this.passes.ssao);
        }

        // 3. Bloom pass - glow for lights
        this.passes.bloom = new UnrealBloomPass(
            new THREE.Vector2(width, height),
            this.options.bloom.strength,
            this.options.bloom.radius,
            this.options.bloom.threshold
        );
        this.composer.addPass(this.passes.bloom);

        // 4. Chromatic aberration - color fringing
        if (this.options.chromaticAberration.enabled) {
            this.customPasses.chromaticAberration = new ShaderPass(ChromaticAberrationShader);
            this.customPasses.chromaticAberration.uniforms['offset'].value = this.options.chromaticAberration.offset;
            this.customPasses.chromaticAberration.uniforms['aspect'].value = width / height;
            this.composer.addPass(this.customPasses.chromaticAberration);
        }

        // 5. Color grade - cinematic LUT
        this.customPasses.colorGrade = new ShaderPass(ColorGradeShader);
        this.customPasses.colorGrade.uniforms['exposure'].value = this.options.colorGrade.exposure;
        this.customPasses.colorGrade.uniforms['contrast'].value = this.options.colorGrade.contrast;
        this.customPasses.colorGrade.uniforms['saturation'].value = this.options.colorGrade.saturation;
        this.customPasses.colorGrade.uniforms['warmth'].value = this.options.colorGrade.warmth;
        this.composer.addPass(this.customPasses.colorGrade);

        // 6. Motion blur - velocity-based
        if (this.options.motionBlur.enabled) {
            this.customPasses.motionBlur = new ShaderPass(MotionBlurShader);
            this.customPasses.motionBlur.uniforms['intensity'].value = this.options.motionBlur.intensity;
            this.customPasses.motionBlur.uniforms['samples'].value = this.options.motionBlur.samples;
            this.composer.addPass(this.customPasses.motionBlur);
        }

        // 7. Depth of field - selective focus
        if (this.options.depthOfField.enabled) {
            this.customPasses.dof = new ShaderPass(DepthOfFieldShader);
            this.customPasses.dof.uniforms['tDepth'].value = this.depthTexture;
            this.customPasses.dof.uniforms['focalDistance'].value = this.options.depthOfField.focalDistance;
            this.customPasses.dof.uniforms['focalLength'].value = this.options.depthOfField.focalLength;
            this.customPasses.dof.uniforms['aperture'].value = this.options.depthOfField.aperture;
            this.customPasses.dof.uniforms['aspect'].value = width / height;
            this.composer.addPass(this.customPasses.dof);
        }

        // 8. Vignette - dark corners
        if (this.options.vignette.enabled) {
            this.customPasses.vignette = new ShaderPass(VignetteShader);
            this.customPasses.vignette.uniforms['intensity'].value = this.options.vignette.intensity;
            this.customPasses.vignette.uniforms['radius'].value = this.options.vignette.radius;
            this.customPasses.vignette.uniforms['feather'].value = this.options.vignette.feather;
            this.composer.addPass(this.customPasses.vignette);
        }

        // 9. Film grain - analog texture
        if (this.options.filmGrain.enabled) {
            this.customPasses.filmGrain = new ShaderPass(FilmGrainShader);
            this.customPasses.filmGrain.uniforms['intensity'].value = this.options.filmGrain.intensity;
            this.customPasses.filmGrain.uniforms['size'].value = 1.0;
            this.composer.addPass(this.customPasses.filmGrain);
        }

        // 10. Output pass - final tone mapping
        this.passes.output = new OutputPass();
        this.composer.addPass(this.passes.output);
    }

    setSize(width, height) {
        if (this.composer) {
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
        if (this.velocityTexture) {
            this.velocityTexture.setSize(width, height);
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

    setTime(time) {
        if (this.customPasses.filmGrain) {
            this.customPasses.filmGrain.uniforms['time'].value = time;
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
        if (this.composer) this.composer.dispose();
        if (this.depthTexture) this.depthTexture.dispose();
        if (this.velocityTexture) this.velocityTexture.dispose();
        Object.values(this.customPasses).forEach(pass => {
            if (pass.dispose) pass.dispose();
        });
    }
}
