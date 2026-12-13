// Track Surface Manager - Different surface types with unique grip characteristics
export class TrackSurfaceManager {
    constructor() {
        this.surfaces = {
            // Asphalt variants
            asphalt_new: {
                id: 'asphalt_new',
                name: 'Fresh Asphalt',
                description: 'Smooth, high-grip fresh pavement',
                baseGrip: 1.1,
                wearRate: 0.5,
                color: 0x222222,
                roughness: 0.2,
                wetGripMultiplier: 0.85,
                dustMultiplier: 0.1,
                temperatureAbsorption: 1.1,
                tags: ['asphalt', 'track', 'high-grip'],
            },
            asphalt_worn: {
                id: 'asphalt_worn',
                name: 'Worn Asphalt',
                description: 'Polished, lower grip aged pavement',
                baseGrip: 0.9,
                wearRate: 0.8,
                color: 0x333333,
                roughness: 0.4,
                wetGripMultiplier: 0.75,
                dustMultiplier: 0.3,
                temperatureAbsorption: 1.0,
                tags: ['asphalt', 'street', 'medium-grip'],
            },
            asphalt_cracked: {
                id: 'asphalt_cracked',
                name: 'Cracked Asphalt',
                description: 'Broken surface with variable grip',
                baseGrip: 0.75,
                wearRate: 1.2,
                color: 0x444444,
                roughness: 0.6,
                wetGripMultiplier: 0.65,
                dustMultiplier: 0.6,
                temperatureAbsorption: 0.9,
                tags: ['asphalt', 'street', 'low-grip', 'bumpy'],
            },

            // Concrete variants
            concrete_smooth: {
                id: 'concrete_smooth',
                name: 'Smooth Concrete',
                description: 'Airport-style smooth concrete, consistent grip',
                baseGrip: 1.0,
                wearRate: 0.3,
                color: 0xaaaaaa,
                roughness: 0.15,
                wetGripMultiplier: 0.9,
                dustMultiplier: 0.05,
                temperatureAbsorption: 0.8,
                tags: ['concrete', 'airport', 'high-grip', 'cool'],
            },
            concrete_rough: {
                id: 'concrete_rough',
                name: 'Rough Concrete',
                description: 'Textured concrete with more mechanical grip',
                baseGrip: 1.05,
                wearRate: 0.7,
                color: 0x999999,
                roughness: 0.5,
                wetGripMultiplier: 0.8,
                dustMultiplier: 0.2,
                temperatureAbsorption: 0.85,
                tags: ['concrete', 'industrial', 'high-grip', 'abrasive'],
            },
            concrete_polished: {
                id: 'concrete_polished',
                name: 'Polished Concrete',
                description: 'Slippery polished concrete, low grip when cold',
                baseGrip: 0.7,
                wearRate: 0.2,
                color: 0xcccccc,
                roughness: 0.1,
                wetGripMultiplier: 0.5,
                dustMultiplier: 0.02,
                temperatureAbsorption: 0.7,
                tags: ['concrete', 'warehouse', 'low-grip', 'slippery'],
            },

            // Dirt/Gravel variants
            dirt_packed: {
                id: 'dirt_packed',
                name: 'Packed Dirt',
                description: 'Hard-packed dirt, moderate grip, high dust',
                baseGrip: 0.65,
                wearRate: 1.5,
                color: 0x8b7355,
                roughness: 0.7,
                wetGripMultiplier: 1.2, // Mud can be grippier
                dustMultiplier: 1.5,
                temperatureAbsorption: 0.5,
                tags: ['dirt', 'rally', 'medium-grip', 'dusty'],
            },
            dirt_loose: {
                id: 'dirt_loose',
                name: 'Loose Dirt',
                description: 'Loose surface, very low grip, massive dust',
                baseGrip: 0.4,
                wearRate: 2.5,
                color: 0xa0855a,
                roughness: 0.9,
                wetGripMultiplier: 1.5,
                dustMultiplier: 3.0,
                temperatureAbsorption: 0.4,
                tags: ['dirt', 'rally', 'low-grip', 'very-dusty'],
            },
            gravel: {
                id: 'gravel',
                name: 'Gravel',
                description: 'Loose stones, unpredictable grip',
                baseGrip: 0.55,
                wearRate: 2.0,
                color: 0x777777,
                roughness: 0.85,
                wetGripMultiplier: 1.1,
                dustMultiplier: 2.0,
                temperatureAbsorption: 0.5,
                tags: ['gravel', 'rally', 'low-grip', 'stones'],
            },

            // Special surfaces
            grass: {
                id: 'grass',
                name: 'Grass',
                description: 'Very low grip, high drag',
                baseGrip: 0.3,
                wearRate: 0.1,
                color: 0x2d5a1a,
                roughness: 0.6,
                wetGripMultiplier: 0.2,
                dustMultiplier: 0.5,
                temperatureAbsorption: 0.3,
                tags: ['grass', 'off-track', 'very-low-grip'],
            },
            sand: {
                id: 'sand',
                name: 'Sand',
                description: 'Deep sand, extremely low grip',
                baseGrip: 0.2,
                wearRate: 0.05,
                color: 0xe8dcc8,
                roughness: 0.95,
                wetGripMultiplier: 0.5,
                dustMultiplier: 4.0,
                temperatureAbsorption: 0.2,
                tags: ['sand', 'beach', 'extreme-low-grip'],
            },
            ice: {
                id: 'ice',
                name: 'Ice',
                description: 'Near-zero grip surface',
                baseGrip: 0.08,
                wearRate: 0.01,
                color: 0xddeeff,
                roughness: 0.02,
                wetGripMultiplier: 1.0,
                dustMultiplier: 0.0,
                temperatureAbsorption: 0.1,
                tags: ['ice', 'winter', 'no-grip'],
            },
            rumble_strip: {
                id: 'rumble_strip',
                name: 'Rumble Strip',
                description: 'Concrete kerbs with vibration feedback',
                baseGrip: 0.95,
                wearRate: 0.5,
                color: 0xff0000,
                roughness: 0.8,
                wetGripMultiplier: 0.7,
                dustMultiplier: 0.1,
                temperatureAbsorption: 0.9,
                tags: ['concrete', 'track', 'kerb', 'vibration'],
            },
        };

        // Track surface layouts - maps track zones to surface types
        this.trackLayouts = {
            drift_course_1: {
                // Harbor - mostly worn asphalt with some concrete sections
                default: 'asphalt_worn',
                zones: [
                    { bounds: { min: [-100, -100], max: [100, 100] }, surface: 'asphalt_worn' },
                    { bounds: { min: [-50, -50], max: [50, 50] }, surface: 'concrete_smooth' }, // Start/finish area
                ],
            },
            drift_course_2: {
                // Mountain - asphalt with gravel shoulders
                default: 'asphalt_worn',
                zones: [
                    { bounds: { min: [-200, -200], max: [200, 200] }, surface: 'asphalt_worn' },
                ],
                shoulder: 'gravel',
            },
            drift_course_3: {
                // Industrial - mix of concrete and asphalt
                default: 'concrete_rough',
                zones: [
                    { bounds: { min: [-150, -150], max: [150, 150] }, surface: 'concrete_rough' },
                    { bounds: { min: [-80, -80], max: [80, 80] }, surface: 'asphalt_new' }, // Main straight
                ],
            },
            drift_course_4: {
                // Airport - smooth concrete
                default: 'concrete_smooth',
                zones: [
                    { bounds: { min: [-300, -300], max: [300, 300] }, surface: 'concrete_smooth' },
                ],
            },
            drift_course_5: {
                // Dockyard - mix
                default: 'asphalt_cracked',
                zones: [
                    { bounds: { min: [-200, -200], max: [200, 200] }, surface: 'asphalt_cracked' },
                ],
                shoulder: 'dirt_packed',
            },
            drift_course_6: {
                // City Streets - polished asphalt
                default: 'asphalt_worn',
                zones: [
                    { bounds: { min: [-150, -150], max: [150, 150] }, surface: 'asphalt_worn' },
                ],
            },
            drift_course_7: {
                // Desert - dirt and sand
                default: 'dirt_packed',
                zones: [
                    { bounds: { min: [-250, -250], max: [250, 250] }, surface: 'dirt_packed' },
                    { bounds: { min: [-100, -100], max: [100, 100] }, surface: 'sand' }, // Sand traps
                ],
            },
            drift_course_8: {
                // Snow Mountain - ice and packed snow
                default: 'ice',
                zones: [
                    { bounds: { min: [-200, -200], max: [200, 200] }, surface: 'ice' },
                    { bounds: { min: [-50, -50], max: [50, 50] }, surface: 'dirt_packed' }, // Cleared racing line
                ],
            },
            drift_course_9: {
                // Forest - dirt and gravel
                default: 'dirt_loose',
                zones: [
                    { bounds: { min: [-200, -200], max: [200, 200] }, surface: 'dirt_loose' },
                    { bounds: { min: [-100, -100], max: [100, 100] }, surface: 'gravel' }, // Main path
                ],
            },
            drift_course_10: {
                // Skid Pad - polished concrete
                default: 'concrete_polished',
                zones: [
                    {
                        bounds: { min: [-100, -100], max: [100, 100] },
                        surface: 'concrete_polished',
                    },
                ],
            },
        };

        this.currentTrackId = null;
        this.currentLayout = null;

        // Gradient/hairpin point data (set by TrackManager for mountain tracks)
        this.gradientData = null;
    }

