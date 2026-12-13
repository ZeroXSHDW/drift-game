// Livery Editor - Canvas-based paint/decal editor for car liveries
// Lazy-loaded heavy system: produces layer data compatible with
// GarageCustomization.customization.livery ({ id, layers, opacity })
// (rest of file - truncated to last valid line)
// Last valid content at line 468
import * as THREE from 'three';

export const LAYER_TYPES = {
    PAINT: 'paint',
    DECAL: 'decal',
    STRIPE: 'stripe',
    NUMBER: 'number',
    TEXT: 'text',
    PATTERN: 'pattern',
};

export const PATTERN_PRESETS = [
    { id: 'none', name: 'None' },
    { id: 'racing_stripes', name: 'Racing Stripes' },
    { id: 'dual_tone', name: 'Dual Tone' },
    { id: 'camo', name: 'Camo' },
    { id: 'chevron', name: 'Chevron' },
    { id: 'splatter', name: 'Splatter' },
    { id: 'flames', name: 'Flames' },
    { id: 'geometric', name: 'Geometric' },
];

const CANVAS_SIZE = 1024; // power-of-two for texture

export class LiveryEditor {
    constructor(carManager, garageCustomization) {
        this.carManager = carManager;
        this.garage = garageCustomization;
        this.canvas = document.createElement('canvas');
        this.canvas.width = CANVAS_SIZE;
        this.canvas.height = CANVAS_SIZE;
        this.ctx = this.canvas.getContext('2d');
        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.flipY = false;

        this.layers = [];
        this.activeLayerIndex = -1;
        this.showGuides = false;
        this.baseColor = '#ff6b35';
        this.selectedPattern = 'none';
        this.listeners = { change: [], commit: [] };
    }

    on(event, fn) {
        if (this.listeners[event]) {
            this.listeners[event].push(fn);
        }
    }

    emit(event) {
        (this.listeners[event] || []).forEach(fn => fn(this.layers));
    }

