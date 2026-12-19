# Drift Game - Phase 2 Comprehensive Improvement Plan

## Objective
Transform the drift game from "good physics demo" to "premium drift experience" across all aspects: visual quality, physics depth, audio/tactile feedback, gameplay systems, and content.

---

## Phase 2A: Visual Quality - Cars & Tracks (HIGH IMPACT)

### 2A.1 Car Visual Upgrade - Procedural Detail Pass
**Files:** `src/cars/CarManager.js`
- Add exhaust tips with animated glow
- Brake calipers with branded logos
- Lug nuts on wheels
- Window trim, door handles, mirrors with adjustment
- Interior detail: steering wheel, dashboard, shift knob, pedals
- Headlight/tailight geometry with emissive materials
- License plate with car-specific text
- Carbon fiber weave texture on aero parts
- Paint flake/metallic variation per car

### 2A.2 Track Mesh System - Replace Cones with Real Tracks
**Files:** `src/tracks/TrackManager.js`, new `src/tracks/TrackMeshBuilder.js`
- Procedural track mesh generation from centerline + width
- Multiple surface materials: racing line (darker), marbles (off-line), curbs, runoff
- Proper curb geometry: sausage curbs, flat curbs, ripple strips
- Trackside objects: tire walls, armco barriers, grandstands, buildings
- Elevation-aware mesh with proper banking
- Pit lane, grid boxes, start/finish line

### 2A.3 Rubber Groove Visualization
**Files:** `src/tracks/TrackSurfaceManager.js`, `src/core/TrackGrooveRenderer.js`
- Dynamic texture on racing line that darkens with use
- Marble buildup off-line (visual + physics)
- Tire mark persistence across sessions

---

## Phase 2B: Physics Depth & Feel (HIGH IMPACT)

### 2B.1 Tire Deformation Visualization
**Files:** `src/cars/TireDeformationVisualizer.js`, `src/physics/PhysicsWorld.js`
- Sidewall bulge at contact patch
- Contact patch shape visualization (debug)
- Tire deflection under load (vertical + lateral)

### 2B.2 Advanced Weight Transfer Feel
**Files:** `src/physics/PhysicsWorld.js`, `src/physics/AdvancedPhysics.js`
- Suspension travel visualization in telemetry
- Pitch/roll rate limiting for smoother transitions
- Bump stop engagement feedback (audio + FFB)
- Anti-dive/anti-squat geometry effects

### 2B.3 Drift-Specific Physics Tuning
**Files:** `src/physics/PhysicsWorld.js`, `src/physics/AdvancedPhysics.js`
- **Angle-based aero**: Spoiler effectiveness varies with drift angle
- **Tire pressure optimization**: Sweet spot for drift (lower rear = more grip)
- **Diff lock progression**: Smooth 0-100% not binary
- **Engine braking map**: Adjustable for drift transitions
- **Steering torque feedback**: More communicative self-aligning torque

---

## Phase 2B.5: Camera System - Drift Camera (HIGH IMPACT)

### 2B.5.1 Dynamic Chase Camera
**Files:** `src/core/CameraSystem.js`, `src/core/Game.js`
- **Look-ahead**: Camera rotates toward velocity vector during drift
- **Dynamic FOV**: Widens at high speed/drift angle for speed sense
- **Offset**: Moves outward during drift to show car angle
- **Smoothing**: Configurable lag for cinematic feel
- **Collision avoidance**: Raycast to prevent clipping

---

## Phase 2C: Audio/Tactile Feedback (HIGH IMPACT)

### 2C.1 Per-Car Engine Audio Profiles
**Files:** `src/core/AudioEngine.js`, `src/cars/CarManager.js`
- Unique sound per engine type: V8 rumble, Boxer burble, Rotary scream, I4 turbo, I6, V6, RB26
- Load-dependent layers: intake, exhaust, mechanical, turbo whistle, wastegate flutter
- Backfire/pops on lift-off (adjustable per car)
- Gear whine volume per car
- Interior vs exterior filter

### 2C.2 Multi-Layer Tire Audio
**Files:** `src/core/AudioEngine.js`
- **Squeal**: High-freq, peak slip angle (1-3kHz)
- **Scrub**: Mid-freq, sustained slide (500-1500Hz)
- **Rumble**: Low-freq, tire deformation (80-200Hz)
- **Chirp**: Transient on initiation/transition
- Surface-dependent: asphalt, concrete, rumble strip, grass
- Load-dependent volume/pitch

### 2C.3 Force Feedback Nuance
**Files:** `src/input/ForceFeedbackSystem.js`
- Road texture: multi-octave noise per surface
- Curb/rumble strip: distinct frequency pattern
- Slip vibration: increases smoothly with slip angle
- Weight transfer: torque buildup on load transfer
- Collision: sharp impulse with decay
- Engine: firing order vibration at RPM

