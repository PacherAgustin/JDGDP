import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

/** Fecha y código corto de la versión, para saber cuál se está probando. */
const version = () => { try { return execSync('git log -1 --format=%cs-%h').toString().trim(); } catch { return 'local'; } };

// La página publicada sale de "sitio/", que se arma sola en cada publicación.
export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(version()) },
  build: { outDir: 'sitio', emptyOutDir: true, target: 'es2020' },
});
