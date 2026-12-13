// Post-Processing Manager - Bloom, SSAO, Tone Mapping
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class PostProcessingManager {
    constructor(renderer, scene, camera, options = {}) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.options = {
            bloomStrength: options.bloomStrength || 1.2,
            bloomRadius: options.bloomRadius || 0.4,
            bloomThreshold: options.bloomThreshold || 0.1,
            ssaoRadius: options.ssaoRadius || 8,
            ssaoBias: options.ssaoBias || 0.025,
            ssaoSamples: options.ssaoSamples || 16,
            enabled: options.enabled !== false,
        };

        this.composer = null;
        this.bloomPass = null;
        this.ssaoPass = null;
        this.renderPass = null;
        this.outputPass = null;

        if (this.options.enabled) {
            this.init();
        }
    }

    init() {
        if (!this.renderer || !this.scene || !this.camera) {
            return;
        }
        const width = window.innerWidth;
        const height = window.innerHeight;

        this.composer = new EffectComposer(this.renderer);
        this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.composer.setSize(width, height);

        // Render pass - renders the scene normally
        this.renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(this.renderPass);

        // SSAO pass - ambient occlusion for depth/contact shadows
        this.ssaoPass = new SSAOPass(this.scene, this.camera, width, height);
        this.ssaoPass.radius = this.options.ssaoRadius;
        this.ssaoPass.bias = this.options.ssaoBias;
        this.ssaoPass.samples = this.options.ssaoSamples;
        this.composer.addPass(this.ssaoPass);

        // Bloom pass - glow for lights, neon, headlights
        this.bloomPass = new UnrealBloomPass(
            new THREE.Vector2(width, height),
            this.options.bloomStrength,
            this.options.bloomRadius,
            this.options.bloomThreshold
        );
        this.composer.addPass(this.bloomPass);

        // Output pass - final tone mapping
        this.outputPass = new OutputPass();
        this.composer.addPass(this.outputPass);
    }

    setSize(width, height) {
        if (this.composer) {
            this.composer.setSize(width, height);
        }
        if (this.ssaoPass) {
            this.ssaoPass.setSize(width, height);
        }
    }

    setBloom(strength, radius, threshold) {
        if (this.bloomPass) {
            this.bloomPass.strength = strength;
            this.bloomPass.radius = radius;
            this.bloomPass.threshold = threshold;
        }
    }

    setSSAO(radius, bias, samples) {
        if (this.ssaoPass) {
            this.ssaoPass.radius = radius;
            this.ssaoPass.bias = bias;
            this.ssaoPass.samples = samples;
        }
    }

    render(delta) {
        if (this.composer) {
            this.composer.render(delta);
        } else {
            this.renderer.render(this.scene, this.camera);
        }
    }

    dispose() {
        if (this.composer) {
            this.composer.dispose();
        }
    }
}
