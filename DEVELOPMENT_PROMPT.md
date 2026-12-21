# Drift Game - Continuous Development Prompt

## Project Overview
**Drift Game** is a WebGL-based drift racing game built with Three.js, featuring realistic Pacejka tire physics, 17 cars, 10+ tracks, career progression, AI opponents, damage/wear systems, force feedback, dynamic weather, track evolution, and multiple game modes. The project uses Vite, Vitest, and has a comprehensive improvement roadmap.

## Current Status ✅
- **Physics fix applied**: Vertical velocity zeroing prevents cars from floating (y=0.5 plane)
- **All 261 tests pass** across 17 test files
- **Build succeeds**: Production build with 87 modules
- **Verify passes**: 77 source files, 0 errors
- **Core architecture solid**: Track ribbon at y=0, physics vehicle at y=0.5, visuals offset via groundY=-0.5

## Immediate Development Queue (Next Session)

### 1. Fix Non-Deterministic Systems (HIGHEST PRIORITY)
**Issue:** `Math.random()` usage breaks replay consistency and debugging
**Files to fix:**
- `src/core/ParticleSystem.js` - any `Math.random()` calls
- `src/physics/PhysicsWorld.js` - deterministic damage/clutch models
- `src/cars/CarWearSystem.js` - seeded PRNG for alignment drift (fix from DEEP_ANALYSIS_ISSUES.md line 13-17)
- `src/cars/CarDamageSystem.js` - deterministic hash for damage application

**Fix pattern:** Use `Math.sin(totalDistance * frameNumber * vehicleID * 1000)` or introduce `seedrandom`/`splitmix32` PRNG

### 2. Deep Merge in CarWearSystem.loadWearData()
**Issue:** Shallow merge `{ ...this.wear, ...data }` doesn't restore nested objects (tires, brakes, engine)
**File:** `src/cars/CarWearSystem.js` line 742
**Fix:** Implement deep merge function or use structured clone with manual property assignment for nested wear data

### 3. CarWearSystem Maintenance Throttling
**Issue:** `checkMaintenance()` called every frame at 60fps
**File:** `src/cars/CarWearSystem.js` line 127 (in update())
**Fix:** Throttle to once per second or once per 10km driven

### 4. Enhanced Tire Smoke System (Priority 1 from roadmap)
**Target:** Volumetric, billowing tire smoke with:
- Compound-specific colors (soft=blue-white, medium=white, drift=thick white, wet=misty)
- Temperature-based density (hot tires = more smoke)
- Velocity-aligned streaking
- Light scattering (god rays through smoke at sunset/night)
- GPU instanced particles for 5000+ particles at 60fps

**File:** `src/core/ParticleSystem.js`, `src/core/GPUSmokeSystem.js`
**Action:** Implement SMOKE_QUALITY_PRESETS (low/medium/high/ultra) and connect to tire temperature/slip

### 5. Tire Deformation Visualizer Connection
**Issue:** `src/cars/TireDeformationVisualizer.js` exists but is unused
**Fix:** Connect to physics `slipRatio` and `slipAngle`:
- Visual sidewall bulge under load
- Contact patch flattening
- Real-time mesh deformation via vertex shader

### 6. Exhaust & Backfire Effects
**File:** `src/core/ParticleSystem.js`
**Add:**
- Exhaust pulses synced to engine RPM
- Backfire flames on lift-off (anti-lag)
- Turbo flutter visualization
- Night glow intensity based on EGT

### 7. Drift-Focused Camera System (Priority 3 from roadmap)
**File:** `src/core/Game.js` - cameraPresets
**Add new camera modes:**
1. Drift Angle Lock - locks to drift angle vector, side profile
2. Tandem Chase - offset to see both cars in tandem
3. Cockpit Dashboard - true cockpit view with working dials
4. Helicopter / Broadcast - high wide shot for replays
5. Tire Cam - mounted on rear quarter, shows tire smoke

### 8. Camera Effects
- Speed lines shader at high velocity
- Chromatic aberration on boost/impact
- Motion blur (velocity buffer based)
- Camera shake tuned to suspension

### 9. AI Tandem Drift & Judging System (Priority 4 from roadmap)
**File:** Create `src/ai/TandemAI.js` or enhance `EnhancedAIManager.js`
**Implement:**
- Tandem AI behaviors (LEAD, CHASE, PRESSURE)
- D1-style judging criteria: LINE (30), ANGLE (30), STYLE (20), PROXIMITY (20)
- Real-time score breakdown UI
- "Advantage" indicator during runs
- Instant replay of key moments

### 10. Physics Refinements (Priority 5 from roadmap)
**5.1 Clutch Model Enhancement** - bite point adjustment, slipper clutch, multi-plate heat soak, launch control
**5.2 Differential Tuning Depth** - add diff settings to setup panel (type, preload, ramp, clutch pack, oil viscosity, E-Diff params)
**5.3 Suspension Geometry** - caster/camber/toe curves vs travel, bump steer, roll center migration, anti-dive/anti-squat
**5.4 Aero Map** - ride height/yaw sensitivity, DRS zones, active aero

### 11. Career & Progression Depth (Priority 6 from roadmap)
**6.1 Sponsorship & Team System** - add sponsorship tiers, requirements, obligations, bonuses to CareerMode.js
**6.2 Car Building & Engine Swaps** - engine swap system, built motor specs, drivetrain swaps, weight reduction stages
**6.3 Season Championship** - 8-10 event calendar, points system, rival drivers, cut scenes

