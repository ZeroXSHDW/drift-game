// Livery Editor - Advanced Paint, Decals, Vinyls System
// Layer-based painting with decals, vinyls, masks, and effects

import * as THREE from 'three';

export class LiveryEditor {
    constructor(carManager, scene, options = {}) {
        this.carManager = carManager;
        this.scene = scene;
        this.options = {
            canvasSize: 2048,           // Texture resolution
            maxLayers: 50,              // Maximum layers per car
            maxDecals: 100,             // Maximum decals per car
            autoSave: true,
            saveKey: 'driftGame_livery_',
            // Default paint
            defaultPaint: {
                type: 'metallic',
                baseColor: 0xff6b35,
                metalness: 0.8,
                roughness: 0.3,
                clearcoat: 0.5,
                clearcoatRoughness: 0.1
            },
            ...options
        };

        // Layer system
        this.layers = []; // { id, name, type, visible, opacity, blendMode, data, mask, transform }
        this.layerCounter = 0;

        // Decal system
        this.decals = []; // { id, texture, position, rotation, scale, projection, opacity }
        this.decalCounter = 0;

        // Vinyl system (pre-made designs)
        this.vinyls = [];
        this.vinylLibrary = this.createVinylLibrary();

        // Canvas/render targets
        this.baseTexture = null;
        this.layerCanvas = null;
        this.layerContext = null;
        this.finalTexture = null;
        this.materialCache = new Map();

        // Preview
        this.previewMesh = null;
        this.previewScene = null;
        this.previewCamera = null;
        this.previewRenderer = null;

        // Current car
        this.currentCarId = null;
        this.currentCarMesh = null;

        // History for undo/redo
        this.history = [];
        this.historyIndex = -1;
        this.maxHistory = 50;

        // Tools
        this.activeTool = 'paint'; // 'paint', 'eraser', 'decal', 'vinyl', 'select', 'transform'
        this.brushSize = 50;
        this.brushHardness = 0.8;
        this.brushColor = 0xffffff;
        this.brushOpacity = 1.0;

        // Callbacks
        this.onChange = null;
        this.onSave = null;
    }

    createVinylLibrary() {
        return {
            // Stripes
            'stripe_single': { name: 'Single Stripe', type: 'stripe', params: { count: 1, width: 0.15, offset: 0 } },
            'stripe_double': { name: 'Double Stripe', type: 'stripe', params: { count: 2, width: 0.08, gap: 0.04 } },
            'stripe_triple': { name: 'Triple Stripe', type: 'stripe', params: { count: 3, width: 0.05, gap: 0.02 } },
            'stripe_rally': { name: 'Rally Stripes', type: 'stripe', params: { count: 2, width: 0.12, gap: 0.08, angle: 0 } },

            // Patterns
            'checkerboard': { name: 'Checkerboard', type: 'pattern', params: { size: 0.05, colors: [0xffffff, 0x000000] } },
            'diamond': { name: 'Diamond Plate', type: 'pattern', params: { size: 0.03 } },
            'carbon': { name: 'Carbon Fiber', type: 'pattern', params: { size: 0.01, weave: 'twill' } },
            'honeycomb': { name: 'Honeycomb', type: 'pattern', params: { size: 0.04 } },
            'hexagon': { name: 'Hexagon', type: 'pattern', params: { size: 0.05 } },
            'tribal': { name: 'Tribal', type: 'pattern', params: { complexity: 3 } },
            'flames': { name: 'Flames', type: 'pattern', params: { count: 5, height: 0.4 } },
            'lightning': { name: 'Lightning', type: 'pattern', params: { bolts: 3, thickness: 0.02 } },

            // Shapes
            'circle': { name: 'Circle', type: 'shape', params: { radius: 0.2, fill: true } },
            'square': { name: 'Square', type: 'shape', params: { size: 0.3, fill: true } },
            'triangle': { name: 'Triangle', type: 'shape', params: { size: 0.3, fill: true } },
            'star': { name: 'Star', type: 'shape', params: { points: 5, radius: 0.2 } },
            'number_circle': { name: 'Race Number', type: 'shape', params: { number: '1', style: 'circle' } },
            'number_square': { name: 'Race Number Square', type: 'shape', params: { number: '1', style: 'square' } },

            // Sponsor/Logo placeholders
            'sponsor_rect': { name: 'Sponsor Rectangle', type: 'decal', params: { aspect: 3, text: 'SPONSOR' } },
            'sponsor_circle': { name: 'Sponsor Circle', type: 'decal', params: { text: 'SPONSOR' } },
            'banner': { name: 'Banner', type: 'decal', params: { aspect: 5, text: 'TEAM NAME' } },

            // JDM Style
            'rising_sun': { name: 'Rising Sun', type: 'pattern', params: { rays: 16, center: [0.5, 0.3] } },
            'kanji_drift': { name: 'Drift Kanji', type: 'decal', params: { text: 'ドリフト', font: 'japanese' } },
            'kanji_touge': { name: 'Touge Kanji', type: 'decal', params: { text: '峠', font: 'japanese' } },
            'jdm_sticker_pack': { name: 'JDM Sticker Pack', type: 'pack', params: { stickers: ['shift', 'turbo', 'vtec', 'awd'] } },

            // Motorsport
            'gt3_side': { name: 'GT3 Side Numbers', type: 'decal', params: { style: 'gt3', number: '42' } },
            'f1_style': { name: 'F1 Style', type: 'decal', params: { number: '1', team: 'TEAM' } },
            'endurance': { name: 'Endurance Markers', type: 'decal', params: { class: 'GTE', lights: true } },

            // Manufacturer logos (placeholder)
            'logo_generic_1': { name: 'Logo Slot 1', type: 'decal', params: { slot: 1 } },
            'logo_generic_2': { name: 'Logo Slot 2', type: 'decal', params: { slot: 2 } },
            'logo_generic_3': { name: 'Logo Slot 3', type: 'decal', params: { slot: 3 } }
        };
    }

