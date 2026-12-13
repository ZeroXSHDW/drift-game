// Mountain Track Generator with Gradients and Hairpins
// Generates a closed-loop touge (mountain pass) circuit with:
//  - Elevation profile (climbs + descents, returns to start height)
//  - Sweeping S-curves with radial modulation
//  - Tight hairpin switchbacks (auto-detected from turn angle)
//  - Per-point gradient (%) computed from elevation delta
import * as THREE from 'three';

export class MountainTrackGenerator {
    /**
     * Generate a mountain pass track.
     * @returns {{geometry: THREE.BufferGeometry, options: {width: number, detail: number}, points: Array}}
     */
    static generateTrack() {
        const SEGMENTS = 64;
        const BASE_RADIUS = 60;

        // Hairpin switchback centers (angles around the loop where pins occur)
        const hairpinAngles = [Math.PI * 0.18, Math.PI * 0.62, Math.PI * 1.15, Math.PI * 1.7];
        const HAIRPIN_SHARPNESS = 1.0;

        const rawPoints = [];
        for (let i = 0; i < SEGMENTS; i++) {
            const t = (i / SEGMENTS) * Math.PI * 2;

            // Radial modulation creates sweeping S-curves
            let radius = BASE_RADIUS + Math.sin(t * 3) * 18 + Math.cos(t * 2 + 0.5) * 10;

            // Pull inward sharply at hairpin angles to create switchback pins
            for (const ha of hairpinAngles) {
                let d = Math.abs(t - ha);
                d = Math.min(d, Math.PI * 2 - d);
                const pin = Math.exp(-(d * d) / (2 * 0.16 * 0.16)); // narrow gaussian
                radius -= pin * 34 * HAIRPIN_SHARPNESS;
            }

            // Elevation: climbs and descents that sum to zero over the loop
            const y = Math.sin(t * 2) * 12 + Math.sin(t * 3 + 1.2) * 6 + Math.cos(t) * 3;

            rawPoints.push({
                x: Math.cos(t) * radius,
                y: y,
                z: Math.sin(t) * radius,
            });
        }

        // Compute per-point gradient (%) and hairpin flags from geometry
        const points = [];
        for (let i = 0; i < rawPoints.length; i++) {
            const prev = rawPoints[(i - 1 + rawPoints.length) % rawPoints.length];
            const curr = rawPoints[i];
            const next = rawPoints[(i + 1) % rawPoints.length];

            // Gradient: elevation change / horizontal distance (%)
            const dx = next.x - prev.x;
            const dz = next.z - prev.z;
            const dy = next.y - prev.y;
            const horizontal = Math.sqrt(dx * dx + dz * dz) || 1;
            const gradient = (dy / horizontal) * 100;

            // Hairpin detection: turn angle between incoming and outgoing segments
            const inX = curr.x - prev.x,
                inZ = curr.z - prev.z;
            const outX = next.x - curr.x,
                outZ = next.z - curr.z;
            const dot =
                (inX * outX + inZ * outZ) /
                ((Math.sqrt(inX * inX + inZ * inZ) || 1) *
                    (Math.sqrt(outX * outX + outZ * outZ) || 1));
            const turnAngle = Math.acos(Math.max(-1, Math.min(1, dot)));
            const isHairpin = turnAngle > 1.9; // > ~109 degrees = hairpin

            points.push({ x: curr.x, y: curr.y, z: curr.z, gradient, isHairpin });
        }

        // Build BufferGeometry with centerline + gradient/hairpin attributes
        const geometry = new THREE.BufferGeometry();
        const vertices = [];
        const gradients = [];
        const hairpins = [];

        points.forEach(p => {
            vertices.push(p.x, p.y, p.z);
            gradients.push(p.gradient);
            hairpins.push(p.isHairpin ? 1 : 0);
        });

        geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        geometry.setAttribute('gradient', new THREE.Float32BufferAttribute(gradients, 1));
        geometry.setAttribute('isHairpin', new THREE.Uint8BufferAttribute(hairpins, 1));

        return {
            geometry,
            options: { width: 10, detail: 50 },
            points,
        };
    }
}
