import { defineConfig } from 'vite';

// La página publicada sale de "sitio/", que se arma sola en cada publicación.
export default defineConfig({
  base: './',
  build: { outDir: 'sitio', emptyOutDir: true, target: 'es2020' },
});