    // ---- Layer management ----
    addLayer(type, options = {}) {
        const layer = {
            id: `layer_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
            type,
            name: options.name || this.defaultLayerName(type),
            visible: true,
            opacity: 1.0,
            blendMode: options.blendMode || 'source-over',
            color: options.color || '#1a1a2e',
            ...options,
        };
        this.layers.push(layer);
        this.activeLayerIndex = this.layers.length - 1;
        this.render();
        this.emit('change');
        return layer;
    }

    defaultLayerName(type) {
        return (
            {
                paint: 'Base Paint',
                decal: 'Decal',
                stripe: 'Stripe',
                number: 'Race Number',
                text: 'Text',
                pattern: 'Pattern',
            }[type] || 'Layer'
        );
    }

    removeLayer(index) {
        if (index < 0 || index >= this.layers.length) {
            return;
        }
        this.layers.splice(index, 1);
        this.activeLayerIndex = Math.min(this.activeLayerIndex, this.layers.length - 1);
        this.render();
        this.emit('change');
    }

    moveLayer(from, to) {
        if (from < 0 || from >= this.layers.length || to < 0 || to >= this.layers.length) {
            return;
        }
        const [l] = this.layers.splice(from, 1);
        this.layers.splice(to, 0, l);
        this.activeLayerIndex = to;
        this.render();
        this.emit('change');
    }

    setActiveLayer(index) {
        this.activeLayerIndex = index;
        this.emit('change');
    }

    updateLayer(index, props) {
        const layer = this.layers[index];
        if (!layer) {
            return;
        }
        Object.assign(layer, props);
        this.render();
        this.emit('change');
    }

    // ---- Canvas rendering pipeline ----
    render() {
        const ctx = this.ctx;
        const S = CANVAS_SIZE;

        // Base coat
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = this.baseColor;
        ctx.fillRect(0, 0, S, S);

        // UV guide zones (subtle, aids decal placement)
        if (this.showGuides) {
            this.drawGuides(ctx, S);
        }

        // Composite layers bottom-up
        for (let i = 0; i < this.layers.length; i++) {
            const layer = this.layers[i];
            if (!layer.visible) {
                continue;
            }
            ctx.globalAlpha = layer.opacity;
            ctx.globalCompositeOperation =
                layer.blendMode === 'erase' ? 'destination-out' : 'source-over';
            this.drawLayer(ctx, layer, S);
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        this.texture.needsUpdate = true;
    }

    drawGuides(ctx, S) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.06)';
        ctx.lineWidth = 2;
        for (let i = 1; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo((S / 4) * i, 0);
            ctx.lineTo((S / 4) * i, S);
            ctx.moveTo(0, (S / 4) * i);
            ctx.lineTo(S, (S / 4) * i);
            ctx.stroke();
        }
        // UV atlas labels: doors / hood / roof / trunk quadrants
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.font = '28px monospace';
        ctx.fillText('ROOF', S * 0.05, S * 0.1);
        ctx.fillText('DOOR-L', S * 0.05, S * 0.6);
        ctx.fillText('DOOR-R', S * 0.55, S * 0.6);
        ctx.fillText('HOOD', S * 0.55, S * 0.1);
        ctx.fillText('TRUNK', S * 0.3, S * 0.35);
        ctx.restore();
    }

    drawLayer(ctx, layer, S) {
        switch (layer.type) {
            case LAYER_TYPES.PAINT:
                this.drawPaintLayer(ctx, layer, S);
                break;
            case LAYER_TYPES.DECAL:
                this.drawDecal(ctx, layer, S);
                break;
            case LAYER_TYPES.STRIPE:
                this.drawStripe(ctx, layer, S);
                break;
            case LAYER_TYPES.NUMBER:
                this.drawNumber(ctx, layer, S);
                break;
            case LAYER_TYPES.TEXT:
                this.drawText(ctx, layer, S);
                break;
            case LAYER_TYPES.PATTERN:
                this.drawPattern(ctx, layer, S);
                break;
        }
    }

    drawPaintLayer(ctx, layer, S) {
        ctx.fillStyle = layer.color;
        ctx.fillRect(0, 0, S, S);
    }

    drawDecal(ctx, layer, S) {
        if (!layer.image) {
            return;
        }
        const x = (layer.x ?? 0.5) * S;
        const y = (layer.y ?? 0.5) * S;
        const w = (layer.scale ?? 0.2) * S;
        const h = w * (layer.image.height / layer.image.width || 1);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((layer.rotation ?? 0) * Math.PI) / 180);
        ctx.drawImage(layer.image, -w / 2, -h / 2, w, h);
        ctx.restore();
    }

    drawStripe(ctx, layer, S) {
        const cx = (layer.x ?? 0.5) * S;
        const y = (layer.y ?? 0.5) * S;
        const w = (layer.width ?? 0.1) * S;
        const rot = ((layer.rotation ?? 0) * Math.PI) / 180;
        ctx.save();
        ctx.translate(cx, y);
        ctx.rotate(rot);
        ctx.fillStyle = layer.color;
        ctx.fillRect(-w / 2, -S, w, S * 2);
        // optional twin stripe
        if (layer.twin) {
            const gap = (layer.gap ?? 0.06) * S;
            ctx.fillRect(-w / 2 + gap, -S, w, S * 2);
        }
        ctx.restore();
    }

    drawNumber(ctx, layer, S) {
        const x = (layer.x ?? 0.5) * S;
        const y = (layer.y ?? 0.5) * S;
        const size = (layer.scale ?? 0.18) * S;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((layer.rotation ?? 0) * Math.PI) / 180);
        ctx.fillStyle = layer.color;
        ctx.font = `900 ${size}px "Arial Black", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (layer.outline) {
            ctx.lineWidth = size * 0.08;
            ctx.strokeStyle = layer.outlineColor || '#ffffff';
            ctx.strokeText(layer.text ?? '0', 0, 0);
        }
        ctx.fillText(layer.text ?? '0', 0, 0);
        ctx.restore();
    }

    drawText(ctx, layer, S) {
        const x = (layer.x ?? 0.5) * S;
        const y = (layer.y ?? 0.5) * S;
        const size = (layer.scale ?? 0.08) * S;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(((layer.rotation ?? 0) * Math.PI) / 180);
        ctx.fillStyle = layer.color;
        ctx.font = `bold ${size}px ${layer.font || 'sans-serif'}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(layer.text ?? 'TEXT', 0, 0);
        ctx.restore();
    }

    drawPattern(ctx, layer, S) {
        const seedFn = this.seededRandom(layer.seed ?? 42);
        switch (layer.pattern || layer.id) {
            case 'racing_stripes': {
                const n = layer.count ?? 3;
                const w = S / (n * 3);
                ctx.fillStyle = layer.color;
                for (let i = 0; i < n; i++) {
                    ctx.fillRect(S * 0.15 + i * w * 2.2, 0, w, S);
                }
                break;
            }
            case 'dual_tone': {
                ctx.fillStyle = layer.color;
                ctx.beginPath();
                ctx.moveTo(0, S * 0.45);
                ctx.quadraticCurveTo(S * 0.5, S * 0.35, S, S * 0.48);
                ctx.lineTo(S, S);
                ctx.lineTo(0, S);
                ctx.closePath();
                ctx.fill();
                break;
            }
            case 'camo': {
                ctx.fillStyle = layer.color;
                for (let i = 0; i < 40; i++) {
                    const x = seedFn() * S,
                        y = seedFn() * S;
                    const r = 40 + seedFn() * 120;
                    ctx.beginPath();
                    for (let a = 0; a < 7; a++) {
                        const ang = (a / 7) * Math.PI * 2;
                        const rr = r * (0.6 + seedFn() * 0.7);
                        a === 0
                            ? ctx.moveTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr)
                            : ctx.lineTo(x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
                    }
                    ctx.closePath();
                    ctx.fill();
                }
                break;
            }
            case 'chevron': {
                const rows = layer.count ?? 5;
                const h = S / rows;
                ctx.fillStyle = layer.color;
                for (let r = 0; r < rows; r++) {
                    ctx.beginPath();
                    ctx.moveTo(0, r * h);
                    ctx.lineTo(S * 0.5, r * h + h * 0.6);
                    ctx.lineTo(S, r * h);
                    ctx.lineTo(S, r * h + h * 0.35);
                    ctx.lineTo(S * 0.5, r * h + h * 0.95);
                    ctx.lineTo(0, r * h + h * 0.35);
                    ctx.closePath();
                    ctx.fill();
                }
                break;
            }
            case 'splatter': {
                ctx.fillStyle = layer.color;
                for (let i = 0; i < 60; i++) {
                    const x = seedFn() * S,
                        y = seedFn() * S;
                    const r = 8 + seedFn() * 45;
                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, Math.PI * 2);
                    ctx.fill();
                    // satellite droplets
                    for (let d = 0; d < 3; d++) {
                        const ang = seedFn() * Math.PI * 2;
                        const dist = r * (1.1 + seedFn());
                        ctx.beginPath();
                        ctx.arc(
                            x + Math.cos(ang) * dist,
                            y + Math.sin(ang) * dist,
                            r * 0.15,
                            0,
                            Math.PI * 2
                        );
                        ctx.fill();
                    }
                }
                break;
            }
            case 'flames': {
                const n = layer.count ?? 6;
                const w = S / n;
                for (let i = 0; i < n; i++) {
                    const bx = i * w + w / 2;
                    ctx.beginPath();
                    ctx.moveTo(bx - w * 0.3, S);
                    ctx.quadraticCurveTo(bx - w * 0.5, S * 0.6, bx, S * 0.1 + seedFn() * S * 0.15);
                    ctx.quadraticCurveTo(bx + w * 0.5, S * 0.6, bx + w * 0.3, S);
                    ctx.closePath();
                    ctx.fill();
                }
                break;
            }
            case 'geometric': {
                ctx.fillStyle = layer.color;
                const n = layer.count ?? 12;
                for (let i = 0; i < n; i++) {
                    const x = seedFn() * S,
                        y = seedFn() * S;
                    const s = 30 + seedFn() * 100;
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.rotate(seedFn() * Math.PI);
                    ctx.fillRect(-s / 2, -s / 2, s, s);
                    ctx.restore();
                }
                break;
            }
        }
    }

    seededRandom(seed) {
        let s = seed;
        return () => {
            s = (s * 9301 + 49297) % 233280;
            return s / 233280;
        };
    }

    // ---- Decal assets ----
    loadDecalImage(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = url;
        });
    }

    async addDecalFromURL(url, options = {}) {
        const image = await this.loadDecalImage(url);
        return this.addLayer(LAYER_TYPES.DECAL, { ...options, image });
    }

    addRaceNumber(text, options = {}) {
        return this.addLayer(LAYER_TYPES.NUMBER, {
            text,
            x: options.x ?? 0.28,
            y: options.y ?? 0.55,
            color: options.color ?? '#1a1a2e',
            outline: true,
            ...options,
        });
    }

    addText(text, options = {}) {
        return this.addLayer(LAYER_TYPES.TEXT, { text, ...options });
    }

    addPattern(patternId, options = {}) {
        return this.addLayer(LAYER_TYPES.PATTERN, { pattern: patternId, ...options });
    }

    addStripe(options = {}) {
        return this.addLayer(LAYER_TYPES.STRIPE, {
            x: 0.5,
            y: 0.5,
            rotation: 0,
            twin: true,
            ...options,
        });
    }

    // ---- Import / Export ----
    exportLivery() {
        const serializable = this.layers.map(l => {
            const out = { ...l };
            delete out.image; // runtime-only; decals reference src instead
            if (l.type === LAYER_TYPES.DECAL) {
                out.src = l.src || l.image?.src || null;
            }
            return out;
        });
        return JSON.stringify(
            {
                version: 1,
                baseColor: this.baseColor,
                opacity: this.garage?.customization?.livery?.opacity ?? 1.0,
                layers: serializable,
            },
            null,
            2
        );
    }

    async importLivery(json) {
        const data = typeof json === 'string' ? JSON.parse(json) : json;
        if (!Array.isArray(data.layers)) {
            throw new Error('Invalid livery data');
        }
        this.baseColor = data.baseColor || '#ff6b35';
        const loaded = [];
        for (const l of data.layers) {
            if (l.type === LAYER_TYPES.DECAL && l.src) {
                try {
                    const image = await this.loadDecalImage(l.src);
                    loaded.push({ ...l, image, src: l.src });
                    continue;
                } catch {
                    /* skip missing decal */
                }
            }
            loaded.push(l);
        }
        this.layers = loaded;
        this.activeLayerIndex = loaded.length - 1;
        this.render();
        this.emit('change');
        this.emit('commit');
    }

    // ---- Garage integration ----
    applyToGarage() {
        if (!this.garage) {
            return false;
        }
        const g = this.garage.customization;
        if (!g.livery) {
            g.livery = { id: 'none', layers: [], opacity: 1.0 };
        }
        g.livery.layers = this.layers.map(l => ({ ...l, image: undefined }));
        g.livery.id = this.layers.length ? 'custom' : 'none';
        if (typeof this.garage.applyCustomization === 'function') {
            this.garage.applyCustomization();
        }
        this.emit('commit');
        return true;
    }

    applyToCar(car) {
        if (!car || !car.mesh) {
            return false;
        }
        const bodyMaterials = [];
        car.mesh.traverse(obj => {
            if (obj.isMesh && obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                mats.forEach(m => {
                    if (m && (m.name === 'body' || m.name === 'paint' || m.userData?.isBodyPaint)) {
                        bodyMaterials.push(m);
                    }
                });
            }
        });
        if (!bodyMaterials.length) {
            return false;
        }
        bodyMaterials.forEach(m => {
            if (!m.map || m.map !== this.texture) {
                m.map = this.texture;
                m.needsUpdate = true;
            }
        });
        return true;
    }

    setBaseColor(hex) {
        this.baseColor = hex;
        this.render();
        this.emit('change');
    }

    init(carId) {
        // Initialize with car livery data if available
        if (carId) {
            this.carId = carId;
        }
        this.render();
        return this; // Return self for chaining
    }

    dispose() {
        this.texture.dispose();
        this.layers = [];
        this.listeners = { change: [], commit: [] };
    }
}
