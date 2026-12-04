# Drift Game

Hyper-realistic drift racing game built with Three.js, Vite, and advanced vehicle physics.

## Features

- **Advanced Physics**: Pacejka MF 6.1 tire model, double wishbone/MacPherson suspension, clutch/viscous/Torsen/electronic differentials, turbocharged engines, ABS, brake temperature/fade
- **Hyper-Realistic Graphics**: Post-processing bloom, SSAO ambient occlusion, PBR materials, cascaded shadows, ACES tone mapping, dynamic day/night cycle, weather system (rain/wet surfaces)
- **Particle System**: Tire smoke, dust, sparks, debris
- **Audio Engine**: Procedural engine synthesis, tire squeal, wind, collision sounds
- **8 Playable Cars**: Dodge Charger SRT Hellcat, Charger R/T, Audi S3, Audi RS3, BMW M3 Competition, Nissan 370Z Nismo, Toyota GR86, Mazda MX-5 ND2
- **6 Tracks**: Harbor Drift Course, Mountain Touge, Industrial Zone, Airport Runway, City Night Circuit, Figure-8 Practice
- **Career Mode**: XP progression, leveling, money, reputation, car/track unlocks, achievements
- **AI Opponents**: Racing line following, overtaking, aggression/skill personality traits
- **Telemetry & Replay**: Session recording, replay system, sector timing, MoTeC-style stats
- **Mobile Support**: Touch controls with virtual steering and pedals
- **Gamepad Support**: Xbox/PlayStation controller with vibration

## Quick Start

```bash
npm install
npm run dev          # Development server at localhost:3000
npm run build        # Production build to dist/
npm run preview      # Preview production build
```

## Controls

| Key | Action |
|-----|--------|
| W / ↑ | Accelerate |
| S / ↓ | Brake / Reverse |
| A / ← | Steer Left |
| D / → | Steer Right |
| Space | Handbrake |
| Shift | Boost / Turbo |
| C | Camera Mode |
| R | Reset Car |
| Esc | Menu / Pause |
| 1-4 | Weather (Dry → Storm) |

## Deployment

### GitHub Pages / Netlify (Subdomain)

1. Create a GitHub repository and push this code
2. Edit `CNAME` with your subdomain (e.g. `drift.yourdomain.com`)
3. Configure DNS CNAME record pointing to your Netlify/GitHub Pages URL
4. Connect the repo to Netlify or enable GitHub Pages in repo settings

### Docker

```bash
docker-compose up -d
```

### Environment Variables

Create `.env` for any custom configuration.

## Project Structure

```
drift-game/
├── .github/workflows/     # CI/CD (Netlify + Docker)
├── src/
│   ├── core/              # Game engine, post-processing, particles, weather, audio, models
│   ├── physics/           # Vehicle dynamics, tire model, suspension, differential
│   ├── cars/              # Vehicle definitions & procedural meshes
│   ├── tracks/            # Track layouts, cones, environments
│   ├── ai/                # Opponent behavior
│   ├── career/            # Progression & economy
│   ├── telemetry/         # Replay & session logging
│   ├── ui/                # HUD, menus, settings
│   ├── input/             # Keyboard, gamepad, touch
│   └── utils/             # Math, color, format, storage
├── assets/                # Models, textures, sounds, shaders
├── dist/                  # Production build output
├── CNAME                  # Custom subdomain
├── netlify.toml           # Netlify config
├── vercel.json            # Vercel config
├── Dockerfile             # Containerized deployment
├── docker-compose.yml     # Docker Compose
├── index.html             # Entry point
├── vite.config.js         # Vite config
└── package.json
```

## License

MIT
