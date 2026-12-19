# Drift Game - Professional Grade Improvement Plan

## Executive Summary
Transform from "good physics demo" → "professional-grade drift simulator" by addressing core issues:
- Cars need higher visual fidelity (procedural detail, PBR materials, car-specific silhouettes)
- Drifting physics need more nuance/depth (easier initiation, controllable holds, multiple techniques)
- Better visual/audio/force feedback for drift state communication
- More gameplay depth (scoring, tandem AI, career, replay/ghost)
- Real-world drift tracks (Japanese circuits)
- Competition-grade D1 scoring system

---

## 1. CAR VISUAL QUALITY - MAJOR OVERHAUL

### 1.1 Car-Specific Body Shapes (Silhouette Accuracy)
Each car needs distinct proportions matching real-world dimensions:
- **Silvia S15**: Wide, boxy rear, aggressive front overhang
- **Supra MK4**: Long hood, bubble roof, wide rear hips
- **RX-7 FD**: Low, organic curves, minimal overhangs
- **AE86**: Boxy, upright greenhouse, compact
- **GT-R R35**: Wide, angular, low roof, aggressive stance
- **M3 E92**: Wide arches, power dome hood, long nose
- **370Z**: Long hood, short deck, wide hips
- **Charger**: Long, wide, muscular, fastback roofline
- **MX-5**: Tiny, minimal overhangs, low cowl
- **GR86**: Balanced, slightly wider than AE86

### 1.2 Enhanced Procedural Detail System
- **Wheel Fitments**: Car-specific rim diameter/width/offset (18×9.5+35 S15, 18×10+25 Supra, 15×8+0 AE86, 20×10.5+30 GT-R)
- **Brake Calipers**: Car-specific piston count/color/brand (Brembo 6-pot Supra/GT-R, Wilwood 4-pot AE86/MX-5)
- **Tire Sidewall Detail**: Brand markings, size stamps, wear indicators
- **Exterior Details**: Tow hooks, mirrors, antennas, door handles, window trim
- **Aero Components**: Splitters, canards, side skirts, diffusers, spoilers (car-specific)
- **Lighting**: Pop-up headlights (AE86/180SX/RX-7), LED DRLs, taillight styles
- **Interior**: Roll cage, bucket seats, steering wheel, shift knob, gauges, pedals

### 1.3 Paint & Material System
- **Car-specific metallic flake**: Density, scale, flip-flop, pearlescent per car
- **Carbon fiber weave**: Procedural pattern for hoods/roofs/splitters
- **Forged carbon**: Different weave pattern for high-end parts
- **Clearcoat variation**: Per-panel roughness variation for realism

### 1.4 Animated Driver
- Hands on steering wheel (9&3 position, counter-steer animation)
- Head movement (looking into corners)
- Helmet visor reflection
- Shift knob animation on gear changes

---

## 2. DRIFT PHYSICS FEEL - DEEP REFINEMENT

### 2.1 Initiation Methods (Each Must Feel Distinct)
| Method | Trigger | Feel | Best Cars |
|--------|---------|------|-----------|
| **Handbrake** | Space (progressive) | Sharp rear lockup, instant rotation | S15, 370Z, AE86 |
| **Clutch Kick** | Shift (tap at >3000 RPM) | Torque spike, violent rear breakaway | Supra, Charger, S15 |
| **Power Over** | Full throttle + steering | Progressive rear slide, boost-dependent | GT-R, Supra, M3 |
| **Scandinavian Flick** | Rapid counter-steer | Weight transfer, pendulum effect | MX-5, AE86, RX-7 |
| **Braking Drift** | Trail brake + turn-in | Front dive, rear lightens, rotates | All (entry technique) |
| **Lift-Off Oversteer** | Sudden throttle lift mid-corner | Engine braking rotation | RX-7, S2000, GR86 |

### 2.2 Hold Characteristics (The "Sweet Spot")
- **Angle Window**: 25°-55° optimal (not 0-90)
- **Counter-Steer Assist**: Curve-based (helps at 15-30°, tapers at 45°+)
- **Throttle Steering**: Rear slip angle controls line (more throttle = more angle)
- **Brake Modulation**: Trail brake tightens line, full brake straightens
- **Gear Selection**: 2nd/3rd gear optimal (1st = too much wheelspin, 4th = not enough torque)

### 2.3 Transitions (Left↔Right)
- **Weight Transfer**: Essential - must flick opposite first
- **Handbrake Flick**: Quick rear lock for rapid direction change
- **Clutch Kick Transition**: Torque spike mid-transition
- **Power-Over Transition**: Throttle modulation through neutral
- **Scandinavian Transition**: Double flick (left-right-left)
- **Feint Transition**: Brake → steer opposite → steer target

