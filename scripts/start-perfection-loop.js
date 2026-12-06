#!/usr/bin/env node
// Background starter for autonomous perfection loop
// Usage: node scripts/start-perfection-loop.js [options]

import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PID_FILE = path.join(ROOT, '.perfection-loop.pid');
const LOG_FILE = path.join(ROOT, 'autonomous-perfection.log');

function log(msg) {
    console.log(`[${new Date().toISOString()}] ${msg}`);
}

function isRunning() {
    try {
        if (fs.existsSync(PID_FILE)) {
            const pid = parseInt(fs.readFileSync(PID_FILE, 'utf-8').trim());
            // Check if process exists
            try {
                process.kill(pid, 0);
                return pid;
            } catch {
                // Process doesn't exist
                fs.unlinkSync(PID_FILE);
            }
        }
    } catch {}
    return null;
}

function start(options = {}) {
    const existing = isRunning();
    if (existing) {
        log(`Perfection loop already running (PID: ${existing})`);
        return false;
    }

    const env = {
        ...process.env,
        INTERVAL: options.interval || '300000',
        MAX_CYCLES: options.maxCycles || '0',
        RUN_BUILD: options.runBuild !== false ? 'true' : 'false',
        RUN_LINT: options.runLint !== false ? 'true' : 'false',
        CHECK_HYGIENE: options.checkHygiene !== false ? 'true' : 'false',
        CHECK_PERFORMANCE: options.checkPerformance !== false ? 'true' : 'false',
        AUTO_FIX: options.autoFix !== false ? 'true' : 'false',
        AUTO_COMMIT: options.autoCommit === true ? 'true' : 'false',
        BRANCH: options.branch || 'main'
    };

    const child = spawn('node', ['scripts/autonomous-perfection-loop.js'], {
        cwd: ROOT,
        env,
        detached: true,
        stdio: ['ignore', 'pipe', 'pipe']
    });

    child.unref();

    // Write PID
    fs.writeFileSync(PID_FILE, child.pid.toString());

    // Log output
    child.stdout.on('data', (data) => {
        // Don't duplicate - main loop writes directly to log
    });

    child.stderr.on('data', (data) => {
        // Don't duplicate stderr either
    });

    child.on('exit', (code) => {
        log(`Perfection loop exited with code ${code}`);
        if (fs.existsSync(PID_FILE)) fs.unlinkSync(PID_FILE);
    });

    log(`Started perfection loop (PID: ${child.pid})`);
    log(`Interval: ${env.INTERVAL}ms, Max cycles: ${env.MAX_CYCLES}`);
    log(`Logs: ${LOG_FILE}`);

    return child.pid;
}

function stop() {
    const pid = isRunning();
    if (!pid) {
        log('Perfection loop not running');
        return false;
    }

    try {
        process.kill(pid, 'SIGTERM');
        log(`Sent SIGTERM to PID ${pid}`);
        // Wait a bit for graceful shutdown
        setTimeout(() => {
            if (isRunning()) {
                process.kill(pid, 'SIGKILL');
                log(`Force killed PID ${pid}`);
            }
        }, 5000);
        return true;
    } catch (err) {
        log(`Error stopping: ${err.message}`);
        return false;
    }
}

function status() {
    const pid = isRunning();
    if (pid) {
        log(`Perfection loop RUNNING (PID: ${pid})`);
        // Show recent log
        try {
            const logContent = fs.readFileSync(LOG_FILE, 'utf-8');
            const lines = logContent.trim().split('\n').slice(-10);
            console.log('\nRecent log:');
            lines.forEach(l => console.log('  ' + l));
        } catch {}
        return true;
    } else {
        log('Perfection loop STOPPED');
        return false;
    }
}

function restart(options = {}) {
    stop();
    setTimeout(() => start(options), 2000);
}

// CLI
const args = process.argv.slice(2);
const command = args[0] || 'start';

const options = {
    interval: parseInt(args.find(a => a.startsWith('--interval='))?.split('=')[1] || '300000'),
    maxCycles: parseInt(args.find(a => a.startsWith('--max-cycles='))?.split('=')[1] || '0'),
    runBuild: !args.includes('--no-build'),
    runLint: !args.includes('--no-lint'),
    checkHygiene: !args.includes('--no-hygiene'),
    checkPerformance: !args.includes('--no-perf'),
    autoFix: !args.includes('--no-autofix'),
    autoCommit: args.includes('--auto-commit'),
    branch: args.find(a => a.startsWith('--branch='))?.split('=')[1] || 'main'
};

switch (command) {
    case 'start':
        start(options);
        break;
    case 'stop':
        stop();
        break;
    case 'restart':
        restart(options);
        break;
    case 'status':
        status();
        break;
    default:
        console.log(`Usage: node scripts/start-perfection-loop.js [start|stop|restart|status] [options]`);
        console.log(`Options:`);
        console.log(`  --interval=MS       Cycle interval (default: 300000)`);
        console.log(`  --max-cycles=N      Max cycles, 0=infinite (default: 0)`);
        console.log(`  --no-build          Skip production build`);
        console.log(`  --no-lint           Skip lint/typecheck`);
        console.log(`  --no-hygiene        Skip hygiene scan`);
        console.log(`  --no-perf           Skip performance budget check`);
        console.log(`  --no-autofix        Disable auto-fix`);
        console.log(`  --auto-commit       Enable auto-commit`);
        console.log(`  --branch=NAME       Git branch (default: main)`);
        console.log(`  --reset-state       Reset state file`);
        process.exit(1);
}