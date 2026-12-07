import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ root: 'src/renderer', base: './', plugins: [react()], build: { outDir: '../../out/renderer', emptyOutDir: true, rollupOptions: { output: { manualChunks: { lunar: ['lunar-javascript'], react: ['react', 'react-dom'], forms: ['react-hook-form', 'zod'] } } } } });
