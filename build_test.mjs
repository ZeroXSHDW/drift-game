import { execSync } from 'child_process';
try {
    const result = execSync('npm run build', { cwd: '/Users/user/Movies/Drift-Game', encoding: 'utf8' });
    console.log('BUILD SUCCESS:', result);
} catch (e) {
    console.error('BUILD FAILED:', e.stdout, e.stderr);
}