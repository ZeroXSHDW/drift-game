import { defineConfig } from 'vite';

const basePath = process.env.VITE_BASE_PATH || '/';

export default defineConfig({
    root: '.',
    base: basePath,
    publicDir: 'public',
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: false,
        minify: 'terser',
        terserOptions: {
            compress: {
                drop_console: true,
                drop_debugger: true,
                pure_funcs: ['console.log', 'console.debug', 'console.info', 'console.warn'],
                passes: 2
            },
            mangle: {
                properties: {
                    regex: /^_/,
                    reserved: ['src', 'target', 'world', 'scene', 'camera', 'renderer', 'car', 'vehicle', 'physics', 'tire', 'engine', 'wheel', 'suspension']
                }
            },
            format: {
                comments: false
            }
        },
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules')) {
                        if (id.includes('three')) return 'three';
                        if (id.includes('node-fetch')) return 'fetch';
                        return 'vendor';
                    }
                    // Split heavy game systems into separate chunks - avoid circular deps
                    if (id.includes('/ai/')) return 'ai';
                    if (id.includes('/physics/')) return 'physics';
                    if (id.includes('/cars/')) return 'cars';
                    if (id.includes('/tracks/')) return 'tracks';
                    if (id.includes('/racing/')) return 'racing';
                    if (id.includes('/telemetry/')) return 'telemetry';
                    if (id.includes('/input/')) return 'input';
                    if (id.includes('/core/') && !id.includes('/core/Game.js')) return 'core';
                    if (id.includes('/career/')) return 'career';
                    if (id.includes('/ui/')) return 'ui';
                },
                chunkFileNames: 'assets/[name]-[hash].js',
                entryFileNames: 'assets/[name]-[hash].js',
                assetFileNames: 'assets/[name]-[hash].[ext]',
                inlineDynamicImports: false
            }
        },
        chunkSizeWarningLimit: 1000,
        cssCodeSplit: true,
        modulePreload: {
            polyfill: true
        },
        assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.hdr', '**/*.exr']
    },
    server: {
        port: 3000,
        host: '0.0.0.0',
        cors: true,
        headers: {
            'Cache-Control': 'no-store'
        }
    },
    optimizeDeps: {
        include: ['three'],
        exclude: ['node-fetch']
    },
    experimental: {
        renderBuiltUrl(filename) {
            return `${basePath.replace(/\/$/, '')}/${filename}`;
        }
    }
});
