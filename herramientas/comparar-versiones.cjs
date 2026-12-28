// comparar-versiones.cjs gráficos [distancias] : ms por cuadro (imagen / sombras) de la versión publicada (puerto 4199) y la nueva (4173), alternadas. Las dos tienen que ser de la S1a o posteriores
const { chromium } = require('playwright'); const [,, graf, dists = '14,30,48'] = process.argv;
(async () => { const n = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pp = [];
 for (const puerto of [4199, 4173]) { const p = await n.newPage({ viewport: { width: 308, height: 142 }, deviceScaleFactor: 3 }); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.addInitScript(() => { window.cola = []; window.manual = false; const r = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (window.manual ? (window.cola.push(f), 0) : r(f)); });
  await p.goto(`http://localhost:${puerto}/?semilla=2192&sexo=mujer&graficos=${graf}`); await p.waitForSelector('.lista', { timeout: 60000 }); await p.evaluate(() => { window.manual = true; }); pp.push(p); }
 for (const d of dists.split(',')) { const r = [[], []], s = [[], []]; let tri = [];
  for (let v = 0; v < 3; v++) for (const [i, p] of pp.entries()) { const m = await p.evaluate(async ([dist, v]) => { const { juego: a, gl, cam, sombras: forzarSombras } = window.prueba, x = gl.getContext(), b = new Uint8Array(4), leer = () => x.readPixels(0, 0, 1, 1, x.RGBA, x.UNSIGNED_BYTE, b);
   window.t ??= performance.now() + 1000; const paso = () => { window.t += 33; const l = window.cola; window.cola = []; for (const f of l) f(window.t); leer(); };
   if (!v) { while (Math.abs(a.hora - 13) > 0.03) a.tick += 5; cam.fijarZoom(dist); for (let i = 0; i < 5; i++) paso(); }
   paso(); let t0 = performance.now(); paso(); paso(); const im = (performance.now() - t0) / 2; const tr = gl.info.render.triangles; t0 = performance.now(); forzarSombras(); leer(); return [im, performance.now() - t0, tr, gl.info.render.triangles - tr]; }, [+d, v]); r[i].push(m[0]); s[i].push(m[1]); tri[i] = [m[2], m[3]]; }
  const med = (l) => l.sort((a, b) => a - b)[1]; console.log(graf, 'distancia', d, '| imagen', med(r[0]).toFixed(0), '→', med(r[1]).toFixed(0), 'ms | sombras', med(s[0]).toFixed(0), '→', med(s[1]).toFixed(0), 'ms | mil triángulos', tri.map((t) => t.map((x) => Math.round(x / 1000)).join('+')).join(' → ')); }
 await n.close(); })().catch((e) => { console.log('ERROR', e.message.slice(0, 200)); process.exit(1); });
