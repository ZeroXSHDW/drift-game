# Drift Game - Major Improvement Roadmap

## Current State Assessment
The game has a **strong foundation**: realistic Pacejka tire physics, 17 cars, 10+ tracks, 8 game modes, career progression, AI opponents, damage/wear systems, force feedback, VR, replay/ghost system, dynamic weather, track evolution, livery editor, and more.

---

## Priority 1: Visual & Sensory Polish (High Impact, Medium Effort)

### 1.1 Tire Smoke Overhaul
**File:** `src/core/ParticleSystem.js`, `src/core/GPUSmokeSystem.js`

Current: Basic white puff particles
**Target:** Volumetric, billowing tire smoke with:
- **Compound-specific colors** (soft=blue-white, medium=white, drift=thick white, wet=misty)
- **Temperature-based density** (hot tires = more smoke)
- **Velocity-aligned streaking** (smoke follows car movement)
- **Light scattering** (god rays through smoke at sunset/night)
- **GPU instanced particles** for 5000+ particles at 60fps

```javascript
// Add to ParticleSystem.js
const SMOKE_QUALITY_PRESETS = {
    low:    { maxParticles: 500,  useGPU: false, resolution: 64  },
    medium: { maxParticles: 2000, useGPU: true,  resolution: 128 },
    high:   { maxParticles: 5000, useGPU: true,  resolution: 256, volumetric: true },
    ultra:  { maxParticles: 10000, useGPU: true, resolution: 512, volumetric: true, lightScattering: true }
};
```

### 1.2 Tire Deformation Visualizer
**File:** `src/cars/TireDeformationVisualizer.js` (exists but unused)

- Connect to physics `slipRatio` and `slipAngle`
- Visual sidewall bulge under load
- Contact patch flattening
- Real-time mesh deformation via vertex shader

### 1.3 Exhaust & Backfire Effects
**File:** `src/core/ParticleSystem.js`

- Exhaust pulses synced to engine RPM
- Backfire flames on lift-off (anti-lag)
- Turbo flutter visualization
- Night glow intensity based on EGT

### 1.4 Trackside Detail & Atmosphere
- **Dynamic spectators** at clipping points
- **Dust/marbles** kicked up off racing line
- **Puddle reflections** in wet weather
- **Animated flags** at marshal posts
- **Trackside lighting** (braziers, floodlights, neon)

---

## Priority 2: Audio Immersion (High Impact, Medium Effort)

### 2.1 Tire Audio Synthesis
**File:** `src/core/AudioEngine.js`

Current: Basic squeal oscillator
**Target:** Multi-layer tire audio:
```javascript
// Tire sound layers
const TIRE_AUDIO_LAYERS = {
    // Low freq: tire carcass deformation rumble
    rumble:      { freq: 40-80Hz,     trigger: slipRatio > 0.1 || slipAngle > 0.15 },
    // Mid freq: tread block squirm
    squirm:      { freq: 200-500Hz,   trigger: slipAngle > 0.2 },
    // High freq: surface interaction (squeal/chirp)
    squeal:      { freq: 800-3000Hz,  trigger: slipRatio > 0.3 || slipAngle > 0.35 },
    // Surface-specific: gravel crunch, wet hiss, concrete chirp
    surface:     { freq: varies,      trigger: surfaceType !== 'asphalt' }
};
```

### 2.2 Engine Audio Enhancement
- **Per-cylinder firing order** (V8 cross-plane vs flat-plane, boxer, rotary, I5, I6, V6, V10, V12)
- **Intake resonance** (ITB honk, turbo compressor whistle)
- **Exhaust note** with realistic harmonics
- **Transmission whine** (straight-cut gears, helical whine)
- **Differential clunk** on load transfer

### 2.3 Spatial Audio
- HRTF-based binaural for headphones
- Doppler shift on AI cars
- Reverb zones (tunnels, urban canyons, forest)

---

## Priority 3: Drift-Focused Camera System (High Impact, Low Effort)

### 3.1 New Camera Modes
**File:** `src/core/Game.js` - `cameraPresets`

Add these drift-specific cameras:

