import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Proxy /api to the Express server so dev session cookies stay same-origin.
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
    // App relies on modern CSS (color-mix/oklab), so target a modern baseline.
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks: {
          vue: ['vue', 'vue-router'],
        },
      },
    },
  },
});
