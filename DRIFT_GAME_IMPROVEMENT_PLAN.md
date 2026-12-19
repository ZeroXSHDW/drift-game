# Drift Game - Comprehensive Improvement Plan

## Executive Summary
Transform the drift game from a "good physics demo" into a professional-grade drift simulator with:
1. **Photorealistic car visuals** - Detailed procedural geometry, PBR materials, working lights, interior
2. **Authentic drift physics feel** - Predictable initiation, controllable holds, multiple techniques
3. **Immersive feedback systems** - Visual/audio/force feedback that communicates drift state
4. **Competitive gameplay** - D1-style scoring, tandem battles, career progression
5. **Real tracks** - 12 Japanese circuits with proper drift layouts

---

## Phase 1: Car Visual Quality Overhaul (HIGHEST IMPACT)

### 1.1 Enhanced Procedural Car Geometry
**File:** `src/cars/ProceduralCarBuilder.js` (NEW)
- Create detailed car bodies using superellipse profiles with car-specific parameters
- Add proper panel gaps, door lines, character lines
- Implement bumpers, side skirts, diffusers, spoilers as separate meshes
- Add door handles, mirrors, antennas, fuel caps, wipers
- Proper headlight/taillight units with internal reflectors

### 1.2 Car-Specific Silhouettes (16 cars)
**File:** `src/cars/CarShapeProfiles.js` (NEW)
- Define shape parameters per car: wheelbase, track, overhangs, roof height, cabin taper, shoulder width, hood bulge, fender flare
- Superellipse exponents for distinct body shapes
- Spoiler types: ducktail, integrated lip, swan-neck wing, adjustable wing, Gurney flap, none
- Bumper styles: aggressive, smooth, organic, simple, muscle, JDM, GT

### 1.3 PBR Material System Enhancement
**File:** `src/cars/CarVisuals.js` (ENHANCE)
- Multi-layer paint: base + metallic flake + clearcoat + pearl/flip-flop
- Rim materials: machined, painted, polished, brushed, anodized
- Caliper materials: painted, anodized, carbon ceramic
- Tire materials: compound-specific tread patterns, sidewall text, temperature tinting
- Glass: tinted, heated, IR-reflective with interior reflections
- Carbon fiber: woven, forged, matte, gloss

### 1.4 Lighting System
**File:** `src/cars/CarLights.js` (NEW)
- Headlights: projector, reflector, LED matrix, pop-up, laser
- DRLs: LED strips, tubes, signature shapes
- Taillights: LED blades, rings, center bar, sequential indicators
- Reverse lights, fog lights, side markers
- Interior: dashboard, footwell, puddle lights
- Dynamic: brake intensity, turn signals, hazard, reverse

### 1.5 Interior Detail
**File:** `src/cars/CarInterior.js` (NEW)
- Dashboard with modeled gauges (speedo, tacho, boost, temp, fuel)
- Steering wheel: 3-spoke, deep dish, flat bottom, carbon, alcantara
- Seats: fixed bucket, adjustable, carbon shell, harness slots
- Roll cage: bolt-in, weld-in, half-cage, full-cage, FIA spec
- Pedals: aluminum, carbon, adjustable
- Shifter: short throw, weighted, carbon, titanium
- Harness: 4-point, 5-point, 6-point, colors
- Details: fire extinguisher, tow hook, data logger, switch panel

### 1.6 Wheel & Tire Detail
**File:** `src/cars/CarWheels.js` (NEW)
- Rim designs: TE37, RPF1, CE28, 57CR, ZE40, FI-R, GA1R, Volk, BBS, Enkei, Work, Rays
- Bolt patterns: 4x100, 5x114.3, 5x120, 5x112
- Offsets, widths, diameters per car
- Tire models: semi-slick, street, drift-spec, wet
- Sidewall markings: brand, size, load/speed, DOT, manufacturing date
- Brake rotors: drilled, slotted, floating, carbon ceramic
- Calipers: 4-pot, 6-pot, 8-pot, monoblock, Brembo, AP, Wilwood, Endless

---

## Phase 2: Drift Physics Feel Improvements (HIGH IMPACT)

