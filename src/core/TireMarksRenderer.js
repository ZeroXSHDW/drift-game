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
        this.alphas = new Float32Array(maxVerts);
        this.edges = new Float32Array(maxVerts);

        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.geometry.setAttribute('aBirth', new THREE.BufferAttribute(this.birthTimes, 1));
        this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
        this.geometry.setAttribute('aEdge', new THREE.BufferAttribute(this.edges, 1));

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
                attribute float aAlpha;
                attribute float aEdge;
                varying vec3 vColor;
                varying float vBirth;
                varying float vAlpha;
                varying float vEdge;
                uniform float uTime;
                
                void main() {
                    vColor = color;
                    vBirth = aBirth;
                    vAlpha = aAlpha;
                    vEdge = aEdge;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                varying vec3 vColor;
                varying float vBirth;
                varying float vAlpha;
                varying float vEdge;
                uniform float uTime;
                uniform float uLife;
                
                void main() {
                    float age = uTime - vBirth;
                    float fade = 1.0 - clamp(age / uLife, 0.0, 1.0);
                    fade = fade * fade;
                    
                    // Dual-shoulder tire tread rib profile + soft feathered outer rubber edges
                    float edgeFeather = smoothstep(1.0, 0.72, abs(vEdge));
                    float treadGroove = 0.74 + 0.26 * cos(vEdge * 8.5);
                    float finalAlpha = fade * vAlpha * edgeFeather * treadGroove;
                    if (finalAlpha < 0.01) discard;
                    
                    gl_FragColor = vec4(vColor, finalAlpha);
                }
            `,
            uniforms: {
                uTime: { value: 0.0 },
                uLife: { value: this.markLength },
            },
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.NormalBlending,
        });

        this.mesh = new THREE.Mesh(this.geometry, this.material);
        this.mesh.renderOrder = 1;
        this.mesh.frustumCulled = false;
        this.scene.add(this.mesh);

        this.marks = []; // Array of mark objects
        this.dirty = true;
        this.clock = new THREE.Clock();
    }

    addMark(
        x,
        z,
        angle,
        intensity = 1.0,
        _color = 0x090a0d,
        width = 0.16,
        _temp = 90,
        prevX = null,
        prevZ = null
    ) {
        const dx = prevX !== null ? x - prevX : Math.sin(angle) * 0.45;
        const dz = prevZ !== null ? z - prevZ : Math.cos(angle) * 0.45;
        const segLen = Math.hypot(dx, dz);
        if (segLen < 0.04 || segLen > 4.5) {
            return;
        }

        // Perpendicular half-width vector across the tire contact patch
        const nx = (-dz / segLen) * width;
        const nz = (dx / segLen) * width;

        const sx = prevX !== null ? prevX : x - dx;
        const sz = prevZ !== null ? prevZ : z - dz;

        const currentTime = this.clock.getElapsedTime();
        // Hotter tires (harder slides) = darker, more opaque marks
        const tempNorm = THREE.MathUtils.clamp((_temp - 60) / 90, 0, 1);
        const alphaStrength = THREE.MathUtils.clamp(
            0.36 + intensity * 0.52 + tempNorm * 0.22,
            0.22,
            0.96
        );

        // Color: cool slides leave blue-grey film, hot drifts leave deep black rubber
        const coolR = 0.055,
            coolG = 0.06,
            coolB = 0.08;
        const hotR = 0.03,
            hotG = 0.03,
            hotB = 0.035;
        const r = THREE.MathUtils.lerp(coolR, hotR, tempNorm);
        const g = THREE.MathUtils.lerp(coolG, hotG, tempNorm);
        const b = THREE.MathUtils.lerp(coolB, hotB, tempNorm);

        const mark = {
            x0: sx + nx,
            z0: sz + nz,
            x1: sx - nx,
            z1: sz - nz,
            x2: x - nx,
            z2: z - nz,
            x3: x + nx,
            z3: z + nz,
            r,
            g,
            b,
            alpha: alphaStrength,
            time: currentTime,
            life: this.markLength,
        };

        this.marks.push(mark);
        this.dirty = true;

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

        if (removed) {
            this.dirty = true;
        }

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

        const markY = 0.048; // Sits cleanly above y=0.035 asphalt road ribbon without z-fighting
        const cornerEdges = [1.0, -1.0, -1.0, 1.0];
        for (const mark of this.marks) {
            const corners = [
                [mark.x0, mark.z0],
                [mark.x1, mark.z1],
                [mark.x2, mark.z2],
                [mark.x3, mark.z3],
            ];
            for (let c = 0; c < 4; c++) {
                this.positions[idx * 3] = corners[c][0];
                this.positions[idx * 3 + 1] = markY;
                this.positions[idx * 3 + 2] = corners[c][1];
                this.colors[idx * 3] = mark.r;
                this.colors[idx * 3 + 1] = mark.g;
                this.colors[idx * 3 + 2] = mark.b;
                this.birthTimes[idx] = mark.time;
                this.alphas[idx] = mark.alpha ?? 0.72;
                this.edges[idx] = cornerEdges[c];
                idx++;
            }
        }

        // Indexed geometry has 6 indices per quad (2 triangles)
        this.geometry.setDrawRange(0, count * 6);
        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.color.needsUpdate = true;
        this.geometry.attributes.aBirth.needsUpdate = true;
        this.geometry.attributes.aAlpha.needsUpdate = true;
        this.geometry.attributes.aEdge.needsUpdate = true;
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
