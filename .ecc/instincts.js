// ECC Instincts Engine - Heuristic rules for visual improvements
// Following ECC architecture: instincts drive when/how to apply improvements

export class ECCInstincts {
    constructor(options = {}) {
        this.options = {
            minFPS: 30,
            targetFPS: 60,
            ...options
        };

        this.rules = [];
        this.lastEvaluation = 0;
        this.evaluationInterval = 5000; // ms

        this.registerDefaultRules();
    }

    registerDefaultRules() {
        // Performance rules
        this.addRule({
            id: 'perf-low-fps-reduce-particles',
            condition: (ctx) => ctx.fps < this.options.minFPS,
            action: 'reduce_particle_count',
            priority: 10,
            description: 'Reduce particle count when FPS is low'
        });

        this.addRule({
            id: 'perf-high-fps-increase-quality',
            condition: (ctx) => ctx.fps > this.options.targetFPS,
            action: 'increase_visual_quality',
            priority: 5,
            description: 'Increase visual quality when FPS is high'
        });

        // Drift-based rules
        this.addRule({
            id: 'drift-high-angle-increase-motion-blur',
            condition: (ctx) => ctx.driftAngle > 0.5 && ctx.isDrifting,
            action: 'increase_motion_blur',
            priority: 8,
            description: 'Increase motion blur during high-angle drifts'
        });

        // Time of day rules
        this.addRule({
            id: 'night-increase-bloom',
            condition: (ctx) => ctx.timeOfDay === 'night',
            action: 'increase_night_bloom',
            priority: 7,
            description: 'Increase bloom for night racing'
        });

        this.addRule({
            id: 'day-reduce-artificial-lights',
            condition: (ctx) => ctx.timeOfDay === 'day',
            action: 'reduce_artificial_lights',
            priority: 6,
            description: 'Reduce artificial lights during day'
        });

        // Tire temperature rules
        this.addRule({
            id: 'hot-tires-darken-smoke',
            condition: (ctx) => ctx.tireTemp > 100,
            action: 'darken_tire_smoke',
            priority: 7,
            description: 'Darken tire smoke when tires are hot'
        });

        // Speed-based rules
        this.addRule({
            id: 'high-speed-add-lens-flare',
            condition: (ctx) => ctx.speedKmh > 150,
            action: 'add_speed_lens_flare',
            priority: 6,
            description: 'Add lens flare at high speeds'
        });
    }

    addRule(rule) {
        this.rules.push(rule);
        // Sort by priority (highest first)
        this.rules.sort((a, b) => b.priority - a.priority);
    }

    evaluate(context) {
        const now = Date.now();
        if (now - this.lastEvaluation < this.evaluationInterval) {
            return [];
        }
        this.lastEvaluation = now;

        const triggered = [];
        for (const rule of this.rules) {
            try {
                if (rule.condition(context)) {
                    triggered.push(rule);
                }
            } catch (err) {
                console.error(`ECC instinct rule ${rule.id} failed:`, err.message);
            }
        }

        return triggered;
    }

    getRecommendations(context) {
        const triggered = this.evaluate(context);
        return triggered.map(rule => ({
            skill: this.mapActionToSkill(rule.action),
            action: rule.action,
            priority: rule.priority,
            description: rule.description,
            context
        }));
    }

    mapActionToSkill(action) {
        const mapping = {
            'reduce_particle_count': 'particle-systems',
            'increase_visual_quality': 'post-processing',
            'increase_motion_blur': 'post-processing',
            'increase_night_bloom': 'lighting-engine',
            'reduce_artificial_lights': 'lighting-engine',
            'darken_tire_smoke': 'particle-systems',
            'add_speed_lens_flare': 'post-processing',
            'increase_shader_quality': 'shader-craft',
            'improve_car_reflections': 'car-visuals',
            'enhance_environment': 'environment',
            'improve_hud_readability': 'ui-visuals'
        };
        return mapping[action] || 'post-processing';
    }
}
