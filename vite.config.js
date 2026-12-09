import { defineConfig } from 'vite';

// assets/ (models, audio) is served at the site root: assets/audio/x.ogg -> /audio/x.ogg
export default defineConfig({
  base: './',
  publicDir: 'assets',
  test: { include: ['tests/**/*.test.js'], environment: 'node' },
});