### 2.1 Tire Model Refinement
**File:** `src/physics/TireModelV3.js` (NEW - evolution of V2)
- Separate contact patch model with pressure distribution
- Thermomechanical model: surface temp, core temp, carcass temp
- Wear model: tread depth, heat cycles, flat spots, graining, blistering
- Pressure model: cold pressure, hot pressure, pressure rise curves
- Compound-specific curves: drift, semi-slick, street, wet
- Load sensitivity: proper Fx/Fy/Mz curves at different loads
- Camber thrust, ply steer, aligning torque
- Relaxation length for transient response

### 2.2 Weight Transfer & Chassis Dynamics
**File:** `src/physics/ChassisDynamics.js` (NEW)
- 4-wheel independent suspension with kinematics
- Anti-dive, anti-squat, anti-lift geometry
- Roll center migration, instant center tracking
- Bump steer, roll steer, toe curve
- Chassis flex: torsional, lateral, longitudinal modes
- Unsprung mass simulation per corner
- Damper curves: low-speed, high-speed, blow-off
- Spring rates: linear, progressive, dual-rate
- ARB: adjustable, blade, tubular

### 2.3 Differential Behavior for Drift
**File:** `src/physics/DriftDifferential.js` (ENHANCE)
- Clutch-type LSD: preload, ramp angles (accel/decel), plate count
- Viscous LSD: shear rate, temperature
- Torsen: bias ratio, preload
- Spool/locked: 100% lock
- Electronic: torque vectoring, preload control
- Drift-specific: 1.5-way, 2-way, 1.5-way with custom ramps
- Lockup feel: progressive, instant, delayed

### 2.4 Drift Initiation Physics
**File:** `src/physics/DriftInitiation.js` (NEW)
- Handbrake: progressive cable pull, hydraulic pressure, lockup curve
- Clutch kick: engine inertia, driveline shock, torque spike
- Power over: throttle response, boost build, torque curve
- Scandinavian flick: weight transfer timing, inertia
- Braking entry: trail braking, load transfer, rotation
- Lift-off oversteer: engine braking, decel diff lock
- Inertia tuning per car character

### 2.5 Drift Hold & Control
**File:** `src/physics/DriftControl.js` (NEW)
- Counter-steer assist: configurable, speed-sensitive
- Throttle steering: rear slip angle control via power
- Brake steering: front brake bias, individual wheel braking
- Angle control: PID-style assistance (optional)
- Transition dynamics: flick response, settle time
- Angle stability: self-aligning torque, caster effect

---

## Phase 3: Feedback Systems (HIGH IMPACT)

### 3.1 Professional Drift HUD
**File:** `src/ui/DriftHUD.js` (NEW - replace existing)
- Drift angle arc: 0-90°, optimal zone highlight, color-coded
- Style meter: angle, speed, line, fluidity components
- Initiation method indicator: icon + name + control hint
- Counter-steer visualization: bar with direction
- Tire telemetry: 4-wheel temps, pressures, wear, grip
- Speedo: digital + analog, RPM bar, gear indicator
- Drift score: real-time + session best + combo multiplier
- Phase label: IDLE/INIT/BUILD/OPTIMAL/OVER/REDUCE/HOLD/EXIT

### 3.2 Force Feedback (Wheel Support)
**File:** `src/input/EnhancedForceFeedback.js` (ENHANCE)
- Aligning torque: Mz from tire model
- Load sensitivity: weight transfer feel
- Curb strikes: sharp impulses
- Surface texture: road noise, marbles, rumble strips
- Drift effects: rear slip torque, counter-steer resistance
- Engine: vibration, gear shifts, rev limiter
- Custom curves per car

### 3.3 Audio System
**File:** `src/core/AdvancedAudio.js` (ENHANCE)
- Engine: granular synthesis per cylinder, firing order
- Exhaust: crackle, pops, anti-lag, backfire
- Intake: turbo whistle, supercharger whine, ITB resonance
- Transmission: gear whine, dog box clunk, sequential cut
- Tires: squeal frequency/amplitude by slip, compound, surface
- Environment: tunnel reverb, grandstand echo, wind
- Dynamic mixing: priority, ducking, spatialization

### 3.4 Camera System
**File:** `src/core/CameraSystem.js` (ENHANCE)
- Chase: distance, height, angle, lag, look-ahead
- Drift: counter-steer follow, angle peek, transition smooth
- Hood: low, vibration, shift shake
- Cockpit: head movement, G-force lean, mirror views
- Tandem: lead car framing, gap indicator
- Replay: cinematic, drone, TV director, fixed trackside
- Photo mode: free, orbit, dolly, crane

