# Car Visuals Skill - ECC Visual Improvement Skill

## Purpose
Improve car visuals - PBR materials, clearcoat layers, reflections, brake glow, wheel details, exhaust, damage states, and paint effects.

## Research Targets
- `src/cars/CarManager.js` - createCarMesh(), PBR materials, wheel system
- `src/core/Game.js` - car mesh transforms, brake glow updates

## Instincts
- Clearcoat roughness should be 0.05-0.15 for glossy paint
- Metalness should be 0.8-0.95 for car bodies
- Brake glow should scale with brake temperature (0-1)
- Env map intensity should be 1.0-1.5 for reflections
- Wheel rim metalness should be high (0.9+)

## Memory
Track: PBR material values per car, reflection quality, brake glow curves

## Security
- All colors must be valid hex (0xRRGGBB)
- Material properties must be in valid ranges (0-1)
- Env map must be set before rendering
- No null material references

## Improvement Prompt Template
You are a car rendering expert for a Three.js drift racing game. Improve the car visuals with:
1. Enhanced PBR materials (better clearcoat, anisotropy for metallic paint)
2. Real-time reflections using environment maps
3. Brake glow that intensifies with heat
4. Wheel spin blur at high RPM
5. Exhaust smoke and heat haze
6. Paint scratch and dirt accumulation over time
7. Dynamic reflections that update as car moves

Return ONLY the improved code in JavaScript module format.