```javascript
// Add to cameraPresets object
6: {
    name: 'Drift Angle Lock',
    // Camera locks to drift angle vector, shows side profile
    dist: 8.0, height: 2.2, lookAhead: 0, lookHeight: 0.5,
    baseFov: 65, lockToDriftVector: true
},
7: {
    name: 'Tandem Chase',
    // Offset to see both cars in tandem
    dist: 12.0, height: 3.5, lookAhead: 8.0, lookHeight: 1.0,
    baseFov: 58, tandemOffset: 3.0
},
8: {
    name: 'Cockpit Dashboard',
    // True cockpit view with working dials
    localOffset: new THREE.Vector3(0, 1.15, 0.35),
    lookAhead: 30, lookHeight: 0.6, baseFov: 75,
    showSteeringWheel: true, showDials: true
},
9: {
    name: 'Helicopter / Broadcast',
    // High wide shot for replays
    dist: 25, height: 20, lookAhead: 15, lookHeight: 0,
    baseFov: 45, autoTrackLead: true
},
10: {
    name: 'Tire Cam',
    // Mounted on rear quarter, shows tire smoke
    localOffset: new THREE.Vector3(1.2, 0.4, -1.5),
    lookAhead: 0, lookHeight: -0.2, baseFov: 85,
    fixedToChassis: true
}
```

### 3.2 Camera Effects
- **Speed lines** shader at high velocity
- **Chromatic aberration** on boost/impact
- **Motion blur** (velocity buffer based)
- **Camera shake** tuned to suspension (not just arbitrary)

---

## Priority 4: AI Tandem Drift & Judging (High Impact, High Effort)

### 4.1 Tandem AI Behavior
**File:** `src/ai/EnhancedAIManager.js`, new `src/ai/TandemAI.js`

```javascript
class TandemAI {
    // Lead car: drives qualifying line, consistent pace
    // Chase car: mirrors lead, maintains proximity, matches angle
    
    behaviors: {
        LEAD:     { targetProximity: 0,   targetAngleMatch: 0,   aggression: 0.3 },
        CHASE:    { targetProximity: 2.5, targetAngleMatch: 0.9, aggression: 0.7 },
        PRESSURE: { targetProximity: 1.5, targetAngleMatch: 0.95, aggression: 0.9 }
    }
    
    // Judging criteria (D1/Formula Drift style)
    judging: {
        LINE:       30,  // Clipping zones hit
        ANGLE:      30,  // Average drift angle, max angle
        STYLE:      20,  // Transitions, fluidity, commitment
        PROXIMITY:  20   // Chase car only: gap maintenance
    }
}
```

### 4.2 Drift Battle Judging UI
- Real-time score breakdown (Line/Angle/Style/Proximity)
- "Advantage" indicator during runs
- Instant replay of key moments
- Judge commentary text

---

## Priority 5: Physics Refinements (Medium Impact, Medium Effort)

### 5.1 Clutch Model Enhancement
**File:** `src/physics/PhysicsWorld.js` (lines 1464-1660)

Current: Good but could be more realistic
**Add:**
- **Clutch bite point** adjustment in setup
- **Slipper clutch** behavior (back-torque limiting)
- **Multi-plate clutch** heat soak modeling
- **Launch control** with adjustable RPM

### 5.2 Differential Tuning Depth
**File:** `src/physics/AdvancedPhysics.js` - `Differential` class

```javascript
// Add to setup panel
diffSettings: {
    type: ['LSD-1.5way', 'LSD-2way', 'LSD-1way', 'Viscous', 'Torsen', 'Welded', 'E-Diff'],
    preload: { min: 0, max: 200, step: 10 },           // Nm
    rampAccel: { min: 30, max: 60, step: 1 },          // degrees
    rampDecel: { min: 20, max: 50, step: 1 },          // degrees
    clutchPackCount: { min: 4, max: 12, step: 2 },     // plates
    oilViscosity: { min: 50, max: 300, step: 10 },     // cSt
    // E-Diff specific
    eDiffResponse: { min: 10, max: 200, step: 10 },    // Hz
    eDiffYawRateGain: { min: 0.1, max: 2.0, step: 0.1 },
    eDiffThrottleGain: { min: 0.1, max: 2.0, step: 0.1 }
}
```

### 5.3 Suspension Geometry
- **Caster/camber/toe curves** vs travel
- **Bump steer** visualization
- **Roll center migration**
- **Anti-dive/anti-squat** percentages

### 5.4 Aero Map
**File:** `src/physics/AdvancedPhysics.js` - `AeroModel`

- Ride height sensitivity (ground effect)
- Yaw sensitivity (crosswind stability)
- DRS zones per track
- Active aero (adjustable wing)

---

## Priority 6: Career & Progression Depth (Medium Impact, High Effort)

