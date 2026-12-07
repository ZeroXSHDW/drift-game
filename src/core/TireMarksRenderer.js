// Tire Marks Renderer - Visual tire marks on track surface
// Uses ShaderMaterial with per-vertex aBirth attribute for smooth fade-out
import * as THREE from 'three';

export class TireMarksRenderer {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.maxMarks = options.maxMarks || 1000;
        this.markLength = options.markLength || 30; // seconds

        // Geometry for tire marks
        this.geometry = new THREE.BufferGeometry();

        // Attributes
        const maxVerts = this.maxMarks * 4; // 4 vertices per mark (2 triangles = quad)
        this.positions = new Float32Array(maxVerts * 3);
        this.colors = new Float32Array(maxVerts * 3);
        this.birthTimes = new Float32Array(maxVerts);

        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.geometry.setAttribute('aBirth', new THREE.BufferAttribute(this.birthTimes, 1));

        // Set up index buffer for quads
        const index = new Uint32Array(this.maxMarks * 6);
        for (let i = 0; i < this.maxMarks; i++) {
            const base = i * 4;
            index[i * 6 + 0] = base + 0;
            index[i * 6 + 1] = base + 1;
            index[i * 6 + 2] = base + 2;
            index[i * 6 + 3] = base + 2;
            index[i * 6 + 4] = base + 3;
            index[i * 6 + 5] = base + 0;
        }
        this.geometry.setIndex(new THREE.BufferAttribute(index, 1));

        // ShaderMaterial with aBirth-based fade
        this.material = new THREE.ShaderMaterial({
            vertexShader: `
                attribute vec3 color;
                attribute float aBirth;
                varying vec3 vColor;
                varying float vBirth;
                uniform float uTime;
                
                void main() {
                    vColor = color;
                    vBirth = aBirth;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec3 vColor;
                varying float vBirth;
                uniform float uTime;
                uniform float uLife;
                
                void main() {
                    float age = uTime - vBirth;
                    // Smooth fade: opacity starts at 1.0, fades to 0 over life
                    float fade = 1.0 - clamp(age / uLife, 0.0, 1.0);
                    // Use smoothstep for a nicer fade curve
                    fade = fade * fade; // quadratic ease-out
                    
                    // Remove if fully faded
                    if (fade < 0.01) discard;
                    
                    gl_FragColor = vec4(vColor, fade);
                }
            `,
            uniforms: {
                uTime: { value: 0.0 },
                uLife: { value: this.markLength }
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.NormalBlending
        });

        this.mesh = new THREE.Mesh(this.geometry, this.material);
        this.mesh.renderOrder = 1;
        this.mesh.frustumCulled = false;
        this.scene.add(this.mesh);

        this.marks = []; // Array of mark objects
        this.dirty = true;
        this.clock = new THREE.Clock();
    }

    addMark(x, z, angle, intensity = 1.0, color = 0x111111, width = 0.3, temp = 80) {
        // Calculate perpendicular offset for tire width
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const offsetX = -sin * width;
        const offsetZ = cos * width;

        // Heat-based intensity (hotter = darker, more visible)
        const heatFactor = Math.min(1.0, Math.max(0, (temp - 80) / 120));
        const baseIntensity = 0.3 + intensity * 0.7;
        const finalIntensity = baseIntensity * (0.7 + heatFactor * 0.3);

        // Color variation based on heat (darker when hotter)
        const heatDarken = 1.0 - heatFactor * 0.3;
        const r = (((color >> 16) & 0xFF) / 255) * heatDarken;
        const g = (((color >> 8) & 0xFF) / 255) * heatDarken;
        const b = ((color & 0xFF) / 255) * heatDarken;

        const currentTime = this.clock.getElapsedTime();

        const mark = {
            x, z,
            angle,
            offsetX, offsetZ,
            intensity: finalIntensity,
            r, g, b,
            time: currentTime,
            life: this.markLength
        };

        this.marks.push(mark);
        this.dirty = true;

        // Limit marks
        if (this.marks.length > this.maxMarks) {
            this.marks.shift();
        }
    }

    update() {
        const currentTime = this.clock.getElapsedTime();
        let removed = false;

        // Remove expired marks
        this.marks = this.marks.filter(mark => {
            if (currentTime - mark.time > mark.life) {
                removed = true;
                return false;
            }
            return true;
        });

        if (removed) this.dirty = true;

        if (this.dirty) {
            this.rebuildGeometry();
            this.dirty = false;
        }

        // Update time uniform for shader fade
        this.material.uniforms.uTime.value = currentTime;
    }

    rebuildGeometry() {
        const count = this.marks.length;
        const neededVerts = count * 4;

        if (neededVerts > this.positions.length / 3) {
            // Resize arrays if needed (shouldn't happen with maxMarks limit)
            console.warn('Tire marks exceed buffer size');
            return;
        }

        let idx = 0;

        for (const mark of this.marks) {
            // Four corners of the tire mark quad
            // Vertex 0: left start
            this.positions[idx * 3] = mark.x + mark.offsetX;
            this.positions[idx * 3 + 1] = 0.02;
            this.positions[idx * 3 + 2] = mark.z + mark.offsetZ;
            this.colors[idx * 3] = mark.r;
            this.colors[idx * 3 + 1] = mark.g;
            this.colors[idx * 3 + 2] = mark.b;
            this.birthTimes[idx] = mark.time;
            idx++;

            // Vertex 1: right start
            this.positions[idx * 3] = mark.x - mark.offsetX;
            this.positions[idx * 3 + 1] = 0.02;
            this.positions[idx * 3 + 2] = mark.z - mark.offsetZ;
            this.colors[idx * 3] = mark.r;
            this.colors[idx * 3 + 1] = mark.g;
            this.colors[idx * 3 + 2] = mark.b;
            this.birthTimes[idx] = mark.time;
            idx++;

            // Vertex 2: left end (extend slightly along angle)
            const extend = 0.5;
            this.positions[idx * 3] = mark.x + mark.offsetX + Math.cos(mark.angle) * extend;
            this.positions[idx * 3 + 1] = 0.02;
            this.positions[idx * 3 + 2] = mark.z + mark.offsetZ + Math.sin(mark.angle) * extend;
            this.colors[idx * 3] = mark.r;
            this.colors[idx * 3 + 1] = mark.g;
            this.colors[idx * 3 + 2] = mark.b;
            this.birthTimes[idx] = mark.time;
            idx++;

            // Vertex 3: right end
            this.positions[idx * 3] = mark.x - mark.offsetX + Math.cos(mark.angle) * extend;
            this.positions[idx * 3 + 1] = 0.02;
            this.positions[idx * 3 + 2] = mark.z - mark.offsetZ + Math.sin(mark.angle) * extend;
            this.colors[idx * 3] = mark.r;
            this.colors[idx * 3 + 1] = mark.g;
            this.colors[idx * 3 + 2] = mark.b;
            this.birthTimes[idx] = mark.time;
            idx++;
        }

        // Update geometry attributes
        this.geometry.setDrawRange(0, count * 4);
        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.color.needsUpdate = true;
        this.geometry.attributes.aBirth.needsUpdate = true;
    }

    clear() {
        this.marks = [];
        this.dirty = true;
    }

    dispose() {
        this.scene.remove(this.mesh);
        this.geometry.dispose();
        this.material.dispose();
    }
}
