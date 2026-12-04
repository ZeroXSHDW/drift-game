// ECC Memory System - Persistent knowledge base for improvements
// Following ECC architecture: memory tracks what worked, what didn't, and performance metrics

import fs from 'fs';
import path from 'path';

export class ECCMemory {
    constructor(options = {}) {
        this.options = {
            memoryDir: options.memoryDir || './.ecc/memory',
            maxEntries: options.maxEntries || 1000,
            ...options
        };

        this.improvements = [];
        this.performanceHistory = [];
        this.visualQualityHistory = [];
        this.failures = [];

        this.init();
    }

    init() {
        try {
            if (!fs.existsSync(this.options.memoryDir)) {
                fs.mkdirSync(this.options.memoryDir, { recursive: true });
            }

            const improvementsFile = path.join(this.options.memoryDir, 'improvements.json');
            if (fs.existsSync(improvementsFile)) {
                this.improvements = JSON.parse(fs.readFileSync(improvementsFile, 'utf-8'));
            }

            const perfFile = path.join(this.options.memoryDir, 'performance.json');
            if (fs.existsSync(perfFile)) {
                this.performanceHistory = JSON.parse(fs.readFileSync(perfFile, 'utf-8'));
            }

            const qualityFile = path.join(this.options.memoryDir, 'quality.json');
            if (fs.existsSync(qualityFile)) {
                this.visualQualityHistory = JSON.parse(fs.readFileSync(qualityFile, 'utf-8'));
            }

            const failuresFile = path.join(this.options.memoryDir, 'failures.json');
            if (fs.existsSync(failuresFile)) {
                this.failures = JSON.parse(fs.readFileSync(failuresFile, 'utf-8'));
            }
        } catch (err) {
            console.error('ECC Memory init error:', err.message);
        }
    }

    recordImprovement(entry) {
        const record = {
            id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            timestamp: new Date().toISOString(),
            ...entry
        };

        this.improvements.push(record);
        if (this.improvements.length > this.options.maxEntries) {
            this.improvements.shift();
        }

        this.persist('improvements.json', this.improvements);
        return record.id;
    }

    recordPerformance(fps, frameTime, memoryMB) {
        const record = {
            timestamp: new Date().toISOString(),
            fps,
            frameTime,
            memoryMB
        };

        this.performanceHistory.push(record);
        if (this.performanceHistory.length > this.options.maxEntries) {
            this.performanceHistory.shift();
        }

        this.persist('performance.json', this.performanceHistory);
    }

    recordVisualQuality(score, details) {
        const record = {
            timestamp: new Date().toISOString(),
            score, // 0-100
            details
        };

        this.visualQualityHistory.push(record);
        if (this.visualQualityHistory.length > this.options.maxEntries) {
            this.visualQualityHistory.shift();
        }

        this.persist('quality.json', this.visualQualityHistory);
    }

    recordFailure(file, error, context) {
        const record = {
            id: `fail_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
            timestamp: new Date().toISOString(),
            file,
            error: error.message,
            context
        };

        this.failures.push(record);
        if (this.failures.length > this.options.maxEntries) {
            this.failures.shift();
        }

        this.persist('failures.json', this.failures);
    }

    getRecentImprovements(limit = 10) {
        return this.improvements.slice(-limit);
    }

    getAverageFPS(windowMinutes = 10) {
        const cutoff = Date.now() - windowMinutes * 60 * 1000;
        const recent = this.performanceHistory.filter(p => new Date(p.timestamp) > cutoff);
        if (recent.length === 0) return 60;
        const sum = recent.reduce((acc, p) => acc + p.fps, 0);
        return sum / recent.length;
    }

    getImprovementSuccessRate() {
        if (this.improvements.length === 0) return 1.0;
        const successful = this.improvements.filter(i => i.success !== false).length;
        return successful / this.improvements.length;
    }

    getFailurePattern(file) {
        return this.failures.filter(f => f.file === file).slice(-5);
    }

    persist(filename, data) {
        try {
            fs.writeFileSync(
                path.join(this.options.memoryDir, filename),
                JSON.stringify(data, null, 2)
            );
        } catch (err) {
            console.error(`ECC Memory persist error (${filename}):`, err.message);
        }
    }
}
