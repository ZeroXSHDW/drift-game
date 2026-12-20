// Garage Customization System - Visual car customization (paint, liveries, wheels, body kits)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class GarageCustomization {
    constructor(carManager, scene) {
        this.carManager = carManager;
        this.scene = scene;
        this.currentCarId = null;
        this.customization = {
            paint: {
                type: 'metallic', // metallic, matte, pearlescent, chrome, carbon
                primaryColor: 0xff6b35,
                secondaryColor: 0x1a1a2e,
                pearlescentColor: 0xffcc00,
                metalness: 0.8,
                roughness: 0.2,
                clearcoat: 1.0,
                clearcoatRoughness: 0.1,
            },
            livery: {
                id: 'none',
                layers: [],
                opacity: 1.0,
            },
            wheels: {
                front: {
                    model: 'drift_5spoke',
                    width: 9.5,
                    diameter: 18,
                    offset: 15,
                    color: 0x1a1a1a,
                    finish: 'matte', // matte, gloss, chrome, anodized
                    tireProfile: 35,
                    tireBrand: 'drift',
                    tireCompound: 'drift',
                },
                rear: {
                    model: 'drift_5spoke',
                    width: 10.5,
                    diameter: 18,
                    offset: -10,
                    color: 0x1a1a1a,
                    finish: 'matte',
                    tireProfile: 35,
                    tireBrand: 'drift',
                    tireCompound: 'drift',
                },
            },
            bodyKit: {
                frontBumper: 'stock',
                rearBumper: 'stock',
                sideSkirt: 'stock',
                hood: 'stock',
                roof: 'stock',
                trunk: 'stock',
                spoiler: 'none',
                diffuser: 'none',
                fenderFlares: 'none',
                canards: 'none',
                splitter: 'none',
                mirrors: 'stock',
                lights: 'stock',
            },
            interior: {
                steeringWheel: 'stock',
                seats: 'stock',
                rollCage: 'none',
                harness: 'none',
                shiftKnob: 'stock',
                pedals: 'stock',
                gauges: 'stock',
            },
            lighting: {
                headlights: 'stock',
                taillights: 'stock',
                fogLights: 'stock',
                underglow: {
                    enabled: false,
                    color: 0xff6b35,
                    intensity: 0.5,
                    mode: 'solid', // solid, pulse, rainbow, music
                },
                drl: 'stock',
                turnSignals: 'stock',
            },
            exhaust: {
                type: 'stock',
                tipStyle: 'stock',
                tipFinish: 'chrome',
                soundProfile: 'stock',
                backfireIntensity: 0.5,
            },
            suspension: {
                rideHeight: 0, // -50 to +50mm from stock
                camber: { front: -2.5, rear: -1.5 },
                toe: { front: 0.1, rear: -0.2 },
                stiffness: { front: 1.0, rear: 1.0 },
            },
        };

        // Available options
        this.paintTypes = [
            { id: 'metallic', name: 'Metallic', icon: '◆' },
            { id: 'matte', name: 'Matte', icon: '■' },
            { id: 'pearlescent', name: 'Pearlescent', icon: '◆' },
            { id: 'chrome', name: 'Chrome', icon: '◆' },
            { id: 'carbon', name: 'Carbon Fiber', icon: '■' },
            { id: 'flip', name: 'Color Flip', icon: '◆' },
            { id: 'anodized', name: 'Anodized', icon: '◆' },
            { id: 'candy', name: 'Candy', icon: '◆' },
        ];

        this.colorPresets = [
            // Reds/Oranges
            0xff6b35, 0xff3366, 0xff0000, 0xcc0000, 0xff4400, 0xff8800,
            // Yellows/Gold
            0xffcc00, 0xffaa00, 0xffff00, 0xccaa00, 0xffdd44,
            // Greens
            0x00ff44, 0x00cc33, 0x44ff00, 0x008822, 0x88ff44,
            // Blues
            0x0088ff, 0x0044ff, 0x00aaff, 0x4488ff, 0x0066cc,
            // Purples/Pinks
            0xcc00ff, 0xaa00ff, 0xff00cc, 0xff44aa, 0x8800ff,
            // Whites/Grays/Blacks
            0xffffff, 0xeeeeee, 0xcccccc, 0xaaaaaa, 0x888888, 0x666666, 0x333333, 0x111111,
            0x000000,
            // Special
            0xff0088, 0x00ffff, 0xff8800, 0x88ff00, 0xff0044,
        ];

        this.wheelModels = [
            { id: 'drift_5spoke', name: 'Drift 5-Spoke', type: 'forged', price: 2500 },
            { id: 'drift_mesh', name: 'Drift Mesh', type: 'forged', price: 2800 },
            { id: 'drift_dish', name: 'Deep Dish', type: 'cast', price: 1800 },
            { id: 'drift_te37', name: 'TE37 Style', type: 'forged', price: 3200 },
            { id: 'drift_rpf1', name: 'RPF1 Style', type: 'forged', price: 3000 },
            { id: 'drift_ce28', name: 'CE28 Style', type: 'forged', price: 3500 },
            { id: 'drift_gtr', name: 'GTR Style', type: 'cast', price: 2200 },
            { id: 'drift_rims', name: 'Classic Rim', type: 'wire', price: 1500 },
            { id: 'drift_borbet', name: 'Borbet Style', type: 'cast', price: 2000 },
            { id: 'drift_work', name: 'Work Equip', type: 'forged', price: 4000 },
        ];

        this.wheelFinishes = [
            { id: 'matte', name: 'Matte Black' },
            { id: 'gloss', name: 'Gloss Black' },
            { id: 'chrome', name: 'Chrome' },
            { id: 'gunmetal', name: 'Gunmetal' },
            { id: 'bronze', name: 'Bronze' },
            { id: 'gold', name: 'Gold' },
            { id: 'silver', name: 'Silver' },
            { id: 'white', name: 'White' },
            { id: 'red', name: 'Red' },
            { id: 'blue', name: 'Blue' },
            { id: 'anodized_green', name: 'Anodized Green' },
            { id: 'anodized_purple', name: 'Anodized Purple' },
        ];

        this.bodyParts = {
            frontBumper: [
                { id: 'stock', name: 'Stock', price: 0 },
                {
                    id: 'drift_v1',
                    name: 'Drift V1',
                    price: 1500,
                    description: 'Aggressive front splitter',
                },
                { id: 'drift_v2', name: 'Drift V2', price: 1800, description: 'Wide mouth intake' },
                {
                    id: 'drift_v3',
                    name: 'Drift V3',
                    price: 2200,
                    description: 'Carbon fiber canards',
                },
                {
                    id: 'rocket_bunny',
                    name: 'Rocket Bunny',
                    price: 3500,
                    description: 'Widebody kit front',
                },
                {
                    id: 'liberty_walk',
                    name: 'Liberty Walk',
                    price: 4000,
                    description: 'Extreme widebody',
                },
                { id: 'pandem', name: 'Pandem', price: 3800, description: 'Aero front' },
            ],
            rearBumper: [
                { id: 'stock', name: 'Stock', price: 0 },
                {
                    id: 'drift_v1',
                    name: 'Drift V1',
                    price: 1200,
                    description: 'Integrated diffuser',
                },
                {
                    id: 'drift_v2',
                    name: 'Drift V2',
                    price: 1500,
                    description: 'Quad exhaust cutout',
                },
                { id: 'rocket_bunny', name: 'Rocket Bunny', price: 3000 },
                { id: 'liberty_walk', name: 'Liberty Walk', price: 3500 },
            ],
            sideSkirt: [
                { id: 'stock', name: 'Stock', price: 0 },
                { id: 'drift', name: 'Drift Skirt', price: 800 },
                { id: 'rocket_bunny', name: 'Rocket Bunny', price: 2000 },
                { id: 'liberty_walk', name: 'Liberty Walk', price: 2500 },
                { id: 'straight', name: 'Straight Cut', price: 1000 },
            ],
            hood: [
                { id: 'stock', name: 'Stock', price: 0 },
                { id: 'vented', name: 'Vented Carbon', price: 2500 },
                { id: 'pins', name: 'Hood Pins + Carbon', price: 1800 },
                { id: 'power_bulge', name: 'Power Bulge', price: 1200 },
                { id: 'cowl', name: 'Cowl Induction', price: 2000 },
            ],
            spoiler: [
                { id: 'none', name: 'None', price: 0 },
                { id: 'lip', name: 'Lip Spoiler', price: 800 },
                { id: 'ducktail', name: 'Ducktail', price: 1200 },
                { id: 'gt_wing', name: 'GT Wing', price: 2500 },
                { id: 'swan_neck', name: 'Swan Neck GT Wing', price: 3200 },
                { id: 'trunk_wing', name: 'Trunk Mount Wing', price: 1800 },
            ],
            diffuser: [
                { id: 'none', name: 'None', price: 0 },
                { id: 'street', name: 'Street Diffuser', price: 1000 },
                { id: 'race', name: 'Race Diffuser', price: 2200 },
                { id: 'full', name: 'Full Underbody', price: 4500 },
            ],
            fenderFlares: [
                { id: 'none', name: 'None', price: 0 },
                { id: 'bolt_on', name: 'Bolt-On Flares', price: 1500 },
                { id: 'widebody', name: 'Widebody Flares', price: 3500 },
                { id: 'rocket_bunny', name: 'Rocket Bunny', price: 5000 },
                { id: 'liberty_walk', name: 'Liberty Walk', price: 6000 },
            ],
            mirrors: [
                { id: 'stock', name: 'Stock', price: 0 },
                { id: 'carbon', name: 'Carbon Fiber', price: 800 },
                { id: 'racing', name: 'Racing Mirrors', price: 600 },
                { id: 'folding', name: 'Power Folding', price: 400 },
            ],
            lights: [
                { id: 'stock', name: 'Stock', price: 0 },
                { id: 'led_strip', name: 'LED Strip', price: 500 },
                { id: 'angel_eyes', name: 'Angel Eyes', price: 800 },
                { id: 'projector', name: 'Projector Retrofit', price: 1200 },
                { id: 'retro', name: 'Retro Pop-up', price: 1500 },
            ],
        };

        this.exhaustTypes = [
            { id: 'stock', name: 'Stock', price: 0, sound: 'stock' },
            { id: 'catback', name: 'Cat-Back Exhaust', price: 1200, sound: 'sport' },
            { id: 'straight_pipe', name: 'Straight Pipe', price: 800, sound: 'loud' },
            { id: 'titanium', name: 'Titanium Exhaust', price: 3500, sound: 'race' },
            { id: 'inconel', name: 'Inconel Exhaust', price: 5000, sound: 'f1' },
            { id: 'custom', name: 'Custom Fabricated', price: 2500, sound: 'custom' },
        ];

        this.exhaustTips = [
            { id: 'stock', name: 'Stock', finish: 'chrome' },
            { id: 'single_round', name: 'Single Round', finish: 'chrome' },
            { id: 'dual_round', name: 'Dual Round', finish: 'chrome' },
            { id: 'quad_round', name: 'Quad Round', finish: 'chrome' },
            { id: 'single_slash', name: 'Single Slash Cut', finish: 'titanium' },
            { id: 'dual_slash', name: 'Dual Slash Cut', finish: 'titanium' },
            { id: 'burnt_titanium', name: 'Burnt Titanium', finish: 'burnt' },
            { id: 'carbon', name: 'Carbon Fiber Tip', finish: 'carbon' },
            { id: 'square', name: 'Square Tip', finish: 'chrome' },
            { id: 'oval', name: 'Oval Tip', finish: 'chrome' },
        ];
    }

    setCar(carId) {
        this.currentCarId = carId;
        this.loadCustomization(carId);
    }

    loadCustomization(carId) {
        const saved = localStorage.getItem(`garage_custom_${carId}`);
        if (saved) {
            try {
                this.customization = { ...this.customization, ...JSON.parse(saved) };
                this.applyCustomization();
            } catch (e) {
                console.warn('Failed to load customization:', e);
            }
        }
    }

    saveCustomization() {
        if (!this.currentCarId) {
            return;
        }
        localStorage.setItem(
            `garage_custom_${this.currentCarId}`,
            JSON.stringify(this.customization)
        );
    }

    // Paint methods
    setPaintType(type) {
        if (this.paintTypes.find(p => p.id === type)) {
            this.customization.paint.type = type;
            this.updatePaintMaterial();
            this.saveCustomization();
        }
    }

    setPrimaryColor(color) {
        this.customization.paint.primaryColor = color;
        this.updatePaintMaterial();
        this.saveCustomization();
    }

    setSecondaryColor(color) {
        this.customization.paint.secondaryColor = color;
        this.updatePaintMaterial();
        this.saveCustomization();
    }

    setPearlescentColor(color) {
        this.customization.paint.pearlescentColor = color;
        this.updatePaintMaterial();
        this.saveCustomization();
    }

    setMetalness(value) {
        this.customization.paint.metalness = THREE.MathUtils.clamp(value, 0, 1);
        this.updatePaintMaterial();
        this.saveCustomization();
    }

    setRoughness(value) {
        this.customization.paint.roughness = THREE.MathUtils.clamp(value, 0, 1);
        this.updatePaintMaterial();
        this.saveCustomization();
    }

    setClearcoat(value) {
        this.customization.paint.clearcoat = THREE.MathUtils.clamp(value, 0, 1);
        this.updatePaintMaterial();
        this.saveCustomization();
    }

    updatePaintMaterial() {
        const car = this.carManager.getCarMesh(this.currentCarId);
        if (!car) {
            return;
        }

        const paint = this.customization.paint;

        car.traverse(child => {
            if (child.isMesh && child.material && child.name === 'body') {
                // Create new material based on paint type
                let material;
                const baseColor = new THREE.Color(paint.primaryColor);

                switch (paint.type) {
                    case 'metallic':
                        material = new THREE.MeshPhysicalMaterial({
                            color: baseColor,
                            metalness: paint.metalness,
                            roughness: paint.roughness,
                            clearcoat: paint.clearcoat,
                            clearcoatRoughness: paint.clearcoatRoughness,
                        });
                        break;
                    case 'matte':
                        material = new THREE.MeshStandardMaterial({
                            color: baseColor,
                            metalness: 0,
                            roughness: 0.9,
                        });
                        break;
                    case 'pearlescent':
                        material = new THREE.MeshPhysicalMaterial({
                            color: baseColor,
                            metalness: paint.metalness,
                            roughness: paint.roughness,
                            clearcoat: paint.clearcoat,
                            clearcoatRoughness: paint.clearcoatRoughness,
                            iridescence: 0.5,
                            iridescenceIOR: 1.3,
                            reflectivity: 1.0,
                        });
                        break;
                    case 'chrome':
                        material = new THREE.MeshPhysicalMaterial({
                            color: baseColor,
                            metalness: 1.0,
                            roughness: 0.05,
                            clearcoat: 1.0,
                            clearcoatRoughness: 0.01,
                        });
                        break;
                    case 'carbon':
                        material = new THREE.MeshPhysicalMaterial({
                            color: 0x111111,
                            metalness: 0.3,
                            roughness: 0.6,
                            clearcoat: 1.0,
                            clearcoatRoughness: 0.1,
                        });
                        // Add carbon fiber texture pattern via userData
                        material.userData.isCarbon = true;
                        break;
                    case 'flip':
                        material = new THREE.MeshPhysicalMaterial({
                            color: baseColor,
                            metalness: paint.metalness,
                            roughness: paint.roughness,
                            clearcoat: paint.clearcoat,
                            iridescence: 1.0,
                            iridescenceIOR: 1.5,
                            reflectivity: 1.0,
                        });
                        break;
                    case 'anodized':
                        material = new THREE.MeshPhysicalMaterial({
                            color: baseColor,
                            metalness: 0.8,
                            roughness: 0.3,
                            clearcoat: 1.0,
                            clearcoatRoughness: 0.05,
                            iridescence: 0.3,
                            iridescenceIOR: 1.4,
                        });
                        break;
                    case 'candy':
                        material = new THREE.MeshPhysicalMaterial({
                            color: baseColor,
                            metalness: 0.1,
                            roughness: 0.2,
                            clearcoat: 1.0,
                            clearcoatRoughness: 0.01,
                            transmission: 0.1,
                            thickness: 0.5,
                        });
                        break;
                    default:
                        material = new THREE.MeshStandardMaterial({
                            color: baseColor,
                            metalness: paint.metalness,
                            roughness: paint.roughness,
                        });
                }

                // Preserve original material properties
                if (child.material.map) {
                    material.map = child.material.map;
                }
                if (child.material.normalMap) {
                    material.normalMap = child.material.normalMap;
                }
                if (child.material.roughnessMap) {
                    material.roughnessMap = child.material.roughnessMap;
                }
                if (child.material.metalnessMap) {
                    material.metalnessMap = child.material.metalnessMap;
                }
                if (child.material.envMap) {
                    material.envMap = child.material.envMap;
                    material.envMapIntensity = child.material.envMapIntensity;
                }

                material.needsUpdate = true;
                child.material.dispose();
                child.material = material;
            }
        });
    }

    // Wheel methods
    setWheelModel(position, modelId) {
        const wheel = this.wheelModels.find(w => w.id === modelId);
        if (wheel) {
            this.customization.wheels[position].model = modelId;
            this.updateWheels();
            this.saveCustomization();
        }
    }

    setWheelFinish(position, finishId) {
        const finish = this.wheelFinishes.find(f => f.id === finishId);
        if (finish) {
            this.customization.wheels[position].finish = finishId;
            this.updateWheels();
            this.saveCustomization();
        }
    }

    setWheelColor(position, color) {
        this.customization.wheels[position].color = color;
        this.updateWheels();
        this.saveCustomization();
    }

    setWheelSpecs(position, specs) {
        this.customization.wheels[position] = { ...this.customization.wheels[position], ...specs };
        this.updateWheels();
        this.saveCustomization();
    }

    updateWheels() {
        // Wheel visual update would require wheel meshes to be accessible
        // This is a placeholder for the actual implementation
        const car = this.carManager.getCarMesh(this.currentCarId);
        if (!car) {
            return;
        }

        car.traverse(child => {
            if (child.isMesh && child.userData.isWheel) {
                const isFront = child.userData.wheelPosition?.startsWith('f');
                const pos = isFront ? 'front' : 'rear';
                const wheelConfig = this.customization.wheels[pos];

                // Update wheel material
                const finishColor = new THREE.Color(wheelConfig.color);
                let material;

                switch (wheelConfig.finish) {
                    case 'chrome':
                        material = new THREE.MeshStandardMaterial({
                            color: finishColor,
                            metalness: 1.0,
                            roughness: 0.1,
                        });
                        break;
                    case 'gloss':
                        material = new THREE.MeshStandardMaterial({
                            color: finishColor,
                            metalness: 0.8,
                            roughness: 0.1,
                        });
                        break;
                    case 'gunmetal':
                        material = new THREE.MeshStandardMaterial({
                            color: finishColor,
                            metalness: 0.9,
                            roughness: 0.2,
                        });
                        break;
                    case 'bronze':
                        material = new THREE.MeshStandardMaterial({
                            color: 0xcd7f32,
                            metalness: 0.9,
                            roughness: 0.15,
                        });
                        break;
                    case 'gold':
                        material = new THREE.MeshStandardMaterial({
                            color: 0xffd700,
                            metalness: 0.95,
                            roughness: 0.1,
                        });
                        break;
                    case 'anodized_green':
                        material = new THREE.MeshPhysicalMaterial({
                            color: 0x00ff44,
                            metalness: 0.7,
                            roughness: 0.2,
                            clearcoat: 1.0,
                            iridescence: 0.4,
                        });
                        break;
                    case 'anodized_purple':
                        material = new THREE.MeshPhysicalMaterial({
                            color: 0xaa00ff,
                            metalness: 0.7,
                            roughness: 0.2,
                            clearcoat: 1.0,
                            iridescence: 0.4,
                        });
                        break;
                    default: // matte
                        material = new THREE.MeshStandardMaterial({
                            color: finishColor,
                            metalness: 0.1,
                            roughness: 0.8,
                        });
                }

                if (child.material.map) {
                    material.map = child.material.map;
                }
                child.material.dispose();
                child.material = material;
            }
        });
    }

    // Body kit methods
    setBodyPart(category, partId) {
        if (this.bodyParts[category] && this.bodyParts[category].find(p => p.id === partId)) {
            this.customization.bodyKit[category] = partId;
            this.updateBodyKit();
            this.saveCustomization();
        }
    }

    updateBodyKit() {
        // Body kit visual update would require swapping mesh parts
        // This is a placeholder - actual implementation would swap GLTF nodes
        console.warn('Body kit updated:', this.customization.bodyKit);
    }

    // Exhaust methods
    setExhaust(typeId) {
        const exhaust = this.exhaustTypes.find(e => e.id === typeId);
        if (exhaust) {
            this.customization.exhaust.type = typeId;
            this.customization.exhaust.soundProfile = exhaust.sound;
            this.saveCustomization();
        }
    }

    setExhaustTip(tipId) {
        const tip = this.exhaustTips.find(t => t.id === tipId);
        if (tip) {
            this.customization.exhaust.tipStyle = tipId;
            this.customization.exhaust.tipFinish = tip.finish;
            this.saveCustomization();
        }
    }

    // Lighting methods
    setUnderglow(enabled, color, intensity, mode) {
        this.customization.lighting.underglow.enabled = enabled;
        if (color) {
            this.customization.lighting.underglow.color = color;
        }
        if (intensity !== undefined) {
            this.customization.lighting.underglow.intensity = THREE.MathUtils.clamp(
                intensity,
                0,
                1
            );
        }
        if (mode) {
            this.customization.lighting.underglow.mode = mode;
        }
        this.updateUnderglow();
        this.saveCustomization();
    }

    updateUnderglow() {
        const car = this.carManager.getCarMesh(this.currentCarId);
        if (!car) {
            return;
        }

        const ug = this.customization.lighting.underglow;

        // Remove existing underglow
        car.traverse(child => {
            if (child.userData.isUnderglow) {
                car.remove(child);
                if (child.geometry) {
                    child.geometry.dispose();
                }
                if (child.material) {
                    child.material.dispose();
                }
            }
        });

        if (!ug.enabled) {
            return;
        }

        // Create underglow mesh
        const glowGeo = new THREE.PlaneGeometry(3, 1.5);
        const glowMat = new THREE.MeshBasicMaterial({
            color: ug.color,
            transparent: true,
            opacity: ug.intensity * 0.5,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });

        const glow = new THREE.Mesh(glowGeo, glowMat);
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.1;
        glow.userData.isUnderglow = true;
        car.add(glow);
    }

    // Suspension visual (ride height)
    setRideHeight(height) {
        this.customization.suspension.rideHeight = THREE.MathUtils.clamp(height, -50, 50);
        this.updateRideHeight();
        this.saveCustomization();
    }

    updateRideHeight() {
        const car = this.carManager.getCarMesh(this.currentCarId);
        if (!car) {
            return;
        }

        const heightOffset = this.customization.suspension.rideHeight / 1000; // Convert mm to meters
        car.position.y = heightOffset;
    }

    // Apply all customizations to current car
    applyCustomization() {
        this.updatePaintMaterial();
        this.updateWheels();
        this.updateBodyKit();
        this.updateUnderglow();
        this.updateRideHeight();
    }

    // Get current customization state
    getCustomization() {
        return { ...this.customization };
    }

    // Reset to defaults
    reset() {
        this.customization = {
            paint: {
                type: 'metallic',
                primaryColor: 0xff6b35,
                secondaryColor: 0x1a1a2e,
                pearlescentColor: 0xffcc00,
                metalness: 0.8,
                roughness: 0.2,
                clearcoat: 1.0,
                clearcoatRoughness: 0.1,
            },
            livery: { id: 'none', layers: [], opacity: 1.0 },
            wheels: {
                front: {
                    model: 'drift_5spoke',
                    width: 9.5,
                    diameter: 18,
                    offset: 15,
                    color: 0x1a1a1a,
                    finish: 'matte',
                    tireProfile: 35,
                    tireBrand: 'drift',
                    tireCompound: 'drift',
                },
                rear: {
                    model: 'drift_5spoke',
                    width: 10.5,
                    diameter: 18,
                    offset: -10,
                    color: 0x1a1a1a,
                    finish: 'matte',
                    tireProfile: 35,
                    tireBrand: 'drift',
                    tireCompound: 'drift',
                },
            },
            bodyKit: {
                frontBumper: 'stock',
                rearBumper: 'stock',
                sideSkirt: 'stock',
                hood: 'stock',
                roof: 'stock',
                trunk: 'stock',
                spoiler: 'none',
                diffuser: 'none',
                fenderFlares: 'none',
                canards: 'none',
                splitter: 'none',
                mirrors: 'stock',
                lights: 'stock',
            },
            interior: {
                steeringWheel: 'stock',
                seats: 'stock',
                rollCage: 'none',
                harness: 'none',
                shiftKnob: 'stock',
                pedals: 'stock',
                gauges: 'stock',
            },
            lighting: {
                headlights: 'stock',
                taillights: 'stock',
                fogLights: 'stock',
                underglow: { enabled: false, color: 0xff6b35, intensity: 0.5, mode: 'solid' },
                drl: 'stock',
                turnSignals: 'stock',
            },
            exhaust: {
                type: 'stock',
                tipStyle: 'stock',
                tipFinish: 'chrome',
                soundProfile: 'stock',
                backfireIntensity: 0.5,
            },
            suspension: {
                rideHeight: 0,
                camber: { front: -2.5, rear: -1.5 },
                toe: { front: 0.1, rear: -0.2 },
                stiffness: { front: 1.0, rear: 1.0 },
            },
        };
        this.applyCustomization();
        this.saveCustomization();
    }

    // Export/Import customization
    exportCustomization() {
        return JSON.stringify(this.customization, null, 2);
    }

    importCustomization(jsonString) {
        try {
            const data = JSON.parse(jsonString);
            this.customization = { ...this.customization, ...data };
            this.applyCustomization();
            this.saveCustomization();
            return true;
        } catch (e) {
            console.error('Failed to import customization:', e);
            return false;
        }
    }
}