    init(carId) {
        this.currentCarId = carId;
        this.currentCarMesh = this.carManager.getCarMesh();

        // Create canvas for painting
        this.createCanvas();

        // Load saved livery
        this.loadLivery(carId);

        // Create preview
        this.createPreview();

        console.log('LiveryEditor initialized for:', carId);
    }

    createCanvas() {
        const size = this.options.canvasSize;
        this.layerCanvas = document.createElement('canvas');
        this.layerCanvas.width = size;
        this.layerCanvas.height = size;
        this.layerContext = this.layerCanvas.getContext('2d', { alpha: true, willReadFrequently: true });

        // Base texture
        this.baseTexture = new THREE.CanvasTexture(this.layerCanvas);
        this.baseTexture.wrapS = THREE.RepeatWrapping;
        this.baseTexture.wrapT = THREE.RepeatWrapping;
        this.baseTexture.colorSpace = THREE.SRGBColorSpace;

        // Final texture (composite)
        this.finalTexture = new THREE.CanvasTexture(this.layerCanvas);
        this.finalTexture.wrapS = THREE.RepeatWrapping;
        this.finalTexture.wrapT = THREE.RepeatWrapping;
        this.finalTexture.colorSpace = THREE.SRGBColorSpace;
    }

    createPreview() {
        // Offscreen preview renderer
        this.previewScene = new THREE.Scene();
        this.previewCamera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
        this.previewCamera.position.set(0, 2, 5);

        this.previewRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        this.previewRenderer.setSize(512, 512);
        this.previewRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.previewRenderer.toneMappingExposure = 1.2;

        // Lighting
        const ambient = new THREE.AmbientLight(0xffffff, 0.5);
        this.previewScene.add(ambient);

        const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
        dirLight.position.set(5, 10, 5);
        this.previewScene.add(dirLight);

        const dirLight2 = new THREE.DirectionalLight(0xffeedd, 0.5);
        dirLight2.position.set(-5, 5, -5);
        this.previewScene.add(dirLight2);
    }

    // Layer Management
    addLayer(type = 'paint', name = null) {
        if (this.layers.length >= this.options.maxLayers) {
            console.warn('Max layers reached');
            return null;
        }

        const layer = {
            id: `layer_${++this.layerCounter}`,
            name: name || `Layer ${this.layers.length + 1}`,
            type: type, // 'paint', 'decal', 'vinyl', 'adjustment', 'mask'
            visible: true,
            opacity: 1.0,
            blendMode: 'normal', // 'normal', 'multiply', 'screen', 'overlay', 'soft-light', 'hard-light', 'color-dodge', 'color-burn', 'difference', 'exclusion'
            data: null, // Canvas/ImageData for paint layers
            mask: null, // Grayscale mask
            transform: {
                x: 0, y: 0, // Position 0-1
                scaleX: 1, scaleY: 1,
                rotation: 0,
                anchorX: 0.5, anchorY: 0.5
            },
            // Paint properties
            brushStrokes: [],
            // Decal properties
            decalTexture: null,
            decalProjection: 'planar', // 'planar', 'cylindrical', 'spherical', 'uv'
            // Vinyl properties
            vinylId: null,
            vinylParams: {},
            // Adjustment properties
            adjustments: {
                brightness: 0,
                contrast: 0,
                saturation: 0,
                hue: 0,
                exposure: 0,
                gamma: 1
            }
        };

        this.layers.push(layer);
        this.saveToHistory('addLayer', { layerId: layer.id });
        this.rebuildComposite();
        return layer;
    }

    removeLayer(layerId) {
        const index = this.layers.findIndex(l => l.id === layerId);
        if (index === -1) return false;

        const layer = this.layers[index];
        this.saveToHistory('removeLayer', { layer: { ...layer }, index });
        this.layers.splice(index, 1);
        this.rebuildComposite();
        return true;
    }

