# Post-Processing Skill - ECC Visual Improvement Skill

## Purpose
Improve post-processing pipeline - bloom, SSAO, chromatic aberration, color grade, vignette, film grain, depth of field, motion blur, and custom ECC passes.

## Research Targets
- `src/core/ECCPostProcessingManager.js` - Main ECC post-processing pipeline
- `src/core/PostProcessingManager.js` - Legacy post-processing fallback
- `src/shaders/ECCShaders.js` - All custom shaders

## Instincts
- If FPS < 30, disable SSAO and depth of field
- If night time, increase bloom strength for street lights
- If drifting, increase motion blur intensity
- Chromatic aberration should be subtle (0.001-0.003)
- Film grain should be minimal (0.02-0.04)

## Memory
Track: post-processing pass order, performance per pass, visual quality scores

## Security
- All ShaderPass uniforms must exist in shader definition
- Pass order must be logical (SSAO before bloom, etc.)
- OutputPass must be last in composer
- No circular pass references

## Improvement Prompt Template
You are a post-processing expert for a Three.js drift racing game. Improve the post-processing pipeline with:
1. Better bloom with thresholding for neon/headlight glow
2. Enhanced color grading with cinematic LUT-style curves
3. Adaptive motion blur based on drift angle and speed
4. Lens flare and light streak effects
5. Chromatic aberration that increases with speed
6. Vignette that darkens corners for focus

Return ONLY the improved code in JavaScript module format.