import * as THREE from 'three';
// Utility functions
export class MathUtils {
    static lerp(a, b, t) {
        return a + (b - a) * t;
    }

    static clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    static map(value, inMin, inMax, outMin, outMax) {
        return ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
    }

    static degToRad(deg) {
        return (deg * Math.PI) / 180;
    }

    static radToDeg(rad) {
        return (rad * 180) / Math.PI;
    }

    static smoothStep(t) {
        return t * t * (3 - 2 * t);
    }

    static smootherStep(t) {
        return t * t * t * (t * (t * 6 - 15) + 10);
    }

    // === Numerical safety helpers ===

    /**
     * Safe division that never returns NaN/Infinity.
     * Falls back to `fallback` when the divisor is zero or the result is non-finite.
     */
    static safeDiv(numerator, denominator, fallback = 0) {
        if (denominator === 0 || !Number.isFinite(denominator)) {
            return fallback;
        }
        const result = numerator / denominator;
        return Number.isFinite(result) ? result : fallback;
    }

    /**
     * Returns `value` if finite, otherwise `fallback`. Guards against NaN/Infinity
     * propagating through hot physics loops from bad external state.
     */
    static finiteOr(value, fallback = 0) {
        return Number.isFinite(value) ? value : fallback;
    }

    /**
     * Clamp that also handles non-finite input gracefully (returns min).
     */
    static safeClamp(value, min, max) {
        if (!Number.isFinite(value)) {
            return min;
        }
        return Math.max(min, Math.min(max, value));
    }

    /**
     * Frame-rate independent exponential smoothing.
     * Equivalent to lerp(current, target, 1 - exp(-k * dt)) — stable at any timestep.
     */
    static damp(current, target, lambda, delta) {
        return target + (current - target) * Math.exp(-lambda * delta);
    }

    /**
     * Wrap an angle in radians to the [-PI, PI] range.
     * Useful for slip angles, drift angles, and yaw differences.
     */
    static wrapAngle(angle) {
        if (!Number.isFinite(angle)) {
            return 0;
        }
        let a = angle % (Math.PI * 2);
        if (a > Math.PI) {
            a -= Math.PI * 2;
        }
        if (a < -Math.PI) {
            a += Math.PI * 2;
        }
        return a;
    }

    /**
     * Move `current` toward `target` by at most `maxDelta` (no overshoot).
     */
    static moveToward(current, target, maxDelta) {
        const diff = target - current;
        if (Math.abs(diff) <= maxDelta) {
            return target;
        }
        return current + Math.sign(diff) * maxDelta;
    }

    /**
     * Normalise angle difference a-b into [-PI, PI] (shortest signed difference).
     */
    static angleDelta(a, b) {
        return MathUtils.wrapAngle(a - b);
    }
}

export class ColorUtils {
    static hslToHex(h, s, l) {
        h /= 360;
        s /= 100;
        l /= 100;

        let r, g, b;
        if (s === 0) {
            r = g = b = l;
        } else {
            const hue2rgb = (p, q, t) => {
                if (t < 0) {
                    t += 1;
                }
                if (t > 1) {
                    t -= 1;
                }
                if (t < 1 / 6) {
                    return p + (q - p) * 6 * t;
                }
                if (t < 1 / 2) {
                    return q;
                }
                if (t < 2 / 3) {
                    return p + (q - p) * (2 / 3 - t) * 6;
                }
                return p;
            };

            const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            const p = 2 * l - q;
            r = hue2rgb(p, q, h + 1 / 3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1 / 3);
        }

        const toHex = x => {
            const hex = Math.round(x * 255).toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        };

        return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    }

    static hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result
            ? {
                  r: parseInt(result[1], 16),
                  g: parseInt(result[2], 16),
                  b: parseInt(result[3], 16),
              }
            : null;
    }
}

export class FormatUtils {
    static formatTime(ms) {
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);
        const millis = Math.floor((ms % 1000) / 10);
        return `${minutes}:${seconds.toString().padStart(2, '0')}.${millis.toString().padStart(2, '0')}`;
    }

    static formatSpeed(kmh, units = 'metric') {
        if (units === 'imperial') {
            return `${Math.round(kmh * 0.621371)} mph`;
        }
        return `${Math.round(kmh)} km/h`;
    }

    static formatPower(kw, _units = 'metric') {
        if (_units === 'imperial') {
            return `${Math.round(kw * 1.34102)} hp`;
        }
        return `${Math.round(kw)} kW`;
    }

    static formatTorque(nm, units = 'metric') {
        if (units === 'imperial') {
            return `${Math.round(nm * 0.737562)} lb-ft`;
        }
        return `${Math.round(nm)} Nm`;
    }

    static formatWeight(kg, units = 'metric') {
        if (units === 'imperial') {
            return `${Math.round(kg * 2.20462)} lbs`;
        }
        return `${kg} kg`;
    }
}

