// Sharing System - Export/Import replays, setups, telemetry with shareable codes
// Features: Base64 codes, URL sharing, QR codes, compression, versioning

export class SharingSystem {
    constructor(options = {}) {
        this.options = {
            // Compression
            compressReplays: true,
            compressSetups: true,
            compressionLevel: 6,
            
            // Versioning
            replayVersion: 2,
            setupVersion: 1,
            telemetryVersion: 1,
            
            // Limits
            maxReplayFrames: 36000,      // 10 min at 60fps
            maxSetupSize: 50000,         // bytes
            maxTelemetryPoints: 10000,
            
            // Sharing
            enableQRCode: true,
            enableURLSharing: true,
            shareCodePrefix: 'DRFT',
            
            ...options,
        };

        // Storage keys
        this.storageKeys = {
            replays: 'driftGame_sharedReplays',
            setups: 'driftGame_sharedSetups',
            telemetry: 'driftGame_sharedTelemetry',
        };
    }

    // ==========================================
    // REPLAY SHARING
    // ==========================================

    // Export replay to shareable code
    exportReplay(replayData, metadata = {}) {
        if (!replayData || !replayData.frames || replayData.frames.length === 0) {
            throw new Error('No replay data to export');
        }

        const exportData = {
            v: this.options.replayVersion,
            type: 'replay',
            timestamp: Date.now(),
            metadata: {
                trackId: metadata.trackId || 'unknown',
                carId: metadata.carId || 'unknown',
                driverName: metadata.driverName || 'Anonymous',
                score: metadata.score || 0,
                driftScore: metadata.driftScore || 0,
                lapTime: metadata.lapTime || 0,
                date: new Date().toISOString(),
                ...metadata,
            },
            frames: this.compressReplayFrames(replayData.frames),
        };

        const code = this.encodeShareCode(exportData);
        return {
            code,
            url: this.generateShareURL(code),
            qrCode: this.options.enableQRCode ? this.generateQRCodeData(code) : null,
            size: code.length,
            frameCount: replayData.frames.length,
        };
    }

    // Import replay from share code
    importReplay(code) {
        try {
            const data = this.decodeShareCode(code);
            
            if (data.type !== 'replay') {
                throw new Error('Invalid share code: not a replay');
            }
            
            if (data.v !== this.options.replayVersion) {
                console.warn(`Replay version mismatch: ${data.v} vs ${this.options.replayVersion}`);
            }
            
            // Decompress frames
            const frames = this.decompressReplayFrames(data.frames);
            
            return {
                frames,
                metadata: data.metadata,
                timestamp: data.timestamp,
                valid: true,
            };
        } catch (e) {
            console.error('Failed to import replay:', e);
            return { valid: false, error: e.message };
        }
    }

    compressReplayFrames(frames) {
        if (!this.options.compressReplays) return frames;
        
        // Delta compression: store first frame fully, then deltas
        if (frames.length === 0) return [];
        
        const compressed = {
            base: frames[0],
            deltas: [],
        };
        
        for (let i = 1; i < frames.length; i++) {
            const prev = frames[i - 1];
            const curr = frames[i];
            const delta = {};
            
            // Only store changed values
            for (const key of Object.keys(curr)) {
                if (key === 't') {
                    delta.t = curr.t;
                } else if (Array.isArray(curr[key])) {
                    const arr = curr[key];
                    const prevArr = prev[key] || [];
                    const changed = arr.some((v, idx) => Math.abs(v - (prevArr[idx] || 0)) > 0.001);
                    if (changed) delta[key] = arr;
                } else if (typeof curr[key] === 'object' && curr[key] !== null) {
                    const changed = JSON.stringify(curr[key]) !== JSON.stringify(prev[key]);
                    if (changed) delta[key] = curr[key];
                } else if (curr[key] !== prev[key]) {
                    delta[key] = curr[key];
                }
            }
            
            compressed.deltas.push(delta);
        }
        
        return compressed;
    }

