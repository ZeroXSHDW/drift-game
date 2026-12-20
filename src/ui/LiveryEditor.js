import * as THREE from 'three';
// Livery Editor - Full car visual customization
// Features: Paint layers, decals/vinyls, rim customization, window tint, neon, export/import

export class LiveryEditor {
    constructor(options = {}) {
        this.options = {
            // Canvas
            canvasWidth: 2048,
            canvasHeight: 2048,

            // Layers
            maxLayers: 50,
            maxDecals: 100,

            // Templates
            includeTemplates: true,

            // Export
            exportFormat: 'png', // 'png', 'jpg', 'webp'
            exportQuality: 0.95,

            // Sharing
            shareCodePrefix: 'LIV_',

            ...options,
        };

        this.carMesh = null;
        this.originalMaterials = new Map();

        // Paint layers (bottom to top)
        this.paintLayers = [
            {
                id: 'base',
                name: 'Base Color',
                type: 'color',
                visible: true,
                opacity: 1,
                color: '#ff0000',
                metallic: 0.8,
                roughness: 0.2,
                clearcoat: 1,
                clearcoatRoughness: 0.1,
            },
            {
                id: 'pearl',
                name: 'Pearl/Flip',
                type: 'effect',
                visible: false,
                opacity: 0.5,
                color: '#ffffff',
                flipColor: '#00ffff',
                intensity: 0.5,
            },
            {
                id: 'metallic',
                name: 'Metallic Flakes',
                type: 'effect',
                visible: false,
                opacity: 0.3,
                flakeSize: 0.01,
                flakeDensity: 0.5,
                flakeColor: '#ffffff',
            },
            {
                id: 'matte',
                name: 'Matte/Satin',
                type: 'finish',
                visible: false,
                opacity: 1,
                roughness: 0.8,
                clearcoat: 0,
            },
        ];

        // Decals/vinyls
        this.decals = [];

        // Rim customization
        this.rimSettings = {
            style: 'mesh', // 'mesh', 'spoke', 'dish', 'custom'
            color: '#cccccc',
            finish: 'painted', // 'painted', 'chrome', 'polished', 'anodized', 'carbon'
            offset: 0,
            width: 9,
            diameter: 18,
            boltPattern: 5,
            centerCap: 'logo',
            tireProfile: 35,
            tireBrand: 'generic',
            tireLettering: 'white',
        };

        // Window tint
        this.windowTint = {
            enabled: true,
            darkness: 0.3, // 0-1
            color: '#000000',
            reflectivity: 0.2,
        };

        // Neon/underglow
        this.neon = {
            enabled: false,
            color: '#00ffff',
            intensity: 1.0,
            pattern: 'solid', // 'solid', 'pulse', 'strobe', 'rainbow', 'chase'
            speed: 1.0,
            position: 'under', // 'under', 'side', 'wheel', 'full'
        };

        // Body modifications
        this.bodyMods = {
            widebody: false,
            widebodyWidth: 0.05,
            frontSplitter: false,
            rearWing: 'stock', // 'stock', 'gt', 'adjustable', 'remove'
            sideSkirts: false,
            rearDiffuser: false,
            hoodVents: false,
            roofScoop: false,
            exhaustType: 'stock', // 'stock', 'single', 'dual', 'quad', 'remove'
            exhaustTip: 'round', // 'round', 'oval', 'square', 'diamond'
            towHook: false,
            licensePlate: true,
        };

        // State
        this.selectedLayer = 0;
        this.selectedDecal = -1;
        this.isEditing = false;
        this.history = [];
        this.historyIndex = -1;
        this.maxHistory = 50;

        // Canvas for texture baking
        this.bakeCanvas = null;
        this.bakeContext = null;

        // Callbacks
        this.onChange = null;
        this.onExport = null;
    }

    // Initialize with car mesh
    initialize(carMesh) {
        this.carMesh = carMesh;
        this.cacheOriginalMaterials();
        this.createBakeCanvas();
        this.applyLivery();
    }

