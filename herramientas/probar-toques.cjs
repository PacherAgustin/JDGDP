// Usa el juego con toques, como en un teléfono, y avisa si algo no responde.
// Uso: npm run build && npx vite preview --port 4173, y aparte: node herramientas/probar-toques.cjs [dirección]
const { chromium } = require('playwright');
(async () => {
  const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const contexto = await navegador.newContext({ viewport: { width: 800, height: 370 }, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await contexto.newPage(), errores = []; let mal = 0;
  p.setDefaultTimeout(15000); p.on('pageerror', (e) => errores.push(e.message));
  const ver = (que, bien) => { if (!bien) mal++; console.log(bien ? 'bien ' : 'FALLA', que); };
  const estado = () => p.evaluate(() => { const { controles: c, aldea: a, cam } = window.prueba; return { elegido: c.elegido, velocidad: c.velocidad, trabajos: a.gente.map((g) => g.trabajo), camara: cam.centro.x }; });
  const trabaja = (id, trabajo) => p.waitForFunction(([i, t]) => window.prueba.aldea.gente[i].trabajo?.startsWith(t), [id, trabajo]).then(() => true, () => false);
  const tocar = async (sel) => p.tap(sel);

  await p.goto((process.argv[2] ?? 'http://localhost:4173') + '/?pixel=4'); await p.waitForSelector('.lista', { timeout: 40000 });
  const persona = await p.evaluate(() => { const { gente, cam } = window.prueba, l = gente.lugar.get(0).clone(); l.y += 1; return cam.aPantalla(l); });
  await p.touchscreen.tap(persona.x, persona.y); ver('tocar a una persona la elige', (await estado()).elegido === 0);
  await tocar('[data-orden="trabajo:madera"]'); ver('botón Juntar madera', await trabaja(0, 'madera'));
  const piedra = await p.evaluate(() => {
    const { aldea: a, cam } = window.prueba, V = cam.centro.constructor;
    for (const f of a.fuentes) { if (f.tipo !== 'piedra') continue; const s = cam.aPantalla(new V(f.este, a.mapa.altura(f.este, f.sur), f.sur)); if (s.x > 250 && s.x < 600 && s.y > 60 && s.y < 120) return s; }
  });
  ver('hay una piedra a la vista', !!piedra);
  if (piedra) { await p.touchscreen.tap(piedra.x, piedra.y); ver('tocar una piedra manda a juntarla', await trabaja(0, 'piedra')); }

  await tocar('[data-v="5"]'); ver('velocidad x5', (await estado()).velocidad === 5);
  await tocar('[data-v="0"]'); ver('pausa', (await estado()).velocidad === 0);
  await tocar('[data-orden="trabajo:madera"]'); ver('una orden en pausa se ve enseguida', (await estado()).trabajos[0] === 'madera');
  await tocar('[data-v="0"]'); ver('al sacar la pausa vuelve la velocidad de antes', (await estado()).velocidad === 5);

  const antes = await estado(), cdp = await contexto.newCDPSession(p), dedo = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: 90, id: 0 }] });
  await dedo('touchStart', 400); for (let i = 1; i <= 4; i++) await dedo('touchMove', 400 + i * 15); await dedo('touchEnd');
  await p.waitForFunction((x) => Math.abs(window.prueba.cam.centro.x - x) > 0.5, antes.camara).catch(() => {});
  const luego = await estado(); ver('arrastrar mueve la cámara', Math.abs(luego.camara - antes.camara) > 0.5); ver('arrastrar no elige ni da órdenes', luego.elegido === 0 && luego.trabajos[0] === 'madera');

  await tocar('[data-id="1"]'); ver('elegir a otra persona desde la lista', (await estado()).elegido === 1);
  await tocar('[data-orden="obra:fogata"]'); ver('mandar a hacer la fogata', await trabaja(1, 'construir'));

  await p.evaluate(() => { const m = window.prueba.medidor; for (let v = 0; v < 2; v++) { m.medir(); for (let i = 0; i < 1400; i++) { m.cuadro(i % 20 ? 16.7 : 33.4); m.trabajo(3); } } });
  const copiado = async (boton) => { await tocar(boton); await p.waitForFunction((b) => document.querySelector(b).textContent === 'Copiado', boton); return p.evaluate(() => navigator.clipboard.readText()); };
  const uno = await copiado('#copiar').catch(() => ''); ver('copiar el registro después de medir', uno.startsWith('REGISTRO ALDEA')); ver('el registro trae todas las mediciones', (uno.match(/^Medición: Cerca/gm) ?? []).length === 2);
  await tocar('#resultado h2'); await tocar('#abrir-prueba'); ver('copiar el registro desde el menú Prueba', (await copiado('#registro').catch(() => '')).includes('órdenes (tick>aldeano:orden)'));
  ver(`sin errores en la página${errores.length ? ': ' + errores.join(' | ') : ''}`, !errores.length);
  await navegador.close(); console.log(mal ? `${mal} fallas` : 'Todo bien'); process.exitCode = mal ? 1 : 0;
})();