    duplicateLayer(layerId) {
        const layer = this.layers.find(l => l.id === layerId);
        if (!layer) return null;

        const newLayer = {
            ...layer,
            id: `layer_${++this.layerCounter}`,
            name: layer.name + ' Copy',
            data: layer.data ? new ImageData(new Uint8ClampedArray(layer.data.data), layer.data.width, layer.data.height) : null,
            mask: layer.mask ? new ImageData(new Uint8ClampedArray(layer.mask.data), layer.mask.width, layer.mask.height) : null,
            brushStrokes: [...layer.brushStrokes],
            transform: { ...layer.transform },
            adjustments: { ...layer.adjustments }
        };

        this.layers.push(newLayer);
        this.saveToHistory('duplicateLayer', { layerId: newLayer.id });
        this.rebuildComposite();
        return newLayer;
    }

    moveLayer(layerId, newIndex) {
        const oldIndex = this.layers.findIndex(l => l.id === layerId);
        if (oldIndex === -1) return;

        const layer = this.layers.splice(oldIndex, 1)[0];
        this.layers.splice(newIndex, 0, layer);
        this.saveToHistory('moveLayer', { layerId, oldIndex, newIndex });
        this.rebuildComposite();
    }

    setLayerProperty(layerId, property, value) {
        const layer = this.layers.find(l => l.id === layerId);
        if (!layer) return;

        const oldValue = layer[property];
        if (oldValue === value) return;

        layer[property] = value;
        this.saveToHistory('setProperty', { layerId, property, oldValue, newValue: value });
        this.rebuildComposite();
    }

    // Paint Tools
    paintStroke(stroke) {
        // stroke: { points: [{x, y, pressure}], color, size, hardness, opacity, blendMode, layerId }
        const layer = this.layers.find(l => l.id === stroke.layerId);
        if (!layer || layer.type !== 'paint') return;

        if (!layer.data) {
            layer.data = this.layerContext.createImageData(this.options.canvasSize, this.options.canvasSize);
            layer.brushStrokes = [];
        }

        layer.brushStrokes.push(stroke);
        this.applyStrokeToLayer(layer, stroke);
        this.rebuildComposite();
    }

    applyStrokeToLayer(layer, stroke) {
        const ctx = this.layerContext;
        ctx.save();

        // Set blend mode
        ctx.globalCompositeOperation = this.getCanvasBlendMode(stroke.blendMode || layer.blendMode);
        ctx.globalAlpha = (stroke.opacity ?? this.brushOpacity) * layer.opacity;

        // Create gradient for brush
        stroke.points.forEach((point, i) => {
            const nextPoint = stroke.points[i + 1];
            if (!nextPoint) return;

            const size = (stroke.size || this.brushSize) * (point.pressure || 1);
            const gradient = ctx.createRadialGradient(
                point.x * this.options.canvasSize, point.y * this.options.canvasSize, 0,
                point.x * this.options.canvasSize, point.y * this.options.canvasSize, size
            );
            const color = new THREE.Color(stroke.color || this.brushColor);
            const hardness = stroke.hardness || this.brushHardness;
            gradient.addColorStop(0, `rgba(${color.r*255},${color.g*255},${color.b*255},${hardness})`);
            gradient.addColorStop(1, `rgba(${color.r*255},${color.g*255},${color.b*255},0)`);

            ctx.strokeStyle = gradient;
            ctx.lineWidth = size;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            ctx.beginPath();
            ctx.moveTo(point.x * this.options.canvasSize, point.y * this.options.canvasSize);
            ctx.lineTo(nextPoint.x * this.options.canvasSize, nextPoint.y * this.options.canvasSize);
            ctx.stroke();
        });

        ctx.restore();

        // Update layer data
        layer.data = ctx.getImageData(0, 0, this.options.canvasSize, this.options.canvasSize);
    }

    eraseStroke(stroke) {
        // Erase by painting with transparent
        stroke.color = 0x000000;
        stroke.blendMode = 'destination-out';
        this.paintStroke(stroke);
    }

    fillLayer(layerId, color) {
        const layer = this.layers.find(l => l.id === layerId);
        if (!layer || layer.type !== 'paint') return;

        const ctx = this.layerContext;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `#${new THREE.Color(color).getHexString()}`;
        ctx.fillRect(0, 0, this.options.canvasSize, this.options.canvasSize);
        ctx.restore();

        layer.data = ctx.getImageData(0, 0, this.options.canvasSize, this.options.canvasSize);
        this.rebuildComposite();
    }

    // Decal System
    addDecal(texture, options = {}) {
        if (this.decals.length >= this.options.maxDecals) {
            console.warn('Max decals reached');
            return null;
        }

        const decal = {
            id: `decal_${++this.decalCounter}`,
            texture: texture, // THREE.Texture or image URL
            position: options.position || { x: 0.5, y: 0.5, z: 0.5 }, // UV or world
            rotation: options.rotation || 0,
            scale: options.scale || { x: 1, y: 1 },
            projection: options.projection || 'planar', // 'planar', 'cylindrical', 'spherical', 'uv'
            opacity: options.opacity || 1.0,
            blendMode: options.blendMode || 'normal',
            mask: options.mask || null,
            layerId: options.layerId || null // Can be attached to a layer
        };

        this.decals.push(decal);
        this.saveToHistory('addDecal', { decalId: decal.id });
        this.applyDecals();
        return decal;
    }

