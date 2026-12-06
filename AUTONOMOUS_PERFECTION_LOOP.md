# Autonomous Perfection Loop for Drift-Game

Continuous verification and improvement system that runs in opencode desktop to ensure the Drift-Game project is "fully coded to perfection."

## Overview

The autonomous perfection loop runs a comprehensive 8-gate verification pipeline on every cycle:

1. **Syntax/Parse Check** - Uses esbuild to parse all JS modules
2. **API Contract** - Verifies main.js calls resolve to actual module methods
3. **Hygiene Scan** - Detects TODO/FIXME/placeholder markers
4. **Build Artifact** - Confirms production build exists
5. **Production Build** - Runs `vite build` and verifies success
6. **Lint/TypeCheck** - Runs syntax verification
7. **Performance Budget** - Checks bundle size limits (2MB total, 1MB main)
8. **Security Scan** - Runs gitleaks for secret detection

## Features

- **Auto-fix**: Automatically fixes trailing whitespace and formatting issues
- **State persistence**: Tracks cycles, failures, improvements across restarts
- **Configurable**: All gates controllable via environment variables
- **Periodic improvements**: Runs ECC visual enhancement cycle every 3 cycles
- **Optional auto-commit**: Can commit and push passing changes

## Usage

### Run once (for CI/verification)
```bash
npm run perfect:once
```

### Run continuously (daemon mode)
```bash
npm run perfect
```

### Run with custom config
```bash
# Run 10 cycles with 1-minute interval
MAX_CYCLES=10 INTERVAL=60000 npm run perfect

# Enable auto-commit
AUTO_COMMIT=true npm run perfect

# Disable build (faster for quick checks)
RUN_BUILD=false npm run perfect

# Reset state and run once
npm run perfect:once -- --reset-state
```

### Background mode (opencode desktop)
```bash
# Start in background
INTERVAL=300000 MAX_CYCLES=0 AUTO_FIX=true node scripts/autonomous-perfection-loop.js &

# Or use the background process tool
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `INTERVAL` | 300000 | Cycle interval in ms (5 min) |
| `MAX_CYCLES` | 0 | Max cycles (0 = infinite) |
| `RUN_BUILD` | true | Run production build |
| `RUN_TESTS` | true | Run test suite |
| `RUN_LINT` | true | Run lint/typecheck |
| `CHECK_HYGIENE` | true | Scan for TODOs/FIXMEs |
| `VERIFY_API` | true | Verify API contracts |
| `CHECK_PERFORMANCE` | true | Check bundle size budgets |
| `VISUAL_REGRESSION` | false | Visual regression (future) |
| `AUTO_FIX` | true | Auto-fix formatting issues |
| `AUTO_COMMIT` | false | Auto-commit passing changes |
| `BRANCH` | main | Git branch for commits |

## State File

The loop persists state to `.autonomous-state.json`:
```json
{
  "cycle": 42,
  "lastRun": 1796527390812,
  "failures": 3,
  "improvements": 5,
  "lastBuildHash": "abc123..."
}
```

## Logs

Detailed logs written to `autonomous-perfection.log` with timestamps and gate results.

## Integration with ECC Improvement Orchestrator

Every 3rd cycle, the loop triggers the existing ECC visual improvement orchestrator (`scripts/ecc-improvement-orchestrator.js`) which:
- Analyzes visual files using instincts/skills system
- Applies deterministic or LLM-driven improvements
- Validates with security checks
- Builds and optionally commits

## CI/CD Integration

Add to your CI pipeline:
```yaml
- name: Verify perfection
  run: npm run perfect:once -- --reset-state
```

## Troubleshooting

### Build fails
Check `autonomous-perfection.log` for esbuild/Vite errors. Common issues:
- Missing imports
- Syntax errors in new code
- Three.js version mismatches

### Contract verification fails
A method is called in main.js but not defined in any module. Check:
- Typos in method names
- Missing exports
- Renamed methods not updated in main.js

### Performance budget exceeded
Bundle size > 2MB total or > 1MB main. Solutions:
- Enable code splitting
- Remove unused imports
- Optimize Three.js imports

### Security scan fails
Secrets detected by gitleaks. Check:
- API keys in source
- .env files committed
- Hardcoded credentials

## Architecture

```
┌─────────────────────────────────────┐
│   Autonomous Perfection Loop        │
├─────────────────────────────────────┤
│  ┌───────────────────────────────┐  │
│  │ 8-Gate Verification Pipeline  │  │
│  │ 1. Syntax ▸ 2. Contract       │  │
│  │ 3. Hygiene ▸ 4. Artifact      │  │
│  │ 5. Build ▸ 6. Lint            │  │
│  │ 7. Performance ▸ 8. Security  │  │
│  └───────────────────────────────┘  │
│                   │                 │
│         ┌─────────┴─────────┐       │
│         ▼                   ▼       │
│  ┌─────────────┐    ┌─────────────┐ │
│  │ Auto-Fix    │    │ ECC Visual  │ │
│  │ (whitespace,│    │ Improvements│ │
│  │  formatting)│    │ (every 3rd) │ │
│  └─────────────┘    └─────────────┘ │
│         │                   │       │
│         └─────────┬─────────┘       │
│                   ▼                 │
│         ┌─────────────────────┐     │
│         │ State Persistence   │     │
│         │ .autonomous-state.json    │
│         └─────────────────────┘     │
└─────────────────────────────────────┘
```

## Extending

Add new gates by:
1. Creating a check function returning `{ pass, ...details }`
2. Adding to `runVerificationPipeline`
3. Updating the summary logging
4. Adding env var control if needed