### 6.1 Sponsorship & Team System
```javascript
// CareerMode.js additions
sponsorships: {
    tiers: ['Local Shop', 'Regional Brand', 'National Corp', 'Global Manufacturer'],
    requirements: {
        'Local Shop':     { minLevel: 1,  minFans: 100,   payout: 5000  },
        'Regional Brand': { minLevel: 5,  minFans: 5000,  payout: 25000 },
        'National Corp':  { minLevel: 15, minFans: 50000, payout: 150000 },
        'Global Mfr':     { minLevel: 30, minFans: 500000, payout: 1000000 }
    },
    obligations: ['Logo placement', 'Event appearances', 'Social media posts', 'Testing days'],
    bonuses: ['Win bonus', 'Podium bonus', 'Championship bonus', 'Viral moment bonus']
}
```

### 6.2 Car Building & Engine Swaps
- **Engine swap system** (2JZ into AE86, RB26 into S15, LS into everything)
- **Built motor specs** (compression, cams, turbo, fuel system)
- **Drivetrain swaps** (RWD conversion for AWD/FWD cars)
- **Weight reduction stages** (street, semi-strip, full cage)

### 6.3 Season Championship
- 8-10 event calendar
- Points system (Quali + Battle + Style)
- Rival drivers with personalities
- Cut scenes / narrative moments

---

## Priority 7: Track Editor & Community Content (Medium Impact, Medium Effort)

### 7.1 Track Editor Enhancements
**File:** `src/tracks/TrackEditor.js`

- **Spline-based layout** (not just cones)
- **Elevation profiling** with real-time preview
- **Surface painting** (asphalt, concrete, dirt, rumble strips)
- **Object placement** (guardrails, tire walls, buildings, vegetation)
- **Lighting setup** (time of day, weather, dynamic lights)
- **AI line generation** (auto + manual edit)
- **Clipping zones** for drift scoring
- **Export/share** via URL or file

### 7.2 Steam Workshop / Mod.io Integration
- Car mods (models, physics, sounds)
- Track sharing
- Livery sharing
- Replay sharing

---

## Priority 8: Competitive & Social Features (Medium Impact, High Effort)

### 8.1 Ghost Racing System
**File:** `src/racing/GhostManager.js` (exists), `src/racing/ReplaySystem.js`

