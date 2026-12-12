import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relatieve base: dist/ werkt onder elk subpad (bv. jouw-site.nl/incrafka/ of GitHub Pages) zonder rebuild.
// Overschrijfbaar met VITE_BASE=/incrafka/ als een absoluut pad gewenst is.
export default defineConfig({
  base: process.env.VITE_BASE ?? './',
  plugins: [react()],
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: { environment: 'node' },
});
