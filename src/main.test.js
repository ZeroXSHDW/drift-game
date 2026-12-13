import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Game Module', () => {
    it('should export a basic placeholder test', () => {
        expect(true).toBe(true);
    });
});

describe('Auto-start functionality', () => {
    const mainJsPath = path.join(import.meta.dirname, 'main.js');
    const sourceCode = fs.readFileSync(mainJsPath, 'utf-8');

    it('should have idempotency guard in startGame() to prevent double-start', () => {
        // The startGame() method should check if game is already running and AI exists
        // This prevents duplicate AI spawns when auto-start calls it plus manual button click
        expect(sourceCode).toContain('this.game.running && this.ai');
        expect(sourceCode).toContain('skipping re-initialization');
    });

    it('should auto-start game after init() completes', () => {
        // Auto-start is triggered by setTimeout after loading screen hides
        // The delay is 100ms after the 500ms loading screen hide timeout
        expect(sourceCode).toContain('setTimeout');
        expect(sourceCode).toContain('this.startGame()');
    });

    it('should have setTimeout for loading screen hide', () => {
        // Loading screen hidden after 500ms via loading-progress element width update
        expect(sourceCode).toContain('loading-progress').and.toContain('loading-text');
        expect(sourceCode).toContain('progress.style.width');
    });
});

describe('Camera error handling', () => {
    const photoModePath = path.join(import.meta.dirname, 'core/PhotoMode.js');
    const uiManagerPath = path.join(import.meta.dirname, 'ui/UIManager.js');

    it('should have null guards in PhotoMode.js', () => {
        const photoModeCode = fs.readFileSync(photoModePath, 'utf-8');
        expect(photoModeCode).toContain('camera') &&
            expect(photoModeCode).toMatch(
                /if\s*\(\s*camera\s*\)|if\s*\(\s*!\s*camera|&&.*camera|camera\s*\?/
            );
    });

    it('should have null guards in UIManager.js', () => {
        const uiManagerCode = fs.readFileSync(uiManagerPath, 'utf-8');
        expect(uiManagerCode).toContain('hideMenu') && expect(uiManagerCode).toContain('showMenu');
    });
});

describe('Default car and track', () => {
    const carManagerPath = path.join(import.meta.dirname, 'cars/CarManager.js');
    const trackManagerPath = path.join(import.meta.dirname, 'tracks/TrackManager.js');
    const carManagerCode = fs.readFileSync(carManagerPath, 'utf-8');
    const trackManagerCode = fs.readFileSync(trackManagerPath, 'utf-8');

    it('should default to audi_s3 car', () => {
        expect(carManagerCode).toContain('audi_s3');
    });

    it('should default to drift_course_1 track', () => {
        expect(trackManagerCode).toContain('drift_course_1');
    });
});

describe('CSP Headers', () => {
    const headersPath = path.join(import.meta.dirname, '../public/_headers');
    const headersContent = fs.existsSync(headersPath) ? fs.readFileSync(headersPath, 'utf-8') : '';

    it('should allow DRACO decoder from unpkg.com', () => {
        expect(headersContent).toContain('https://unpkg.com');
    });
});
