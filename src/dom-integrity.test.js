// Integrity guards for the build pipeline, the DOM template, and the live
// tire-grip detail wiring. These prevent the class of bugs where a stale
// pre-built /assets snapshot is used as the vite entry (which silently ships
// old src/ work) and where duplicate element ids make half the HUD dead.
//
// NOTE: this file deliberately avoids double-quoted regex LITERALS
// (e.g. /id="..."/). The repo's brace balancer in scripts/verify.mjs is
// regex-literal-naive and would miscount; `new RegExp('...', 'g')` with a
// single-quoted pattern and plain String.prototype.includes() are safe.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const mainSrc = fs.readFileSync(path.join(ROOT, 'src', 'main.js'), 'utf8');
const uiManagerSrc = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'UIManager.js'), 'utf8');

function collectIds(source) {
    const ids = [];
    const re = new RegExp('id="([^"]+)"', 'g');
    let m;
    while ((m = re.exec(source)) !== null) ids.push(m[1]);
    return ids;
}

describe('Build pipeline integrity', () => {
    it('uses the live source entry /src/main.js, not a stale /assets snapshot', () => {
        expect(html.includes('src="/src/main.js"')).toBe(true);
        // No pre-built snapshot chunk may be referenced as a module entry.
        expect(html.includes('src="/assets/')).toBe(false);
    });

    it('imports the design stylesheet from source so the build bundles it', () => {
        expect(mainSrc.includes("import './style.css'")).toBe(true);
    });

    it('has no stale pre-built /assets snapshot checked into the repo root', () => {
        // A root assets/ of pre-built chunks is the trap that broke the pipeline.
        expect(fs.existsSync(path.join(ROOT, 'assets'))).toBe(false);
    });
});

describe('HUD DOM validity', () => {
    it('has no duplicate element ids', () => {
        const ids = collectIds(html);
        const seen = new Map();
        for (const id of ids) seen.set(id, (seen.get(id) || 0) + 1);
        const dups = [...seen.entries()].filter(([, n]) => n > 1);
        expect(dups).toEqual([]);
    });

    it('exposes exactly one functional shift-light gauge with its RPM bar', () => {
        const ids = collectIds(html);
        expect(ids.filter((i) => i === 'shift-light-indicator')).toHaveLength(1);
        expect(ids.filter((i) => i === 'shift-light-bar')).toHaveLength(1);
    });

    it('uses a distinct id for the detail-grid grip readouts (no clash with mini-grid)', () => {
        for (const corner of ['fl', 'fr', 'rl', 'rr']) {
            expect(html.includes('id="tire-' + corner + '-grip-d"')).toBe(true);
            // Exactly one mini-grid grip per corner; the detail copy is -grip-d.
            const count = collectIds(html).filter((i) => i === 'tire-' + corner + '-grip').length;
            expect(count).toBe(1);
        }
    });
});

describe('Live tire-grip detail wiring', () => {
    it('updates the detail-grid grip element with the live grip multiplier', () => {
        expect(uiManagerSrc.includes('tire-${key}-grip-d')).toBe(true);
    });
});
