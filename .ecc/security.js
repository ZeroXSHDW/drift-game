// ECC Security Checker - Safety validation before commits
// Following ECC architecture: security ensures safe, non-breaking changes

import { transform } from 'esbuild';

export class ECCSecurity {
    constructor(options = {}) {
        this.options = {
            maxFileSizeKB: options.maxFileSizeKB || 500,
            blockedPatterns: options.blockedPatterns || [
                /api[_-]?key/i,
                /secret/i,
                /password/i,
                /token/i,
                /\.env\b/i,
                /localhost:\d+/,
                /127\.0\.0\.1:\d+/
            ],
            requiredBuild: options.requiredBuild !== false,
            ...options
        };
    }

    async validateChange(filePath, newContent, context = {}) {
        const results = {
            passed: true,
            warnings: [],
            errors: [],
            blocked: false
        };

        // Check file size
        const sizeKB = Buffer.byteLength(newContent, 'utf-8') / 1024;
        if (sizeKB > this.options.maxFileSizeKB) {
            results.errors.push(`File size ${sizeKB.toFixed(1)}KB exceeds limit ${this.options.maxFileSizeKB}KB`);
            results.passed = false;
        }

        // Check for blocked patterns (secrets, keys, etc.)
        for (const pattern of this.options.blockedPatterns) {
            if (pattern.test(newContent)) {
                results.errors.push(`Blocked pattern found: ${pattern}`);
                results.passed = false;
                results.blocked = true;
            }
        }

        // Check for syntax errors in JS files using esbuild
        if (filePath.endsWith('.js')) {
            try {
                await transform(newContent, { loader: 'js', format: 'esm', target: 'es2020' });
            } catch (err) {
                results.errors.push(`JavaScript syntax error: ${err.message.split('\n')[0]}`);
                results.passed = false;
                results.blocked = true;
            }
        }

        // Check for Three.js import correctness
        if (filePath.includes('src/') && filePath.endsWith('.js')) {
            if (newContent.includes('import * as THREE') && !newContent.includes("from 'three'")) {
                results.warnings.push('Three.js import may be incorrect');
            }
        }

        // Check build passes if required
        if (this.options.requiredBuild && context.buildPassed === false) {
            results.errors.push('Build did not pass');
            results.passed = false;
            results.blocked = true;
        }

        return results;
    }

    validateCommit(files) {
        const results = {
            passed: true,
            warnings: [],
            errors: [],
            blocked: false
        };

        for (const file of files) {
            if (file.includes('.env') || file.includes('secret')) {
                results.errors.push(`Sensitive file in commit: ${file}`);
                results.passed = false;
                results.blocked = true;
            }
        }

        return results;
    }
}
