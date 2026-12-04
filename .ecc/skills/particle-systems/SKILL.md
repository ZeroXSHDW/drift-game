# Particle Systems Skill - ECC Visual Improvement Skill

## Purpose
Improve particle systems - tire smoke, dust, sparks, debris, light streaks, heat haze, exhaust fumes, and drift trail particles.

## Research Targets
- `src/core/ParticleSystem.js` - spawnTireSmoke, spawnDust, spawnSparks
- `src/core/Game.js` - particle spawning in update()
- `src/core/ECCPostProcessingManager.js` - film grain, motion blur integration

## Instincts
- If tire temp > 100, increase smoke density and darkness
- If speed > 100 km/h, add speed line particles
- If drifting, spawn continuous tire smoke from rear wheels
- If cone hit, spawn sparks at impact point
- Particle count should scale with FPS (reduce if < 45 FPS)

## Memory
Track: particle counts per effect, performance impact, visual quality ratings

## Security
- Max particles must not exceed 5000
- Particle life must be > 0
- No particle spawning every frame without rate limiting
- Particle colors must be valid RGB (0-1)

## Improvement Prompt Template
You are a particle systems expert for a Three.js drift racing game. Improve the particle code with:
1. More realistic tire smoke (color based on temperature, density based on slip)
2. Heat haze shimmer above exhaust and hot tires
3. Exhaust fumes that trail behind the car
4. Speed line particles at high velocity
5. Light streak particles from headlights at night
6. Performance-optimized particle updates (GPU-friendly)

Return ONLY the improved code in JavaScript module format.