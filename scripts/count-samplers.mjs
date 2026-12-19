import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = '/Users/user/Movies/Drift-Game/src';
const samplerRe = /sampler2D|samplerCube|sampler3D/g;

function countInFile(f) {
  const src = readFileSync(f, 'utf8');
  const lines = src.split('\n');
  let currentShader = null;
  const byShader = {};
  const nameRe = /export\s+const\s+([A-Za-z0-9_]+)\s*=\s*\{/;
  for (const line of lines) {
    const nm = line.match(nameRe);
    if (nm) { currentShader = nm[1]; byShader[currentShader] = { count: 0 }; continue; }
    if (currentShader) {
      const m = line.match(samplerRe);
      if (m) byShader[currentShader].count += m.length;
    }
  }
  return byShader;
}

let grand = {};
for (const dir of [root, join(root,'shaders'), join(root,'core'), join(root,'cars')]) {
  try {
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.js')) continue;
      const full = join(dir, f);
      const bs = countInFile(full);
      for (const [name, c] of Object.entries(bs)) {
        grand[full + '::' + name] = c.count;
      }
    }
  } catch(e) {}
}
const sorted = Object.entries(grand).sort((a,b)=>b[1]-a[1]);
console.log('Shader object texture-sampler uniform counts:');
for (const [k,v] of sorted) console.log(`  ${v}\t${k}`);
console.log('\nTotal unique shader objects:', sorted.length);
console.log('Any >16?', sorted.some(([,v])=>v>16));
console.log('Max:', sorted[0]?sorted[0][1]:0);
