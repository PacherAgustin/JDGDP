/**
 * Camina sola varios kilómetros en el juego armado, con el tiempo acelerado, y anota memoria, zonas que llegaron tarde y cuánto trabajó el procesador.
 * Uso: node herramientas/caminata.cjs http://localhost:4200/ "semilla=7&graficos=bajo" [segundos=50] [rumbo 0-127=32]
 * Acá no hay tarjeta gráfica: sirve para comparar versiones y para ver si la memoria crece, no para saber cuánto rinde un iPhone.
 */
const { chromium } = require('playwright');
(async () => {
  const [, , base, q = 'semilla=7&graficos=bajo', seg = '50', rumbo = '32'] = process.argv, fallas = [];
  const n = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', '--enable-precise-memory-info'] }), p = await n.newPage({ viewport: { width: 390, height: 180 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => fallas.push(e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels/.test(m.text())) fallas.push(m.text().slice(0, 300)); });
  // Cada cuadro vale 100 ms de juego, lo máximo que acepta: unos 47 centímetros corriendo, el triple que en el teléfono.
  await p.addInitScript(() => { let t = 0; const canal = new MessageChannel(), cola = []; canal.port1.onmessage = () => cola.shift()((t += 100)); window.requestAnimationFrame = (f) => { cola.push(f); canal.port2.postMessage(0); }; }); // sin esperar a la pantalla
  await p.goto(`${base}?sexo=hombre&${q}`); await p.waitForSelector('.lista', { timeout: 120000 });
  await p.evaluate((rumbo) => {
    const j = prueba.juego, m = (window.marcha = { cpu: [], peor: 0 }); prueba.controles.mandar = () => {}; let desvio = 0, lado = 1, antes = [j.persona.este, j.persona.sur], trabado = 0, tick = 0, az = 1;
    const azar = () => (az = (az * 16807) % 2147483647) / 2147483647, dibujar = prueba.pix.dibujar.bind(prueba.pix); let t0 = 0;
    const act = prueba.controles.actualizar.bind(prueba.controles);
    prueba.controles.actualizar = (ms) => {
      t0 = performance.now(); act(ms); if (j.tick - tick < 30 && tick) return; tick = j.tick; const p = j.persona, fue = Math.hypot(p.este - antes[0], p.sur - antes[1]); antes = [p.este, p.sur];
      if (fue < 1.2) { if (++trabado % 12 === 0) lado = -lado; desvio = lado * (20 + azar() * 32); } else { if (fue > 2) trabado = 0; if (azar() < 0.25) desvio *= 0.6; if (Math.abs(desvio) < 6) desvio = 0; }
      const r = ((Math.round(rumbo + desvio) % 128) + 128) % 128; if (j.pide.rumbo !== r) j.ordenar({ tipo: 'mover', rumbo: r, paso: 3, fuerza: 8 });
    };
    // Sin tarjeta gráfica, dibujar es lo que más tarda: se dibuja uno de cada 100 cuadros. Se mide lo que tarda prepararlos todos.
    let c = 0; const render = prueba.gl.render.bind(prueba.gl); prueba.gl.render = (...a) => { if (c % 100 === 0) render(...a); };
    prueba.pix.dibujar = (...a) => { m.cpu.push(performance.now() - t0); dibujar(...a); c++; };
  }, Number(rumbo));
  const leer = () => p.evaluate(() => { const j = prueba.juego, g = prueba.gl.info, c = marcha.cpu.splice(0).sort((a, b) => a - b), en = (k) => (c.length ? c[Math.floor((c.length - 1) * k)].toFixed(1) : '-'); globalThis.gc?.(); return { metros: Math.round(j.persona.andado), a: [Math.round(j.persona.este), Math.round(j.persona.sur)], 'formas en la placa': g.memory.geometries, texturas: g.memory.textures, programas: g.programs.length, 'zonas dibujadas': prueba.zonas.cuantas, 'zonas en el mundo': j.mundo.enMemoria, MB: Math.round(performance.memory.usedJSHeapSize / 1e6), 'cuadros': c.length, 'ms medio': en(0.5), 'ms 99%': en(0.99), 'ms peor': en(1) }; });
  const filas = [await leer()]; for (let i = 0; i < 5; i++) { await p.waitForTimeout((Number(seg) * 1000) / 5); filas.push(await leer()); }
  console.log(q); console.table(filas); console.log('zonas:', await p.evaluate(() => prueba.registro.zonasTexto())); console.log(fallas.length ? `FALLAS:\n${[...new Set(fallas)].join('\n')}` : 'sin errores'); await n.close();
})();
