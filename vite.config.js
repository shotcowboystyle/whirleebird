import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: { index: 'index.html', classic: 'classic.html', simulator: 'simulator.html' },
    },
  },
});
