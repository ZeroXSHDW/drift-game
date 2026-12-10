# Drift Game

A high-performance 3D drift racing game with realistic Pacejka tire physics, multiple cars and tracks.

## Live Demo

https://drift.muezli-server.com/

## Features

- **Realistic Physics**: Advanced Pacejka tire model with surface-specific friction coefficients
- **Multiple Cars**: Dodge Charger, Audi S3, and other JDM classics
- **Various Tracks**: Harbor drift course, mountain passes, and more
- **Weather System**: Dynamic weather conditions affecting grip and handling
- **Damage & Wear**: Progressive tire wear and car damage modeling
- **Force Feedback**: Support for wheel force feedback with realistic torque curves
- **AI Opponents**: CPU-controlled rivals with different driving styles
- **Career Mode**: Progression system with earnings and vehicle unlocks

## Controls

| Key | Action |
|-----|--------|
| W / ↑ | Accelerate |
| S / ↓ | Brake/Reverse |
| A / ← | Steer Left |
| D / → | Steer Right |
| Space | Handbrake |
| Shift | Boost |
| C | Camera |
| R | Reset |
| Esc | Menu |
| 1-4 | Weather |
| Ctrl+S | Setup |
| Ctrl+G | Garage |
| Ctrl+R | Repair |
| M | Modes |
| Ctrl+V | VR |
| Ctrl+T | Track Editor |
| Ctrl+L | Livery Editor |

## Development

### Prerequisites

- Node.js 20.x or higher
- npm

### Setup

```bash
npm install
npm run dev
```

### Build

```bash
npm run build
```

The output is placed in the `dist/` directory.

## Deployment

This project is automatically deployed via GitHub Actions:

- **GitHub Pages**: `https://ZeroXSHDW.github.io/drift-game/`
- **Cloudflare Pages**: `https://drift.muezli-server.com/`

### Deployment Configuration

- **Vite Build**: Outputs to `dist/` with minification and chunking
- **CNAME**: `drift.muezli-server.com`
- **DRACO Decoder**: Loads from `https://unpkg.com/three@0.160.0/examples/jsm/libs/draco/gltf/`

## Project Structure

```
├── public/           # Static assets
│   ├── _headers      # Cloudflare security headers
│   └── CNAME       # Cloudflare domain configuration
├── src/              # Source code
│   ├── core/         # Core systems (physics, audio, models)
│   ├── graphics/     # Rendering and shaders
│   ├── input/        # Input handling
│   ├── physics/      # Pacejka tire and suspension models
│   ├── ai/           # AI opponent behavior
│   └── ui/           # User interface
├── vite.config.js    # Vite build configuration
└── package.json      # Project configuration
```

## Security

This project includes security headers configured for Cloudflare Pages deployment:

- Content-Security-Policy
- Strict-Transport-Security
- X-Content-Type-Options
- X-Frame-Options
- Referrer-Policy
- Permissions-Policy

See `public/_headers` for the full CSP configuration.

## Testing

```bash
npm run test
```

Verification includes:
- 63 source files checked
- 0 errors
- Syntax validation

## License

MIT

## Author

ZeroXSHDW