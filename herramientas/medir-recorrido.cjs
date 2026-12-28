// Va en línea recta, como el botón "Medir", y cuenta cuánto se manda a dibujar a cada distancia, sin dibujarlo: así da siempre lo mismo.
// La velocidad real solo se sabe en el iPhone; esto sirve para comparar antes y después de un cambio.
// Uso: npm run build && npx vite preview --port 4173, y aparte: node herramientas/medir-recorrido.cjs [dirección] [gráficos: muy-bajo, bajo, medio, alto, ultra]
const { chromium } = require('playwright');
(async () => {
  const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await navegador.newPage({ viewport: { width: 926, height: 428 } }); p.on('pageerror', (e) => console.log('ERROR', e.message));
  // Los cuadros se piden a mano, para que no dependan de la velocidad de esta máquina.
  await p.addInitScript(() => { const real = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.aMano ? (window.cuadro = f, 0) : real(f)); });
  await p.goto((process.argv[2] ?? 'http://localhost:4173') + '/?semilla=7&sexo=mujer&graficos=' + (process.argv[3] ?? 'bajo')); await p.waitForSelector('.lista', { timeout: 50000 });
  await p.evaluate(() => { window.aMano = true; }); await p.waitForFunction(() => window.cuadro, null, { timeout: 20000 });
  console.log(await p.evaluate(() => {
    const { gl, cam, plantas } = window.prueba, CUADROS = 360, salida = [], x0 = cam.centro.x, z0 = cam.centro.z; cam.activa = false; let cuenta, t = performance.now() + 1e7;
    gl.render = (escena) => {
      if (!escena.children.includes(plantas.visibles)) return; // la pasada que convierte a píxeles
      const que = plantas.sombras.visible ? 'sombras' : plantas.reflejos.visible ? 'reflejo' : 'pantalla', c = (cuenta[que] ??= [0, 0, 0]);
      escena.traverseVisible((o) => {
        if (!o.isMesh || (que === 'sombras' && !o.castShadow)) return;
        const g = o.geometry, copias = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1; if (!copias) return;
        c[0] += ((g.index ?? g.attributes.position).count / 3) * copias; c[1] += g.attributes.position.count * copias; c[2]++;
      });
    };
    for (const [k, distancia] of [14, 30, 48].entries()) {
      const cuadros = [];
      for (let i = 0; i < CUADROS; i++) {
        cam.distancia = distancia; const m = (k * CUADROS + i) * 8 / 60; cam.centro.x = x0 + m * 0.7; cam.centro.z = z0 + m * 0.7;
        cuenta = {}; window.cuadro((t += 1000 / 60)); cuadros.push(cuenta);
      }
      const total = cuadros.map((c) => Object.values(c).reduce((s, x) => s.map((v, i) => v + x[i]), [0, 0, 0])), prom = (l, i) => l.reduce((s, x) => s + x[i], 0) / l.length, mil = (n) => Math.round(n / 1000);
      const peores = [...total].sort((a, b) => b[0] - a[0]).slice(0, CUADROS * 0.05), veces = (que) => cuadros.filter((c) => c[que]).length;
      salida.push(`distancia ${distancia}: ${mil(prom(total, 0))} mil triángulos, ${mil(prom(total, 1))} mil vértices y ${Math.round(prom(total, 2))} llamadas por cuadro · 5% más pesado ${mil(prom(peores, 0))} mil triángulos · reflejo ${veces('reflejo')} veces y sombras ${veces('sombras')} en ${CUADROS} cuadros`);
    }
    return salida.join('\n');
  }));
  await navegador.close();
})();
