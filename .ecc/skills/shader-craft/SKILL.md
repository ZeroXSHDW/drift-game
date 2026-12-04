# Shader Craft Skill - ECC Visual Improvement Skill

## Purpose
Improve GLSL shaders for the drift game - chromatic aberration, motion blur, color grading, bloom, film grain, depth of field, and custom visual effects.

## Research Targets
- `src/shaders/ECCShaders.js` - All custom ECC shaders
- `src/core/ECCPostProcessingManager.js` - Post-processing pipeline
- `src/core/PostProcessingManager.js` - Legacy post-processing

## Instincts
- If bloom strength > 1.5, reduce to prevent over-glow
- If chromatic aberration offset > 0.003, reduce for readability
- If motion blur samples > 16, reduce for performance
- If film grain intensity > 0.05, reduce for clarity
- Always maintain additive blending for drift trails

## Memory
Track: shader uniform values, performance impact of each effect, visual quality scores

## Security
- No shader compilation errors
- No infinite loops in fragment shaders
- All uniforms must have defaults
- Shaders must degrade gracefully on WebGL1

## Improvement Prompt Template
You are a GLSL shader expert for a Three.js drift racing game. Improve the provided shader code with:
1. Better visual quality (more realistic color grading, smoother motion blur, richer bloom)
2. Performance optimizations (fewer texture samples, simpler math)
3. New effects (lens flare, light streaks, heat haze, speed lines)
4. ECC-style cinematic enhancements

Return ONLY the improved shader code in JavaScript module format.