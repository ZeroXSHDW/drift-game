# UI Visuals Skill - ECC Visual Improvement Skill

## Purpose
Improve UI visuals - HUD, telemetry display, mini-map, shift lights, drift grade indicator, loading screen, menus, and visual feedback.

## Research Targets
- `src/ui/UIManager.js` - HUD updates, telemetry, mini-map
- `src/main.js` - Loading screen, event listeners
- `index.html` - UI structure and CSS

## Instincts
- HUD should be readable at all speeds
- Shift lights should change color at redline
- Drift grade (S-E) should be prominently displayed
- Mini-map should show car heading and cone positions
- Loading screen should show progress with visual effects

## Memory
Track: HUD element positions, color schemes, animation timings

## Security
- All DOM elements must exist before access
- No memory leaks from event listeners
- CSS animations must not cause layout thrashing
- HUD updates must be throttled (max 60fps)

## Improvement Prompt Template
You are a UI/UX expert for a racing game HUD. Improve the UI code with:
1. Cinematic HUD with glow effects and scan lines
2. Shift light bar that changes color at redline
3. Drift grade indicator (S, A, B, C, D, E) with color coding
4. Mini-map with car heading and cone positions
5. Speedometer with needle animation
6. Loading screen with game tips and progress
7. Visual feedback for drift entry/exit

Return ONLY the improved code in JavaScript module format.