    removeDecal(decalId) {
        const index = this.decals.findIndex(d => d.id === decalId);
        if (index === -1) return false;

        this.saveToHistory('removeDecal', { decal: this.decals[index] });
        this.decals.splice(index, 1);
        this.applyDecals();
        return true;
    }

    updateDecal(decalId, updates) {
        const decal = this.decals.find(d => d.id === decalId);
        if (!decal) return;

        Object.assign(decal, updates);
        this.applyDecals();
    }

    applyDecals() {
        // Decals are applied during composite rebuild
        this.rebuildComposite();
    }

    // Vinyl System
    applyVinyl(vinylId, layerId = null, params = {}) {
        const vinyl = this.vinylLibrary[vinylId];
        if (!vinyl) return null;

        let layer;
        if (layerId) {
            layer = this.layers.find(l => l.id === layerId);
        }

        if (!layer) {
            layer = this.addLayer('vinyl', vinyl.name);
        }

        layer.vinylId = vinylId;
        layer.vinylParams = { ...vinyl.params, ...params };
        layer.type = 'vinyl';

        // Generate vinyl pattern
        this.generateVinylPattern(layer);
        this.rebuildComposite();
        return layer;
    }

    generateVinylPattern(layer) {
        const vinyl = this.vinylLibrary[layer.vinylId];
        if (!vinyl) return;

        const ctx = this.layerContext;
        const size = this.options.canvasSize;
        const params = layer.vinylParams;

        ctx.save();
        ctx.clearRect(0, 0, size, size);

        switch (vinyl.type) {
            case 'stripe':
                this.drawStripes(ctx, size, params);
                break;
            case 'pattern':
                this.drawPattern(ctx, size, vinyl.name, params);
                break;
            case 'shape':
                this.drawShape(ctx, size, params);
                break;
            case 'decal':
                this.drawDecal(ctx, size, params);
                break;
            case 'pack':
                this.drawStickerPack(ctx, size, params);
                break;
        }

        ctx.restore();
        layer.data = ctx.getImageData(0, 0, size, size);
    }

    drawStripes(ctx, size, params) {
        const count = params.count || 1;
        const width = params.width || 0.1;
        const gap = params.gap || 0.02;
        const offset = params.offset || 0;
        const angle = params.angle || 0;
        const color = new THREE.Color(params.color || 0xffffff);

        ctx.save();
        ctx.translate(size/2, size/2);
        ctx.rotate(angle);
        ctx.translate(-size/2, -size/2);

        const stripeWidth = width * size;
        const stripeGap = gap * size;
        const totalWidth = count * stripeWidth + (count - 1) * stripeGap;
        const startX = (size - totalWidth) / 2 + offset * size;

        ctx.fillStyle = `#${color.getHexString()}`;
        for (let i = 0; i < count; i++) {
            const x = startX + i * (stripeWidth + stripeGap);
            ctx.fillRect(x, 0, stripeWidth, size);
        }
        ctx.restore();
    }

    drawPattern(ctx, size, name, params) {
        switch (name) {
            case 'checkerboard':
                this.drawCheckerboard(ctx, size, params);
                break;
            case 'carbon':
                this.drawCarbonFiber(ctx, size, params);
                break;
            case 'diamond':
                this.drawDiamondPlate(ctx, size, params);
                break;
            case 'honeycomb':
                this.drawHoneycomb(ctx, size, params);
                break;
            case 'hexagon':
                this.drawHexagon(ctx, size, params);
                break;
            case 'tribal':
                this.drawTribal(ctx, size, params);
                break;
            case 'flames':
                this.drawFlames(ctx, size, params);
                break;
            case 'lightning':
                this.drawLightning(ctx, size, params);
                break;
            case 'rising_sun':
                this.drawRisingSun(ctx, size, params);
                break;
        }
    }