### 3.5 Visual Effects
**File:** `src/visuals/SmokeSystemV3.js` (NEW)
- Volumetric tire smoke: density, color, temperature, wind
- Compound-specific: white, blue, colored, scented
- Brake rotor glow: temperature-based, animated
- Exhaust flames: shift cut, anti-lag, overrun
- Sparks: grounding, titanium skid plates, curb strikes
- Tire deformation: sidewall bulge, contact patch flattening
- Suspension travel: visual compression/extension

---

## Phase 4: Gameplay Systems (MEDIUM IMPACT)

### 4.1 D1-Style Scoring System
**File:** `src/racing/D1ScoringSystem.js` (NEW)
- Angle: 40% - peak, average, minimum, consistency
- Speed: 25% - entry, mid, exit, minimum
- Line: 20% - clipping points, zones, transition accuracy
- Style: 15% - initiation, fluidity, commitment, showmanship
- Bonuses: tandem proximity, door handle, wall tap, smoke
- Penalties: spin, straightening, off-track, contact, stall

### 4.2 Tandem AI System
**File:** `src/ai/TandemAI.js` (NEW)
- Lead: qualifying pace, consistent line, controlled angle
- Chase: proximity maintenance, reaction time, prediction
- Judging: lead/chase criteria, advantage/disadvantage
- Tire temp management: pressure, wear, grip
- Mistake simulation: over/under rotation, line deviation
- Difficulty scaling: amateur → pro → D1GP

### 4.3 Ghost System
**File:** `src/racing/GhostSystem.js` (NEW)
- Record: position, rotation, velocity, steering, throttle, brake, handbrake, gear
- Playback: interpolated, synced to physics tick
- Visual: transparent car, ghost smoke, ghost tire marks
- Delta: split times, sector comparison, overlay
- Leaderboards: local + online (when backend available)

### 4.4 Career Mode
**File:** `src/career/CareerMode.js` (ENHANCE)
- Championships: 4 tiers, 8 events each
- Sponsors: 15+, tiered payouts, objectives
- Team: engineer, mechanic, data analyst, manager
- Car progression: buy, upgrade, tune, livery
- Calendar: practice, qualifying, tandem battles, finals
- Statistics: wins, podiums, points, earnings, fan base

### 4.5 Drift School
**File:** `src/racing/DriftSchool.js` (ENHANCE)
- Lessons: 12 progressive (donut → figure-8 → transitions → tandem)
- Objectives: angle, speed, line, technique
- Feedback: real-time coaching, ghost demonstration
- Rewards: unlock cars, tracks, parts, liveries
- License: novice → amateur → pro → master

---

## Phase 5: Track & Environment (MEDIUM IMPACT)

### 5.1 Track Surface Detail
**File:** `src/tracks/TrackSurfaceDetail.js` (ENHANCE)
- Rubber buildup: racing line darkening, grip increase
- Marbles: off-line accumulation, slippery
- Cracks, patches, seams, drain covers
- Curb types: flat, sausage, turtle, armco
- Runoff: gravel, grass, astroturf, asphalt
- Wet: puddles, standing water, spray

### 5.2 Trackside Environment
**File:** `src/core/TracksideEnvironment.js` (ENHANCE)
- Grandstands: animated crowds, banners, flags
- Buildings: pits, control tower, garages, hospitality
- Advertising: trackside boards, bridge banners, start/finish
- Marshals: flags, posts, vehicles
- Cameras: TV cams, photographer positions
- Lighting: floodlights, temporary, day/night transition

### 5.3 Weather System
**File:** `src/core/DynamicWeather.js` (ENHANCE)
- Conditions: clear, cloudy, overcast, light rain, heavy rain, storm
- Track drying: racing line first, marbles last
- Temperature: ambient, track, tire pressure effects
- Wind: direction, speed, gusts, smoke drift
- Time: dawn, day, dusk, night, dynamic

---

## Implementation Order (Dependency-Aware)

