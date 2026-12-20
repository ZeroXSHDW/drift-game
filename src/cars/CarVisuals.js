// Car Visuals - High-quality car rendering with detailed components
import * as THREE from 'three';
import {
    createCarPaintMaterial,
    createRimMaterial,
    createCaliperMaterial,
    createTireMaterial,
} from '../shaders/CarShader.js';

export class CarVisuals {
    constructor() {
        this.carGeometries = new Map();
        this.sharedMaterials = new Map();
        this.detailTextures = new Map();
    }

    async init() {
        await this.createDetailTextures();
        this.createSharedMaterials();
    }

    async createDetailTextures() {
        // Create procedural detail textures
        this.detailTextures.set('carbon', this.createCarbonTexture());
        this.detailTextures.set('brushed_aluminum', this.createBrushedAluminumTexture());
        this.detailTextures.set('tire_tread', this.createTireTreadTexture());
        this.detailTextures.set('sidewall_text', this.createSidewallTextTexture());
        this.detailTextures.set('brake_rotor', this.createBrakeRotorTexture());
        this.detailTextures.set('paint_flakes', this.createPaintFlakeTexture());
    }

    createCarbonTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Carbon fiber weave pattern
        const size = 4;
        for (let y = 0; y < 512; y += size) {
            for (let x = 0; x < 512; x += size) {
                const offset = (Math.floor(y / size) % 2) * (size / 2);
                const xx = (x + offset) % (size * 2);

                if (xx < size) {
                    ctx.fillStyle = `rgba(20,20,20,${0.15 + Math.random() * 0.1})`;
                } else {
                    ctx.fillStyle = `rgba(40,40,40,${0.1 + Math.random() * 0.05})`;
                }
                ctx.fillRect(x, y, size, size);
            }
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    createBrushedAluminumTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        const gradient = ctx.createLinearGradient(0, 0, 512, 0);
        for (let i = 0; i <= 10; i++) {
            const pos = i / 10;
            const val = 0.3 + Math.sin(pos * 20) * 0.15;
            gradient.addColorStop(
                pos,
                `rgba(${200 + val * 55},${200 + val * 55},${200 + val * 55},1)`
            );
        }
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);

        // Add fine scratches
        ctx.strokeStyle = 'rgba(0,0,0,0.03)';
        ctx.lineWidth = 0.5;
        for (let i = 0; i < 200; i++) {
            const y = Math.random() * 512;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(512, y + (Math.random() - 0.5) * 2);
            ctx.stroke();
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    createTireTreadTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, 512, 512);

        // Tread blocks
        ctx.fillStyle = '#121212';
        for (let y = 0; y < 512; y += 32) {
            for (let x = 0; x < 512; x += 64) {
                const offset = ((y / 32) % 2) * 32;
                ctx.fillRect((x + offset) % 512, y, 48, 24);
            }
        }

        // Sipes (thin cuts)
        ctx.strokeStyle = '#080808';
        ctx.lineWidth = 1;
        for (let y = 16; y < 512; y += 32) {
            for (let x = 0; x < 512; x += 16) {
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x, y + 16);
                ctx.stroke();
            }
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    createSidewallTextTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 1024;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(0, 0, 1024, 256);

        // Tire branding
        ctx.font = 'bold 48px Arial';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText('DRIFT SPEC', 512, 60);

        ctx.font = '24px Arial';
        ctx.fillText('265/35R18 97W', 512, 100);
        ctx.fillText('MAX LOAD 730 KG', 512, 130);
        ctx.fillText('DOT 4B9X C7D 2323', 512, 160);
        ctx.fillText('MADE IN JAPAN', 512, 190);
        ctx.fillText('TREADWEAR 200  TRACTION AA  TEMPERATURE A', 512, 220);