---

## Phase 2D: Gameplay Systems (MEDIUM IMPACT)

### 2D.1 Drift Scoring Rewrite
**Files:** `src/ui/DriftScoreUI.js`, `src/core/DriftScoring.js`
- **Angle score**: 0-100 based on sustained angle (target 35-55°)
- **Speed score**: Higher speed = multiplier
- **Proximity score**: Near clipping points/walls
- **Line score**: Following ideal drift line
- **Transition bonus**: Left-right flicks
- **Duration bonus**: Long sustained drifts
- **Style multiplier**: Clean vs messy (corrections penalize)

### 2D.2 Drift Zones & Clipping Points
**Files:** `src/tracks/TrackManager.js`, new `src/racing/DriftZones.js`
- Zone definitions per track: entry, apex, exit clipping points
- Visual markers: cones, barriers, painted lines
- Scoring triggers on zone entry/exit
- Ghost replay of best line

### 2D.3 Tandem Drift AI
**Files:** `src/ai/EnhancedAIManager.js`, new `src/ai/TandemDriftAI.js`
- Lead car: Runs optimal drift line
- Chase car: Follows at configurable distance/offset
- Judging: Proximity, angle matching, transition sync
- Player can be lead or chase

---

## Phase 2E: Content & Polish (MEDIUM IMPACT)

### 2E.1 More Cars (Target: 25+)
**Files:** `src/cars/CarManager.js`
Priority additions:
- Nissan 240SX S13/S14
- BMW E36/E46 M3
- Mazda RX-8
- Toyota Chaser JZX100
- Nissan Laurel C33
- Ford Mustang Foxbody/SN95
- Chevrolet Corvette C5/C6
- Lexus IS200/300 (Altezza)
- Subaru BRZ (twin to GR86)
- Nissan 350Z
- BMW 1M
- Toyota Soarer
- Nissan Cefiro A31

### 2E.2 More Tracks (Target: 15+)
**Files:** `src/tracks/TrackManager.js`, `src/tracks/MountainTrackGenerator.js`
- Ebisu School courses (Minami, Kita, Higashi, Nishi)
- Tsukuba Circuit (drift layout)
- Fuji Speedway (drift course)
- Autopolis
- Sendai Hi-Land
- Meihan Sportsland
- Nikko Circuit
- Street circuits: Tokyo expressway, Mountain touge, Industrial estate

### 2E.3 Career/Progression
**Files:** `src/career/CareerMode.js`
- License tiers: Novice → Pro → Champion
- Sponsor system with livery unlocks
- Event types: Solo, Tandem, Gymkhana, Touge
- Car unlock tree

---

## Implementation Order (Dependency-Aware)

### Sprint 1: Visual Foundation (Parallel)
- [ ] 2A.1 Car visual detail pass
- [ ] 2B.5.1 Dynamic chase camera
- [ ] 2C.2 Multi-layer tire audio

### Sprint 2: Track System (Sequential)
- [ ] 2A.2 Track mesh builder (depends on TrackManager)
- [ ] 2A.3 Rubber groove (depends on TrackSurfaceManager)
- [ ] 2D.2 Drift zones (depends on track mesh)

### Sprint 3: Physics & Feel (Parallel)
- [ ] 2B.1 Tire deformation visualizer
- [ ] 2B.3 Drift physics tuning
- [ ] 2C.1 Per-car engine audio
- [ ] 2C.3 FFB nuance

### Sprint 4: Gameplay (Sequential)
- [ ] 2D.1 Drift scoring rewrite
- [ ] 2D.3 Tandem drift AI

### Sprint 5: Content (Parallel)
- [ ] 2E.1 Additional cars
- [ ] 2E.2 Additional tracks

---

## Verification Checklist Per Sprint

### Visual
- [ ] 60 FPS on mid-range GPU (RTX 3060 / RX 6600)
- [ ] No texture popping or LOD artifacts
- [ ] Car details visible at 10m distance
- [ ] Track surfaces clearly distinguishable

### Physics
- [ ] Drift initiation: handbrake, clutch kick, power-over, feint all work
- [ ] Sustained drift: 30-60° controllable without assists
- [ ] Transitions: Left-right flicks smooth and predictable
- [ ] Recovery: Can catch over-rotation consistently

### Audio
- [ ] Engine sound identifiable per car at 50m
- [ ] Tire audio gives slip angle info without looking
- [ ] No audio clipping or dropouts at 10+ cars

### Gameplay
- [ ] Scoring correlates with "good drift" feel
- [ ] Tandem AI provides consistent challenge
- [ ] Career progression feels rewarding

---

## Rollback Strategy
Each sprint is a separate branch/PR. If any sprint breaks core gameplay:
1. Revert to `main` branch
2. Cherry-pick only working commits
3. Defer broken items to next cycle