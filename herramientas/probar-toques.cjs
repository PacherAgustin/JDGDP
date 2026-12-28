// Usa el juego con toques, como en un teléfono, y avisa si algo no responde.
// Uso: npm run build && npx vite preview --port 4173, y aparte: node herramientas/probar-toques.cjs [dirección] [carpeta para capturas]
// Con PARTE=1, 2, 3, 4 o 5 hace solo una parte. Se pueden correr de a dos o tres al mismo tiempo.
const { chromium } = require('playwright');
(async () => {
  const carpeta = process.argv[3], parte = (n) => !process.env.PARTE || process.env.PARTE === String(n), navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const contexto = await navegador.newContext({ viewport: { width: 926, height: 428 }, deviceScaleFactor: carpeta ? 2 : 1, hasTouch: true, isMobile: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await contexto.newPage(), errores = []; let mal = 0;
  p.setDefaultTimeout(15000); p.on('pageerror', (e) => errores.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  const ver = (que, bien) => { if (!bien) mal++; console.log(bien ? 'bien ' : 'FALLA', que); };
  const foto = async (n) => { if (carpeta) { await p.waitForTimeout(1200); await p.screenshot({ path: `${carpeta}/${n}.png`, timeout: 60000 }); } };
  const estado = () => p.evaluate(() => { const { controles: c, aldea: a, cam } = window.prueba; return { elegido: c.elegido, edificio: c.edificio, velocidad: c.velocidad, puesto: c.puesto && { ...c.puesto }, trabajos: a.gente.map((g) => g.trabajo), camara: cam.centro.x, edificios: a.edificios.length, tick: a.tick }; });
  const trabaja = (id, trabajo) => p.waitForFunction(([i, t]) => window.prueba.aldea.gente[i].trabajo?.startsWith(t), [id, trabajo]).then(() => true, () => false);
  const tocar = (a) => p.tap(a.startsWith('#') ? a : `[data-a="${a}"]`);
  const enPantalla = (este, sur, sube = 0.3) => p.evaluate(([e, s, y]) => { const { aldea: a, cam } = window.prueba, V = cam.centro.constructor; return cam.aPantalla(new V(e, a.mapa.altura(e, s) + y, s)); }, [este, sur, sube]);
  const cdp = await contexto.newCDPSession(p), dedo = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 0 }] });
  const arrastrar = async (x, y, dx, dy) => { await dedo('touchStart', x, y); for (let i = 1; i <= 5; i++) await dedo('touchMove', x + (dx * i) / 5, y + (dy * i) / 5); await dedo('touchEnd'); await p.waitForTimeout(300); };
  /** Espera a que se dibujen algunos cuadros: esta máquina puede tardar bastante en cada uno. */
  const cuadros = (n) => p.evaluate((k) => new Promise((bien) => { const uno = () => (k-- ? requestAnimationFrame(uno) : bien()); uno(); }), n);
  const abrir = async (consulta) => { await p.goto((process.argv[2] ?? 'http://localhost:4173') + consulta); await p.waitForSelector('.lista', { timeout: 60000 }); await p.addStyleTag({ content: '#hud { --izq: 47px !important; --der: 47px !important; --aba: 15px !important; }' }); }; // el borde que deja el iPhone para la cámara

  let e; await abrir('/?pixel=4'); await p.evaluate(() => { window.carteles = 0; new MutationObserver(() => { if (!document.getElementById('aviso').hidden) window.carteles++; }).observe(document.getElementById('aviso'), { attributes: true, childList: true }); }); await foto('1-inicio');
  if (parte(1)) {
  const persona = await p.evaluate(() => { const { gente, cam } = window.prueba, l = gente.lugar.get(0).clone(); l.y += 0.9; return cam.aPantalla(l); });
  await p.touchscreen.tap(persona.x, persona.y); ver('tocar a una persona la elige', (await estado()).elegido === 0);
  await tocar('trabajo:madera'); ver('botón de juntar madera', await trabaja(0, 'madera')); await foto('2-persona');
  const piedra = await p.evaluate(() => {
    const { aldea: a, cam } = window.prueba, V = cam.centro.constructor;
    for (const f of a.fuentes) { if (f.tipo !== 'piedra') continue; const s = cam.aPantalla(new V(f.este, a.mapa.altura(f.este, f.sur), f.sur)); if (s.x > 100 && s.x < 540 && s.y > 100 && s.y < 230) return s; }
  });
  ver('hay una piedra a la vista', !!piedra);
  if (piedra) { await p.touchscreen.tap(piedra.x, piedra.y); ver('tocar una piedra manda a juntarla', await trabaja(0, 'piedra')); }

  for (const v of [3, 5, 7]) { await tocar(`v:${v}`); ver(`velocidad ${v}`, (await estado()).velocidad === v); } ver('las velocidades son flechas, sin números', (await p.innerText('#tiempo')).trim() === '');
  await tocar('v:0'); ver('pausa', (await estado()).velocidad === 0);
  await tocar('trabajo:madera'); ver('una orden en pausa se ve enseguida', (await estado()).trabajos[0] === 'madera');
  const antes = await estado(); await arrastrar(420, 150, 60, 0);
  const luego = await estado(); ver('arrastrar mueve la cámara', Math.abs(luego.camara - antes.camara) > 0.5); ver('arrastrar no elige ni da órdenes', luego.elegido === 0 && luego.trabajos[0] === 'madera');
  ver('el mapa no está a la vista', await p.isHidden('#minimapa')); await tocar('#ver-mapa'); await foto('2a-mapa'); await p.waitForTimeout(100); await tocar('#minimapa'); ver('tocar el mapa lleva la cámara a ese lugar y se cierra', Math.abs((await estado()).camara - 40) < 2 && (await p.isHidden('#mapa')));
  await tocar('#ver-mapa'); await p.touchscreen.tap(60, 200); ver('tocar afuera cierra el mapa', await p.isHidden('#mapa'));
  await tocar('problema:libre'); ver('el aviso lleva a quien está sin trabajo', (await estado()).elegido === 1);
  // El retrato no se tiene que correr al apoyar el dedo: en el iPhone eso hacía perder el toque.
  const retrato = await p.locator('#datos .retrato').boundingBox(), rx = retrato.x + 8, ry = retrato.y + retrato.height - 8; await dedo('touchStart', rx, ry); await p.addStyleTag({ content: '#hud #datos button.apretado { filter: brightness(1.3); }' }); await p.evaluate(() => document.querySelector('#datos button').classList.add('apretado'));
  const apretado = await p.locator('#datos .retrato').boundingBox(); await dedo('touchEnd'); await p.waitForTimeout(200); ver('el retrato queda quieto al apretarlo', Math.abs(apretado.x - retrato.x) < 1); ver('tocar el retrato abre la lista de la gente', await p.isVisible('#gente')); await tocar('gente'); await p.waitForTimeout(200);
  await tocar('gente'); await foto('2b-gente'); await tocar('persona:0'); e = await estado(); ver('elegir a alguien desde el botón de población', e.elegido === 0 && (await p.isHidden('#gente')));
  const cerca = (id) => p.waitForFunction((i) => { const { gente, cam } = window.prueba, l = gente.lugar.get(i); return Math.hypot(l.x - cam.centro.x, l.z - cam.centro.z) < 1.5 && cam.distancia < 33; }, id, { timeout: 40000 }).then(() => true, () => false);
  await p.evaluate(() => { window.prueba.cam.irA(20, 20); window.prueba.cam.distancia = 60; }); await tocar('gente'); await tocar('persona:0'); ver('y la cámara va hasta esa persona, aunque ya estuviera elegida', await cerca(0));
  await arrastrar(400, 200, 90, 30); await cuadros(6); ver('arrastrar el mapa deja de seguirla', await p.evaluate(() => { const { gente, cam } = window.prueba, l = gente.lugar.get(0); return Math.hypot(l.x - cam.centro.x, l.z - cam.centro.z) > 1.5; }));
  ver('el panel no muestra cómo está', !/Alimentaci|Durmi|Leñador/.test(await p.innerText('#panel')));
  await p.evaluate(() => { const a = window.prueba.aldea; window.antes = a.gente.map((g) => g.saciedad); a.gente[0].saciedad = 90; a.gente[1].saciedad = 20; }); await p.waitForSelector('[data-a="problema:hambre"]'); await foto('2c-hambre'); await tocar('problema:hambre'); ver('el ícono de hambre lleva a quien tiene hambre', (await estado()).elegido === 1 && (await cerca(1)));
  await p.evaluate(() => window.prueba.aldea.gente.forEach((g, i) => { g.saciedad = window.antes[i]; })); await p.evaluate(() => { const a = window.prueba.aldea, c = window.prueba.controles; c.velocidad = 0; window.tenia = a.gente.map((g) => g.trabajo); for (const g of a.gente) a.ordenar({ tipo: 'trabajo', aldeano: g.id, trabajo: null }); for (let i = 0; i < 400 && a.problemas().filter((q) => q.clave === 'libre').length < 2; i++) a.avanzar(); });
  const cuantos = await p.waitForFunction(() => document.querySelector('[data-a="problema:libre"] i')?.textContent === '2' && document.querySelectorAll('[data-a="problema:libre"]').length === 1, null, { timeout: 20000 }).then(() => true, () => false); ver('dos personas libres: un solo ícono con un 2', cuantos); await foto('2d-libres');
  await tocar('problema:libre'); const uno = (await estado()).elegido; await tocar('problema:libre'); const dos = (await estado()).elegido; ver('cada toque muestra a la siguiente', uno !== null && dos !== null && uno !== dos);
  await p.evaluate(() => { const a = window.prueba.aldea; a.gente.forEach((g, i) => a.ordenar({ tipo: 'trabajo', aldeano: g.id, trabajo: window.tenia[i] })); }); await tocar('cerrar'); await tocar('gente'); await tocar('persona:0');
  await tocar('cerrar'); ver('cerrar el panel', (await estado()).elegido === null);

  // Lo guardado, por grupos, en una lista que se arrastra.
  await tocar('reserva:primas'); ver('el medallón abre las materias primas', (await p.locator('#cosas button').count()) === 3); await foto('2c-materias'); await tocar('material:madera'); ver('tocar un material dice cuánto hay ahí mismo, sin cartel', /^Madera: \d+ de \d+/.test(await p.innerText('#reserva-nombre')) && (await p.isHidden('#aviso'))); await tocar('reserva:alimentos'); ver('el otro abre los alimentos', (await p.locator('#cosas button').count()) === 2);
  await p.evaluate(() => { const c = document.getElementById('cosas'); for (let i = 0; i < 15; i++) c.append(c.firstElementChild.cloneNode(true)); }); const caja = await p.locator('#cosas').boundingBox(), vista = (await estado()).camara;
  await arrastrar(caja.x + 60, caja.y + 100, 0, -70); ver('la lista se arrastra para ver más, sin mover el mapa', (await p.evaluate(() => document.getElementById('cosas').scrollTop)) > 20 && Math.abs((await estado()).camara - vista) < 0.01);
  await tocar('reserva:alimentos'); ver('y se cierra', await p.isHidden('#reserva'));
  await tocar('#pestana'); ver('el martillo esconde la barra de construir', await p.isHidden('#barra-obras')); await tocar('#pestana'); ver('y la vuelve a mostrar', await p.isVisible('#barra-obras'));

  }
  if (parte(2)) {
  // Colocar un refugio: arrastrar, girar, no dejar en el agua, confirmar y elegir quién lo hace.
  await tocar('seccion:caminos'); ver('una sección con candado no se abre', await p.isHidden('#edificios'));
  await tocar('seccion:vivienda'); await foto('3-seccion'); await tocar('poner:refugio'); e = await estado(); ver('empieza en un lugar que sirve', !!e.puesto && !e.puesto.motivo); await foto('4-colocar');
  const c0 = await enPantalla(e.puesto.este, e.puesto.sur), previo = e; await arrastrar(c0.x, c0.y, 50, 14); e = await estado();
  ver('el edificio se arrastra y la cámara queda quieta', Math.hypot(e.puesto.este - previo.puesto.este, e.puesto.sur - previo.puesto.sur) > 1 && Math.abs(e.camara - previo.camara) < 0.01);
  ver('queda en un punto con decimales, no en un cuadro', e.puesto.este % 1 !== 0);
  await tocar('girar'); ver('girar', (await estado()).puesto.orientacion !== e.puesto.orientacion);
  await p.evaluate(() => { const { controles: c, aldea: a } = window.prueba; c.mover(a.edificios[0].este + 1, a.edificios[0].sur, 'sur'); });
  ver('encima de otro edificio avisa y no deja', !!(await estado()).puesto.motivo && (await p.isDisabled('[data-a="listo"]'))); await foto('5-no-se-puede');
  // Un lugar con árboles: se marca cuáles se sacan.
  const conArbol = await p.evaluate(() => { const { controles: c, aldea: a, cam } = window.prueba; for (let r = 5; r < 25; r += 0.7) for (let g = 0; g < 6.28; g += 0.2) { const x = 46 + Math.cos(g) * r, y = 42 + Math.sin(g) * r, l = a.evaluar('refugio', x, y, 'sur'); if (!l.motivo && l.despejar.some((i) => a.fuentes[i].tipo === 'arbol')) { cam.irA(x, y); c.mover(x, y, 'sur'); return true; } } return false; });
  ver('dice qué hay que sacar', conArbol && (await p.innerText('#colocar')).includes('árbol')); await foto('6-talar');
  await tocar('listo'); e = await estado(); ver('confirmar pone la obra y abre su panel', e.edificios === 2 && e.edificio === 1 && !e.puesto);
  await tocar('obra:1:1'); ver('elegir quién construye', await trabaja(1, 'construir:1')); await foto('7-obra');
  await tocar('derribar:1'); ver('cancelar la obra pregunta primero', (await estado()).edificios === 2); await tocar('derribar:1'); ver('y después la saca', (await estado()).edificios === 1);
  const casa = await p.evaluate(() => { const b = window.prueba.aldea.edificios[0]; window.prueba.cam.irA(b.este, b.sur); return [b.este, b.sur - 0.8]; }); await cuadros(20); const s = await enPantalla(...casa); await p.touchscreen.tap(s.x, s.y); ver('tocar un edificio abre su panel', await p.waitForFunction(() => window.prueba.controles.edificio === 0, null, { timeout: 3000 }).then(() => true, () => false)); await foto('8-edificio'); await tocar('cerrar');

  // De noche, una orden despierta a quien duerme.
  await p.evaluate(() => { const { aldea: a, controles: c } = window.prueba; c.velocidad = 0; while (Math.abs(a.hora - 23.5) > 0.02) a.avanzar(); }); ver('de noche duerme', await p.evaluate(() => window.prueba.aldea.gente[0].accion.tipo === 'dormir'));
  await tocar('gente'); await tocar('persona:0'); await tocar('trabajo:madera'); ver('una orden de noche lo levanta', await p.evaluate(() => { const g = window.prueba.aldea.gente[0]; return g.rutina === 'trabajar' && g.desvelo === 1 && g.trabajo === 'madera'; })); await foto('8b-noche');
  await tocar('descanso:0'); ver('y se lo puede mandar a descansar sin perder su trabajo', await p.evaluate(() => { const { aldea: a } = window.prueba, g = a.gente[0]; for (let i = 0; i < 600; i++) a.avanzar(); return g.accion.tipo === 'dormir' && g.trabajo === 'madera'; })); await tocar('cerrar'); ver('no salió ningún cartel', (await p.evaluate(() => window.carteles)) === 0);

  }
  if (parte(3)) {
  // Opciones, estilos y registro.
  await tocar('opciones'); const dibujo = () => p.evaluate(() => { const { amb, gl } = window.prueba; return { sombra: amb.sol.shadow.mapSize.x, elegido: document.querySelector('#graficos .si')?.textContent, avisos: gl.info.programs.filter((x) => x.diagnostics).length }; });
  for (const [c, n, sombra] of [['ultra', 'Ultra', 2048], ['muy-bajo', 'Muy bajo', 1024], ['alto', 'Alto', 2048], ['bajo', 'Bajo', 1536], ['medio', 'Medio', 1536]]) { await tocar(`graficos:${c}`); await cuadros(4); const d = await dibujo(); ver(`gráficos ${n}`, d.elegido === n && d.sombra === sombra && !d.avisos); }
  const cartel = async () => [await p.innerText('#estacion-nombre'), await p.innerHTML('#arco .ico')], vistas = []; for (let i = 0; i < 4; i++) { await tocar('#estacion'); await p.waitForTimeout(600); vistas.push(await cartel()); }
  ver('el cartel dice la estación que se ve', vistas.map((v) => v[0]).join() === 'Primavera,Verano,Otoño,Invierno'); ver('y cada una tiene su árbol', new Set(vistas.map((v) => v[1])).size === 4); await tocar('#estacion');
  const porFecha = await p.evaluate(async () => { const { aldea: a, controles: c } = window.prueba, antes = a.tick, v = c.velocidad, r = []; c.velocidad = 0; for (const d of [3, 10, 17, 24]) { a.tick = d * 14400; c.ya(); r.push(document.getElementById('estacion-nombre').textContent); } a.tick = antes; c.velocidad = v; c.ya(); return r.join(); }); ver('con el paso de los días también cambia', porFecha === 'Primavera,Verano,Otoño,Invierno');
  await tocar('estilo:pergamino'); await foto('9-opciones'); ver('cambiar el color', (await p.getAttribute('body', 'data-estilo')) === 'pergamino');
  const copiado = async (boton) => { await p.tap(boton); await p.waitForFunction((b) => document.querySelector(b).textContent === 'Copiado', boton); return p.evaluate(() => navigator.clipboard.readText()); };
  const texto = await copiado('#registro').catch(() => ''); ver('copiar el registro', texto.startsWith('REGISTRO ALDEA') && texto.includes('órdenes (tick>orden)')); if (process.env.REGISTRO) require('fs').writeFileSync(process.env.REGISTRO, texto);
  await p.evaluate(() => { const m = window.prueba.medidor; for (let v = 0; v < 2; v++) { m.medir(); for (let i = 0; i < 2000; i++) { m.cuadro(i % 20 ? 16.7 : 33.4); m.trabajo(3); } } });
  const uno = await copiado('#copiar').catch(() => ''); ver('el registro trae todas las mediciones', (uno.match(/^Medición: Cerca/gm) ?? []).length === 2); ver('y cuánto pesa cada parte', /todo 1[6-9]\.\d, sin árboles .* sin la mitad de los puntos/.test(uno)); ver('al terminar de medir queda todo encendido', await p.evaluate(() => window.prueba.plantas.visibles.visible && window.prueba.agua.malla.visible && !window.prueba.medidor.fijo)); await p.tap('#resultado h2');
  }
  if (parte(4)) {
  // Cerrar y volver a abrir: sigue donde estaba.
  await tocar('opciones'); await tocar('graficos:medio'); await tocar('estilo:pergamino'); await tocar('opciones');
  await p.evaluate(() => { const { aldea: a, guardado: g, controles: c } = window.prueba; c.velocidad = 0; for (let i = 0; i < 3000; i++) a.avanzar(); g.ya(a); }); const fin = await estado(), queda = await p.evaluate(() => JSON.stringify(window.prueba.aldea.foto()));
  await abrir('/?pixel=4'); const vuelta = await p.evaluate(() => { const a = window.prueba.aldea; return a.tick; }); ver('al volver a abrir sigue la misma partida', vuelta >= fin.tick && vuelta < fin.tick + 200); ver('conserva los gráficos elegidos', await p.evaluate(() => { const g = JSON.parse(localStorage.getItem('aldea-graficos')); return g.opcion === 'medio'; })); ver('conserva el color elegido', (await p.getAttribute('body', 'data-estilo')) === 'pergamino');
  await p.evaluate(() => { window.prueba.guardado.activo = false; localStorage.setItem('aldea-partida', '{roto'); }); await abrir('/?pixel=4'); ver('si la partida se daña, abre la copia', (await estado()).tick >= fin.tick - 200 && queda.length > 1000);
  await tocar('opciones'); await p.tap('#de-nuevo'); ver('empezar de nuevo pregunta', (await estado()).tick > 100); await p.tap('#de-nuevo'); await p.waitForTimeout(1500); await p.waitForSelector('.lista', { timeout: 60000 }); ver('y empieza una aldea nueva en otro mapa', await p.evaluate(() => window.prueba.aldea.tick < 300 && window.prueba.aldea.semilla !== 7));
  }
  if (parte(5)) {
  // La aldea de prueba del invierno: se cae alguien, lo ayudan, y el final.
  const mia = await p.evaluate(() => { const { aldea: a, guardado: g, controles: c } = window.prueba; c.velocidad = 0; g.ya(a); return a.semilla; });
  await tocar('opciones'); await p.tap('#prueba'); await p.waitForTimeout(1500); await p.waitForSelector('.lista', { timeout: 60000 }); ver('el botón abre la aldea de otoño', await p.evaluate(() => window.prueba.aldea.inicio === 'otono' && window.prueba.aldea.fuegos().length === 1));
  await p.evaluate(() => { const { aldea: a, controles: c } = window.prueba, g = a.gente[0]; c.velocidad = 0; a.tick = 24 * 14400 + 5000; g.salud = 0.01; g.saciedad = 0; g.calor = 90; for (let i = 0; i < 30 && !g.caido; i++) a.avanzar(); c.ya(); });
  await tocar('problema:caido'); ver('el ícono lleva a quien se cayó', (await estado()).elegido === 0 && /Cayó por el hambre/.test(await p.innerText('#panel')));
  await p.tap('#panel [data-a^="socorrer:"]'); ver('se elige quién lo ayuda', await p.evaluate(() => window.prueba.aldea.gente[1].socorre === 0));
  ver('y lo levanta', await p.evaluate(() => { const a = window.prueba.aldea; for (let i = 0; i < 14000 && a.gente[0].caido; i++) a.avanzar(); return a.gente.length === 2 && !a.gente[0].caido; }));
  await p.evaluate(() => { const { aldea: a, controles: c } = window.prueba; for (const g of [...a.gente]) { g.este = a.fuegos()[0].este + 12; g.salud = 0.001; g.saciedad = 0; g.calor = 0; } for (let i = 0; i < 40 && a.gente.length; i++) a.avanzar(); c.ya(); }); ver('sin nadie, se ve cómo terminó', (await p.isVisible('#final')) && /murió de/.test(await p.innerText('#final')));
  await tocar('otra'); await p.waitForTimeout(1500); await p.waitForSelector('.lista', { timeout: 60000 }); ver('se puede empezar otra', await p.evaluate(() => window.prueba.aldea.gente.length === 2 && window.prueba.aldea.inicio === 'otono'));
  await tocar('opciones'); await p.tap('#prueba'); await p.waitForTimeout(1500); await p.waitForSelector('.lista', { timeout: 60000 }); ver('y mi aldea sigue ahí', await p.evaluate((s) => window.prueba.aldea.semilla === s && !window.prueba.aldea.inicio, mia));
  }
  const propios = errores.filter((x) => !x.includes('partida guardada')); ver(`sin errores en la página${propios.length ? ': ' + propios.join(' | ') : ''}`, !propios.length);
  await navegador.close(); console.log(mal ? `${mal} fallas` : 'Todo bien'); process.exitCode = mal ? 1 : 0;
})();
