// Rain On Lens Manager - Water droplets and streaks on camera lens during rain
import * as THREE from 'three';

export class RainOnLensManager {
    constructor(scene, camera, options = {}) {
        this.scene = scene;
        this.camera = camera;
        this.options = {
            maxDroplets: 150,
            dropletSize: 0.02,
            streakLength: 0.1,
            ...options,
        };

        this.droplets = [];
        this.dropletMesh = null;
        this.dropletMaterial = null;
        this.enabled = true;

        this.init();
    }

    init() {
        const dropletGeo = new THREE.BufferGeometry();
        const count = this.options.maxDroplets;
        const positions = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        const opacities = new Float32Array(count);

        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 2;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 1.5;
            positions[i * 3 + 2] = -0.5; // close to camera
            sizes[i] = 0.01 + Math.random() * this.options.dropletSize;
            opacities[i] = 0;
        }

        dropletGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        dropletGeo.setAttribute('size', new THREE.InstancedBufferAttribute(sizes, 1));
        dropletGeo.setAttribute('opacity', new THREE.InstancedBufferAttribute(opacities, 1));

        this.dropletMaterial = new THREE.ShaderMaterial({
            uniforms: {
                time: { value: 0 },
                rainIntensity: { value: 0 },
            },
            vertexShader: `
                attribute float size;
                attribute float opacity;
                uniform float time;
                uniform float rainIntensity;
                varying float vOpacity;
                void main() {
                    vOpacity = opacity * rainIntensity;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    gl_PointSize = size * 50.0 * (1.0 / -mvPosition.z);
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                uniform float time;
                varying float vOpacity;
                void main() {
                    float r = length(gl_PointCoord * 2.0 - 1.0);
                    if (r > 1.0) discard;
                    // Droplet shape with highlight
                    float droplet = smoothstep(1.0, 0.0, r);
                    float highlight = exp(-pow(r * 4.0, 4.0));
                    float alpha = droplet * vOpacity * 0.6 + highlight * vOpacity * 0.4;
                    gl_FragColor = vec4(0.8, 0.9, 1.0, alpha);
                }
            `,
            transparent: true,
            depthTest: false,
            depthWrite: false,
        });

        this.dropletMesh = new THREE.Points(dropletGeo, this.dropletMaterial);
        this.dropletMesh.frustumCulled = false;
        this.dropletMesh.visible = false;
        this.scene.add(this.dropletMesh);
    }

    update(delta, rainIntensity) {
        if (!this.enabled) {
            return;
        }

        const visible = rainIntensity > 0.1;
        this.dropletMesh.visible = visible;
        if (!visible) {
            return;
        }

        this.dropletMaterial.uniforms['time'].value += delta;
        this.dropletMaterial.uniforms['rainIntensity'].value = rainIntensity;

        const positions = this.dropletMesh.geometry.attributes.position.array;
        const sizes = this.dropletMesh.geometry.attributes.size.array;
        const opacities = this.dropletMesh.geometry.attributes.opacity.array;
        const count = this.options.maxDroplets;

        for (let i = 0; i < count; i++) {
            // Move droplets down (streaking)
            positions[i * 3 + 1] -= delta * 0.5 * rainIntensity;

            // Reset when off screen
            if (positions[i * 3 + 1] < -1.0) {
                positions[i * 3 + 1] = 1.5;
                positions[i * 3] = (Math.random() - 0.5) * 2;
            }

            // Randomize opacity for variation
            opacities[i] = 0.3 + 0.7 * Math.random() * rainIntensity;
        }

        this.dropletMesh.geometry.attributes.position.needsUpdate = true;
        this.dropletMesh.geometry.attributes.opacity.needsUpdate = true;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    dispose() {
        if (this.dropletMesh) {
            this.scene.remove(this.dropletMesh);
        }
        if (this.dropletMaterial) {
            this.dropletMaterial.dispose();
        }
    }
}