export class StorageUtils {
    static save(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
            return true;
        } catch (e) {
            console.warn('Failed to save to localStorage:', e);
            return false;
        }
    }

    static load(key, defaultValue = null) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : defaultValue;
        } catch (e) {
            console.warn('Failed to load from localStorage:', e);
            return defaultValue;
        }
    }

    static remove(key) {
        localStorage.removeItem(key);
    }

    static clear() {
        localStorage.clear();
    }
}

export class GeometryUtils {
    static createRoundedBox(width, height, depth, radius, segments) {
        const shape = new THREE.Shape();
        const eps = 0.00001;
        const radius2 = radius - eps;

        shape.moveTo(-width / 2 + radius, -height / 2);
        shape.lineTo(width / 2 - radius, -height / 2);
        shape.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + radius);
        shape.lineTo(width / 2, height / 2 - radius);
        shape.quadraticCurveTo(width / 2, height / 2, width / 2 - radius, height / 2);
        shape.lineTo(-width / 2 + radius, height / 2);
        shape.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - radius);
        shape.lineTo(-width / 2, -height / 2 + radius);
        shape.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + radius, -height / 2);

        const extrudeSettings = {
            steps: 1,
            depth: depth,
            bevelEnabled: true,
            bevelThickness: radius2,
            bevelSize: radius2,
            bevelSegments: segments,
        };

        return new THREE.ExtrudeGeometry(shape, extrudeSettings);
    }

    static createTireProfile(outerRadius, innerRadius, width, segments = 16) {
        const geo = new THREE.CylinderGeometry(outerRadius, outerRadius, width, segments);
        geo.rotateZ(Math.PI / 2);
        return geo;
    }
}

export class ParticleUtils {
    static createTireSmoke(position, velocity, color = 0xffffff) {
        const particles = [];
        const count = 8;

        for (let i = 0; i < count; i++) {
            const geo = new THREE.SphereGeometry(0.15 + Math.random() * 0.1, 4, 4);
            const mat = new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.6,
            });
            const particle = new THREE.Mesh(geo, mat);
            particle.position.copy(position);
            particle.userData = {
                velocity: velocity
                    .clone()
                    .add(
                        new THREE.Vector3(
                            (Math.random() - 0.5) * 2,
                            Math.random() * 2,
                            (Math.random() - 0.5) * 2
                        )
                    ),
                life: 1.0,
                maxLife: 0.5 + Math.random() * 0.5,
            };
            particles.push(particle);
        }

        return particles;
    }

    static updateParticles(particles, delta, scene) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.userData.life -= delta;

            if (p.userData.life <= 0) {
                scene.remove(p);
                p.geometry.dispose();
                p.material.dispose();
                particles.splice(i, 1);
            } else {
                p.position.addScaledVector(p.userData.velocity, delta);
                p.userData.velocity.y -= 2 * delta; // gravity
                p.material.opacity = (p.userData.life / p.userData.maxLife) * 0.6;
                p.scale.setScalar(1 + (1 - p.userData.life / p.userData.maxLife) * 2);
            }
        }
    }
}

export class AudioUtils {
    static createEngineSound(audioContext, _type = 'v8') {
        // Create a simple engine sound using Web Audio API
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();

        oscillator.type = 'sawtooth';
        filter.type = 'lowpass';
        filter.frequency.value = 800;
        filter.Q.value = 2;

        oscillator.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(audioContext.destination);

        gainNode.gain.value = 0;

        return {
            oscillator,
            gainNode,
            filter,
            play: () => oscillator.start(),
            stop: () => oscillator.stop(),
            setRPM: (rpm, maxRpm) => {
                const freq = 30 + (rpm / maxRpm) * 200;
                oscillator.frequency.setTargetAtTime(freq, audioContext.currentTime, 0.05);
                gainNode.gain.setTargetAtTime(0.3, audioContext.currentTime, 0.1);
            },
            setThrottle: throttle => {
                gainNode.gain.setTargetAtTime(throttle * 0.4, audioContext.currentTime, 0.1);
            },
        };
    }
}

export class PerformanceUtils {
    static fps = 0;
    static frameTimes = [];
    static lastTime = performance.now();

    static update() {
        const now = performance.now();
        const dt = now - this.lastTime;
        this.lastTime = now;

        this.frameTimes.push(dt);
        if (this.frameTimes.length > 60) {
            this.frameTimes.shift();
        }

        this.fps = Math.round(
            1000 / (this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length)
        );
    }

    static getFPS() {
        return this.fps;
    }

    static getFrameTime() {
        return this.frameTimes[this.frameTimes.length - 1] || 0;
    }
}

// Export all
export const Utils = {
    Math: MathUtils,
    Color: ColorUtils,
    Format: FormatUtils,
    Storage: StorageUtils,
    Geometry: GeometryUtils,
    Particle: ParticleUtils,
    Audio: AudioUtils,
    Performance: PerformanceUtils,
};