    init(trackId) {
        this.currentTrackId = trackId;
        this.currentLayout = this.trackLayouts[trackId] || { default: 'asphalt_worn' };
    }

    /**
     * Store gradient/hairpin centerline points for a track.
     * @param {string} trackId
     * @param {{points: Array<{x: number, y: number, z: number, gradient: number, isHairpin: boolean}>}} data
     */
    setGradientData(trackId, data) {
        this.gradientData = { trackId, ...data };
    }

    /**
     * Find the nearest gradient point to (x, z) within maxDist.
     * @returns {{gradient: number, isHairpin: boolean, dist: number}|null}
     */
    getGradientAtPosition(x, z, maxDist = 15) {
        if (!this.gradientData || !this.gradientData.points) {
            return null;
        }

        let nearest = null;
        let nearestDist = Infinity;
        for (const p of this.gradientData.points) {
            const dx = x - p.x;
            const dz = z - p.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist < nearestDist) {
                nearestDist = dist;
                nearest = p;
            }
        }

        if (!nearest || nearestDist > maxDist) {
            return null;
        }
        return { gradient: nearest.gradient, isHairpin: nearest.isHairpin, dist: nearestDist };
    }

    getSurfaceAtPosition(x, z) {
        if (!this.currentLayout) {
            return this.getSurface('asphalt_worn');
        }

        let surface;
        // Check zones
        if (this.currentLayout.zones) {
            let matched = false;
            for (const zone of this.currentLayout.zones) {
                const { min, max } = zone.bounds;
                if (x >= min[0] && x <= max[0] && z >= min[1] && z <= max[1]) {
                    surface = this.getSurface(zone.surface);
                    matched = true;
                    break;
                }
            }
            if (!matched) {
                surface = null;
            }
        }

        // Check shoulder
        if (!surface && this.currentLayout.shoulder) {
            // Simple shoulder detection - could be improved with track bounds
            surface = this.getSurface(this.currentLayout.shoulder);
        }

        if (!surface) {
            surface = this.getSurface(this.currentLayout.default);
        }

        // Attach gradient/hairpin data if this track has any (near the centerline)
        const gradientInfo = this.getGradientAtPosition(x, z);
        if (gradientInfo) {
            surface = {
                ...surface,
                gradient: gradientInfo.gradient,
                isHairpin: gradientInfo.isHairpin,
            };
        }

        return surface;
    }

    getSurface(surfaceId) {
        return this.surfaces[surfaceId] || this.surfaces.asphalt_worn;
    }

    getDefaultSurface() {
        return this.getSurface(this.currentLayout?.default || 'asphalt_worn');
    }

    getSurfaceGrip(surfaceId, isWet = false, temperature = 20) {
        const surface = this.getSurface(surfaceId);
        let grip = surface.baseGrip;

        if (isWet) {
            grip *= surface.wetGripMultiplier;
        }

        // Temperature effect (optimal around 25-35°C)
        if (temperature < 10) {
            grip *= 0.8 + (temperature / 10) * 0.2; // Cold tires/surface
        } else if (temperature > 40) {
            grip *= 1.0 - Math.min(0.3, (temperature - 40) * 0.01); // Hot surface
        }

        return grip;
    }

    getDustMultiplier(surfaceId) {
        const surface = this.getSurface(surfaceId);
        return surface.dustMultiplier || 0.1;
    }

    getWearRate(surfaceId) {
        const surface = this.getSurface(surfaceId);
        return surface.wearRate || 1.0;
    }

    getSurfaceColor(surfaceId) {
        const surface = this.getSurface(surfaceId);
        return surface.color || 0x333333;
    }

    getSurfaceRoughness(surfaceId) {
        const surface = this.getSurface(surfaceId);
        return surface.roughness || 0.3;
    }

    // Get all available surfaces for UI
    getAllSurfaces() {
        return Object.values(this.surfaces);
    }

    // Get surfaces by tag
    getSurfacesByTag(tag) {
        return Object.values(this.surfaces).filter(s => s.tags?.includes(tag));
    }
}
