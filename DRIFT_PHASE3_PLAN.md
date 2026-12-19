# Drift Game - Phase 3: Premium Experience Overhaul

## Objective
Transform from "good drift sim" to "premium reference-grade drift experience" - the kind that makes players say "this feels like real drifting"

---

## Phase 3A: Car Visual Quality - Reference Grade (HIGH IMPACT)

### 3A.1 Procedural Car Detail Pass v2
**Files:** `src/cars/CarManager.js`, new `src/cars/CarDetailBuilder.js`
- **Body panels**: Proper panel gaps, door seams, hood/trunk lines
- **Lighting units**: Projector headlights with lens geometry, LED DRL strips, sequential turn signals
- **Badges/emblems**: Manufacturer logos, model badges, trim designations
- **Exhaust**: Per-car tip geometry (quad round, single angled, dual rectangular), heat discoloration
- **Suspension visible**: Strut towers, control arms, tie rods visible through wheel gaps
- **Interior detail**: Pedal box, handbrake lever, shift boot, HVAC vents, door cards
- **Engine bay**: Visible engine block, intake, turbo, radiator through grill
- **Underbody**: Diffuser strakes, exhaust routing, driveshaft, fuel tank
- **Aero**: Adjustable wing elements, gurney flaps, endplate detail

### 3A.2 Paint & Material System
**Files:** `src/cars/CarManager.js`, new `src/cars/PaintSystem.js`
- **Paint types**: Solid, Metallic, Pearl, Matte, Chrome, Color-shift
- **Clear coat**: Variable thickness, orange peel simulation
- **Decals/livery**: Layer system for stripes, numbers, sponsors
- **Wear**: Stone chips on leading edges, brake dust on wheels, exhaust soot
- **Dynamic**: Dirt accumulation, wet surface reflection changes

### 3A.3 Wheel & Tire Detail
**Files:** `src/cars/CarManager.js`
- **Wheel models**: Real-world designs (TE37, RPF1, 57CR, CE28, ZE40, etc.)
- **Tire sidewall**: Brand lettering, size markings, DOT codes, tread pattern
- **Brake detail**: Drilled/slotted rotors, caliper pistons, brake lines, pad wear sensors
- **Lug nuts**: Locking lug, color-matched, torque marks

---

## Phase 3B: Drifting Physics - Nuance & Depth (HIGH IMPACT)

### 3B.1 Tire Model v2 - Thermomechanical
**Files:** `src/physics/AdvancedPhysics.js`, new `src/physics/TireModelV2.js`
- **Contact patch**: Pressure distribution, temperature gradients across width
- **Compound degradation**: Chemical breakdown at overheating, not just grip loss
- **Flat-spotting**: Lockup creates vibration, affects balance
- **Graining/blistering**: Visual + physics at wrong pressures/temps
- **Wear rate**: Non-linear, accelerates at temperature extremes
- **Pressure diffusion**: Slow equalization, affects spring rate

### 3B.2 Suspension Kinematics
**Files:** `src/physics/AdvancedPhysics.js`, `src/physics/PhysicsWorld.js`
- **Roll center migration**: Front/rear roll centers move with travel
- **Camber curve**: Non-linear, optimized for drift (more negative at full compression)
- **Toe curve**: Bump steer tuned for drift stability
- **Anti-dive/squat**: Geometry-based, not just force-based
- **Bump stops**: Progressive rate, hydraulic bottom-out
- **Damper dyno curves**: High/low speed compression/rebound, digressive pistons

### 3B.3 Drivetrain Realism
**Files:** `src/physics/AdvancedPhysics.js`, `src/physics/PhysicsWorld.js`
- **Diff ramp profiles**: Custom accel/decel curves per car (1.5-way, 2-way, 1.5-way)
- **Preload springs**: Separate preload for accel vs decel
- **Viscous coupling**: For AWD center diffs (R32 ATTESA simulation)
- **Driveshaft twist**: Torsional compliance under torque
- **Engine inertia**: Crank, flywheel, clutch, transmission shafts
- **Shift simulation**: Dog-box engagement, syncro wear, flat-shift