### 2.4 Car-Specific Drift Characters (10 Distinct Personalities)
```javascript
driftCharacter: {
  'charger': 'muscle_momentum',           // Heavy, torquey, slow rotation but unstoppable
  'nissan_370z': 'short_wheelbase_flick', // Snappy, instant rotation, quick transitions
  'toyota_gr86': 'balanced_precision',    // Perfect 50:50, forgiving, does everything well
  'mazda_mx5': 'momentum_feather',        // Ultra-light, no torque, must carry speed
  'nissan_gt_r': 'awd_grip_slide',        // Throttle vectoring, not angle-based
  'toyota_supra': 'turbo_torque_monster', // Violent boost hit, lag then BANG
  'mazda_rx7': 'rotary_razor',            // No torque, infinite revs, telepathic transitions
  'toyota_ae86': 'momentum_legend',       // Zero assists, pure skill, braking commitment
  'nissan_silvia': 'pro_staple',          // Competition standard, boost at 3000 RPM
  'bmw_m3': 'v8_precision'                // Linear power, surgical turn-in, cleanest lines
}
```

---

## 3. FEEDBACK SYSTEMS - IMMERSIVE COMMUNICATION

### 3.1 Force Feedback (18-Component System)
1. **Aligning Moment (Mz)** - Base self-aligning torque from tires
2. **Pneumatic Trail** - Pneumatic trail effect (peak at optimal slip)
3. **Mechanical Trail** - Caster-induced aligning torque
4. **Load Sensitivity** - Force scales with vertical load
5. **Slip Ramp-Up** - Progressive force as slip builds
6. **Slip Peak** - Maximum force at optimal drift angle
7. **Slip Drop-Off** - Force reduction past peak (overdriven warning)
8. **Curb Feel** - High-frequency vibration on kerbs
9. **Surface Texture** - Low-frequency road noise
10. **Rumble Strips** - Distinct pattern for track limits
11. **Flat Spot Vibration** - Thumping from locked brakes
12. **Grain/Blister Feel** - Texture change from tire damage
13. **ABS Pulsing** - Brake pedal feedback (if pedal present)
14. **Engine Torque Reaction** - Driveline shunt on gear change
15. **Drift Initiation Kick** - Strong torque pulse on initiation
16. **Sustained Drift Vibration** - Tire scrub frequency at hold
17. **Overdriven Warning** - Harsh vibration past 55°
18. **Transition Snap** - Sharp torque pulse on direction change

### 3.2 Audio System - Drift-Specific Immersion
- **Tire Scrub Layers**: 3 layers (low/mid/high slip) with frequency shift
- **Engine Synthesis**: Granular per cylinder, firing order accurate
- **Turbo Sounds**: Spoil, flutter, wastegate, blow-off valve
- **Exhaust**: Crackle on overrun, anti-lag pops, backfire flames
- **Transmission**: Gear whine, straight-cut whine (dog box), syncro mesh
- **Initiation Sounds**: 
  - Handbrake: Hydraulic "thunk" + tire chirp
  - Clutch Kick: Rev flare + tire chirp
  - Power Over: Turbo spool + gradual breakaway
  - Scandinavian: Double chirp (weight transfer L→R)
  - Braking: Brake squeal + tire chirp
- **Transition Bark**: Sharp tire chirp on direction change
- **Sustained Drift**: Continuous tire roar (frequency = angle)
- **Overdriven**: Harsh tire scream (harmonics = sliding)

### 3.3 Visual Feedback
- **Drift HUD**: 
  - Angle arc (0-70°) with optimal zone highlight (25-55°)
  - Style meter (smoothness, angle consistency, speed, clipping)
  - Initiation method indicator (HAND / CLUTCH / POWER / FLICK / BRAKE)
  - Counter-steer indicator
  - Tire temp/wear/pressure per corner
- **Tire Smoke**: Compound-specific, temperature-sensitive, volumetric
- **Brake Glow**: Rotor temperature visualization
- **Suspension Travel**: Visual compression/extension
- **Chassis Flex**: Subtle body twist visualization

---

## 4. TRACKS - 11 REAL JAPANESE DRIFT CIRCUITS

