import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// In dev, proxy the API to the Express server so session cookies stay
// same-origin (http://localhost:5173 -> /api -> http://localhost:3000).
export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: 'dist',
    // The app already relies on modern CSS (color-mix/oklab), so target a
    // modern baseline and emit fewer legacy helpers.
    target: 'es2020',
    rollupOptions: {
      output: {
        // Keep the rarely-changing framework in its own long-lived chunk so it
        // stays cached across app-only deploys.
        manualChunks: {
          vue: ['vue', 'vue-router'],
        },
      },
    },
  },
});