### 3B.4 Aero & Chassis
**Files:** `src/physics/AdvancedPhysics.js`, `src/physics/PhysicsWorld.js`
- **Chassis flex modes**: Torsional, lateral bending, vertical bending
- **Aero map**: Downforce/drag vs ride height, yaw, steer, drift angle
- **DRS effect**: Spoiler stall at high drift angle (reduces drag, keeps some downforce)
- **Ground effect**: Diffuser stall at low ride height + yaw

---

## Phase 3C: Visual Feedback - Communication (HIGH IMPACT)

### 3C.1 Tire Deformation Visualizer
**Files:** `src/cars/TireDeformationVisualizer.js`, `src/physics/PhysicsWorld.js`
- **Sidewall bulge**: Real-time, based on vertical load + lateral force
- **Contact patch**: Shape, pressure heatmap (debug view)
- **Tread block deflection**: Microscopic squirm visualization
- **Flat spot**: Visual + vibration when locked up

### 3C.2 Smoke & Particle System v2
**Files:** `src/core/GPUSmokeSystem.js`, `src/core/ParticleSystem.js`
- **Compound-specific**: Soft = thick white, Semi-slick = thin blue, Drift = long-hanging
- **Temperature**: Hotter = more volume, different color (white→blue→grey)
- **Surface interaction**: Grass = dust + grass blades, Gravel = stones + dust
- **Wind**: Smoke drifts with car speed, lingers in corners
- **Lighting**: Volumetric shadows, god rays through smoke

### 3C.3 Surface Feedback
**Files:** `src/core/ParticleSystem.js`, `src/tracks/TrackMeshBuilder.js`
- **Marbles**: Loose rubber balls off-line, visible + physics
- **Rubber buildup**: Racing line darkens progressively, grip increases
- **Oil/fluid**: Slippery patches from AI car failures
- **Water puddles**: Dynamic formation, splashing, hydroplaning risk

---

## Phase 3D: Audio Immersion (MEDIUM IMPACT)

### 3D.1 Per-Car Audio Profiles
**Files:** `src/core/AudioEngine.js`, `src/cars/CarManager.js`
- **Engine**: Sample-based synthesis per engine type (RB26, 2JZ, 13B, F20C, S65, etc.)
- **Intake**: ITB honk, turbo compressor surge, supercharger whine
- **Exhaust**: Crackle map (overrun fuel cut), anti-lag bangs, wastegate flutter
- **Transmission**: Straight-cut whine, dog-box clunk, sequential cut
- **Tires**: Compound-specific squeal/chirp/scrub samples

### 3D.2 Spatial & Environmental
**Files:** `src/core/AudioEngine.js`
- **Reverb**: Tunnel, garage, open, grandstand zones
- **Doppler**: Accurate for high-speed passes
- **Occlusion**: Buildings, barriers, other cars block sound
- **Wind**: Increases with speed, changes with yaw angle

---

## Phase 3E: Gameplay Depth (MEDIUM IMPACT)

### 3E.1 Drift Scoring v2
**Files:** `src/racing/DriftZones.js`, `src/ui/DriftScoreUI.js`
- **Line adherence**: Deviation from ideal drift line (GPS-style)
- **Angle consistency**: Std deviation of angle through zone
- **Speed maintenance**: Min speed drop through corner
- **Transition quality**: Rate of angle change, overshoot penalty
- **Proximity**: Distance to clipping points (wall/barrier/cone)
- **Style**: Fluidity metric (steering smoothness, throttle smoothness)

### 3E.2 Tandem Drift AI
**Files:** `src/ai/EnhancedAIManager.js`, new `src/ai/TandemAI.js`
- **Lead car**: Runs optimal line with human-like variation
- **Chase car**: Maintains door-to-door proximity, matches angle
- **Judging**: Proximity, angle match, transition sync, collision avoidance
- **Player roles**: Can be lead or chase, difficulty scales

