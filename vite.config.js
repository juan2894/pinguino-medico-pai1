import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base './' keeps all asset paths working cleanly on GitHub Pages subpaths
// (https://juan2894.github.io/pinguino-medico-pai1/) and local previews.
export default defineConfig({
  base: './',
  plugins: [react()],
});
