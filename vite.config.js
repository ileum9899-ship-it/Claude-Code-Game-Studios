import { defineConfig } from 'vite';
import { pruneFonts } from './tools/build/prune-fonts.js';

// assets/ (models, audio) is served at the site root: assets/audio/x.ogg -> /audio/x.ogg
export default defineConfig({
  base: './',
  publicDir: 'assets',
  // Fonts stay as files (never base64 in the CSS) so pruning can drop the unused ones.
  build: { assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined) },
  plugins: [pruneFonts({ sources: ['index.html', 'src'] })],
  test: { include: ['tests/**/*.test.js'], environment: 'node' },
});
