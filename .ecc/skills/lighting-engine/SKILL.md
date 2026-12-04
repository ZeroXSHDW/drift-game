# Lighting Engine Skill - ECC Visual Improvement Skill

## Purpose
Improve lighting systems - sun light, fill lights, track floodlights, day/night cycle, area lights, practical lights, and light bleeding effects.

## Research Targets
- `src/core/Game.js` - createLights(), updateTrackLights(), updateSkybox()
- `src/core/WeatherSystem.js` - updateLighting(), day/night cycle
- `src/core/EnvironmentMap.js` - sun visual, sky gradient

## Instincts
- If night time, increase track floodlight intensity
- If day time, reduce artificial lights, boost sun intensity
- If drifting, add temporary light streaks at car position
- Sun light intensity should match time of day (0.02 night, 3.0 day)

## Memory
Track: light intensities per time of day, shadow quality settings, light count vs FPS

## Security
- Light intensity must be >= 0
- Shadow map sizes must be powers of 2
- Light count must not exceed performance budget
- No light position at (0,0,0) unless intentional

## Improvement Prompt Template
You are a lighting expert for a Three.js drift racing game. Improve the lighting code with:
1. More realistic day/night transitions
2. Better sun position and color based on time
3. Enhanced track floodlights for night racing
4. Light bleeding and glow effects around bright lights
5. Performance-optimized shadow cascades

Return ONLY the improved code in JavaScript module format.