| Track | Layout | Key Features |
|-------|--------|--------------|
| **Ebisu Minami** | Banked first corner, flowing | High-speed entry, long sweepers |
| **Ebisu Kita** | Technical, tight, elevation | Quick transitions, tight hairpins |
| **Ebisu Higashi** | High-speed, banked oval | Sustained high-angle, wall proximity |
| **Ebisu Drift Land** | Figure-8, skid pad | Practice facility, multiple lines |
| **Tsukuba** | Infield technical | Dunlop corner, hairpin, back straight |
| **Meihan** | Famous S-curve | High-speed transitions, famous banking |
| **Autopolis** | Massive elevation | High-speed sweeper, steep climbs |
| **Nikko** | Tight, technical | Low-speed, high-skill, touge style |
| **Sendai Hi-Land** | Long Corner, banking | Famous long corner, high commitment |
| **Okayama** | Former F1 | Technical infield, high-speed sections |
| **Fuji Speedway** | Stadium section | Banked turns, Mt. Fuji backdrop |
| **Suzuka** | Figure-8 | Spoon Curve, Degner, 130R |

### Trackside Detail
- **Armco Barriers**: Realistic posts, bolts, deformation
- **Tire Walls**: Stacked tires with physics interaction
- **Grandstands**: Spectators, signage, lighting
- **Pit Buildings**: Garages, timing towers, bridges
- **Scenery**: Trees, mountains, power lines, wind turbines
- **Surface Detail**: Cracked asphalt, patches, rubber buildup, marbles
- **Lighting**: Dynamic time of day, track lights for night

---

## 5. SCORING SYSTEM - D1 GRAND PRIX STYLE

### Scoring Weights
| Category | Weight | Description |
|----------|--------|-------------|
| **Angle** | 40% | Peak angle, average angle, angle consistency |
| **Speed** | 25% | Entry speed, mid-corner speed, exit speed |
| **Line** | 20% | Clipping points (front/rear), zone adherence |
| **Style** | 15% | Smoothness, no corrections, transitions, commitment |

### Bonuses/Penalties
- **Clipping Point Accuracy**: ±20 pts per point
- **Transition Quality**: ±30 pts (smooth = bonus, correction = penalty)
- **Sustained Drift**: ±15 pts (hold through zone)
- **First Attempt**: +10 pts (no re-entry)
- **Wall Tap**: +5 pts (controlled contact)
- **Spin/Off-Track**: -50 pts
- **Under-Rotation**: -15 pts
- **Over-Rotation**: -20 pts
- **Corrections**: -5 pts per steering reversal

---

## 6. AI - ENHANCED TANDEM AI

### Lead Car Behavior
- **Consistent Line**: Hits clipping points within 0.5m
- **Angle Management**: Holds target angle ±3°
- **Speed Control**: Maintains target speed ±5 km/h
- **Transition Execution**: Clean, predictable transitions
- **Pressure Response**: Defends line, varies pace

### Chase Car Behavior
- **Gap Management**: Maintains 1.5-3m gap
- **Angle Matching**: Matches lead angle within 5°
- **Line Following**: Mirrors lead line with offset
- **Transition Anticipation**: Reacts before lead transitions
- **Overtake Attempts**: Dive-bombs at designated zones (if enabled)

### Skill Levels
| Level | Reaction | Precision | Aggression | Consistency |
|-------|----------|-----------|------------|-------------|
| Novice | 0.35s | 0.60 | 0.30 | 0.50 |
| Amateur | 0.25s | 0.75 | 0.50 | 0.70 |
| Pro | 0.15s | 0.90 | 0.70 | 0.90 |
| Champion | 0.08s | 0.98 | 0.85 | 0.98 |

---

## 7. GAMEPLAY SYSTEMS

### 7.1 Drift School (Progressive Tutorial)
1. **Lesson 1**: Handbrake Initiation (3× 30° drifts)
2. **Lesson 2**: Power-Over Initiation (3× 35° @ 50+ km/h)
3. **Lesson 3**: Clutch Kick (3× 40° @ 60+ km/h)
4. **Lesson 4**: Transitions (3× L→R @ 50+ km/h)
5. **Lesson 5**: Clipping Points (hit 5 points in sequence)
6. **Lesson 6**: Sustained High Angle (2× 50° for 5s)
7. **Lesson 7**: Tandem Basics (follow AI for 10s)
8. **Lesson 8**: Master Drifter (full lap avg 30° @ 50+ km/h)

### 7.2 Career Mode
- **Championships**: Street → Pro-Am → Formula Drift → World
- **Sponsors**: Tire, Parts, Energy Drink, Apparel (each with requirements)
- **Team Management**: Hire mechanics, upgrade trailer, data engineer
- **Car Progression**: Buy → Build → Tune → Compete
- **Calendar**: 8-12 events per season, practice/qualifying/battle format

