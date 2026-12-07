import { defineConfig } from 'vite';

export default defineConfig({
    root: '.',
    base: '/drift/',
    publicDir: 'public',
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        sourcemap: true,
        minify: 'terser',
        terserOptions: {
            compress: {
                drop_console: true,
                drop_debugger: true
            }
        },
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules')) {
                        if (id.includes('three')) return 'three';
                        return 'vendor';
                    }
                }
            }
        },
    },
    server: {
        port: 3000,
        host: true,
        open: true,
        cors: true
    },
    optimizeDeps: {
        include: ['three']
    },
    define: {
        'process.env.NODE_ENV': '"production"'
    }
});