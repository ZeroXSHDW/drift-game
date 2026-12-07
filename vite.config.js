import { defineConfig } from 'vite';

export default defineConfig({
    root: '.',
    base: '/',
    publicDir: 'public',
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: true,
        minify: 'terser',
        terserOptions: {
            compress: {
                drop_console: true,
                drop_debugger: true,
                pure_funcs: ['console.log', 'console.debug'],
                passes: 2
            },
            mangle: {
                safari10: true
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
                assetFileNames: 'assets/[name]-[hash].[ext]'
            }
        },
        chunkSizeWarningLimit: 800,
        cssCodeSplit: true,
        modulePreload: {
            polyfill: true
        }
    },
    server: {
        port: 3000,
        host: true,
        open: true,
        cors: true,
        headers: {
            'Cache-Control': 'public, max-age=31536000, immutable'
        }
    },
    optimizeDeps: {
        include: ['three'],
        exclude: ['node-fetch']
    },
    define: {
        'process.env.NODE_ENV': '"production"'
    },
    experimental: {
        renderBuiltUrl(filename) {
            return `/${filename}`;
        }
    }
});