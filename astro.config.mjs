import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Pages live at /classic.html and /simulator.html: existing links point there.
  build: { format: 'file' },
  // Keep the space between inline elements on separate lines (Astro 7's JSX-style default drops it).
  compressHTML: true,
  output: 'static',
  trailingSlash: 'never',
  vite: { plugins: [tailwindcss()] },
});
