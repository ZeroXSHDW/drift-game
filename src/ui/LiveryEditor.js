// Livery Editor - Canvas-based paint/decal editor for car liveries
// Lazy-loaded heavy system: produces layer data compatible with
// GarageCustomization.customization.livery ({ id, layers, opacity })
import * as THREE from 'three';

export const LAYER_TYPES = {
    PAINT: 'paint',
    DECAL: 'decal',
    STRIPE: 'stripe',
    NUMBER: 'number',
    TEXT: 'text',
    PATTERN: 'pattern'
};

export const PATTERN_PRESETS = [
    { id: 'none', name: 'None' },
    { id: 'racing_stripes', name: 'Racing Stripes' },
    { id: 'dual_tone', name: 'Dual Tone' },
    { id: 'camo', name: 'Camo' },
    { id: 'chevron', name: 'Chevron' },
    { id: 'splatter', name: 'Splatter' },
    { id: 'flames', name: 'Flames' },
    { id: 'geometric', name: 'Geometric' }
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
        this.baseColor = '#ff6b35';
        this.selectedPattern = 'none';
        this.listeners = { change: [], commit: [] };
    }

    on(event, fn) {
        if (this.listeners[event]) this.listeners[event].push(fn);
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
            ...options
        };
        this.layers.push(layer);
        this.activeLayerIndex = this.layers.length - 1;
        this.render();
        this.emit('change');
        return layer;
    }

    defaultLayerName(type) {
        return { paint: 'Base Paint', decal: 'Decal', stripe: 'Stripe', number: 'Race Number', text: 'Text', pattern: 'Pattern' }[type] || 'Layer';
    }

    removeLayer(index) {
        if (index < 0 || index >= this.layers.length) return;
        this.layers.splice(index, 1);
        this.activeLayerIndex = Math.min(this.activeLayerIndex, this.layers.length - 1);
        this.render();
        this.emit('change');
    }

    moveLayer(from, to) {
        if (from < 0 || from >= this.layers.length || to < 0 || to >= this.layers.length) return;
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
        if (!layer) return;
        Object.assign(layer, props);
        this.render();
        this.emit('change');
    }
    }
