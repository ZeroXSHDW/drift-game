// scripts/verify.mjs - Source integrity check for drift-game
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'src');
const MODE = process.argv[2] || 'full';

let files = [];
if (fs.existsSync(SRC)) {
    for (const entry of fs.readdirSync(SRC, { recursive: true })) {
        if (entry.endsWith('.js')) files.push(path.join(SRC, entry));
    }
}

let errors = 0;
for (const file of files) {
    let code;
    try {
        code = fs.readFileSync(file, 'utf8');
    } catch (e) {
        console.error(`READ ERROR in ${file}: ${e.message}`);
        errors++;
        continue;
    }

    // Brace balance check (ignores strings/comments crudely but catches gross syntax breaks)
    let depth = 0;
    let inStr = null;
    let esc = false;
    for (let i = 0; i < code.length; i++) {
        const ch = code[i];
        if (esc) { esc = false; continue; }
        if (inStr) {
            if (ch === '\\') esc = true;
            else if (ch === inStr) inStr = null;
            continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
        if (ch === '/' && code[i + 1] === '/') {
            while (i < code.length && code[i] !== '\n') i++;
            continue;
        }
        if (ch === '/' && code[i + 1] === '*') {
            i += 2;
            while (i < code.length - 1 && !(code[i] === '*' && code[i + 1] === '/')) i++;
            i++;
            continue;
        }
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
    }
    if (depth !== 0) {
        console.error(`UNBALANCED BRACES in ${file} (depth=${depth})`);
        errors++;
    }
}

const label = MODE === '--syntax' ? 'Syntax check' : 'Verify';
console.log(`${label} complete: ${files.length} source files, ${errors} error(s).`);
process.exit(errors > 0 ? 1 : 0);
