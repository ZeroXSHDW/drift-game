import { execSync } from 'child_process';
try {
    const result = execSync('cd /Users/user/Movies/Drift-Game && npm run build', { encoding: 'utf8', timeout: 60000 });
    console.log('BUILD SUCCESS:', result);
} catch (e) {
    console.error('BUILD FAILED:', e.stdout, e.stderr);
    process.exit(1);
}