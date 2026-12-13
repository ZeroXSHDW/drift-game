// Volumetric Light Manager - God rays and light shafts for hyper-realistic sun beams
import * as THREE from 'three';

export class VolumetricLightManager {
    constructor(renderer, scene, camera, sunLight) {
        this.renderer = renderer;
        this.scene = scene;
        this.camera = camera;
        this.sunLight = sunLight;
        this.enabled = true;
        this.intensity = 1.0;

        this.volumeMesh = null;
        this.volumeMaterial = null;
        this.depthTexture = null;

        this.init();
    }

    init() {
        // Large box surrounding camera for volumetric scattering
        const volumeGeo = new THREE.BoxGeometry(2000, 2000, 2000, 32, 32, 32);
        volumeGeo.translate(0, 0, -1000);

        this.volumeMaterial = new THREE.ShaderMaterial({
            uniforms: {
                sunPosition: { value: new THREE.Vector3() },
                cameraPosition: { value: new THREE.Vector3() },
                sunColor: { value: new THREE.Color(0xffeecc) },
                density: { value: 0.8 },
                intensity: { value: 1.0 },
                time: { value: 0.0 },
                sunIntensity: { value: 1.0 },
            },
            vertexShader: `
                varying vec3 vWorldPosition;
                varying vec3 vViewPosition;
                void main() {
                    vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
                    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                    vViewPosition = -mvPosition.xyz;
                    gl_Position = projectionMatrix * mvPosition;
                }
            `,
            fragmentShader: `
                uniform vec3 sunPosition;
                uniform vec3 cameraPosition;
                uniform vec3 sunColor;
                uniform float density;
                uniform float intensity;
                uniform float time;
                uniform float sunIntensity;
                varying vec3 vWorldPosition;
                varying vec3 vViewPosition;

                void main() {
                    // Ray from camera to fragment
                    vec3 ray = normalize(vWorldPosition - cameraPosition);
                    float depth = length(vWorldPosition - cameraPosition);

                    // Direction to sun
                    vec3 toSun = normalize(sunPosition - cameraPosition);

                    // Angle between view ray and sun direction
                    float sunAngle = dot(ray, toSun);

                    // Only scatter light near sun direction
                    float sunGlow = pow(max(sunAngle, 0.0), 64.0);

                    // Exponential fog density
                    float fog = exp(-density * depth * 0.001);

                    // Volumetric scattering
                    float scatter = sunGlow * fog * sunIntensity * intensity * 3.0;

                    // Add some noise for god ray variation
                    float noise = fract(sin(dot(vWorldPosition.xy, vec2(12.9898, 78.233))) * 43758.5453);
                    scatter *= (0.8 + 0.4 * noise);

                    gl_FragColor = vec4(sunColor * scatter, scatter * 0.5);
                }
            `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.BackSide,
        });

        this.volumeMesh = new THREE.Mesh(volumeGeo, this.volumeMaterial);
        this.volumeMesh.frustumCulled = false;
        this.volumeMesh.visible = false;
        this.scene.add(this.volumeMesh);
    }

    update(delta) {
        if (!this.enabled || !this.sunLight) {
            return;
        }

        const timeOfDay = this.getTimeOfDay();
        const isDay = timeOfDay === 'day' || timeOfDay === 'dawn';

        // Only show volumetric lights during day/dawn
        if (!isDay || this.sunLight.intensity < 0.5) {
            this.volumeMesh.visible = false;
            return;
        }

        this.volumeMesh.visible = true;

        // Update uniforms
        this.volumeMaterial.uniforms['sunPosition'].value.copy(this.sunLight.position);
        this.volumeMaterial.uniforms['cameraPosition'].value.copy(this.camera.position);
        this.volumeMaterial.uniforms['sunColor'].value.copy(this.sunLight.color);
        this.volumeMaterial.uniforms['sunIntensity'].value = this.sunLight.intensity;
        this.volumeMaterial.uniforms['intensity'].value = this.intensity;
        this.volumeMaterial.uniforms['time'].value += delta;

        // Position volume box at camera
        this.volumeMesh.position.copy(this.camera.position);
        this.volumeMesh.position.y -= 100;
    }

    getTimeOfDay() {
        // Approximate from sun position
        if (!this.sunLight) {
            return 'day';
        }
        const y = this.sunLight.position.y;
        if (y > 100) {
            return 'day';
        }
        if (y > 0) {
            return 'dawn';
        }
        if (y > -50) {
            return 'sunset';
        }
        return 'night';
    }

    setIntensity(intensity) {
        this.intensity = intensity;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    dispose() {
        if (this.volumeMesh) {
            this.scene.remove(this.volumeMesh);
        }
        if (this.volumeMaterial) {
            this.volumeMaterial.dispose();
        }
    }
}