    cacheOriginalMaterials() {
        this.originalMaterials.clear();
        this.carMesh.traverse(child => {
            if (child.isMesh && child.material) {
                this.originalMaterials.set(child.uuid, child.material.clone());
            }
        });
    }

    createBakeCanvas() {
        this.bakeCanvas = document.createElement('canvas');
        this.bakeCanvas.width = this.options.canvasWidth;
        this.bakeCanvas.height = this.options.canvasHeight;
        this.bakeContext = this.bakeCanvas.getContext('2d', { willReadFrequently: true });
    }

    // Apply livery to car mesh
    applyLivery() {
        if (!this.carMesh) {
            return;
        }

        // Bake paint texture
        const paintTexture = this.bakePaintTexture();

        // Apply to body panels
        this.carMesh.traverse(child => {
            if (child.isMesh && child.userData.partType === 'body') {
                if (child.material) {
                    const mat = child.material;
                    mat.map = paintTexture;
                    mat.needsUpdate = true;

                    // Apply paint properties from base layer
                    const baseLayer = this.paintLayers[0];
                    mat.color.set(baseLayer.color);
                    mat.metalness = baseLayer.metallic;
                    mat.roughness = baseLayer.roughness;
                    mat.clearcoat = baseLayer.clearcoat;
                    mat.clearcoatRoughness = baseLayer.clearcoatRoughness;

                    // Pearl effect
                    if (this.paintLayers[1].visible) {
                        // Would need custom shader for flip effect
                    }
                }
            }

            // Windows
            if (child.userData.partType === 'window') {
                if (child.material) {
                    const tint = this.windowTint;
                    child.material.color.set(tint.color);
                    child.material.opacity = tint.darkness;
                    child.material.transparent = true;
                    child.material.metalness = tint.reflectivity;
                    child.material.roughness = 0.1;
                }
            }

            // Rims
            if (child.userData.partType === 'rim') {
                this.applyRimMaterial(child);
            }

            // Neon
            if (child.userData.partType === 'neon') {
                child.visible = this.neon.enabled;
                if (child.material) {
                    child.material.color.set(this.neon.color);
                    child.material.emissive.set(this.neon.color);
                    child.material.emissiveIntensity = this.neon.intensity;
                }
            }
        });

        // Apply decals
        this.applyDecals();

        // Apply body mods
        this.applyBodyMods();

        if (this.onChange) {
            this.onChange(this.getLiveryData());
        }
    }

