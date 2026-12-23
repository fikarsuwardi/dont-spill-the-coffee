import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the static build works on any domain or sub-path (Cloudflare Pages, previews).
  base: './',
  server: {
    host: true, // expose on the LAN for phone testing
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    // Not 'assets': a one-year cache that may hold the wrong file is still tied to /assets/ (README).
    assetsDir: 'app',
    sourcemap: false,
    // Phaser 4 alone is about 1.7 MB minified (about 380 KB gzipped). It gets its own chunk so
    // game updates do not invalidate the cached engine.
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ['phaser'],
        },
      },
    },
  },
});
