import { defineConfig } from 'vite';

// Root hosting remains the default; GitHub Pages builds use /zakulisie/.
export default defineConfig({ base: process.env.BASE_PATH || '/', esbuild: { jsx: 'automatic' } });
