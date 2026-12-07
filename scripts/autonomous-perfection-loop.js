// scripts/autonomous-perfection-loop.js - Runs the drift-game build as the perfection loop
import { execSync } from 'node:child_process';

const cycles = parseInt(process.env.MAX_CYCLES || '1', 10);
console.log(`Autonomous perfection loop: ${cycles} cycle(s)`);

for (let i = 0; i < cycles; i++) {
    console.log(`Cycle ${i + 1}/${cycles}: building...`);
    execSync('npx vite build', { stdio: 'inherit', cwd: process.cwd() });
}

console.log('Perfection loop complete.');
