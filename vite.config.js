import { defineConfig } from 'vite';

export default defineConfig({
    root: '.',
    base: process.env.GITHUB_PAGES ? '/drift-game/' : '/',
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
        }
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