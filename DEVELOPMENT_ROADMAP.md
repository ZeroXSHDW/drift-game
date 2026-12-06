# Drift Game - Hyper-Realistic Development Roadmap

## Phase 1: Core Physics Enhancement (Week 1-2)
- [x] **Advanced Tire Model**: Full Pacejka MF 6.1 implementation with combined slip
- [x] **Suspension System**: Double wishbone/MacPherson with kinematics, anti-roll bars, dampers
- [x] **Differential Modeling**: Viscous, Torsen, clutch-type LSD with preload/ramp angles
- [x] **Aero Map**: Ride-height dependent downforce/drag, DRS, ground effect
- [x] **Drivetrain**: Clutch thermal model, gearbox efficiency, driveshaft flex

## Phase 2: Vehicle Dynamics (Week 2-3)
- [ ] **Chassis Flex**: Torsional rigidity, roll center migration
- [ ] **Weight Transfer**: Real-time CG shift, fuel load, aero load
- [ ] **Steering System**: Rack ratio, Ackermann, bump steer, force feedback
- [ ] **Brake System**: Bias, ABS, brake temps, fade, duct cooling
- [ ] **Powertrain**: Turbo spool, wastegate, anti-lag, launch control

## Phase 3: Track & Environment (Week 3-4)
- [ ] **Surface Model**: Variable grip (rubber buildup, marbles, wet/dry line)
- [ ] **Track Evolution**: Dynamic rubber deposition, cleaning effect
- [ ] **Weather System**: Dynamic sky, rain accumulation, drying line
- [ ] **Time of Day**: Real sun position, shadows, temperature curves
- [ ] **Track Limits**: Kerb physics, grass/dirt grip, wall proximity

## Phase 4: Advanced Features (Week 4-6)
- [ ] **Tire Management**: Compound selection, pressure optimization, wear visualization
- [ ] **Setup System**: Full garage - springs, dampers, ARB, ride height, camber, toe, caster, aero
- [ ] **Telemetry**: MoTeC-style logging, replay analysis, sector times
- [ ] **AI Opponents**: Racing line learning, overtaking, tire strategy
- [ ] **Multiplayer**: Ghost mode, synchronous, dedicated servers

## Phase 5: Content & Polish (Week 6-8)
- [ ] **Car Roster**: 20+ licensed cars with accurate data
- [ ] **Track Roster**: 10+ laser-scanned circuits
- [ ] **Career Mode**: Championships, contracts, upgrades, reputation
- [ ] **Liveries**: Custom paint, decals, sponsor system
- [ ] **Photo Mode**: Replay cameras, filters, export

## Technical Debt & Optimization
- [ ] WebWorker physics thread
- [ ] WASM physics core (Rust/C++)
- [ ] LOD system for 60fps mobile
- [ ] Asset streaming
- [ ] Replay compression

## GitHub Repo Structure
```
drift-game/
├── .github/workflows/     # CI/CD
├── public/                # Static assets
├── src/
│   ├── core/              # Engine, renderer, scene graph
│   ├── physics/           # Vehicle dynamics, tire model
│   ├── cars/              # Vehicle definitions, setup system
│   ├── tracks/            # Track loader, surface system
│   ├── ai/                # Opponent behavior
│   ├── multiplayer/       # Networking
│   ├── career/            # Progression, economy
│   ├── ui/                # HUD, menus, telemetry
│   ├── audio/             # Engine sounds, spatial audio
│   └── utils/             # Math, serialization
├── assets/
│   ├── models/            # GLTF cars, tracks
│   ├── textures/          # PBR materials
│   ├── audio/             # Engine samples
│   └── shaders/           # Custom GLSL
├── tests/                 # Unit/integration
├── docs/                  # Technical docs
└── package.json
```

## Deployment Targets
- **GitHub Pages**: Static hosting for demo
- **Vercel/Netlify**: Edge deployment
- **Custom Domain**: `drift.yourdomain.com` via Cloudflare
- **Docker**: Containerized for VPS