    bakePaintTexture() {
        const ctx = this.bakeContext;
        const w = this.options.canvasWidth;
        const h = this.options.canvasHeight;

        // Clear
        ctx.clearRect(0, 0, w, h);

        // Render layers bottom to top
        for (const layer of this.paintLayers) {
            if (!layer.visible) {
                continue;
            }

            ctx.globalAlpha = layer.opacity;
            ctx.globalCompositeOperation = this.getBlendMode(layer.type);

            if (layer.type === 'color') {
                ctx.fillStyle = layer.color;
                ctx.fillRect(0, 0, w, h);
            } else if (layer.type === 'effect') {
                this.renderEffectLayer(ctx, layer, w, h);
            } else if (layer.type === 'finish') {
                // Finish affects material properties, not texture
            }
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';

        // Create Three.js texture
        const texture = new THREE.CanvasTexture(this.bakeCanvas);
        texture.needsUpdate = true;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;

        return texture;
    }

    getBlendMode(type) {
        switch (type) {
            case 'color':
                return 'source-over';
            case 'effect':
                return 'overlay';
            case 'finish':
                return 'source-over';
            default:
                return 'source-over';
        }
    }

    renderEffectLayer(ctx, layer, w, h) {
        if (layer.flakeSize) {
            // Metallic flakes
            const count = Math.floor(w * h * layer.flakeDensity * 0.000001);
            ctx.fillStyle = layer.flakeColor;
            for (let i = 0; i < count; i++) {
                const x = Math.random() * w;
                const y = Math.random() * h;
                const size = layer.flakeSize * (0.5 + Math.random() * 0.5);
                ctx.beginPath();
                ctx.arc(x, y, size, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        if (layer.flipColor) {
            // Pearl/flip gradient
            const grad = ctx.createLinearGradient(0, 0, w, h);
            grad.addColorStop(0, layer.color);
            grad.addColorStop(0.5, layer.flipColor);
            grad.addColorStop(1, layer.color);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, w, h);
        }
    }

    applyRimMaterial(rimMesh) {
        const r = this.rimSettings;
        let color, metalness, roughness, clearcoat;

        switch (r.finish) {
            case 'chrome':
                color = '#ffffff';
                metalness = 1;
                roughness = 0;
                clearcoat = 1;
                break;
            case 'polished':
                color = '#dddddd';
                metalness = 0.9;
                roughness = 0.1;
                clearcoat = 0.8;
                break;
            case 'anodized':
                color = r.color;
                metalness = 0.8;
                roughness = 0.3;
                clearcoat = 0.5;
                break;
            case 'carbon':
                color = '#1a1a1a';
                metalness = 0.2;
                roughness = 0.6;
                clearcoat = 0.3;
                break;
            default: // painted
                color = r.color;
                metalness = 0.7;
                roughness = 0.3;
                clearcoat = 1;
                break;
        }

        if (rimMesh.material) {
            rimMesh.material.color.set(color);
            rimMesh.material.metalness = metalness;
            rimMesh.material.roughness = roughness;
            rimMesh.material.clearcoat = clearcoat;
            rimMesh.material.clearcoatRoughness = 0.1;
            rimMesh.material.needsUpdate = true;
        }
    }

    // Decal management
    addDecal(options = {}) {
        const decal = {
            id: 'decal_' + Date.now() + '_' + Math.random().toString(36).substr(2, 8),
            type: options.type || 'image', // 'image', 'text', 'shape', 'number'
            image: options.image || null, // base64 or URL
            text: options.text || '',
            font: options.font || 'Arial',
            fontSize: options.fontSize || 100,
            fontColor: options.fontColor || '#ffffff',
            fontOutline: options.fontOutline || false,
            outlineColor: options.outlineColor || '#000000',
            shape: options.shape || 'rectangle', // 'rectangle', 'circle', 'triangle', 'star'
            shapeColor: options.shapeColor || '#ff0000',
            position: options.position || { x: 0.5, y: 0.5 }, // UV coordinates 0-1
            rotation: options.rotation || 0,
            scale: options.scale || 1,
            opacity: options.opacity || 1,
            layer: options.layer || this.decals.length,
            mirror: options.mirror || false, // Mirror to other side
            side: options.side || 'both', // 'left', 'right', 'both'
            part: options.part || 'body', // 'body', 'door', 'hood', 'roof', 'trunk', 'bumper_f', 'bumper_r'
            visible: true,
        };

        this.decals.push(decal);
        this.saveToHistory();
        this.applyDecals();
        return decal;
    }

    addTextDecal(text, position, options = {}) {
        return this.addDecal({
            type: 'text',
            text,
            position,
            ...options,
        });
    }

    addNumberDecal(number, position, options = {}) {
        return this.addDecal({
            type: 'number',
            text: number.toString(),
            position,
            ...options,
        });
    }

    addShapeDecal(shape, position, options = {}) {
        return this.addDecal({
            type: 'shape',
            shape,
            position,
            ...options,
        });
    }

    removeDecal(decalId) {
        this.decals = this.decals.filter(d => d.id !== decalId);
        this.saveToHistory();
        this.applyDecals();
    }

    updateDecal(decalId, updates) {
        const decal = this.decals.find(d => d.id === decalId);
        if (decal) {
            Object.assign(decal, updates);
            this.saveToHistory();
            this.applyDecals();
        }
    }

    applyDecals() {
        // In a real implementation, this would project decals onto the mesh
        // using decal projection or texture atlas
        // For now, we store them for export/sharing
        if (this.onChange) {
            this.onChange(this.getLiveryData());
        }
    }

    // Rim customization
    setRimStyle(style) {
        this.rimSettings.style = style;
        this.saveToHistory();
        this.applyLivery();
    }

    setRimColor(color) {
        this.rimSettings.color = color;
        this.saveToHistory();
        this.applyLivery();
    }

    setRimFinish(finish) {
        this.rimSettings.finish = finish;
        this.saveToHistory();
        this.applyLivery();
    }

    setRimSpecs(specs) {
        Object.assign(this.rimSettings, specs);
        this.saveToHistory();
        this.applyLivery();
    }

    // Window tint
    setWindowTint(options) {
        Object.assign(this.windowTint, options);
        this.saveToHistory();
        this.applyLivery();
    }

    // Neon
    setNeon(options) {
        Object.assign(this.neon, options);
        this.saveToHistory();
        this.applyLivery();
    }

    // Body mods
    setBodyMod(mod, value) {
        if (this.bodyMods.hasOwnProperty(mod)) {
            this.bodyMods[mod] = value;
            this.saveToHistory();
            this.applyLivery();
        }
    }

    applyBodyMods() {
        if (!this.carMesh) {
            return;
        }

        this.carMesh.traverse(child => {
            if (child.userData.partName) {
                const name = child.userData.partName;

                // Widebody
                if (
                    this.bodyMods.widebody &&
                    (name.includes('fender') || name.includes('quarter'))
                ) {
                    child.scale.x = 1 + this.bodyMods.widebodyWidth;
                }

                // Remove parts
                if (this.bodyMods.rearWing === 'remove' && name.includes('wing')) {
                    child.visible = false;
                }
                if (this.bodyMods.exhaustType === 'remove' && name.includes('exhaust')) {
                    child.visible = false;
                }
                if (!this.bodyMods.licensePlate && name.includes('plate')) {
                    child.visible = false;
                }
                if (!this.bodyMods.towHook && name.includes('tow')) {
                    child.visible = false;
                }

                // Widebody parts
                if (this.bodyMods.widebody && name.includes('widebody')) {
                    child.visible = true;
                }

                // Aftermarket parts
                if (this.bodyMods.frontSplitter && name.includes('splitter')) {
                    child.visible = true;
                }
                if (this.bodyMods.sideSkirts && name.includes('skirt')) {
                    child.visible = true;
                }
                if (this.bodyMods.rearDiffuser && name.includes('diffuser')) {
                    child.visible = true;
                }
                if (this.bodyMods.hoodVents && name.includes('vent')) {
                    child.visible = true;
                }
            }
        });
    }

    // Layer management
    addPaintLayer(layer) {
        this.paintLayers.push({ ...layer, id: 'layer_' + Date.now(), visible: true });
        this.saveToHistory();
        this.applyLivery();
    }

    removePaintLayer(index) {
        if (this.paintLayers.length <= 1) {
            return;
        } // Keep at least base
        if (index < 0 || index >= this.paintLayers.length) {
            return;
        }
        this.paintLayers.splice(index, 1);
        this.saveToHistory();
        this.applyLivery();
    }

    reorderLayer(fromIndex, toIndex) {
        const [layer] = this.paintLayers.splice(fromIndex, 1);
        this.paintLayers.splice(toIndex, 0, layer);
        this.saveToHistory();
        this.applyLivery();
    }

    updatePaintLayer(index, updates) {
        if (index < 0 || index >= this.paintLayers.length) {
            return;
        }
        Object.assign(this.paintLayers[index], updates);
        this.saveToHistory();
        this.applyLivery();
    }

    // History
    saveToHistory() {
        const state = this.getLiveryData();
        this.history = this.history.slice(0, this.historyIndex + 1);
        this.history.push(JSON.stringify(state));
        if (this.history.length > this.maxHistory) {
            this.history.shift();
        }
        this.historyIndex = this.history.length - 1;
    }

    undo() {
        if (this.historyIndex > 0) {
            this.historyIndex--;
            const state = JSON.parse(this.history[this.historyIndex]);
            this.loadLiveryData(state, false);
        }
    }

    redo() {
        if (this.historyIndex < this.history.length - 1) {
            this.historyIndex++;
            const state = JSON.parse(this.history[this.historyIndex]);
            this.loadLiveryData(state, false);
        }
    }

    // Data export/import
    getLiveryData() {
        return {
            version: 2,
            paintLayers: this.paintLayers,
            decals: this.decals,
            rimSettings: this.rimSettings,
            windowTint: this.windowTint,
            neon: this.neon,
            bodyMods: this.bodyMods,
        };
    }

    loadLiveryData(data, addToHistory = true) {
        if (data.paintLayers) {
            this.paintLayers = data.paintLayers;
        }
        if (data.decals) {
            this.decals = data.decals;
        }
        if (data.rimSettings) {
            Object.assign(this.rimSettings, data.rimSettings);
        }
        if (data.windowTint) {
            Object.assign(this.windowTint, data.windowTint);
        }
        if (data.neon) {
            Object.assign(this.neon, data.neon);
        }
        if (data.bodyMods) {
            Object.assign(this.bodyMods, data.bodyMods);
        }

        if (addToHistory) {
            this.saveToHistory();
        }
        this.applyLivery();
    }

    // Export/Import
    exportLivery(format = 'json') {
        const data = this.getLiveryData();

        if (format === 'json') {
            return JSON.stringify(data, null, 2);
        } else if (format === 'share') {
            // Compress and encode for sharing
            const json = JSON.stringify(data);
            const compressed = this.compress(json);
            const base64 = btoa(compressed);
            const checksum = this.simpleChecksum(base64);
            return `LIV_${checksum}_${base64}`;
        }
        return data;
    }

    importLivery(data) {
        let parsed;
        if (typeof data === 'string') {
            if (data.startsWith('LIV_')) {
                // Decode share code
                const parts = data.split('_');
                if (parts.length >= 3) {
                    const base64 = parts.slice(2).join('_');
                    if (this.simpleChecksum(base64) === parts[1]) {
                        const compressed = atob(base64);
                        parsed = JSON.parse(this.decompress(compressed));
                    }
                }
            } else {
                try {
                    parsed = JSON.parse(data);
                } catch (e) {
                    return { success: false, error: 'Invalid format' };
                }
            }
        } else {
            parsed = data;
        }

        if (parsed) {
            this.loadLiveryData(parsed);
            return { success: true };
        }
        return { success: false, error: 'Failed to parse' };
    }

    // Texture export
    async exportTexture(type = 'paint', format = 'png') {
        if (type === 'paint') {
            this.bakePaintTexture();
            return this.bakeCanvas.toDataURL(`image/${format}`, this.options.exportQuality);
        }
        // Could export decal atlas, rim texture, etc.
        return null;
    }

    // Sharing
    simpleChecksum(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = (hash << 5) - hash + str.charCodeAt(i);
            hash = hash & hash;
        }
        return Math.abs(hash).toString(36).substring(0, 6);
    }

    compress(str) {
        // Simple LZ compression
        const dict = {};
        let dictSize = 256;
        let w = '';
        const result = [];
        for (let i = 0; i < str.length; i++) {
            const c = str[i];
            const wc = w + c;
            if (dict.hasOwnProperty(wc)) {
                w = wc;
            } else {
                result.push(dict[w] || w.charCodeAt(0));
                dict[wc] = dictSize++;
                w = c;
            }
        }
        if (w) {
            result.push(dict[w] || w.charCodeAt(0));
        }
        return String.fromCharCode.apply(null, result);
    }

    decompress(compressed) {
        const dict = {};
        let dictSize = 256;
        let w = String.fromCharCode(compressed.charCodeAt(0));
        let result = w;
        for (let i = 1; i < compressed.length; i++) {
            const k = compressed.charCodeAt(i);
            const entry = dict.hasOwnProperty(k) ? dict[k] : k === dictSize ? w + w[0] : null;
            if (!entry) {
                throw new Error('Decompression error');
            }
            result += entry;
            dict[dictSize++] = w + entry[0];
            w = entry;
        }
        return result;
    }

    // Presets
    getPresets() {
        return {
            jdm_classic: {
                paintLayers: [
                    {
                        type: 'color',
                        color: '#ffffff',
                        metallic: 0.8,
                        roughness: 0.2,
                        clearcoat: 1,
                        opacity: 1,
                        visible: true,
                    },
                    {
                        type: 'effect',
                        color: '#00ffff',
                        flipColor: '#ff00ff',
                        intensity: 0.4,
                        opacity: 0.3,
                        visible: true,
                    },
                ],
                rimSettings: {
                    style: 'mesh',
                    color: '#ffd700',
                    finish: 'chrome',
                    diameter: 17,
                    width: 9,
                },
                neon: { enabled: true, color: '#00ffff', intensity: 1, pattern: 'pulse' },
                windowTint: { enabled: true, darkness: 0.5, color: '#000000' },
                bodyMods: {
                    widebody: true,
                    widebodyWidth: 0.08,
                    frontSplitter: true,
                    rearWing: 'gt',
                    sideSkirts: true,
                },
            },
            clean_oem: {
                paintLayers: [
                    {
                        type: 'color',
                        color: '#1a1a2e',
                        metallic: 0.9,
                        roughness: 0.15,
                        clearcoat: 1,
                        opacity: 1,
                        visible: true,
                    },
                ],
                rimSettings: {
                    style: 'mesh',
                    color: '#c0c0c0',
                    finish: 'polished',
                    diameter: 18,
                    width: 8.5,
                },
                neon: { enabled: false },
                windowTint: { enabled: true, darkness: 0.2 },
                bodyMods: { rearWing: 'stock' },
            },
            drift_missile: {
                paintLayers: [
                    {
                        type: 'color',
                        color: '#8b0000',
                        metallic: 0.3,
                        roughness: 0.7,
                        clearcoat: 0.5,
                        opacity: 1,
                        visible: true,
                    },
                    {
                        type: 'effect',
                        color: '#000000',
                        flipColor: '#333333',
                        intensity: 0.2,
                        opacity: 0.2,
                        visible: true,
                    },
                ],
                rimSettings: {
                    style: 'steel',
                    color: '#333333',
                    finish: 'painted',
                    diameter: 15,
                    width: 7,
                },
                neon: { enabled: false },
                windowTint: { enabled: false },
                bodyMods: {
                    widebody: false,
                    rearWing: 'remove',
                    exhaustType: 'single',
                    towHook: true,
                    licensePlate: false,
                },
            },
            time_attack: {
                paintLayers: [
                    {
                        type: 'color',
                        color: '#00ff00',
                        metallic: 0.95,
                        roughness: 0.1,
                        clearcoat: 1,
                        opacity: 1,
                        visible: true,
                    },
                    {
                        type: 'effect',
                        color: '#000000',
                        flipColor: '#ffff00',
                        intensity: 0.3,
                        opacity: 0.4,
                        visible: true,
                    },
                ],
                rimSettings: {
                    style: 'mesh',
                    color: '#ffffff',
                    finish: 'chrome',
                    diameter: 18,
                    width: 10,
                },
                neon: { enabled: false },
                windowTint: { enabled: true, darkness: 0.15, color: '#000000' },
                bodyMods: {
                    widebody: true,
                    widebodyWidth: 0.1,
                    frontSplitter: true,
                    rearWing: 'adjustable',
                    sideSkirts: true,
                    rearDiffuser: true,
                    hoodVents: true,
                },
            },
        };
    }

    applyPreset(presetName) {
        const presets = this.getPresets();
        const preset = presets[presetName];
        if (preset) {
            this.loadLiveryData(preset);
            return true;
        }
        return false;
    }

    // UI State
    getUIState() {
        return {
            paintLayers: this.paintLayers.map((l, i) => ({
                index: i,
                ...l,
                isSelected: i === this.selectedLayer,
            })),
            decals: this.decals.map((d, i) => ({
                index: i,
                ...d,
                isSelected: i === this.selectedDecal,
            })),
            rimSettings: this.rimSettings,
            windowTint: this.windowTint,
            neon: this.neon,
            bodyMods: this.bodyMods,
            canUndo: this.historyIndex > 0,
            canRedo: this.historyIndex < this.history.length - 1,
            presets: Object.keys(this.getPresets()),
        };
    }
}
