// Usa el juego con toques, como en un teléfono, y avisa si algo no responde.
// Uso: npm run build && npx vite preview --port 4173, y aparte: node herramientas/probar-toques.cjs [dirección] [carpeta para capturas]
// Con PARTE=1, 2 o 3 hace solo una parte. Se pueden correr al mismo tiempo.
const { chromium } = require('playwright');
(async () => {
  const carpeta = process.argv[3], parte = (n) => !process.env.PARTE || process.env.PARTE === String(n), navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const contexto = await navegador.newContext({ viewport: { width: 926, height: 428 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] }), p = await contexto.newPage(), errores = []; let mal = 0;
  p.setDefaultTimeout(15000); p.on('pageerror', (e) => errores.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  const ver = (que, bien, dato = '') => { if (!bien) mal++; console.log(bien ? 'bien ' : 'FALLA', que, bien ? '' : JSON.stringify(dato)); };
  const foto = async (n) => { if (carpeta) await p.screenshot({ path: `${carpeta}/${n}.png`, timeout: 60000 }); };
  const estado = () => p.evaluate(() => { const { juego: j, cam } = window.prueba, q = j.persona; return { e: q.este, s: q.sur, v: Math.hypot(q.ve, q.vs), rumbo: j.pide.rumbo, paso: j.pide.paso, apunta: j.apunta, mira: q.mira, sexo: q.sexo, semilla: j.semilla, tick: j.tick, dist: cam.distancia, corrida: [cam.centro.x - q.este, cam.centro.z - q.sur] }; });
  const cdp = await contexto.newCDPSession(p), dedos = (type, ...l) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: l.map(([id, x, y]) => ({ id, x, y })) });
  /** Espera a que se dibujen algunos cuadros: esta máquina puede tardar bastante en cada uno. */
  const cuadros = (n) => p.evaluate((k) => new Promise((bien) => { const uno = () => (k-- ? requestAnimationFrame(uno) : bien()); uno(); }), n);
  // Con pocos puntos en la pantalla cada cuadro sale más rápido; los controles son los mismos.
  const abrir = async (q) => { await p.goto((process.argv[2] ?? 'http://localhost:4173') + q); await p.waitForSelector('.lista', { timeout: 60000 }); await p.addStyleTag({ content: '#hud { --izq: 47px !important; --der: 47px !important; --aba: 15px !important; } #carga { display: none !important; }' }); await cuadros(3); };
  const caja = (id) => p.evaluate((i) => { const r = document.getElementById(i).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, i: r.left, a: r.top, d: r.right, b: r.bottom, ve: r.width > 0 }; }, id);
  const L = [200, 260];

  if (parte(1)) {
    await abrir('/?pixel=4&graficos=muy-bajo'); await foto('elegir');
    await dedos('touchStart', [0, ...L]); await dedos('touchMove', [0, L[0] + 60, L[1]]); await cuadros(5); await dedos('touchEnd'); ver('mientras se elige, no camina', (await estado()).tick === 0);
    await p.tap('[data-sexo="hombre"]'); await cuadros(4); let e = await estado(); ver('se elige el hombre y empieza a correr el tiempo', e.sexo === 'hombre' && e.tick > 0, e);
    ver('la vista se aleja sola al empezar', await p.waitForFunction(() => window.prueba.cam.distancia > 29.9).then(() => true, () => false));
    // Joystick de la izquierda.
    await dedos('touchStart', [0, ...L]); await cuadros(2); let j = await caja('andar'); ver('el joystick aparece donde se apoya el dedo', Math.abs(j.x - L[0]) < 1 && Math.abs(j.y - L[1]) < 1, j); ver('apoyar el dedo sin moverlo no hace caminar', (await estado()).rumbo === null);
    await dedos('touchMove', [0, L[0] + 20, L[1]]); await cuadros(3); ver('poco inclinado, va despacio', (await estado()).paso === 1);
    const a = await estado(); await dedos('touchMove', [0, L[0] + 230, L[1]]); await cuadros(12); j = await caja('andar'); ver('la base no se desliza aunque el dedo se vaya lejos', Math.abs(j.x - L[0]) < 1 && Math.abs(j.y - L[1]) < 1, j); const b = await estado(); await foto('caminar');
    const enPantalla = (x, y) => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2]; let m = enPantalla(b.e - a.e, b.s - a.s); ver('va hacia la derecha de la pantalla', m[0] > 0.8 && Math.abs(m[1]) < 0.5, m); ver('camina a paso normal', b.paso === 2, b);
    await dedos('touchEnd'); await cuadros(6); e = await estado(); ver('al soltar se frena', e.rumbo === null && e.v < 0.05, e); ver('y el joystick desaparece', await p.evaluate(() => document.getElementById('andar').hidden));
    // Correr.
    await p.tap('#correr'); await dedos('touchStart', [0, ...L]); await dedos('touchMove', [0, L[0], L[1] - 60]); await cuadros(10); e = await estado(); ver('con el botón de correr, corre', e.paso === 3 && e.v > 2.5, e); await foto('correr');
    // Los dos joysticks a la vez.
    const mira = await caja('mirar'); await dedos('touchStart', [0, L[0], L[1] - 60], [1, mira.x, mira.y]); await dedos('touchMove', [0, L[0], L[1] - 60], [1, mira.x + 60, mira.y]); await cuadros(10); e = await estado(); m = enPantalla(...e.corrida); ver('el joystick derecho asoma la vista sin dejar de correr', m[0] > 3 && e.paso === 3 && e.rumbo !== null, m); m = enPantalla(Math.sin(e.mira), Math.cos(e.mira)); ver('y el personaje mira hacia ese lado mientras va para otro', m[0] > 0.98 && e.apunta !== null, m); await foto('asomar');
    await dedos('touchEnd'); await cuadros(16); e = await estado(); m = enPantalla(...e.corrida); ver('al soltarlos la vista vuelve y se frena', Math.hypot(...m) < 1.5 && e.rumbo === null && e.apunta === null, m); await p.tap('#correr'); await cuadros(2); ver('otro toque deja de correr', !(await p.evaluate(() => document.getElementById('correr').classList.contains('si'))));
    // Dos dedos.
    const d0 = (await estado()).dist; await dedos('touchStart', [0, 300, 200], [1, 500, 200]); for (let i = 1; i <= 5; i++) await dedos('touchMove', [0, 300 - i * 20, 200], [1, 500 + i * 20, 200]); await cuadros(8); await dedos('touchEnd'); e = await estado(); ver('dos dedos que se separan acercan, y no camina', e.dist < d0 * 0.7 && e.rumbo === null, e);
    await dedos('touchStart', [0, 500, 120], [1, 700, 120]); for (let i = 1; i <= 5; i++) await dedos('touchMove', [0, 500 + i * 18, 120], [1, 700 - i * 18, 120]); await cuadros(8); await dedos('touchEnd'); ver('dos dedos que se juntan alejan', (await estado()).dist > e.dist * 1.5);
    // Guardar y volver.
    e = await estado(); await p.evaluate(() => dispatchEvent(new Event('pagehide'))); await p.reload(); await p.waitForSelector('.lista', { timeout: 60000 }); const v = await estado(); ver('al volver a abrir sigue en el mismo lugar, con la misma persona', v.semilla === e.semilla && v.sexo === 'hombre' && Math.hypot(v.e - e.e, v.s - e.s) < 0.5 && v.tick >= e.tick, { e, v }); ver('y no pregunta de nuevo', await p.evaluate(() => document.getElementById('elegir').hidden));
  }
  if (parte(2)) {
    await abrir('/?pixel=4&sexo=mujer'); await p.tap('#arco'); await cuadros(6); ver('tocar la estación dice la fecha', (await p.textContent('#fecha')).startsWith('Primavera')); await p.tap('#abrir'); await cuadros(6); ver('se abren las opciones', !(await p.evaluate(() => document.getElementById('opciones').hidden))); await foto('opciones');
    await p.tap('#comienzo'); await cuadros(6); ver('la flecha al comienzo', (await p.textContent('#vuelta')).length > 3);
    await p.tap('#estacion'); await cuadros(5); ver('se ve otra estación', await p.evaluate(() => window.prueba.amb.forzada === 0)); for (let i = 0; i < 4; i++) await p.tap('#estacion'); ver('y vuelve a la de ahora', await p.evaluate(() => window.prueba.amb.forzada === null));
    await p.tap('#registro'); await cuadros(2); const t = await p.evaluate(() => navigator.clipboard.readText()); ver('se copia el registro', t.startsWith('REGISTRO SURVIVAL') && t.includes('zonas:') && t.includes('partida: semilla'), t.slice(0, 200));
    for (const g of ['muy-bajo', 'bajo', 'medio', 'alto', 'ultra', 'bajo']) { await p.tap(`[data-g="${g}"]`); await p.waitForTimeout(200); await cuadros(2); ver(`gráficos ${g}`, await p.evaluate((k) => JSON.parse(localStorage.getItem('survival-graficos')).opcion === k, g)); }
    await p.tap('#girar'); await p.waitForTimeout(1500); await cuadros(6); await dedos('touchStart', [0, ...L]); ver('tocar el mundo cierra las opciones', await p.evaluate(() => !!document.getElementById('opciones').hidden));
    const a = await estado(); await dedos('touchMove', [0, L[0] + 60, L[1]]); await cuadros(12); await dedos('touchEnd'); const b = await estado(), g = await p.evaluate(() => window.prueba.cam.giro), x = b.e - a.e, y = b.s - a.s; ver('con la cámara girada, derecha sigue siendo derecha', x * Math.cos(g) - y * Math.sin(g) > 0.6 && Math.abs(x * Math.sin(g) + y * Math.cos(g)) < 0.5, [x, y, g]);
    const s0 = (await estado()).semilla; await p.tap('#abrir'); await p.tap('#de-nuevo'); await cuadros(2); ver('empezar de nuevo pide confirmar', (await p.textContent('#de-nuevo')).startsWith('¿Seguro?')); await Promise.all([p.waitForNavigation(), p.tap('#de-nuevo')]); await p.waitForSelector('.lista', { timeout: 60000 }); ver('y arma otro mundo', (await estado()).semilla !== s0);
  }
  if (parte(3)) {
    await abrir('/?pixel=4&semilla=7&sexo=mujer&graficos=muy-bajo');
    for (const [w, h] of [[926, 428], [844, 390], [667, 375], [568, 320]]) {
      await p.setViewportSize({ width: w, height: h }); await cuadros(3); const l = []; for (const id of ['mirar', 'correr', 'arco', 'abrir']) l.push([id, await caja(id)]);
      ver(`${w}x${h}: todo entra en la pantalla`, l.every(([, c]) => c.ve && c.i >= 0 && c.a >= 0 && c.d <= w && c.b <= h), l); ver(`${w}x${h}: nada se encima`, l.every(([, a], i) => l.slice(i + 1).every(([, b]) => a.d <= b.i || b.d <= a.i || a.b <= b.a || b.b <= a.a)), l);
      ver(`${w}x${h}: queda libre la mitad izquierda`, l.slice(0, 2).every(([, c]) => c.i > w / 2), l);
    }
    await p.setViewportSize({ width: 926, height: 428 }); const a = await estado(); await p.tap('#abrir'); await p.tap('#medir'); await p.waitForSelector('#resultado:not([hidden])', { timeout: 90000 }); await cuadros(4); await foto('medicion'); const t = await p.textContent('#resultado'), b = await estado(); ver('Medir termina y cuenta las zonas nuevas', /nuevas/.test(t) && !/^.*\b0 nuevas/.test(t), t); ver('y la vista vuelve al personaje', Math.hypot(...b.corrida) < 1 && a.e === b.e, b); await p.tap('#resultado');
    // En la misma sesión, el registro sirve para repetir lo que pasó.
    if (carpeta) { await dedos('touchStart', [0, ...L]); for (let i = 0; i < 12; i++) { await dedos('touchMove', [0, L[0] + 60 * Math.cos(i), L[1] + 60 * Math.sin(i)]); await cuadros(4); } await dedos('touchEnd'); await cuadros(5); require('node:fs').writeFileSync(`${carpeta}/registro.txt`, await p.evaluate(() => window.prueba.registro.texto())); }
  }
  ver('sin errores', !errores.length, errores.slice(0, 5)); console.log(mal ? `${mal} fallas` : 'todo bien'); await navegador.close(); process.exit(mal ? 1 : 0);
})().catch((e) => { console.log('ERROR', e.message.slice(0, 500)); process.exit(1); });