### 7.3 Car Setup Manager (7 Tabs)
1. **Suspension**: Springs, dampers, ARB, camber, toe, caster, ride height
2. **Differential**: Type, preload, ramp angles, bias ratio, viscous
3. **Transmission**: Gear ratios, final drive, clutch type
4. **Tires**: Compound, pressure (hot/cold), stagger, brand
5. **Aero**: Splitter, wing, diffuser, gurney flap, DRS
6. **Engine**: Boost, mapping, anti-lag, launch control, rev limit
7. **Drift**: Handbrake rate/force, clutch kick window, counter-steer assist, angle limiter

### 7.4 Replay/Ghost System
- **Full Replay**: 10-min buffer, cinematic cameras, telemetry overlay
- **Ghost Racing**: Race against own best, community ghosts, dev ghosts
- **Ghost Leaderboard**: Global, regional, car-class, track-specific
- **Replay Editor**: Trim, camera keyframes, slow-mo, export video

### 7.5 Sharing System
- **Replay Codes**: Share replay via short code (compressed telemetry)
- **Setup Codes**: Share car setup via short code
- **Telemetry Codes**: Share data trace for analysis
- **Import Panel**: Paste code → auto-load replay/setup/telemetry

---

## 8. PERFORMANCE & POLISH

### 8.1 Optimization
- **LOD System**: Car models (4 levels), track objects (3 levels)
- **Instanced Rendering**: Tire smoke particles, rubber marks, cones
- **Frustum Culling**: Automatic for all scene objects
- **Texture Streaming**: Lazy-load car textures, track textures
- **Physics Sub-Stepping**: 240Hz internal, 60Hz render
- **Memory Pooling**: Particle systems, rubber marks, score popups

### 8.2 Quality Settings
| Setting | Low | Medium | High | Ultra |
|---------|-----|--------|------|-------|
| Shadows | Off | PCF | PCF Soft | VSM |
| Particles | 500 | 2000 | 5000 | 10000 |
| Reflections | Screen-space | Planar | Cube | Ray-traced |
| Smoke | Billboard | Volumetric | Volumetric+Light | Volumetric+Light+Shadow |
| Tire Deform | Off | Simple | Full | Full+Thermal |
| Track Detail | Low | Medium | High | Ultra |

### 8.3 Accessibility
- **Color Blind Modes**: Protanopia, Deuteranopia, Tritanopia
- **FFB Presets**: Logitech, Thrustmaster, Fanatec, Moza, Simucube
- **Assist Options**: Counter-steer assist, auto-clutch, auto-blip, stability control
- **HUD Scale**: 80%-150%
- **Input Remapping**: Full keyboard/controller/wheel remapping

---

## IMPLEMENTATION PRIORITY

### Phase 1: Core Physics & Feel (Week 1-2)
- [ ] Refine drift initiation thresholds & methods
- [ ] Implement car-specific drift characters
- [ ] Tune hold characteristics (angle window, counter-steer curve)
- [ ] Polish transitions (weight transfer, techniques)
- [ ] Integrate TireModelV2 fully with drift tuning

### Phase 2: Car Visuals (Week 2-3)
- [ ] Car-specific body shape profiles
- [ ] Wheel fitments & brake calipers per car
- [ ] Paint flake system per car
- [ ] Animated driver (hands, head, helmet)
- [ ] Exterior details (mirrors, tow hooks, antennas, lights)

### Phase 3: Feedback Systems (Week 3-4)
- [ ] Enhanced FFB (18 components)
- [ ] Advanced audio (granular engine, drift-specific tire sounds)
- [ ] Drift HUD (angle arc, style meter, initiation indicator)
- [ ] Tire temp/wear/pressure HUD
- [ ] Volumetric smoke system

### Phase 4: Tracks & Atmosphere (Week 4-5)
- [ ] 11 Japanese circuits with proper layouts
- [ ] Trackside detail (barriers, grandstands, scenery)
- [ ] Surface evolution (rubber buildup, marbles, temp)
- [ ] Dynamic time of day / weather

### Phase 5: Gameplay Systems (Week 5-7)
- [ ] D1 scoring system
- [ ] Enhanced tandem AI
- [ ] Drift school (8 lessons)
- [ ] Career mode (4 championships)
- [ ] Car setup manager (7 tabs)
- [ ] Replay/ghost system
- [ ] Sharing system

### Phase 6: Polish & Optimize (Week 7-8)
- [ ] Performance optimization
- [ ] Quality settings
- [ ] Accessibility options
- [ ] Bug fixes & edge cases
- [ ] Build & ship

---

## TECHNICAL ARCHITECTURE

