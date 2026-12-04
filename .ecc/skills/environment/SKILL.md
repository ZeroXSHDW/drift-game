# Environment Skill - ECC Visual Improvement Skill

## Purpose
Improve environment visuals - track surface, skybox, barriers, kerbs, lighting poles, ground textures, fog, and atmospheric effects.

## Research Targets
- `src/core/Game.js` - createGround(), createSkybox(), createTrackEnvironment()
- `src/core/EnvironmentMap.js` - sky gradient, sun, clouds
- `src/core/WeatherSystem.js` - fog colors, rain intensity

## Instincts
- Track surface should have subtle noise/detail for realism
- Skybox should match time of day colors
- Fog should thicken at night/distance
- Barriers should have tire stacks and reflect light
- Kerbs should be bright red/white for visibility

## Memory
Track: environment asset counts, fog settings per time of day, skybox colors

## Security
- Geometry sizes must be reasonable (< 10000 units)
- Material colors must be valid
- No memory leaks from unused geometries
- Fog color must match skybox

## Improvement Prompt Template
You are an environment artist for a Three.js drift racing game. Improve the environment code with:
1. Detailed track surface with tire marks and texture variation
2. Dynamic skybox with clouds, stars, and day/night cycle
3. Enhanced track barriers with tire walls and safety fencing
4. Kerbs and curbing with proper materials
5. Atmospheric fog that matches time of day
6. Ground texture detail and normal mapping
7. Track lighting poles with glowing effects at night

Return ONLY the improved code in JavaScript module format.