### Sprint 1 (Week 1-2): Visual Foundation
1. CarShapeProfiles.js - car-specific silhouettes
2. ProceduralCarBuilder.js - detailed geometry
3. CarVisuals.js enhancement - PBR materials
4. CarLights.js - lighting system
5. CarInterior.js - interior detail
6. CarWheels.js - wheel/tire detail
7. Integration with CarManager

### Sprint 2 (Week 2-3): Physics Feel
1. TireModelV3.js - refined tire physics
2. ChassisDynamics.js - suspension & weight transfer
3. DriftDifferential.js - LSD behavior
4. DriftInitiation.js - initiation techniques
5. DriftControl.js - hold & transition
6. Integration with PhysicsWorld

### Sprint 3 (Week 3-4): Feedback Systems
1. DriftHUD.js - professional HUD
2. EnhancedForceFeedback.js - wheel FFB
3. AdvancedAudio.js - engine/exhaust/tire audio
4. CameraSystem.js - drift cameras
5. SmokeSystemV3.js - volumetric smoke
6. Visual effects integration

### Sprint 4 (Week 4-5): Gameplay
1. D1ScoringSystem.js - competition scoring
2. TandemAI.js - tandem battles
3. GhostSystem.js - ghost recording/playback
4. CareerMode.js - progression
5. DriftSchool.js - tutorial system

### Sprint 5 (Week 5-6): Polish & Tracks
1. TrackSurfaceDetail.js - surface evolution
2. TracksideEnvironment.js - environment
3. DynamicWeather.js - weather
4. JapaneseCircuits integration
5. Performance optimization
6. Bug fixes & balancing

---

## Technical Requirements

### Performance Targets
- 60 FPS @ 1440p on RTX 3070 / RX 6700 XT
- 120 FPS @ 1080p on RTX 4070 / RX 7700 XT
- Physics: 240 Hz internal (4 sub-steps @ 60 FPS)
- Memory: < 4 GB VRAM, < 8 GB RAM

### Code Quality
- TypeScript strict mode
- ESLint + Prettier
- Unit tests for physics, scoring, AI
- E2E tests for critical flows
- Documentation for all public APIs

### Accessibility
- Colorblind-safe HUD colors
- Adjustable FFB strength
- Visual cues for audio events
- Remappable controls
- Difficulty assists

---

## Success Criteria

### Visual Quality
- [ ] Cars look like real cars from 5m distance
- [ ] Materials respond correctly to lighting
- [ ] Lights work realistically (headlights illuminate track)
- [ ] Interior visible and detailed in cockpit view
- [ ] Wheels/tires look authentic per car

### Physics Feel
- [ ] Handbrake initiation: predictable, modulatable
- [ ] Clutch kick: sharp torque spike, controllable
- [ ] Power over: throttle steers angle smoothly
- [ ] Scandinavian flick: weight transfer feels natural
- [ ] Transitions: quick but controllable
- [ ] Hold: angle stable with minor corrections

### Feedback
- [ ] HUD communicates all drift state instantly
- [ ] FFB gives clear rear slip information
- [ ] Audio communicates engine state, tire slip, gear changes
- [ ] Camera enhances drift experience
- [ ] Visual effects are performant and informative

### Gameplay
- [ ] Scoring feels fair and rewarding
- [ ] Tandem AI is challenging but beatable
- [ ] Ghost system enables improvement
- [ ] Career progression is engaging
- [ ] Drift school teaches real techniques

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Physics over-complexity | Modular design, per-car tuning, extensive testing |
| Visual performance | LOD system, texture streaming, instanced rendering |
| Scope creep | Fixed sprint goals, regular reviews, MVP definition |
| Integration issues | Incremental integration, feature flags, rollback plan |
| Balancing difficulty | Data-driven tuning, telemetry analysis, player testing |

---

## Next Steps

1. **Immediate**: Create `CarShapeProfiles.js` and `ProceduralCarBuilder.js`
2. **This Week**: Implement enhanced car visuals for all 16 cars
3. **Next Week**: Refine tire model and drift physics
4. **Week 3**: Build feedback systems (HUD, FFB, Audio, Camera)
5. **Week 4**: Implement gameplay systems
6. **Week 5**: Polish tracks, environment, weather
7. **Week 6**: Optimization, testing, release preparation

---

*Plan Version: 1.0*
*Created: 2026*
*Target: Professional drift simulator quality*