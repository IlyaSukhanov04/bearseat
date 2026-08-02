import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the static build also works from a GitHub Pages subpath.
  base: './',
  plugins: [react()],
});