- **Async multiplayer** (race friend's ghost)
- **Daily/Weekly challenges** with global leaderboards
- **Ghost download/upload** with verification
- **Ghost vs Ghost** replay mode

### 8.2 Drift School / Tutorial System
- **Progressive lessons**: Initiation → Transitions → Tandem → Advanced
- **Visual guides**: Ideal line, clipping points, transition zones
- **Real-time feedback**: "More angle", "Earlier initiation", "Smoother transition"
- **License tests** (D1 license, FD Pro license)

### 8.3 Spectator Mode
- Free camera with dolly/zoom
- Director camera (auto-cuts to action)
- Commentary overlay
- Stream integration (OBS plugin)

---

## Priority 9: Technical & Quality of Life (Low Effort, High Value)

### 9.1 Input & Accessibility
- **Full controller rebinding** with profiles
- **Steering assist options** (counter-steer assist, angle limiter)
- **Colorblind modes** (protanopia, deuteranopia, tritanopia)
- **High contrast UI** mode
- **Text-to-speech** for menus
- **One-handed mode** (throttle/brake on triggers, steer on stick)

### 9.2 Performance & Scalability
- **Dynamic resolution scaling** (target 60fps)
- **LOD system** for cars/tracks/particles
- **Shader compilation** during loading (not gameplay)
- **WebGPU** support when available
- **WebAssembly** physics off main thread

### 9.3 Replay System Enhancements
- **Keyframe bookmarks** (initiation, apex, transition, exit)
- **Slow-mo scrubbing** (0.1x - 2x)
- **Telemetry overlay** on replay
- **Multi-angle replay** (auto-switch cameras)
- **Export to video** (WebM via MediaRecorder)

---

## Priority 10: Content Expansion (Ongoing)

### 10.1 Cars Needed
| Car | Class | Why |
|-----|-------|-----|
| Nissan S14/S14a | JDM Icon | Silvia predecessor, different feel |
| Toyota Chaser JZX100 | JDM Sedan | 4-door drift legend |
| BMW E36/E46 M3 | German | Popular drift chassis |
| Mazda RX-8 | JDM | Rotary, different powerband |
| Nissan 350Z/370Z | Modern | VQ35/VQ37, different character |
| Ford Mustang S197/S550 | Muscle | Modern muscle drift |
| Lexus IS300/SC300 | JDM | 2JZ-GE swap potential |
| Subaru BRZ (2022+) | Modern | FA24, different torque curve |

### 10.2 Tracks Needed
- **Ebisu** (Japan) - Multiple circuits
- **Irwindale** (USA) - Banked oval + infield
- **Meihan** (Japan) - Technical touge
- **Autobacs** (Japan) - Famous drift course
- **Bikernieki** (Latvia) - Drift GP venue
- **Moscow Raceway** (Russia) - Russian Drift Series
- **Orlando Speed World** (USA) - Formula Drift
- **Tsukuba** (Japan) - Time attack + drift
- **Street circuits** (Tokyo, LA, Moscow night)

---

## Implementation Priority Order

| Week | Focus | Deliverable |
|------|-------|-------------|
| 1-2 | Visual Polish | Tire smoke overhaul, exhaust effects, tire deformation |
| 3-4 | Audio | Tire audio layers, engine synthesis per car, spatial audio |
| 5-6 | Camera | Drift Angle Lock, Tandem Chase, Cockpit Dashboard, effects |
| 7-10 | AI Tandem | TandemAI class, judging system, battle UI |
| 11-12 | Physics | Clutch enhancement, diff tuning depth, suspension geo |
| 13-16 | Career | Sponsorships, engine swaps, season championship |
| 17-18 | Track Editor | Spline editor, surface painting, object placement, sharing |
| 19-20 | Competitive | Ghost racing, daily challenges, drift school |
| 21+ | Content | New cars, tracks, ongoing polish |

---

## Quick Wins (Can Do This Week)

1. **Add 4 new camera modes** to `Game.js` cameraPresets (30 min)
2. **Tune tire smoke** particle count/color by compound (1 hr)
3. **Add exhaust pop particles** on lift-off > 4000 RPM (1 hr)
4. **Enhance tire squeal** with surface-specific layers (2 hrs)
5. **Add drift angle HUD** with color zones (green/yellow/red) (1 hr)
6. **Improve clutch kick** feedback (visual + audio + haptic) (2 hrs)
7. **Add "Drift Train" AI** with 3-4 cars following (3 hrs)
8. **Track rubber buildup visual** (darkening racing line over laps) (1 hr)
9. **Better gear shift feedback** (visual flash, audio clunk, FFB pulse) (1 hr)
10. **Photo mode enhancements** (DOF, exposure, filters, pose car) (2 hrs)

---

## Architecture Notes for Scaling

### Module Structure Recommendation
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

---

## Testing Strategy

### Automated Tests
- Physics regression tests (deterministic seeds)
- AI behavior tests (lap time consistency)
- Performance benchmarks (FPS, frame time)
- Visual regression (screenshot comparison)

### Playtesting Metrics
- **Drift initiation success rate** (target > 80%)
- **Average drift angle** in corners (target 35-45°)
- **Transition smoothness** (angle change rate)
- **Time to first drift** for new players (< 30 sec)
- **Fun factor** (survey 1-10, target > 8)

---

## Budget & Resources

| Role | Weeks 1-20 | Ongoing |
|------|------------|---------|
| Physics Engineer | 1.0 FTE | 0.5 FTE |
| Graphics Engineer | 1.0 FTE | 0.5 FTE |
| Audio Engineer | 0.5 FTE | 0.25 FTE |
| Gameplay Programmer | 1.0 FTE | 0.5 FTE |
| AI/Tools Programmer | 0.5 FTE | 0.5 FTE |
| Technical Artist | 0.5 FTE | 0.25 FTE |
| QA/Playtest | 0.5 FTE | 0.25 FTE |
| **Total** | **5.0 FTE** | **2.75 FTE** |

---

## Success Metrics (6 Months)

- **Daily Active Users**: > 10,000
- **Average Session Length**: > 25 minutes
- **Drift Battle Completion Rate**: > 60%
- **Track Editor Creations**: > 500 published
- **Ghost Racing Challenges**: > 1,000/day
- **Steam/Platform Rating**: > 90% Positive
- **Content Creator Adoption**: > 50 regular streamers

---

*This roadmap is a living document. Priorities should be adjusted based on player feedback, telemetry data, and technical discoveries during implementation.*