    drawCheckerboard(ctx, size, params) {
        const cellSize = (params.size || 0.05) * size;
        const colors = params.colors || [0xffffff, 0x000000];
        const cols = Math.ceil(size / cellSize) + 1;
        const rows = Math.ceil(size / cellSize) + 1;

        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const colorIndex = (x + y) % 2;
                ctx.fillStyle = `#${new THREE.Color(colors[colorIndex]).getHexString()}`;
                ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
            }
        }
    }

    drawCarbonFiber(ctx, size, params) {
        // Simplified carbon fiber weave pattern
        const weaveSize = (params.size || 0.01) * size;
        const isTwill = params.weave === 'twill';

        for (let y = 0; y < size; y += weaveSize) {
            for (let x = 0; x < size; x += weaveSize) {
                const offset = isTwill ? (y / weaveSize) % 2 : 0;
                if ((Math.floor(x / weaveSize) + Math.floor(y / weaveSize) + offset) % 2 === 0) {
                    ctx.fillStyle = '#1a1a1a';
                } else {
                    ctx.fillStyle = '#2a2a2a';
                }
                ctx.fillRect(x, y, weaveSize, weaveSize);
            }
        }
    }

    drawDiamondPlate(ctx, size, params) {
        const cellSize = (params.size || 0.03) * size;
        ctx.fillStyle = '#333333';
        ctx.fillRect(0, 0, size, size);

        ctx.strokeStyle = '#444444';
        ctx.lineWidth = 1;

        for (let y = -cellSize; y < size + cellSize; y += cellSize) {
            for (let x = -cellSize; x < size + cellSize; x += cellSize) {
                ctx.beginPath();
                ctx.moveTo(x + cellSize/2, y);
                ctx.lineTo(x + cellSize, y + cellSize/2);
                ctx.lineTo(x + cellSize/2, y + cellSize);
                ctx.lineTo(x, y + cellSize/2);
                ctx.closePath();
                ctx.stroke();
            }
        }
    }

    drawHoneycomb(ctx, size, params) {
        const hexSize = (params.size || 0.04) * size;
        const hexHeight = hexSize * Math.sqrt(3);
        const cols = Math.ceil(size / (hexSize * 1.5)) + 2;
        const rows = Math.ceil(size / (hexHeight * 0.75)) + 2;

        ctx.strokeStyle = '#555555';
        ctx.lineWidth = 2;

        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const x = col * hexSize * 1.5;
                const y = row * hexHeight * 0.75 + (col % 2) * hexHeight * 0.375;

                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const angle = (i * Math.PI / 3) - Math.PI / 6;
                    const px = x + hexSize * Math.cos(angle);
                    const py = y + hexSize * Math.sin(angle);
                    if (i === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.stroke();
            }
        }
    }

    drawHexagon(ctx, size, params) {
        // Single large hexagon
        const hexSize = (params.size || 0.3) * size;
        const cx = size / 2, cy = size / 2;

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (i * Math.PI / 3) - Math.PI / 6;
            const x = cx + hexSize * Math.cos(angle);
            const y = cy + hexSize * Math.sin(angle);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
    }

    drawTribal(ctx, size, params) {
        // Procedural tribal pattern
        const complexity = params.complexity || 3;
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';

        for (let i = 0; i < complexity * 5; i++) {
            ctx.beginPath();
            const startX = Math.random() * size;
            const startY = Math.random() * size;
            ctx.moveTo(startX, startY);

            let x = startX, y = startY;
            for (let j = 0; j < 10; j++) {
                x += (Math.random() - 0.5) * size * 0.2;
                y += (Math.random() - 0.5) * size * 0.2;
                x = Math.max(0, Math.min(size, x));
                y = Math.max(0, Math.min(size, y));
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
    }

    drawFlames(ctx, size, params) {
        const count = params.count || 5;
        const height = params.height || 0.4;

        for (let i = 0; i < count; i++) {
            const x = (i + 0.5) * (size / count) + (Math.random() - 0.5) * size * 0.1;
            const flameHeight = height * size * (0.7 + Math.random() * 0.3);
            const baseWidth = flameHeight * 0.3;

            const gradient = ctx.createLinearGradient(x, size, x, size - flameHeight);
            gradient.addColorStop(0, '#ff3300');
            gradient.addColorStop(0.5, '#ff9900');
            gradient.addColorStop(1, '#ffcc00');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.moveTo(x - baseWidth/2, size);
            // Flame shape
            for (let j = 0; j <= 10; j++) {
                const t = j / 10;
                const y = size - flameHeight * t;
                const w = baseWidth * (1 - t * 0.8) * (0.5 + Math.sin(t * Math.PI * 4) * 0.3);
                if (j % 2 === 0) {
                    ctx.lineTo(x + w/2, y);
                } else {
                    ctx.lineTo(x - w/2, y);
                }
            }
            ctx.closePath();
            ctx.fill();
        }
    }

    drawLightning(ctx, size, params) {
        const bolts = params.bolts || 3;
        const thickness = (params.thickness || 0.02) * size;

        ctx.strokeStyle = '#ffff00';
        ctx.lineWidth = thickness;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = '#ffff00';
        ctx.shadowBlur = 10;

        for (let i = 0; i < bolts; i++) {
            ctx.beginPath();
            let x = Math.random() * size * 0.5 + size * 0.25;
            let y = 0;
            ctx.moveTo(x, y);

            while (y < size) {
                y += size * 0.1;
                x += (Math.random() - 0.5) * size * 0.3;
                x = Math.max(size * 0.1, Math.min(size * 0.9, x));
                ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
        ctx.shadowBlur = 0;
    }

    drawRisingSun(ctx, size, params) {
        const rays = params.rays || 16;
        const centerX = (params.center?.[0] || 0.5) * size;
        const centerY = (params.center?.[1] || 0.3) * size;
        const maxRadius = size * 0.8;

        ctx.fillStyle = '#ff0000';
        ctx.beginPath();
        for (let i = 0; i < rays; i++) {
            const angle = (i / rays) * Math.PI * 2;
            const nextAngle = ((i + 1) / rays) * Math.PI * 2;
            const rayWidth = Math.PI / rays * 0.8;

            ctx.moveTo(centerX, centerY);
            ctx.lineTo(
                centerX + Math.cos(angle - rayWidth/2) * maxRadius,
                centerY + Math.sin(angle - rayWidth/2) * maxRadius
            );
            ctx.lineTo(
                centerX + Math.cos(angle + rayWidth/2) * maxRadius,
                centerY + Math.sin(angle + rayWidth/2) * maxRadius
            );
        }
        ctx.closePath();
        ctx.fill();
    }

    drawShape(ctx, size, params) {
        const color = new THREE.Color(params.color || 0xffffff);
        ctx.fillStyle = `#${color.getHexString()}`;
        ctx.strokeStyle = `#${color.getHexString()}`;
        ctx.lineWidth = 4;

        const cx = size / 2, cy = size / 2;
        const radius = (params.size || 0.3) * size / 2;

        switch (params.shape || 'circle') {
            case 'circle':
                if (params.fill) {
                    ctx.beginPath();
                    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                    ctx.fill();
                } else {
                    ctx.beginPath();
                    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
                    ctx.stroke();
                }
                break;
            case 'square':
                const s = radius * Math.sqrt(2);
                if (params.fill) {
                    ctx.fillRect(cx - s/2, cy - s/2, s, s);
                } else {
                    ctx.strokeRect(cx - s/2, cy - s/2, s, s);
                }
                break;
            case 'triangle':
                ctx.beginPath();
                ctx.moveTo(cx, cy - radius);
                ctx.lineTo(cx + radius * Math.sqrt(3)/2, cy + radius/2);
                ctx.lineTo(cx - radius * Math.sqrt(3)/2, cy + radius/2);
                ctx.closePath();
                if (params.fill) ctx.fill(); else ctx.stroke();
                break;
            case 'star':
                this.drawStar(ctx, cx, cy, params.points || 5, radius, radius * 0.4);
                if (params.fill) ctx.fill(); else ctx.stroke();
                break;
        }
    }

    drawStar(ctx, cx, cy, points, outerR, innerR) {
        ctx.beginPath();
        for (let i = 0; i < points * 2; i++) {
            const angle = (i * Math.PI / points) - Math.PI / 2;
            const r = i % 2 === 0 ? outerR : innerR;
            const x = cx + r * Math.cos(angle);
            const y = cy + r * Math.sin(angle);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
    }

    drawDecal(ctx, size, params) {
        // Placeholder for sponsor decal
        const aspect = params.aspect || 3;
        const w = size * 0.4;
        const h = w / aspect;
        const x = size/2 - w/2;
        const y = size/2 - h/2;

        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);

        ctx.fillStyle = '#000000';
        ctx.font = `bold ${h * 0.4}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(params.text || 'SPONSOR', size/2, size/2);
    }

    drawStickerPack(ctx, size, params) {
        const stickers = params.stickers || [];
        const stickerSize = size * 0.15;

        stickers.forEach((sticker, i) => {
            const x = (i % 4) * stickerSize * 1.3 + size * 0.05;
            const y = Math.floor(i / 4) * stickerSize * 1.3 + size * 0.05;

            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x, y, stickerSize, stickerSize);
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, stickerSize, stickerSize);

            ctx.fillStyle = '#000000';
            ctx.font = `bold ${stickerSize * 0.3}px Arial`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(sticker.toUpperCase(), x + stickerSize/2, y + stickerSize/2);
        });
    }

    // Composite Rebuilding
    rebuildComposite() {
        const ctx = this.layerContext;
        const size = this.options.canvasSize;

        // Clear
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, size, size);

        // Draw base paint
        if (this.basePaint) {
            ctx.fillStyle = `#${new THREE.Color(this.basePaint.baseColor).getHexString()}`;
            ctx.fillRect(0, 0, size, size);
        }

        // Draw layers in order
        this.layers.forEach(layer => {
            if (!layer.visible || layer.opacity <= 0) return;

            ctx.globalAlpha = layer.opacity;
            ctx.globalCompositeOperation = this.getCanvasBlendMode(layer.blendMode);

            if (layer.type === 'paint' && layer.data) {
                ctx.putImageData(layer.data, 0, 0);
            } else if (layer.type === 'vinyl' && layer.data) {
                ctx.putImageData(layer.data, 0, 0);
            } else if (layer.type === 'adjustment') {
                this.applyAdjustment(ctx, layer.adjustments);
            }
        });

        // Draw decals on top
        this.decals.forEach(decal => {
            if (decal.opacity <= 0) return;
            ctx.globalAlpha = decal.opacity;
            ctx.globalCompositeOperation = this.getCanvasBlendMode(decal.blendMode);
            this.drawDecalOnCanvas(ctx, decal);
        });

        ctx.restore();

        // Update final texture
        this.finalTexture.needsUpdate = true;

        // Apply to car
        this.applyToCar();

        if (this.onChange) this.onChange(this.getLiveryData());
    }

    applyAdjustment(ctx, adjustments) {
        // Apply brightness/contrast/saturation via filter
        const { brightness = 0, contrast = 0, saturation = 0, hue = 0 } = adjustments;

        // Use canvas filter (limited support) or pixel manipulation
        const imageData = ctx.getImageData(0, 0, this.options.canvasSize, this.options.canvasSize);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
            let r = data[i], g = data[i+1], b = data[i+2];

            // Brightness
            r += brightness * 255;
            g += brightness * 255;
            b += brightness * 255;

            // Contrast
            const factor = (259 * (contrast * 255 + 255)) / (255 * (259 - contrast * 255));
            r = factor * (r - 128) + 128;
            g = factor * (g - 128) + 128;
            b = factor * (b - 128) + 128;

            // Saturation
            const gray = 0.299 * r + 0.587 * g + 0.114 * b;
            r = gray + saturation * (r - gray);
            g = gray + saturation * (g - gray);
            b = gray + saturation * (b - gray);

            // Hue shift (simplified)
            if (hue !== 0) {
                const hsl = this.rgbToHsl(r/255, g/255, b/255);
                hsl[0] = (hsl[0] + hue) % 1;
                const rgb = this.hslToRgb(hsl[0], hsl[1], hsl[2]);
                r = rgb[0] * 255; g = rgb[1] * 255; b = rgb[2] * 255;
            }

            data[i] = Math.max(0, Math.min(255, r));
            data[i+1] = Math.max(0, Math.min(255, g));
            data[i+2] = Math.max(0, Math.min(255, b));
        }

        ctx.putImageData(imageData, 0, 0);
    }

    rgbToHsl(r, g, b) {
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        let h, s, l = (max + min) / 2;
        if (max === min) { h = s = 0; }
        else {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            switch (max) {
                case r: h = (g - b) / d + (g < b ? 6 : 0); break;
                case g: h = (b - r) / d + 2; break;
                case b: h = (r - g) / d + 4; break;
            }
            h /= 6;
        }
        return [h, s, l];
    }

    hslToRgb(h, s, l) {
        const hue2rgb = (p, q, t) => {
            if (t < 0) t += 1; if (t > 1) t -= 1;
            if (t < 1/6) return p + (q - p) * 6 * t;
            if (t < 1/2) return q;
            if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
            return p;
        };
        let r, g, b;
        if (s === 0) { r = g = b = l; }
        else {
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hue2rgb(p, q, h + 1/3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1/3);
        }
        return [r, g, b];
    }

    getCanvasBlendMode(mode) {
        const modes = {
            'normal': 'source-over',
            'multiply': 'multiply',
            'screen': 'screen',
            'overlay': 'overlay',
            'soft-light': 'soft-light',
            'hard-light': 'hard-light',
            'color-dodge': 'color-dodge',
            'color-burn': 'color-burn',
            'difference': 'difference',
            'exclusion': 'exclusion',
            'destination-out': 'destination-out'
        };
        return modes[mode] || 'source-over';
    }

    drawDecalOnCanvas(ctx, decal) {
        if (!decal.texture) return;

        const size = this.options.canvasSize;
        const pos = decal.position;
        const scale = decal.scale;

        ctx.save();
        ctx.translate(pos.x * size, pos.y * size);
        ctx.rotate(decal.rotation);
        ctx.scale(scale.x, scale.y);

        if (decal.texture instanceof THREE.Texture) {
            // Draw from THREE texture (need to read pixels)
            // For simplicity, assume we have image data
        } else if (decal.texture instanceof HTMLImageElement || decal.texture instanceof HTMLCanvasElement) {
            ctx.drawImage(decal.texture, -size/2, -size/2, size, size);
        }

        ctx.restore();
    }

    // Apply to car mesh
    applyToCar() {
        if (!this.currentCarMesh) return;

        const carMesh = this.currentCarMesh;
        const paintMaterial = this.getOrCreatePaintMaterial();

        // Update material with final texture
        paintMaterial.map = this.finalTexture;
        paintMaterial.needsUpdate = true;

        // Apply to all paintable parts
        carMesh.traverse(child => {
            if (child.isMesh && child.userData.paintable !== false) {
                child.material = paintMaterial;
            }
        });
    }

    getOrCreatePaintMaterial() {
        const cacheKey = this.currentCarId;
        if (this.materialCache.has(cacheKey)) {
            return this.materialCache.get(cacheKey);
        }

        const paint = this.basePaint || this.options.defaultPaint;
        const material = new THREE.MeshPhysicalMaterial({
            color: paint.baseColor,
            metalness: paint.metalness,
            roughness: paint.roughness,
            clearcoat: paint.clearcoat,
            clearcoatRoughness: paint.clearcoatRoughness,
            map: this.finalTexture,
            normalMap: null, // Could add normal map for texture effects
            envMapIntensity: 1.5
        });

        this.materialCache.set(cacheKey, material);
        return material;
    }

    // Base paint settings
    setBasePaint(paint) {
        this.basePaint = { ...this.options.defaultPaint, ...paint };
        const material = this.getOrCreatePaintMaterial();
        material.color.setHex(paint.baseColor);
        material.metalness = paint.metalness;
        material.roughness = paint.roughness;
        material.clearcoat = paint.clearcoat;
        material.clearcoatRoughness = paint.clearcoatRoughness;
        material.needsUpdate = true;
        this.rebuildComposite();
    }

    // Preview rendering
    renderPreview() {
        if (!this.previewMesh || !this.previewRenderer) return null;

        // Rotate preview
        this.previewMesh.rotation.y += 0.005;

        this.previewRenderer.render(this.previewScene, this.previewCamera);
        return this.previewRenderer.domElement;
    }

    // History/Undo/Redo
    saveToHistory(action, data) {
        // Trim future history
        this.history = this.history.slice(0, this.historyIndex + 1);

        this.history.push({ action, data, timestamp: Date.now() });
        if (this.history.length > this.maxHistory) {
            this.history.shift();
        } else {
            this.historyIndex++;
        }
    }

    undo() {
        if (this.historyIndex < 0) return false;

        const entry = this.history[this.historyIndex];
        this.revertAction(entry);
        this.historyIndex--;
        return true;
    }

    redo() {
        if (this.historyIndex >= this.history.length - 1) return false;

        this.historyIndex++;
        const entry = this.history[this.historyIndex];
        this.replayAction(entry);
        return true;
    }

    revertAction(entry) {
        switch (entry.action) {
            case 'addLayer':
                this.layers = this.layers.filter(l => l.id !== entry.data.layerId);
                break;
            case 'removeLayer':
                this.layers.splice(entry.data.index, 0, entry.data.layer);
                break;
            case 'duplicateLayer':
                this.layers = this.layers.filter(l => l.id !== entry.data.layerId);
                break;
            case 'moveLayer':
                this.moveLayer(entry.data.layerId, entry.data.oldIndex);
                return; // moveLayer saves its own history
            case 'setProperty':
                this.setLayerProperty(entry.data.layerId, entry.data.property, entry.data.oldValue);
                return;
            case 'addDecal':
                this.decals = this.decals.filter(d => d.id !== entry.data.decalId);
                break;
            case 'removeDecal':
                this.decals.push(entry.data.decal);
                break;
        }
        this.rebuildComposite();
    }

    replayAction(entry) {
        switch (entry.action) {
            case 'addLayer':
                // Layer already exists, just rebuild
                break;
            case 'removeLayer':
                this.layers = this.layers.filter(l => l.id !== entry.data.layer.id);
                break;
            case 'duplicateLayer':
                // Already duplicated
                break;
            case 'moveLayer':
                this.moveLayer(entry.data.layerId, entry.data.newIndex);
                return;
            case 'setProperty':
                this.setLayerProperty(entry.data.layerId, entry.data.property, entry.data.newValue);
                return;
            case 'addDecal':
                // Already added
                break;
            case 'removeDecal':
                this.decals = this.decals.filter(d => d.id !== entry.data.decal.id);
                break;
        }
        this.rebuildComposite();
    }

    // Save/Load
    getLiveryData() {
        return {
            carId: this.currentCarId,
            basePaint: this.basePaint,
            layers: this.layers.map(l => ({
                id: l.id, name: l.name, type: l.type,
                visible: l.visible, opacity: l.opacity, blendMode: l.blendMode,
                transform: l.transform,
                brushStrokes: l.brushStrokes,
                vinylId: l.vinylId,
                vinylParams: l.vinylParams,
                adjustments: l.adjustments
            })),
            decals: this.decals.map(d => ({
                id: d.id, position: d.position, rotation: d.rotation,
                scale: d.scale, projection: d.projection,
                opacity: d.opacity, blendMode: d.blendMode
            })),
            version: 1,
            timestamp: Date.now()
        };
    }

    saveLivery(name = null) {
        const data = this.getLiveryData();
        data.name = name || `Livery ${Date.now()}`;
        const key = this.options.saveKey + this.currentCarId;
        const saved = JSON.parse(localStorage.getItem(key) || '[]');
        saved.push(data);
        localStorage.setItem(key, JSON.stringify(saved));

        if (this.onSave) this.onSave(data);
        return data;
    }

    loadLivery(carId, index = -1) {
        const key = this.options.saveKey + carId;
        const saved = JSON.parse(localStorage.getItem(key) || '[]');
        if (saved.length === 0) return false;

        const data = index === -1 ? saved[saved.length - 1] : saved[index];
        this.applyLiveryData(data);
        return true;
    }

    applyLiveryData(data) {
        this.basePaint = data.basePaint;
        this.layers = data.layers || [];
        this.decals = data.decals || [];
        this.layerCounter = Math.max(...this.layers.map(l => parseInt(l.id.split('_')[1]) || 0), 0);
        this.decalCounter = Math.max(...this.decals.map(d => parseInt(d.id.split('_')[1]) || 0), 0);
        this.history = [];
        this.historyIndex = -1;
        this.rebuildComposite();
    }

    // Export/Import
    exportLivery() {
        return JSON.stringify(this.getLiveryData(), null, 2);
    }

    importLivery(json) {
        const data = JSON.parse(json);
        this.applyLiveryData(data);
    }

    downloadLivery(filename = null) {
        const data = this.exportLivery();
        const name = filename || `${this.currentCarId}_livery.json`;
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
    }

    // Cleanup
    dispose() {
        if (this.baseTexture) this.baseTexture.dispose();
        if (this.finalTexture) this.finalTexture.dispose();
        this.materialCache.forEach(m => m.dispose());
        this.materialCache.clear();
        if (this.previewRenderer) this.previewRenderer.dispose();
        this.layers = [];
        this.decals = [];
    }
}