### Module Structure
```
src/
├── cars/
│   ├── CarManager.js           # Main car system
│   ├── CarVisuals.js           # PBR materials, paint system
│   ├── DetailBuilder.js        # Procedural detail generation
│   ├── CarShapeProfiles.js     # Car-specific silhouettes
│   ├── WheelFitments.js        # Authentic wheel specs
│   └── DriverAnimation.js      # Animated driver
├── physics/
│   ├── DriftTuning.js          # Centralized drift parameters
│   ├── TireModelV2.js          # Thermomechanical tire model
│   ├── VehicleDynamicsIntegrator.js # 4-substep integration
│   ├── ChassisFlex.js          # Body flex under load
│   └── TrackSurfaceEvolution.js # Rubber/marbles/temp
├── visuals/
│   ├── SmokeSystemV2.js        # Volumetric compound-specific smoke
│   ├── TireDeformationVisualizer.js # Real-time tire mesh deformation
│   ├── BrakeRotorGlow.js       # Temperature-based rotor glow
│   └── SuspensionVisualizer.js # Visual spring/damper movement
├── audio/
│   └── AdvancedAudio.js        # Granular engine, drift tire sounds
├── input/
│   └── EnhancedForceFeedback.js # 18-component FFB
├── ai/
│   ├── EnhancedTandemAI.js     # Lead/chase with anticipation
│   └── DrivingCoach.js         # Real-time technique feedback
├── racing/
│   ├── DriftZones.js           # D1 scoring zones
│   ├── ReplaySystem.js         # Recording/playback/ghost
│   ├── GhostLeaderboards.js    # Online ghost sharing
│   └── GameModes.js            # Free roam, practice, battle, career
├── career/
│   └── CareerMode.js           # Championships, sponsors, progression
├── ui/
│   ├── DriftHUD.js             # Angle arc, style meter, indicators
│   ├── CarSetupManager.js      # 7-tab setup editor
│   ├── DriftSchool.js          # Progressive lessons
│   ├── SharingSystem.js        # Code-based sharing
│   └── ReplayEditor.js         # Video export, camera keyframes
└── tracks/
    ├── TrackManager.js         # 11 Japanese circuits
    └── TrackSurfaceDetail.js   # Surface properties, evolution
```

### Key Integration Points
- **VehicleDynamicsIntegrator**: Runs at 240Hz (4 sub-steps/frame), syncs all physics
- **DriftTuning**: Single source of truth for all drift parameters
- **CarDriftTuning**: Per-car overrides applied at vehicle creation
- **TireModelV2**: Feeds grip/temp/wear to physics, visuals, audio, FFB
- **ChassisFlex**: Outputs flex angles to visual system
- **TrackSurfaceEvolution**: Outputs grip multipliers to tire models

---

## SUCCESS CRITERIA

### Physics Feel
- [ ] Each car requires fundamentally different technique
- [ ] Initiation methods feel distinct and intentional
- [ ] Hold is controllable at 25-55° with subtle inputs
- [ ] Transitions require weight transfer, not just steering
- [ ] Overdriven state is recoverable with skill

### Visual Quality
- [ ] Cars identifiable by silhouette alone
- [ ] Wheel fitments match real-world specs
- [ ] Paint materials respond to lighting naturally
- [ ] Smoke is volumetric, compound-specific, temperature-reactive
- [ ] Trackside detail creates immersion

### Feedback Clarity
- [ ] Player knows drift angle without looking at HUD (FFB + audio)
- [ ] Initiation method is immediately identifiable
- [ ] Tire state (temp/wear/pressure) communicated clearly
- [ ] Overdriven warning is unmistakable

### Gameplay Depth
- [ ] Drift school teaches all techniques progressively
- [ ] Career provides 20+ hours of progression
- [ ] Tandem AI is challenging but fair at all levels
- [ ] Scoring rewards style, not just angle
- [ ] Replay/ghost system enables improvement

---

## RISKS & MITIGATION

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Physics tuning breaks existing balance | High | High | Per-car tuning, extensive testing |
| Visual complexity hurts performance | Medium | High | LOD, instancing, quality settings |
| FFB feels different on each wheel | High | Medium | Per-wheel presets, calibration tool |
| AI too easy/hard | Medium | High | Skill levels, telemetry analysis |
| Scoring feels unfair | Medium | High | Transparent breakdown, replay review |

---

*This plan represents the complete transformation from "physics demo" to "professional drift simulator." Each system builds on the others - the physics informs the visuals, the visuals inform the feedback, the feedback enables the gameplay, and the gameplay gives purpose to it all.*