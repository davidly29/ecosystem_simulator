var _a;
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
var sharedSrc = fileURLToPath(new URL('../shared/src/index.ts', import.meta.url));
// Code-based TanStack Router (app/router.tsx) — no file-route plugin needed.
// https://vite.dev/config/
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            // Dev/build resolve the shared workspace package to source for fast HMR
            // and to avoid a separate build step during development.
            '@ecotank/shared': sharedSrc,
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
    build: {
        target: 'es2020',
        sourcemap: true,
    },
    server: {
        proxy: {
            // Dev: forward API calls to the Fastify backend (§2.1).
            '/api': {
                target: (_a = process.env.VITE_API_TARGET) !== null && _a !== void 0 ? _a : 'http://localhost:8787',
                changeOrigin: true,
            },
        },
    },
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: ['./src/test/setup.ts'],
        include: ['src/**/*.{test,spec}.{ts,tsx}'],
        css: false,
    },
});