### 12. Track Editor & Community Content (Priority 7 from roadmap)
**7.1 Track Editor Enhancements** - spline-based layout, elevation profiling, surface painting, object placement, lighting setup, AI line generation, clipping zones, export/share
**7.2 Steam Workshop / Mod.io Integration** - car/track/livery/replay sharing

### 13. Competitive & Social Features (Priority 8 from roadmap)
**8.1 Ghost Racing System** - async multiplayer, daily/weekly challenges, global leaderboards, ghost download/upload
**8.2 Drift School / Tutorial System** - progressive lessons, visual guides, real-time feedback, license tests
**8.3 Spectator Mode** - free camera, director camera, commentary overlay, OBS integration

### 14. Technical & Quality of Life (Priority 9 from roadmap)
**9.1 Input & Accessibility** - full controller rebinding, steering assist options, colorblind modes, high contrast UI, text-to-speech, one-handed mode
**9.2 Performance & Scalability** - dynamic resolution scaling, LOD system, shader compilation during loading, WebGPU support, WebAssembly physics off main thread
**9.3 Replay System Enhancements** - keyframe bookmarks, slow-mo scrubbing, telemetry overlay, multi-angle replay, export to video (WebM)

### 15. Content Expansion (Ongoing)
**New Cars Needed:** Nissan S14/S14a, Toyota Chaser JZX100, BMW E36/E46 M3, Mazda RX-8, Nissan 350Z/370Z, Ford Mustang S197/S550, Lexus IS300/SC300, Subaru BRZ (2022+)
**New Tracks Needed:** Ebisu, Irwindale, Meihan, Autobacs, Bikernieki, Moscow Raceway, Orlando Speed World, Tsukuba, street circuits (Tokyo, LA, Moscow night)

## Development Workflow

### Daily Start Checklist
- [ ] Run `npm test` - verify 261/261 tests pass
- [ ] Run `npm run verify` - source integrity check
- [ ] Run `npm run build` - production build succeeds
- [ ] Check `STATUS.md` for any pending fixes
- [ ] Review `DRIFT_GAME_IMPROVEMENTS.md` for current week focus

### Commit Guidelines
- Follow Conventional Commits: `feat()`, `fix()`, `refactor()`, `perf()`
- Include test coverage for new systems
- Update `STATUS.md` after physics/rendering changes
- Reference improvement roadmap priority in commit messages
- Run `npm run lint` before committing

### Branch Strategy
- `main` - production-ready builds
- `develop` - integration branch for features
- `feature/*` - new feature development
- `hotfix/*` - critical bug fixes
- `release/*` - release preparation

### Testing Strategy
- **Physics regression tests** with deterministic seeds
- **AI behavior tests** (lap time consistency, tandem proximity)
- **Performance benchmarks** (FPS, frame time targets)
- **Visual regression** screenshots for key scenes
- **Playtesting metrics:**
  - Drift initiation success rate (target > 80%)
  - Average drift angle in corners (target 35-45°)
  - Transition smoothness (angle change rate)
  - Time to first drift for new players (< 30 sec)
  - Fun factor survey (target > 8/10)

### Key Performance Targets
- **60fps** minimum on target hardware
- **< 16ms** frame time for smooth gameplay
- **< 3s** load time from menu to gameplay
- **> 80%** drift initiation success rate for new players
- **> 25 min** average session length

## Quick Wins (Can Complete This Week)
1. Add 4 new camera modes to Game.js cameraPresets (30 min)
2. Tune tire smoke particle count/color by compound (1 hr)
3. Add exhaust pop particles on lift-off > 4000 RPM (1 hr)
4. Enhance tire squeal with surface-specific layers (2 hrs)
5. Add drift angle HUD with color zones (green/yellow/red) (1 hr)
6. Improve clutch kick feedback (visual + audio + haptic) (2 hrs)
7. Add "Drift Train" AI with 3-4 cars following (3 hrs)
8. Track rubber buildup visual (darkening racing line over laps) (1 hr)
9. Better gear shift feedback (visual flash, audio clunk, FFB pulse) (1 hr)
10. Photo mode enhancements (DOF, exposure, filters, pose car) (2 hrs)

## Architecture Notes for Scaling
```
src/
├── core/           # Engine, renderer, input, audio, physics bridge
├── physics/        # All physics (vehicle, tire, suspension, aero)
├── vehicles/       # Car definitions, setups, damage, wear
├── tracks/         # Track loading, surface, evolution, editor
├── gameplay/       # Modes, scoring, AI, career, multiplayer
├── graphics/       # Particles, shaders, post-processing, cameras
├── audio/          # Synthesis, samples, spatial, mixing
├── ui/             # HUD, menus, panels, telemetry
├── networking/     # Ghosts, leaderboards, multiplayer (future)
└── tools/          # Track editor, car editor, replay analyzer
```

### Data-Driven Design
- All car specs in JSON/TypeScript config files
- Track definitions in JSON with spline data
- Game mode rules in data files
- AI personalities in data files
- Enables modding without code changes

## Success Metrics (6 Months)
- **Daily Active Users**: > 10,000
- **Average Session Length**: > 25 minutes
- **Drift Battle Completion Rate**: > 60%
- **Track Editor Creations**: > 500 published
- **Ghost Racing Challenges**: > 1,000/day
- **Steam/Platform Rating**: > 90% Positive
- **Content Creator Adoption**: > 50 regular streamers

---
*This prompt is designed for continuous development. Update the week focus based on progress against DRIFT_GAME_IMPROVEMENTS.md priorities. Always run tests and verify before marking a task complete.*