    decompressReplayFrames(compressed) {
        if (!compressed || !compressed.base) return [];
        if (!compressed.deltas) return compressed; // Already uncompressed
        
        const frames = [compressed.base];
        let prev = compressed.base;
        
        for (const delta of compressed.deltas) {
            const frame = { ...prev };
            for (const [key, value] of Object.entries(delta)) {
                frame[key] = value;
            }
            frames.push(frame);
            prev = frame;
        }
        
        return frames;
    }

    // ==========================================
    // SETUP SHARING
    // ==========================================

    exportSetup(setupData, metadata = {}) {
        const exportData = {
            v: this.options.setupVersion,
            type: 'setup',
            timestamp: Date.now(),
            metadata: {
                carId: metadata.carId || 'unknown',
                trackId: metadata.trackId || 'any',
                driverName: metadata.driverName || 'Anonymous',
                notes: metadata.notes || '',
                ...metadata,
            },
            setup: setupData,
        };

        const code = this.encodeShareCode(exportData);
        return {
            code,
            url: this.generateShareURL(code),
            qrCode: this.options.enableQRCode ? this.generateQRCodeData(code) : null,
            size: code.length,
        };
    }

    importSetup(code) {
        try {
            const data = this.decodeShareCode(code);
            
            if (data.type !== 'setup') {
                throw new Error('Invalid share code: not a setup');
            }
            
            return {
                setup: data.setup,
                metadata: data.metadata,
                timestamp: data.timestamp,
                valid: true,
            };
        } catch (e) {
            return { valid: false, error: e.message };
        }
    }

    // ==========================================
    // TELEMETRY EXPORT
    // ==========================================

    exportTelemetry(telemetryData, format = 'json') {
        const exportData = {
            v: this.options.telemetryVersion,
            type: 'telemetry',
            timestamp: Date.now(),
            metadata: telemetryData.metadata || {},
            data: this.compressTelemetry(telemetryData.frames || telemetryData),
        };

        if (format === 'csv') {
            return this.telemetryToCSV(exportData);
        }
        
        const code = this.encodeShareCode(exportData);
        return {
            code,
            url: this.generateShareURL(code),
            size: code.length,
            format: 'json',
        };
    }

    telemetryToCSV(telemetryData) {
        if (!telemetryData.data || telemetryData.data.length === 0) return '';
        
        // Flatten first frame to get headers
        const firstFrame = telemetryData.data[0];
        const headers = this.flattenObject(firstFrame);
        const headerKeys = Object.keys(headers);
        
        let csv = headerKeys.join(',') + '\n';
        
        for (const frame of telemetryData.data) {
            const flat = this.flattenObject(frame);
            const row = headerKeys.map(k => flat[k] ?? '').join(',');
            csv += row + '\n';
        }
        
        return csv;
    }

    flattenObject(obj, prefix = '') {
        const result = {};
        for (const [key, value] of Object.entries(obj)) {
            const newKey = prefix ? `${prefix}.${key}` : key;
            if (value && typeof value === 'object' && !Array.isArray(value)) {
                Object.assign(result, this.flattenObject(value, newKey));
            } else if (Array.isArray(value)) {
                value.forEach((v, i) => {
                    result[`${newKey}[${i}]`] = v;
                });
            } else {
                result[newKey] = value;
            }
        }
        return result;
    }

    compressTelemetry(frames) {
        // Simple downsampling for large datasets
        if (frames.length <= this.options.maxTelemetryPoints) return frames;
        
        const step = Math.ceil(frames.length / this.options.maxTelemetryPoints);
        const compressed = [];
        
        for (let i = 0; i < frames.length; i += step) {
            compressed.push(frames[i]);
        }
        
        return compressed;
    }

    // ==========================================
    // ENCODING/DECODING
    // ==========================================

    encodeShareCode(data) {
        const json = JSON.stringify(data);
        
        // Compress with LZ-string style (simple implementation)
        const compressed = this.compress(json);
        
        // Base64 encode
        const base64 = btoa(compressed);
        
        // Add prefix and checksum
        const checksum = this.simpleChecksum(base64);
        const code = `${this.options.shareCodePrefix}_${checksum}_${base64}`;
        
        return code;
    }