        const tex = new THREE.CanvasTexture(canvas);
        return tex;
    }

    createBrakeRotorTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        // Base rotor
        const center = 256;
        const outerRadius = 240;
        const innerRadius = 60;

        // Gradient for rotor
        const grad = ctx.createRadialGradient(
            center,
            center,
            innerRadius,
            center,
            center,
            outerRadius
        );
        grad.addColorStop(0, '#3a3a3c');
        grad.addColorStop(0.3, '#4a4a4d');
        grad.addColorStop(0.6, '#5a5a5d');
        grad.addColorStop(1, '#3a3a3c');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(center, center, outerRadius, 0, Math.PI * 2);
        ctx.arc(center, center, innerRadius, 0, Math.PI * 2, true);
        ctx.fill();

        // Drilled holes
        ctx.fillStyle = '#1a1a1a';
        for (let ring = 0; ring < 3; ring++) {
            const r = 100 + ring * 50;
            const count = 12 + ring * 6;
            for (let i = 0; i < count; i++) {
                const angle = (i / count) * Math.PI * 2;
                const x = center + Math.cos(angle) * r;
                const y = center + Math.sin(angle) * r;
                ctx.beginPath();
                ctx.arc(x, y, 6, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Slots
        ctx.strokeStyle = '#2a2a2a';
        ctx.lineWidth = 3;
        for (let i = 0; i < 24; i++) {
            const angle = (i / 24) * Math.PI * 2;
            const x1 = center + Math.cos(angle) * (innerRadius + 10);
            const y1 = center + Math.sin(angle) * (innerRadius + 10);
            const x2 = center + Math.cos(angle) * (outerRadius - 10);
            const y2 = center + Math.sin(angle) * (outerRadius - 10);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
        }

        const tex = new THREE.CanvasTexture(canvas);
        return tex;
    }

    createPaintFlakeTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 256, 256);

        // Random metallic flakes
        for (let i = 0; i < 2000; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const size = Math.random() * 2 + 0.5;
            const brightness = 0.5 + Math.random() * 0.5;

            ctx.fillStyle = `rgba(${255 * brightness},${255 * brightness},${255 * brightness},${0.5 + Math.random() * 0.5})`;
            ctx.beginPath();
            ctx.arc(x, y, size, 0, Math.PI * 2);
            ctx.fill();
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    createSharedMaterials() {
        // Brake caliper materials
        this.sharedMaterials.set(
            'caliper_red',
            createCaliperMaterial({
                uCaliperColor: new THREE.Color(0xff2200),
            })
        );

        this.sharedMaterials.set(
            'caliper_yellow',
            createCaliperMaterial({
                uCaliperColor: new THREE.Color(0xffcc00),
            })
        );

        this.sharedMaterials.set(
            'caliper_blue',
            createCaliperMaterial({
                uCaliperColor: new THREE.Color(0x0066ff),
            })
        );

        // Default tire material
        this.sharedMaterials.set(
            'tire_default',
            createTireMaterial({
                uWear: 0.0,
                uTemperature: 80.0,
                uTreadPattern: this.detailTextures.get('tire_tread'),
                uSidewallText: this.detailTextures.get('sidewall_text'),
            })
        );
    }

    // Create premium car paint material using Three.js PBR (integrates with scene lights + env map)
    // MeshPhysicalMaterial gives correct clearcoat, sheen, and environment reflections
    createPaintMaterial(color, params = {}) {
        const mat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color(color),
            metalness: params.metallic ?? 0.9,
            roughness: params.roughness ?? 0.12,
            clearcoat: params.clearcoat ?? 1.0,
            clearcoatRoughness: params.clearcoatRoughness ?? 0.06,
            // Subtle sheen for that deep-metallic under-layer glow
            sheen: 0.15,
            sheenRoughness: 0.3,
            sheenColor: new THREE.Color(color).multiplyScalar(1.2),
            // Optional iridescence for "flip-flop" pearl paints
            iridescence: params.flipFlop ?? 0.0,
            iridescenceIOR: 1.3,
            envMapIntensity: 1.1,
        });
        if (this._envMap) {
            mat.envMap = this._envMap;
        }
        return mat;
    }

    setEnvironmentMap(envMap) {
        this._envMap = envMap;
    }

    // Create rim material - polished/machined alloy look
    createRimMaterial(color, params = {}) {
        const mat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(color),
            metalness: params.rimMetallic ?? 0.9,
            roughness: params.rimRoughness ?? 0.16,
            envMapIntensity: 1.3,
        });
        if (this._envMap) {
            mat.envMap = this._envMap;
        }
        return mat;
    }

    // Create caliper material - anodized colored metal
    createCaliperMaterialCustom(color) {
        const mat = new THREE.MeshStandardMaterial({
            color: new THREE.Color(color),
            metalness: 0.7,
            roughness: 0.35,
            envMapIntensity: 1.0,
        });
        if (this._envMap) {
            mat.envMap = this._envMap;
        }
        return mat;
    }

    // Create tire material - dark rubber with tread + sidewall texture
    createTireMaterialDynamic(params = {}) {
        const tread = this.detailTextures.get('tire_tread');
        const sidewall = this.detailTextures.get('sidewall_text');
        const mat = new THREE.MeshStandardMaterial({
            color: 0x1c1f26,
            map: tread || null,
            roughness: 0.85,
            metalness: 0.05,
            envMapIntensity: 0.3,
        });
        if (this._envMap) {
            mat.envMap = this._envMap;
        }
        return mat;
    }

    // Dynamic tire state update (wear / temperature tint)
    updateTireMaterial(material, wear, temperature, gripLevel) {
        if (!material || !material.color) {
            return;
        }
        const t = THREE.MathUtils.clamp((temperature - 60) / 120, 0, 1);
        // Blend from cold dark blue-grey to hot warm grey as tire warms
        material.color.setHSL(0.0, 0.0, 0.11 + wear * 0.03 + t * 0.02);
        material.roughness = 0.85 + wear * 0.1;
    }

    // Dispose all resources
    dispose() {
        this.detailTextures.forEach(tex => tex.dispose());
        this.sharedMaterials.forEach(mat => mat.dispose());
        this.carGeometries.forEach(geo => geo.dispose());
    }
}

// Export singleton instance
export const carVisuals = new CarVisuals();