// Garage UI Panel
export class GaragePanel {
    constructor(game, garage) {
        this.game = game;
        this.garage = garage;
        this.panel = null;
        this.currentTab = 'paint';
        this.isVisible = false;
        this.carId = null;
        this.liveryEditor = null;
    }

    init() {
        this.createPanel();
        this.setupEventListeners();
    }

    createPanel() {
        this.panel = document.createElement('div');
        this.panel.id = 'garage-panel';
        this.panel.style.cssText = `
            position: fixed;
            top: 50%; left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(10,10,15,0.98);
            border: 1px solid rgba(255,107,53,0.5);
            border-radius: 16px;
            padding: 0;
            width: 95vw;
            height: 90vh;
            max-width: 1400px;
            max-height: 900px;
            z-index: 3000;
            display: none;
            overflow: hidden;
            flex-direction: column;
        `;

        this.panel.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 20px 32px; border-bottom: 1px solid rgba(255,107,53,0.2); background: linear-gradient(180deg, rgba(255,107,53,0.1), transparent);">
                <h2 style="color: #ff6b35; margin: 0; font-size: 1.5rem;">GARAGE</h2>
                <div style="display: flex; gap: 12px; align-items: center;">
                    <span id="garage-car-name" style="color: #ccc; font-size: 0.9rem;"></span>
                    <button id="garage-close" style="background: none; border: none; color: #888; font-size: 1.5rem; cursor: pointer; padding: 4px 8px;">×</button>
                </div>
            </div>
            
            <div id="garage-tabs" style="display: flex; padding: 0 32px; border-bottom: 1px solid rgba(255,255,255,0.05); background: rgba(0,0,0,0.3);">
                <button class="garage-tab active" data-tab="overview" style="flex:1; padding: 16px; background: none; border: none; color: #ff6b35; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #ff6b35;">Overview</button>
                <button class="garage-tab" data-tab="paint" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Paint</button>
                <button class="garage-tab" data-tab="wheels" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Wheels</button>
                <button class="garage-tab" data-tab="bodykit" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Body Kit</button>
                <button class="garage-tab" data-tab="exhaust" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Exhaust</button>
                <button class="garage-tab" data-tab="lighting" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Lighting</button>
                <button class="garage-tab" data-tab="suspension" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Suspension</button>
                <button class="garage-tab" data-tab="interior" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Interior</button>
                <button class="garage-tab" data-tab="livery" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Livery</button>
                <button class="garage-tab" data-tab="performance" style="flex:1; padding: 16px; background: none; border: none; color: #888; cursor: pointer; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid transparent;">Performance</button>
            </div>
            
            <div id="garage-content" style="flex: 1; overflow-y: auto; padding: 24px 32px; display: grid; grid-template-columns: 1fr 350px; gap: 24px;">
                <div id="garage-viewport" style="position: relative; background: rgba(0,0,0,0.3); border-radius: 12px; border: 1px solid rgba(255,255,255,0.05);">
                    <canvas id="garage-canvas" style="width: 100%; height: 100%; display: block;"></canvas>
                    <div style="position: absolute; bottom: 16px; left: 16px; color: #888; font-size: 0.75rem;">Drag to rotate • Scroll to zoom</div>
                </div>
                
                <div id="garage-controls" style="display: flex; flex-direction: column; gap: 16px;">
                    <div id="garage-tab-paint" class="garage-tab-content">
                        ${this.createPaintControls()}
                    </div>
                    <div id="garage-tab-wheels" class="garage-tab-content" style="display: none;">
                        ${this.createWheelsControls()}
                    </div>
                    <div id="garage-tab-bodykit" class="garage-tab-content" style="display: none;">
                        ${this.createBodyKitControls()}
                    </div>
                    <div id="garage-tab-exhaust" class="garage-tab-content" style="display: none;">
                        ${this.createExhaustControls()}
                    </div>
                    <div id="garage-tab-lighting" class="garage-tab-content" style="display: none;">
                        ${this.createLightingControls()}
                    </div>
                    <div id="garage-tab-suspension" class="garage-tab-content" style="display: none;">
                        ${this.createSuspensionControls()}
                    </div>
                    <div id="garage-tab-interior" class="garage-tab-content" style="display: none;">
                        ${this.createInteriorControls()}
                    </div>
                    <div id="garage-tab-livery" class="garage-tab-content" style="display: none;">
                    </div>
                    <div id="garage-tab-overview" class="garage-tab-content" style="display: none;">
                        ${this.createOverviewControls()}
                    </div>
                    <div id="garage-tab-performance" class="garage-tab-content" style="display: none;">
                        ${this.createPerformanceControls()}
                    </div>
                    
                    <div style="margin-top: auto; display: flex; gap: 12px; padding-top: 16px; border-top: 1px solid rgba(255,255,255,0.1);">
                        <button id="garage-reset" style="flex: 1; padding: 12px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #ccc; cursor: pointer;">Reset to Stock</button>
                        <button id="garage-save" style="flex: 1; padding: 12px; background: linear-gradient(135deg, #ff6b35, #f7931e); border: none; border-radius: 8px; color: #fff; font-weight: 600; cursor: pointer;">Save & Exit</button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.panel);