    decodeShareCode(code) {
        // Remove prefix
        const parts = code.split('_');
        if (parts.length < 3 || parts[0] !== this.options.shareCodePrefix) {
            throw new Error('Invalid share code format');
        }
        
        const checksum = parts[1];
        const base64 = parts.slice(2).join('_');
        
        // Verify checksum
        if (this.simpleChecksum(base64) !== checksum) {
            throw new Error('Invalid share code: checksum mismatch');
        }
        
        // Decode
        const compressed = atob(base64);
        const json = this.decompress(compressed);
        
        return JSON.parse(json);
    }

    simpleChecksum(str) {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return Math.abs(hash).toString(36).substring(0, 6);
    }

    // Simple LZ-style compression
    compress(str) {
        // Simple dictionary-based compression
        const dict = {};
        let dictSize = 256;
        let w = '';
        const result = [];
        
        for (let i = 0; i < str.length; i++) {
            const c = str[i];
            const wc = w + c;
            
            if (dict.hasOwnProperty(wc)) {
                w = wc;
            } else {
                result.push(dict[w] || w.charCodeAt(0));
                dict[wc] = dictSize++;
                w = c;
            }
        }
        
        if (w) result.push(dict[w] || w.charCodeAt(0));
        
        // Convert to string
        return String.fromCharCode.apply(null, result);
    }

    decompress(compressed) {
        const dict = {};
        let dictSize = 256;
        let w = String.fromCharCode(compressed.charCodeAt(0));
        let result = w;
        
        for (let i = 1; i < compressed.length; i++) {
            const k = compressed.charCodeAt(i);
            let entry;
            
            if (dict.hasOwnProperty(k)) {
                entry = dict[k];
            } else if (k === dictSize) {
                entry = w + w[0];
            } else {
                throw new Error('Decompression error');
            }
            
            result += entry;
            dict[dictSize++] = w + entry[0];
            w = entry;
        }
        
        return result;
    }

    // ==========================================
    // URL & QR CODE GENERATION
    // ==========================================

    generateShareURL(code) {
        if (!this.options.enableURLSharing) return null;
        
        // In production, this would be your domain
        const baseURL = window.location.origin + window.location.pathname;
        return `${baseURL}?share=${encodeURIComponent(code)}`;
    }

    generateQRCodeData(code) {
        // Returns data URL for QR code image
        // In production, use a QR code library
        const url = this.generateShareURL(code);
        return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;
    }

    // ==========================================
    // STORAGE MANAGEMENT
    // ==========================================

    saveToLocalStorage(type, data) {
        const key = this.storageKeys[type];
        if (!key) return false;
        
        try {
            const existing = JSON.parse(localStorage.getItem(key) || '[]');
            existing.unshift({ ...data, savedAt: Date.now() });
            
            // Keep only last 50
            if (existing.length > 50) existing.length = 50;
            
            localStorage.setItem(key, JSON.stringify(existing));
            return true;
        } catch (e) {
            console.error('Failed to save to localStorage:', e);
            return false;
        }
    }

    loadFromLocalStorage(type) {
        const key = this.storageKeys[type];
        if (!key) return [];
        
        try {
            return JSON.parse(localStorage.getItem(key) || '[]');
        } catch (e) {
            return [];
        }
    }

    clearLocalStorage(type) {
        const key = this.storageKeys[type];
        if (key) localStorage.removeItem(key);
    }

    // ==========================================
    // HANDLE URL PARAMETERS
    // ==========================================

    static handleShareURL() {
        const params = new URLSearchParams(window.location.search);
        const shareCode = params.get('share');
        
        if (shareCode) {
            // Clean URL
            window.history.replaceState({}, document.title, window.location.pathname);
            return decodeURIComponent(shareCode);
        }
        
        return null;
    }
}