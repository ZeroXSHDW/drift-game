// Tire Marks Renderer - Visual tire marks on track surface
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
        this.uvs = new Float32Array(maxVerts * 2);
        this.opacities = new Float32Array(maxVerts);
        
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
        this.geometry.setAttribute('uv', new THREE.BufferAttribute(this.uvs, 2));
        this.geometry.setAttribute('opacity', new THREE.BufferAttribute(this.opacities, 1));
        
        this.material = new THREE.MeshBasicMaterial({
            vertexColors: true,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            alphaTest: 0.01
        });
        
        this.mesh = new THREE.Mesh(this.geometry, this.material);
        this.mesh.renderOrder = 1;
        this.mesh.frustumCulled = false;
        this.scene.add(this.mesh);
        
        this.marks = []; // Array of mark objects
        this.dirty = true;
    }
    
    addMark(x, z, angle, intensity = 1.0, color = 0x111111, width = 0.3, temp = 80) {
        // Create a tire mark quad
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        
        // Calculate perpendicular offset for tire width
        const offsetX = -sin * width;
        const offsetZ = cos * width;
        
        // Heat-based opacity (hotter = darker, more visible)
        const heatFactor = Math.min(1.0, Math.max(0, (temp - 80) / 120));
        const baseOpacity = 0.15 + intensity * 0.35;
        const opacity = baseOpacity * (0.7 + heatFactor * 0.3);
        
        // Color variation based on heat
        const r = ((color >> 16) & 0xFF) / 255;
        const g = ((color >> 8) & 0xFF) / 255;
        const b = (color & 0xFF) / 255;
        
        const mark = {
            x, z,
            angle,
            offsetX, offsetZ,
            opacity,
            r, g, b,
            time: Date.now(),
            life: this.markLength * 1000
        };
        
        this.marks.push(mark);
        this.dirty = true;
        
        // Limit marks
        if (this.marks.length > this.maxMarks) {
            this.marks.shift();
        }
    }
    
    update() {
        const now = Date.now();
        let removed = false;
        
        // Remove expired marks
        this.marks = this.marks.filter(mark => {
            if (now - mark.time > mark.life) {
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
            const age = (Date.now() - mark.time) / mark.life;
            const fadeOpacity = mark.opacity * (1 - age * 0.5);
            
            // Four corners of the tire mark quad
            // Vertex 0: left start
            this.positions[idx * 3] = mark.x + mark.offsetX;
            this.positions[idx * 3 + 1] = 0.02;
            this.positions[idx * 3 + 2] = mark.z + mark.offsetZ;
            this.colors[idx * 3] = mark.r;
            this.colors[idx * 3 + 1] = mark.g;
            this.colors[idx * 3 + 2] = mark.b;
            this.uvs[idx * 2] = 0;
            this.uvs[idx * 2 + 1] = 0;
            this.opacities[idx] = fadeOpacity;
            idx++;
            
            // Vertex 1: right start
            this.positions[idx * 3] = mark.x - mark.offsetX;
            this.positions[idx * 3 + 1] = 0.02;
            this.positions[idx * 3 + 2] = mark.z - mark.offsetZ;
            this.colors[idx * 3] = mark.r;
            this.colors[idx * 3 + 1] = mark.g;
            this.colors[idx * 3 + 2] = mark.b;
            this.uvs[idx * 2] = 1;
            this.uvs[idx * 2 + 1] = 0;
            this.opacities[idx] = fadeOpacity;
            idx++;
            
            // Vertex 2: left end (extend slightly along angle)
            const extend = 0.5;
            this.positions[idx * 3] = mark.x + mark.offsetX + Math.cos(mark.angle) * extend;
            this.positions[idx * 3 + 1] = 0.02;
            this.positions[idx * 3 + 2] = mark.z + mark.offsetZ + Math.sin(mark.angle) * extend;
            this.colors[idx * 3] = mark.r;
            this.colors[idx * 3 + 1] = mark.g;
            this.colors[idx * 3 + 2] = mark.b;
            this.uvs[idx * 2] = 0;
            this.uvs[idx * 2 + 1] = 1;
            this.opacities[idx] = fadeOpacity * 0.8;
            idx++;
            
            // Vertex 3: right end
            this.positions[idx * 3] = mark.x - mark.offsetX + Math.cos(mark.angle) * extend;
            this.positions[idx * 3 + 1] = 0.02;
            this.positions[idx * 3 + 2] = mark.z - mark.offsetZ + Math.sin(mark.angle) * extend;
            this.colors[idx * 3] = mark.r;
            this.colors[idx * 3 + 1] = mark.g;
            this.colors[idx * 3 + 2] = mark.b;
            this.uvs[idx * 2] = 1;
            this.uvs[idx * 2 + 1] = 1;
            this.opacities[idx] = fadeOpacity * 0.8;
            idx++;
        }
        
        // Update geometry attributes
        this.geometry.setDrawRange(0, count * 4);
        this.geometry.attributes.position.needsUpdate = true;
        this.geometry.attributes.color.needsUpdate = true;
        this.geometry.attributes.uv.needsUpdate = true;
        this.geometry.attributes.opacity.needsUpdate = true;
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