### 3E.3 Career/Progression
**Files:** `src/career/CareerMode.js`, new `src/career/ProgressionSystem.js`
- **License tiers**: D → C → B → A → Pro → Champion
- **Events**: Solo qualifying, Tandem battles, Gymkhana, Touge time attack
- **Sponsors**: Unlock liveries, parts, cars, tracks
- **Car building**: Buy base → upgrade parts → tune setup
- **Reputation**: Style points, consistency, crowd excitement

---

## Phase 3F: Track Content (MEDIUM IMPACT)

### 3F.1 Real-World Drift Circuits
**Files:** `src/tracks/TrackManager.js`, `src/tracks/MountainTrackGenerator.js`
- **Ebisu**: Minami, Kita, Higashi, Nishi, Drift Land, School
- **Tsukuba**: Drift layout (Turn 1 hairpin, Dunlop corner)
- **Fuji**: Drift course (Turn 1, 300R, Coca-Cola corner)
- **Autopolis**: International drift layout
- **Sendai Hi-Land**: Famous touge sections
- **Meihan**: West/South circuits
- **Nikko**: Short technical layout
- **Odaiba**: Tokyo street circuit

### 3F.2 Track Surface Variety
**Files:** `src/tracks/TrackSurfaceManager.js`, `src/tracks/TrackMeshBuilder.js`
- **Asphalt ages**: Fresh (green), worn (polished), aged (cracked)
- **Concrete**: Smooth, broomed, polished, jointed
- **Special**: Rumble strips (various profiles), painted runoff, artificial turf

---

## Implementation Order (Dependency-Aware)

### Sprint 1: Car Visuals & Physics Core (Parallel)
- [ ] 3A.1 CarDetailBuilder (new module)
- [ ] 3B.1 TireModelV2 (new module)
- [ ] 3C.1 TireDeformationVisualizer integration

### Sprint 2: Suspension & Drivetrain (Sequential)
- [ ] 3B.2 Suspension kinematics (depends on TireModelV2)
- [ ] 3B.3 Drivetrain realism (depends on suspension)

### Sprint 3: Visual Feedback (Parallel)
- [ ] 3C.2 Smoke v2 (depends on tire temps from TireModelV2)
- [ ] 3C.3 Surface feedback (depends on TrackMeshBuilder)

### Sprint 4: Audio & Gameplay (Parallel)
- [ ] 3D.1 Per-car audio profiles
- [ ] 3E.1 Drift scoring v2
- [ ] 3E.2 Tandem AI (depends on EnhancedAIManager)

### Sprint 5: Content (Parallel)
- [ ] 3F.1 Real tracks
- [ ] 3A.2 Paint system
- [ ] 3E.3 Career progression

---

## Verification Checklist Per Sprint

### Visual Quality
- [ ] 60 FPS at 1440p/Ultra on RTX 3070
- [ ] Car details hold up at 2m distance (photo mode)
- [ ] Paint materials look correct in all lighting
- [ ] Tire deformation visible at 10m

### Physics Feel
- [ ] Each car feels distinct in blind test
- [ ] Drift initiation: 4 methods all viable
- [ ] Sustained drift: 30-60° controllable 10+ seconds
- [ ] Transitions: L-R flicks smooth, predictable
- [ ] Recovery: Over-rotation catchable without assist

### Audio
- [ ] Engine identifiable at 50m
- [ ] Tire audio communicates slip angle without looking
- [ ] No clipping at 10+ cars + smoke

### Gameplay
- [ ] Scoring correlates with "good drift" feel
- [ ] Tandem AI provides consistent 7/10 challenge
- [ ] Career progression: 20+ hours to Champion

---

## Rollback Strategy
Each sprint = separate branch/PR. If broken:
1. Revert to `main`
2. Cherry-pick working commits
3. Defer broken items