        // Initialize garage viewport renderer
        this.initGarageViewport();
    }

    createPaintControls() {
        const paint = this.garage.customization.paint;
        return `
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Paint Type</h4>
                <div class="paint-type-grid" style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 24px;">
                    ${this.garage.paintTypes
                        .map(
                            p => `
                        <button class="paint-type-btn ${p.id === paint.type ? 'active' : ''}" data-type="${p.id}" style="padding: 12px; background: ${p.id === paint.type ? 'rgba(255,107,53,0.2)' : 'rgba(255,255,255,0.05)'}; border: 1px solid ${p.id === paint.type ? '#ff6b35' : 'rgba(255,255,255,0.1)'}; border-radius: 8px; color: ${p.id === paint.type ? '#ff6b35' : '#ccc'}; cursor: pointer; font-size: 0.8rem; transition: all 0.2s;">${p.name}</button>
                    `
                        )
                        .join('')}
                </div>
            </div>
            
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Primary Color</h4>
                <div style="display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; margin-bottom: 12px;">
                    ${this.garage.colorPresets
                        .map(
                            c => `
                        <button class="color-swatch ${c === paint.primaryColor ? 'active' : ''}" data-color="${c}" style="width: 32px; height: 32px; border-radius: 6px; border: ${c === paint.primaryColor ? '2px solid #ff6b35' : '1px solid rgba(255,255,255,0.1)'}; background: #${c.toString(16).padStart(6, '0')}; cursor: pointer; transition: transform 0.2s;"></button>
                    `
                        )
                        .join('')}
                </div>
                <input type="color" id="paint-primary-custom" value="#${paint.primaryColor.toString(16).padStart(6, '0')}" style="width: 100%; height: 40px; border: none; border-radius: 8px; cursor: pointer; background: none;">
            </div>
            
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Pearlescent / Flip Color</h4>
                <div style="display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; margin-bottom: 12px;">
                    ${this.garage.colorPresets
                        .map(
                            c => `
                        <button class="color-swatch-pearl ${c === paint.pearlescentColor ? 'active' : ''}" data-color="${c}" style="width: 32px; height: 32px; border-radius: 6px; border: ${c === paint.pearlescentColor ? '2px solid #ff6b35' : '1px solid rgba(255,255,255,0.1)'}; background: #${c.toString(16).padStart(6, '0')}; cursor: pointer;"></button>
                    `
                        )
                        .join('')}
                </div>
                <input type="color" id="paint-pearl-custom" value="#${paint.pearlescentColor.toString(16).padStart(6, '0')}" style="width: 100%; height: 40px; border: none; border-radius: 8px; cursor: pointer; background: none;">
            </div>
            
            <div class="control-section" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Metalness: <span id="paint-metalness-val">${paint.metalness.toFixed(2)}</span></label>
                    <input type="range" id="paint-metalness" min="0" max="1" step="0.01" value="${paint.metalness}" style="width: 100%; accent-color: #ff6b35;">
                </div>
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Roughness: <span id="paint-roughness-val">${paint.roughness.toFixed(2)}</span></label>
                    <input type="range" id="paint-roughness" min="0" max="1" step="0.01" value="${paint.roughness}" style="width: 100%; accent-color: #ff6b35;">
                </div>
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Clearcoat: <span id="paint-clearcoat-val">${paint.clearcoat.toFixed(2)}</span></label>
                    <input type="range" id="paint-clearcoat" min="0" max="1" step="0.01" value="${paint.clearcoat}" style="width: 100%; accent-color: #ff6b35;">
                </div>
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Clearcoat Roughness: <span id="paint-clearcoatRough-val">${paint.clearcoatRoughness.toFixed(2)}</span></label>
                    <input type="range" id="paint-clearcoatRough" min="0" max="1" step="0.01" value="${paint.clearcoatRoughness}" style="width: 100%; accent-color: #ff6b35;">
                </div>
            </div>
        `;
    }

    createWheelsControls() {
        const front = this.garage.customization.wheels.front;
        const rear = this.garage.customization.wheels.rear;

        return `
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Front Wheels</h4>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Model</label>
                    <select id="wheel-front-model" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                        ${this.garage.wheelModels.map(w => `<option value="${w.id}" ${w.id === front.model ? 'selected' : ''}>${w.name} (${w.type}) - $${w.price}</option>`).join('')}
                    </select>
                </div>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Finish</label>
                    <select id="wheel-front-finish" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                        ${this.garage.wheelFinishes.map(f => `<option value="${f.id}" ${f.id === front.finish ? 'selected' : ''}>${f.name}</option>`).join('')}
                    </select>
                </div>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Color</label>
                    <input type="color" id="wheel-front-color" value="#${front.color.toString(16).padStart(6, '0')}" style="width: 100%; height: 40px; border: none; border-radius: 8px; cursor: pointer;">
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                    <div>
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Width: <span id="wheel-front-width-val">${front.width}</span>in</label>
                        <input type="range" id="wheel-front-width" min="7" max="13" step="0.5" value="${front.width}" style="width: 100%; accent-color: #ff6b35;">
                    </div>
                    <div>
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Diameter: <span id="wheel-front-dia-val">${front.diameter}</span>in</label>
                        <input type="range" id="wheel-front-dia" min="15" max="22" step="1" value="${front.diameter}" style="width: 100%; accent-color: #ff6b35;">
                    </div>
                    <div>
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Offset: <span id="wheel-front-off-val">${front.offset}</span>mm</label>
                        <input type="range" id="wheel-front-off" min="-30" max="50" step="1" value="${front.offset}" style="width: 100%; accent-color: #ff6b35;">
                    </div>
                    <div>
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Tire Profile: <span id="wheel-front-profile-val">${front.tireProfile}</span>%</label>
                        <input type="range" id="wheel-front-profile" min="25" max="60" step="5" value="${front.tireProfile}" style="width: 100%; accent-color: #ff6b35;">
                    </div>
                </div>
            </div>
            
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Rear Wheels</h4>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Model</label>
                    <select id="wheel-rear-model" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                        ${this.garage.wheelModels.map(w => `<option value="${w.id}" ${w.id === rear.model ? 'selected' : ''}>${w.name} (${w.type}) - $${w.price}</option>`).join('')}
                    </select>
                </div>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Finish</label>
                    <select id="wheel-rear-finish" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                        ${this.garage.wheelFinishes.map(f => `<option value="${f.id}" ${f.id === rear.finish ? 'selected' : ''}>${f.name}</option>`).join('')}
                    </select>
                </div>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Color</label>
                    <input type="color" id="wheel-rear-color" value="#${rear.color.toString(16).padStart(6, '0')}" style="width: 100%; height: 40px; border: none; border-radius: 8px; cursor: pointer;">
                </div>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px;">
                    <div>
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Width: <span id="wheel-rear-width-val">${rear.width}</span>in</label>
                        <input type="range" id="wheel-rear-width" min="7" max="14" step="0.5" value="${rear.width}" style="width: 100%; accent-color: #ff6b35;">
                    </div>
                    <div>
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Diameter: <span id="wheel-rear-dia-val">${rear.diameter}</span>in</label>
                        <input type="range" id="wheel-rear-dia" min="15" max="22" step="1" value="${rear.diameter}" style="width: 100%; accent-color: #ff6b35;">
                    </div>
                    <div>
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Offset: <span id="wheel-rear-off-val">${rear.offset}</span>mm</label>
                        <input type="range" id="wheel-rear-off" min="-30" max="50" step="1" value="${rear.offset}" style="width: 100%; accent-color: #ff6b35;">
                    </div>
                    <div>
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Tire Profile: <span id="wheel-rear-profile-val">${rear.tireProfile}</span>%</label>
                        <input type="range" id="wheel-rear-profile" min="25" max="60" step="5" value="${rear.tireProfile}" style="width: 100%; accent-color: #ff6b35;">
                    </div>
                </div>
            </div>
        `;
    }

    createBodyKitControls() {
        const kit = this.garage.customization.bodyKit;
        let html = '';

        for (const [category, parts] of Object.entries(this.garage.bodyParts)) {
            const current = kit[category] || 'stock';
            html += `
                <div class="control-section" style="margin-bottom: 20px;">
                    <h4 style="color: #ff6b35; margin: 0 0 12px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">${category.replace(/([A-Z])/g, ' $1').trim()}</h4>
                    <select id="bodykit-${category}" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff; margin-bottom: 8px;">
                        ${parts.map(p => `<option value="${p.id}" ${p.id === current ? 'selected' : ''}>${p.name}${p.price > 0 ? ` - $${p.price}` : ''}${p.description ? ` (${p.description})` : ''}</option>`).join('')}
                    </select>
                </div>
            `;
        }

        return html;
    }

    createExhaustControls() {
        const exhaust = this.garage.customization.exhaust;
        return `
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Exhaust System</h4>
                <select id="exhaust-type" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff; margin-bottom: 16px;">
                    ${this.garage.exhaustTypes.map(e => `<option value="${e.id}" ${e.id === exhaust.type ? 'selected' : ''}>${e.name} - $${e.price} (Sound: ${e.sound})</option>`).join('')}
                </select>
            </div>
            
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Exhaust Tips</h4>
                <select id="exhaust-tip" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff; margin-bottom: 16px;">
                    ${this.garage.exhaustTips.map(t => `<option value="${t.id}" ${t.id === exhaust.tipStyle ? 'selected' : ''}>${t.name} (${t.finish})</option>`).join('')}
                </select>
            </div>
            
            <div class="control-section" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Backfire Intensity: <span id="exhaust-backfire-val">${exhaust.backfireIntensity.toFixed(2)}</span></label>
                    <input type="range" id="exhaust-backfire" min="0" max="1" step="0.01" value="${exhaust.backfireIntensity}" style="width: 100%; accent-color: #ff6b35;">
                </div>
            </div>
        `;
    }

    createLightingControls() {
        const lighting = this.garage.customization.lighting;
        const ug = lighting.underglow;
        return `
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Underglow</h4>
                <label style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px; cursor: pointer;">
                    <input type="checkbox" id="underglow-enabled" ${ug.enabled ? 'checked' : ''} style="width: 20px; height: 20px; accent-color: #ff6b35;">
                    <span style="color: #ccc;">Enable Underglow</span>
                </label>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Color</label>
                    <input type="color" id="underglow-color" value="#${ug.color.toString(16).padStart(6, '0')}" style="width: 100%; height: 40px; border: none; border-radius: 8px; cursor: pointer;">
                </div>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Intensity: <span id="underglow-intensity-val">${ug.intensity.toFixed(2)}</span></label>
                    <input type="range" id="underglow-intensity" min="0" max="1" step="0.01" value="${ug.intensity}" style="width: 100%; accent-color: #ff6b35;">
                </div>
                <div style="margin-bottom: 16px;">
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Mode</label>
                    <select id="underglow-mode" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                        <option value="solid" ${ug.mode === 'solid' ? 'selected' : ''}>Solid</option>
                        <option value="pulse" ${ug.mode === 'pulse' ? 'selected' : ''}>Pulse</option>
                        <option value="rainbow" ${ug.mode === 'rainbow' ? 'selected' : ''}>Rainbow</option>
                        <option value="music" ${ug.mode === 'music' ? 'selected' : ''}>Music Reactive</option>
                    </select>
                </div>
            </div>
            
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Headlights</h4>
                <select id="lighting-headlights" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff; margin-bottom: 16px;">
                    <option value="stock" ${lighting.headlights === 'stock' ? 'selected' : ''}>Stock</option>
                    <option value="led" ${lighting.headlights === 'led' ? 'selected' : ''}>LED Upgrade</option>
                    <option value="xenon" ${lighting.headlights === 'xenon' ? 'selected' : ''}>Xenon HID</option>
                    <option value="laser" ${lighting.headlights === 'laser' ? 'selected' : ''}>Laser</option>
                    <option value="retro" ${lighting.headlights === 'retro' ? 'selected' : ''}>Retro Pop-up</option>
                </select>
            </div>
        `;
    }

    createSuspensionControls() {
        const susp = this.garage.customization.suspension;
        return `
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Ride Height</h4>
                <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Height: <span id="susp-height-val">${susp.rideHeight}</span>mm</label>
                <input type="range" id="susp-height" min="-50" max="50" step="1" value="${susp.rideHeight}" style="width: 100%; accent-color: #ff6b35;">
            </div>
            
            <div class="control-section" style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px;">
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Front Camber: <span id="susp-camber-f-val">${susp.camber.front.toFixed(1)}</span>°</label>
                    <input type="range" id="susp-camber-f" min="-6" max="0" step="0.1" value="${susp.camber.front}" style="width: 100%; accent-color: #ff6b35;">
                </div>
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Rear Camber: <span id="susp-camber-r-val">${susp.camber.rear.toFixed(1)}</span>°</label>
                    <input type="range" id="susp-camber-r" min="-6" max="0" step="0.1" value="${susp.camber.rear}" style="width: 100%; accent-color: #ff6b35;">
                </div>
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Front Toe: <span id="susp-toe-f-val">${susp.toe.front.toFixed(2)}</span>°</label>
                    <input type="range" id="susp-toe-f" min="-1" max="1" step="0.01" value="${susp.toe.front}" style="width: 100%; accent-color: #ff6b35;">
                </div>
                <div>
                    <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">Rear Toe: <span id="susp-toe-r-val">${susp.toe.rear.toFixed(2)}</span>°</label>
                    <input type="range" id="susp-toe-r" min="-1" max="1" step="0.01" value="${susp.toe.rear}" style="width: 100%; accent-color: #ff6b35;">
                </div>
            </div>
        `;
    }

    createInteriorControls() {
        const interior = this.garage.customization.interior;
        return `
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Interior Parts</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                    <div style="margin-bottom: 12px;">
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Steering Wheel</label>
                        <select id="interior-wheel" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                            <option value="stock" ${interior.steeringWheel === 'stock' ? 'selected' : ''}>Stock</option>
                            <option value="deep_dish" ${interior.steeringWheel === 'deep_dish' ? 'selected' : ''}>Deep Dish</option>
                            <option value="carbon" ${interior.steeringWheel === 'carbon' ? 'selected' : ''}>Carbon Fiber</option>
                            <option value="alcantara" ${interior.steeringWheel === 'alcantara' ? 'selected' : ''}>Alcantara</option>
                            <option value="wood" ${interior.steeringWheel === 'wood' ? 'selected' : ''}>Wood</option>
                        </select>
                    </div>
                    <div style="margin-bottom: 12px;">
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Seats</label>
                        <select id="interior-seats" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                            <option value="stock" ${interior.seats === 'stock' ? 'selected' : ''}>Stock</option>
                            <option value="bucket" ${interior.seats === 'bucket' ? 'selected' : ''}>Racing Bucket</option>
                            <option value="reclining" ${interior.seats === 'reclining' ? 'selected' : ''}>Reclining Sport</option>
                            <option value="carbon" ${interior.seats === 'carbon' ? 'selected' : ''}>Carbon Shell</option>
                        </select>
                    </div>
                    <div style="margin-bottom: 12px;">
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Roll Cage</label>
                        <select id="interior-cage" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                            <option value="none" ${interior.rollCage === 'none' ? 'selected' : ''}>None</option>
                            <option value="half" ${interior.rollCage === 'half' ? 'selected' : ''}>Half Cage</option>
                            <option value="full" ${interior.rollCage === 'full' ? 'selected' : ''}>Full Cage</option>
                            <option value="bolt_in" ${interior.rollCage === 'bolt_in' ? 'selected' : ''}>Bolt-In</option>
                        </select>
                    </div>
                    <div style="margin-bottom: 12px;">
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px;">Harness</label>
                        <select id="interior-harness" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                            <option value="none" ${interior.harness === 'none' ? 'selected' : ''}>None</option>
                            <option value="4pt" ${interior.harness === '4pt' ? 'selected' : ''}>4-Point</option>
                            <option value="5pt" ${interior.harness === '5pt' ? 'selected' : ''}>5-Point</option>
                            <option value="6pt" ${interior.harness === '6pt' ? 'selected' : ''}>6-Point</option>
                        </select>
                    </div>
                </div>
            </div>
        `;
    }

    createOverviewControls() {
        const car = this.garage.carManager?.cars?.[this.carId] || this.garage.cars?.[this.carId];
        if (!car) {
            return '<div style="color: #888; text-align: center; padding: 40px;">Select a car to view overview</div>';
        }

        const specs = car.specs || {};
        const upgrades = this.garage.getCarStats ? this.garage.getCarStats(this.carId) : {};

        return `
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Car Specifications</h4>
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px;">
                    <div class="spec-item">
                        <span class="spec-label" style="color: #888; font-size: 0.75rem;">Engine</span>
                        <span class="spec-value" style="color: #fff; font-size: 1rem; font-weight: 600;">${specs.engine || 'Unknown'}</span>
                    </div>
                    <div class="spec-item">
                        <span class="spec-label" style="color: #888; font-size: 0.75rem;">Horsepower</span>
                        <span class="spec-value" style="color: #fff; font-size: 1rem; font-weight: 600;">${specs.hp || specs.horsepower || 'N/A'} HP</span>
                    </div>
                    <div class="spec-item">
                        <span class="spec-label" style="color: #888; font-size: 0.75rem;">Torque</span>
                        <span class="spec-value" style="color: #fff; font-size: 1rem; font-weight: 600;">${specs.torque || 'N/A'} Nm</span>
                    </div>
                    <div class="spec-item">
                        <span class="spec-label" style="color: #888; font-size: 0.75rem;">Weight</span>
                        <span class="spec-value" style="color: #fff; font-size: 1rem; font-weight: 600;">${specs.weight || specs.mass || 'N/A'} kg</span>
                    </div>
                    <div class="spec-item">
                        <span class="spec-label" style="color: #888; font-size: 0.75rem;">Weight Distribution</span>
                        <span class="spec-value" style="color: #fff; font-size: 1rem; font-weight: 600;">${specs.weightDist || '50:50'}</span>
                    </div>
                    <div class="spec-item">
                        <span class="spec-label" style="color: #888; font-size: 0.75rem;">Drivetrain</span>
                        <span class="spec-value" style="color: #fff; font-size: 1rem; font-weight: 600;">${specs.drivetrain || specs.driveType || 'RWD'}</span>
                    </div>
                    <div class="spec-item">
                        <span class="spec-label" style="color: #888; font-size: 0.75rem;">Transmission</span>
                        <span class="spec-value" style="color: #fff; font-size: 1rem; font-weight: 600;">${specs.transmission || 'Manual 6-Speed'}</span>
                    </div>
                    <div class="spec-item">
                        <span class="spec-label" style="color: #888; font-size: 0.75rem;">Drift Character</span>
                        <span class="spec-value" style="color: #ff6b35; font-size: 1rem; font-weight: 600;">${specs.driftCharacter || 'Balanced'}</span>
                    </div>
                </div>
            </div>
            
            <div class="control-section" style="margin-top: 24px;">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Performance Stats</h4>
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
                    <div class="stat-card" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 16px; text-align: center;">
                        <div style="color: #ff6b35; font-size: 1.5rem; font-weight: 700;">${specs.topSpeed || '260'}</div>
                        <div style="color: #888; font-size: 0.7rem; text-transform: uppercase;">Top Speed (km/h)</div>
                    </div>
                    <div class="stat-card" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 16px; text-align: center;">
                        <div style="color: #ff6b35; font-size: 1.5rem; font-weight: 700;">${specs.zeroToHundred || '4.8'}</div>
                        <div style="color: #888; font-size: 0.7rem; text-transform: uppercase;">0-100 km/h (s)</div>
                    </div>
                    <div class="stat-card" style="background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; padding: 16px; text-align: center;">
                        <div style="color: #ff6b35; font-size: 1.5rem; font-weight: 700;">${specs.lateralG || '1.2'}</div>
                        <div style="color: #888; font-size: 0.7rem; text-transform: uppercase;">Max Lateral G</div>
                    </div>
                </div>
            </div>
            
            <div class="control-section" style="margin-top: 24px;">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Installed Upgrades</h4>
                <div id="overview-upgrades-list" style="display: grid; gap: 8px;">
                    ${
                        Object.entries(upgrades)
                            .map(([category, level]) =>
                                level > 0
                                    ? `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px;">
                            <span style="color: #ccc; text-transform: capitalize;">${category.replace('_', ' ')}</span>
                            <span style="color: #ff6b35; font-weight: 600;">Stage ${level}</span>
                        </div>
                        `
                                    : ''
                            )
                            .join('') ||
                        '<div style="color: #888; text-align: center; padding: 20px;">No upgrades installed</div>'
                    }
                </div>
            </div>
        `;
    }

    createPerformanceControls() {
        return `
            <div class="control-section">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Engine Upgrades</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                    ${['engine', 'turbo', 'intake', 'exhaust', 'ecu', 'cooling', 'fuel', 'ignition']
                        .map(
                            category => `
                    <div style="margin-bottom: 12px;">
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">${category}</label>
                        <select id="perf-${category}" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                            <option value="0">Stock (Free)</option>
                            <option value="1">Stage 1 ($${this.garage.getPartUpgradeCost ? this.garage.getPartUpgradeCost(category, 1) : 5000})</option>
                            <option value="2">Stage 2 ($${this.garage.getPartUpgradeCost ? this.garage.getPartUpgradeCost(category, 2) : 12000})</option>
                            <option value="3">Stage 3 ($${this.garage.getPartUpgradeCost ? this.garage.getPartUpgradeCost(category, 3) : 25000})</option>
                        </select>
                    </div>
                    `
                        )
                        .join('')}
                </div>
            </div>
            
            <div class="control-section" style="margin-top: 24px;">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Chassis & Drivetrain</h4>
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
                    ${[
                        'suspension',
                        'brakes',
                        'differential',
                        'transmission',
                        'clutch',
                        'driveshaft',
                        'aero',
                        'tires',
                    ]
                        .map(
                            category => `
                    <div style="margin-bottom: 12px;">
                        <label style="display: block; color: #888; font-size: 0.75rem; margin-bottom: 8px; text-transform: uppercase;">${category}</label>
                        <select id="perf-${category}" style="width: 100%; padding: 10px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; color: #fff;">
                            <option value="0">Stock (Free)</option>
                            <option value="1">Stage 1 ($${this.garage.getPartUpgradeCost ? this.garage.getPartUpgradeCost(category, 1) : 4000})</option>
                            <option value="2">Stage 2 ($${this.garage.getPartUpgradeCost ? this.garage.getPartUpgradeCost(category, 2) : 10000})</option>
                            <option value="3">Stage 3 ($${this.garage.getPartUpgradeCost ? this.garage.getPartUpgradeCost(category, 3) : 22000})</option>
                        </select>
                    </div>
                    `
                        )
                        .join('')}
                </div>
            </div>
            
            <div class="control-section" style="margin-top: 24px;">
                <h4 style="color: #ff6b35; margin: 0 0 16px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Drift Tune Presets</h4>
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
                    ${['street', 'track', 'competition', 'tandem', 'drift_king']
                        .map(
                            preset => `
                    <button class="tune-preset-btn" data-preset="${preset}" style="padding: 16px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05); border-radius: 8px; color: #ccc; cursor: pointer; text-align: left; transition: all 0.2s;">
                        <div style="color: #ff6b35; font-weight: 600; margin-bottom: 4px; text-transform: uppercase;">${preset.replace('_', ' ')}</div>
                        <div style="font-size: 0.7rem; color: #888;">Pre-configured setup for ${preset.replace('_', ' ')}</div>
                    </button>
                    `
                        )
                        .join('')}
                </div>
            </div>
        `;
    }

    initGarageViewport() {
        const canvas = document.getElementById('garage-canvas');
        if (!canvas) {
            return;
        }

        this.garageRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        this.garageRenderer.setSize(canvas.clientWidth, canvas.clientHeight);
        this.garageRenderer.setPixelRatio(window.devicePixelRatio);
        this.garageRenderer.shadowMap.enabled = true;
        this.garageRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.garageRenderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.garageRenderer.toneMappingExposure = 1.2;

        this.garageScene = new THREE.Scene();
        this.garageScene.background = new THREE.Color(0x0a0a0f);

        // Camera
        this.garageCamera = new THREE.PerspectiveCamera(
            45,
            canvas.clientWidth / canvas.clientHeight,
            0.1,
            1000
        );
        this.garageCamera.position.set(3, 1.5, 5);

        // Controls
        this.garageControls = new OrbitControls(this.garageCamera, canvas);
        this.garageControls.enableDamping = true;
        this.garageControls.dampingFactor = 0.05;
        this.garageControls.enablePan = true;
        this.garageControls.minDistance = 2;
        this.garageControls.maxDistance = 15;
        this.garageControls.target.set(0, 0.8, 0);

        // Lights
        const ambient = new THREE.AmbientLight(0xffffff, 0.5);
        this.garageScene.add(ambient);

        const sun = new THREE.DirectionalLight(0xffffff, 2);
        sun.position.set(5, 10, 5);
        sun.castShadow = true;
        sun.shadow.mapSize.width = 2048;
        sun.shadow.mapSize.height = 2048;
        this.garageScene.add(sun);

        const fill = new THREE.DirectionalLight(0xffccaa, 0.5);
        fill.position.set(-5, 5, -5);
        this.garageScene.add(fill);

        // Ground
        const groundGeo = new THREE.PlaneGeometry(50, 50);
        const groundMat = new THREE.MeshStandardMaterial({
            color: 0x1a1a1a,
            roughness: 0.8,
            metalness: 0.1,
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.garageScene.add(ground);

        // Studio backdrop
        const backdropGeo = new THREE.PlaneGeometry(40, 30);
        const backdropMat = new THREE.MeshBasicMaterial({
            color: 0x0a0a0f,
            side: THREE.DoubleSide,
        });
        const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
        backdrop.position.set(0, 10, -20);
        this.garageScene.add(backdrop);

        // Animation loop
        this.animateGarage();

        // Handle resize
        window.addEventListener('resize', () => this.onGarageResize());
    }

    animateGarage() {
        if (!this.garageRenderer) {
            return;
        }

        this.garageControls.update();
        this.garageRenderer.render(this.garageScene, this.garageCamera);

        // Rotate car slowly
        if (this.garageCar) {
            this.garageCar.rotation.y += 0.0005;
        }

        requestAnimationFrame(() => this.animateGarage());
    }

    onGarageResize() {
        const canvas = document.getElementById('garage-canvas');
        if (!canvas || !this.garageRenderer || !this.garageCamera) {
            return;
        }

        this.garageRenderer.setSize(canvas.clientWidth, canvas.clientHeight);
        this.garageCamera.aspect = canvas.clientWidth / canvas.clientHeight;
        this.garageCamera.updateProjectionMatrix();
    }

    show(carId) {
        this.carId = carId;
        this.garage.setCar(carId);

        // Update car name
        const car = this.game.cars.getCar(carId);
        const carLabel = car
            ? car.make && car.model
                ? `${car.make} ${car.model}`
                : car.name || carId
            : carId;
        document.getElementById('garage-car-name').textContent = carLabel;

        // Load car into garage viewport
        this.loadGarageCar(carId);

        // Reset to paint tab
        this.switchTab('paint');

        this.panel.style.display = 'flex';
        this.isVisible = true;

        // Force resize
        setTimeout(() => this.onGarageResize(), 100);
    }

    hide() {
        this.panel.style.display = 'none';
        this.isVisible = false;
    }

    loadGarageCar(carId) {
        // Remove existing garage car
        if (this.garageCar) {
            this.garageScene.remove(this.garageCar);
            this.garageCar.traverse(child => {
                if (child.geometry) {
                    child.geometry.dispose();
                }
                if (child.material) {
                    if (Array.isArray(child.material)) {
                        child.material.forEach(m => m.dispose());
                    } else {
                        child.material.dispose();
                    }
                }
            });
        }

        // Clone car mesh
        const carMesh = this.game.cars.getCarMesh(carId);
        if (carMesh) {
            this.garageCar = carMesh.clone(true);
            this.garageScene.add(this.garageCar);

            // Ensure materials are updated
            this.garageCar.traverse(child => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });

            // Position car
            const box = new THREE.Box3().setFromObject(this.garageCar);
            const center = box.getCenter(new THREE.Vector3());
            this.garageCar.position.sub(center);
            this.garageCar.position.y = 0.3;

            // Update controls target
            this.garageControls.target.set(0, 0.8, 0);
        }
    }

    switchTab(tabId) {
        this.currentTab = tabId;

        // Update tab buttons
        document.querySelectorAll('.garage-tab').forEach(btn => {
            const isActive = btn.dataset.tab === tabId;
            btn.classList.toggle('active', isActive);
            btn.style.color = isActive ? '#ff6b35' : '#888';
            btn.style.borderBottomColor = isActive ? '#ff6b35' : 'transparent';
        });

        // Update tab content
        document.querySelectorAll('.garage-tab-content').forEach(content => {
            content.style.display = content.id === `garage-tab-${tabId}` ? 'block' : 'none';
        });

        // Lazy-load LiveryEditor when switching to the Livery tab
        if (tabId === 'livery' && !this.liveryEditor) {
            this.loadLiveryEditor();
        }
    }

    loadLiveryEditor() {
        // Lazy load the LiveryEditor module
        import('./LiveryEditor.js')
            .then(module => {
                const LiveryEditor = module.default;
                this.liveryEditor = new LiveryEditor(this.garage.carManager, this);

                // Inject LiveryEditor into the livery tab content
                const liveryContent = document.getElementById('garage-tab-livery');
                if (liveryContent) {
                    // Clear existing content
                    liveryContent.innerHTML = '';

                    // Create container for LiveryEditor canvas
                    const editorContainer = document.createElement('div');
                    editorContainer.style.cssText =
                        'position: relative; width: 100%; height: 100%;';

                    // Add LiveryEditor to container
                    this.liveryEditor.container = editorContainer;
                    editorContainer.appendChild(this.liveryEditor.canvas);

                    // Add controls overlay
                    const controlsOverlay = document.createElement('div');
                    controlsOverlay.style.cssText =
                        'position: absolute; top: 0; right: 0; width: 350px; height: 100%; background: rgba(0,0,0,0.3); padding: 20px; overflow-y: auto;';

                    // Add layer controls
                    const layerControls = document.createElement('div');
                    layerControls.innerHTML = `
                    <h4 style="color: #ff6b35; margin: 0 0 12px; font-size: 0.85rem; text-transform: uppercase; letter-spacing: 1px;">Livery Layers</h4>
                    <div id="livery-layers-list" style="margin-bottom: 16px;"></div>
                    <button style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; color: #fff; cursor: pointer; margin-bottom: 8px;">Add Paint Layer</button>
                    <button style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; color: #fff; cursor: pointer; margin-bottom: 8px;">Add Decal</button>
                    <button style="width: 100%; padding: 10px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 6px; color: #fff; cursor: pointer; margin-bottom: 8px;">Add Stripe</button>
                    <button style="width: 100%; padding: 10px; background: linear-gradient(135deg, #ff6b35, #f7931e); border: none; border-radius: 6px; color: #fff; font-weight: 600; cursor: pointer;">Apply to Car</button>
                `;
                    controlsOverlay.appendChild(layerControls);

                    // Add event listeners for layer buttons (fixing this-binding issues with inline onclick)
                    const layerButtons = layerControls.querySelectorAll('button');
                    layerButtons[0].addEventListener('click', () => {
                        if (this.liveryEditor) {
                            this.liveryEditor.addLayer('paint');
                        }
                    });
                    layerButtons[1].addEventListener('click', () => {
                        if (this.liveryEditor) {
                            this.liveryEditor.addLayer('decal');
                        }
                    });
                    layerButtons[2].addEventListener('click', () => {
                        if (this.liveryEditor) {
                            this.liveryEditor.addLayer('stripe');
                        }
                    });

                    editorContainer.appendChild(controlsOverlay);
                    liveryContent.appendChild(editorContainer);
                }
            })
            .catch(err => {
                console.error('Failed to load LiveryEditor:', err);
            });
    }

    setupEventListeners() {
        // Close button
        document.getElementById('garage-close').addEventListener('click', () => this.hide());

        // Tab buttons
        document.querySelectorAll('.garage-tab').forEach(btn => {
            btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
        });

        // Reset button
        document.getElementById('garage-reset').addEventListener('click', () => {
            this.garage.reset();
            this.loadGarageCar(this.carId);
            this.refreshControls();
        });

        // Save button
        document.getElementById('garage-save').addEventListener('click', () => {
            this.garage.saveCustomization();
            this.hide();
            this.game.ui.showDriftMessage('Customization Saved!', 0, 'success');
        });

        // Panel click to close
        this.panel.addEventListener('click', e => {
            if (e.target === this.panel) {
                this.hide();
            }
        });

        // Setup control listeners (delegated)
        this.panel.addEventListener('input', e => this.handleControlInput(e));
        this.panel.addEventListener('change', e => this.handleControlChange(e));
        this.panel.addEventListener('click', e => this.handleControlClick(e));
    }

    handleControlInput(e) {
        const id = e.target.id;
        const value = e.target.value;

        // Paint sliders
        if (id === 'paint-metalness') {
            this.garage.setMetalness(parseFloat(value));
            document.getElementById('paint-metalness-val').textContent =
                parseFloat(value).toFixed(2);
        } else if (id === 'paint-roughness') {
            this.garage.setRoughness(parseFloat(value));
            document.getElementById('paint-roughness-val').textContent =
                parseFloat(value).toFixed(2);
        } else if (id === 'paint-clearcoat') {
            this.garage.setClearcoat(parseFloat(value));
            document.getElementById('paint-clearcoat-val').textContent =
                parseFloat(value).toFixed(2);
        } else if (id === 'paint-clearcoatRough') {
            // Clearcoat roughness stored but not directly exposed
        }
        // Suspension sliders
        else if (id === 'susp-height') {
            this.garage.setRideHeight(parseInt(value));
            document.getElementById('susp-height-val').textContent = value;
        } else if (id === 'susp-camber-f') {
            this.garage.customization.suspension.camber.front = parseFloat(value);
            document.getElementById('susp-camber-f-val').textContent = parseFloat(value).toFixed(1);
            this.garage.saveCustomization();
        } else if (id === 'susp-camber-r') {
            this.garage.customization.suspension.camber.rear = parseFloat(value);
            document.getElementById('susp-camber-r-val').textContent = parseFloat(value).toFixed(1);
            this.garage.saveCustomization();
        } else if (id === 'susp-toe-f') {
            this.garage.customization.suspension.toe.front = parseFloat(value);
            document.getElementById('susp-toe-f-val').textContent = parseFloat(value).toFixed(2);
            this.garage.saveCustomization();
        } else if (id === 'susp-toe-r') {
            this.garage.customization.suspension.toe.rear = parseFloat(value);
            document.getElementById('susp-toe-r-val').textContent = parseFloat(value).toFixed(2);
            this.garage.saveCustomization();
        }
        // Wheel sliders
        else if (id.startsWith('wheel-') && id.includes('-width')) {
            const pos = id.includes('front') ? 'front' : 'rear';
            this.garage.setWheelSpecs(pos, { width: parseFloat(value) });
            document.getElementById(`wheel-${pos}-width-val`).textContent = value;
        } else if (id.startsWith('wheel-') && id.includes('-dia')) {
            const pos = id.includes('front') ? 'front' : 'rear';
            this.garage.setWheelSpecs(pos, { diameter: parseInt(value) });
            document.getElementById(`wheel-${pos}-dia-val`).textContent = value;
        } else if (id.startsWith('wheel-') && id.includes('-off')) {
            const pos = id.includes('front') ? 'front' : 'rear';
            this.garage.setWheelSpecs(pos, { offset: parseInt(value) });
            document.getElementById(`wheel-${pos}-off-val`).textContent = value;
        } else if (id.startsWith('wheel-') && id.includes('-profile')) {
            const pos = id.includes('front') ? 'front' : 'rear';
            this.garage.setWheelSpecs(pos, { tireProfile: parseInt(value) });
            document.getElementById(`wheel-${pos}-profile-val`).textContent = value;
        }
        // Exhaust
        else if (id === 'exhaust-backfire') {
            this.garage.customization.exhaust.backfireIntensity = parseFloat(value);
            document.getElementById('exhaust-backfire-val').textContent =
                parseFloat(value).toFixed(2);
            this.garage.saveCustomization();
        }
        // Underglow
        else if (id === 'underglow-intensity') {
            this.garage.setUnderglow(true, null, parseFloat(value));
            document.getElementById('underglow-intensity-val').textContent =
                parseFloat(value).toFixed(2);
        }
    }

    handleControlChange(e) {
        const id = e.target.id;
        const value = e.target.value;

        // Paint type
        if (
            id.startsWith('paint-type-btn') ||
            (e.target.classList && e.target.classList.contains('paint-type-btn'))
        ) {
            const type = e.target.dataset.type;
            if (type) {
                this.garage.setPaintType(type);
            }
        }
        // Color swatches
        else if (e.target.classList.contains('color-swatch')) {
            const color = parseInt(e.target.dataset.color);
            this.garage.setPrimaryColor(color);
        } else if (e.target.classList.contains('color-swatch-pearl')) {
            const color = parseInt(e.target.dataset.color);
            this.garage.setPearlescentColor(color);
        }
        // Custom color pickers
        else if (id === 'paint-primary-custom') {
            const color = parseInt(value.replace('#', ''), 16);
            this.garage.setPrimaryColor(color);
        } else if (id === 'paint-pearl-custom') {
            const color = parseInt(value.replace('#', ''), 16);
            this.garage.setPearlescentColor(color);
        }
        // Wheels
        else if (id === 'wheel-front-model') {
            this.garage.setWheelModel('front', value);
        } else if (id === 'wheel-front-finish') {
            this.garage.setWheelFinish('front', value);
        } else if (id === 'wheel-front-color') {
            const color = parseInt(value.replace('#', ''), 16);
            this.garage.setWheelColor('front', color);
        } else if (id === 'wheel-rear-model') {
            this.garage.setWheelModel('rear', value);
        } else if (id === 'wheel-rear-finish') {
            this.garage.setWheelFinish('rear', value);
        } else if (id === 'wheel-rear-color') {
            const color = parseInt(value.replace('#', ''), 16);
            this.garage.setWheelColor('rear', color);
        }
        // Body kit
        else if (id.startsWith('bodykit-')) {
            const category = id.replace('bodykit-', '');
            this.garage.setBodyPart(category, value);
        }
        // Exhaust
        else if (id === 'exhaust-type') {
            this.garage.setExhaust(value);
        } else if (id === 'exhaust-tip') {
            this.garage.setExhaustTip(value);
        }
        // Lighting
        else if (id === 'underglow-enabled') {
            this.garage.setUnderglow(value);
        } else if (id === 'underglow-color') {
            const color = parseInt(value.replace('#', ''), 16);
            this.garage.setUnderglow(true, color);
        } else if (id === 'underglow-mode') {
            this.garage.setUnderglow(true, null, null, value);
        } else if (id === 'lighting-headlights') {
            this.garage.customization.lighting.headlights = value;
            this.garage.saveCustomization();
        }
        // Interior
        else if (id === 'interior-wheel') {
            this.garage.customization.interior.steeringWheel = value;
            this.garage.saveCustomization();
        } else if (id === 'interior-seats') {
            this.garage.customization.interior.seats = value;
            this.garage.saveCustomization();
        } else if (id === 'interior-cage') {
            this.garage.customization.interior.rollCage = value;
            this.garage.saveCustomization();
        } else if (id === 'interior-harness') {
            this.garage.customization.interior.harness = value;
            this.garage.saveCustomization();
        }
    }

    handleControlClick(e) {
        // Handle paint type buttons
        if (e.target.classList.contains('paint-type-btn')) {
            document.querySelectorAll('.paint-type-btn').forEach(btn => {
                btn.classList.toggle('active', btn === e.target);
                btn.style.background =
                    btn === e.target ? 'rgba(255,107,53,0.2)' : 'rgba(255,255,255,0.05)';
                btn.style.borderColor = btn === e.target ? '#ff6b35' : 'rgba(255,255,255,0.1)';
                btn.style.color = btn === e.target ? '#ff6b35' : '#ccc';
            });
        }
        // Handle color swatches
        if (e.target.classList.contains('color-swatch')) {
            document.querySelectorAll('.color-swatch').forEach(btn => {
                btn.style.borderWidth = btn === e.target ? '2px' : '1px';
                btn.style.borderColor = btn === e.target ? '#ff6b35' : 'rgba(255,255,255,0.1)';
            });
        }
        if (e.target.classList.contains('color-swatch-pearl')) {
            document.querySelectorAll('.color-swatch-pearl').forEach(btn => {
                btn.style.borderWidth = btn === e.target ? '2px' : '1px';
                btn.style.borderColor = btn === e.target ? '#ff6b35' : 'rgba(255,255,255,0.1)';
            });
        }
    }

    refreshControls() {
        // Recreate the tab content with current values
        const paint = this.garage.customization.paint;
        document.getElementById('paint-metalness').value = paint.metalness;
        document.getElementById('paint-metalness-val').textContent = paint.metalness.toFixed(2);
        document.getElementById('paint-roughness').value = paint.roughness;
        document.getElementById('paint-roughness-val').textContent = paint.roughness.toFixed(2);
        document.getElementById('paint-clearcoat').value = paint.clearcoat;
        document.getElementById('paint-clearcoat-val').textContent = paint.clearcoat.toFixed(2);
        document.getElementById('paint-clearcoatRough').value = paint.clearcoatRoughness;
        document.getElementById('paint-clearcoatRough-val').textContent =
            paint.clearcoatRoughness.toFixed(2);
        document.getElementById('paint-primary-custom').value =
            '#' + paint.primaryColor.toString(16).padStart(6, '0');
        document.getElementById('paint-pearl-custom').value =
            '#' + paint.pearlescentColor.toString(16).padStart(6, '0');

        // Update active states
        document.querySelectorAll('.paint-type-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.type === paint.type);
        });
        document.querySelectorAll('.color-swatch').forEach(btn => {
            btn.style.borderWidth =
                parseInt(btn.dataset.color) === paint.primaryColor ? '2px' : '1px';
        });
        document.querySelectorAll('.color-swatch-pearl').forEach(btn => {
            btn.style.borderWidth =
                parseInt(btn.dataset.color) === paint.pearlescentColor ? '2px' : '1px';
        });
    }
}
