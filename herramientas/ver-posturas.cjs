/**
 * Saca una hoja de fotos del personaje en las posturas que se le pidan: ver `herramientas/banco.ts`.
 * Uso: con `npx vite --port 4310` andando, node herramientas/ver-posturas.cjs lista.json salida.png [http://127.0.0.1:4310]
 * lista.json: { "columnas": 4, "ancho": 300, "alto": 420, "hora": 11, "cuadros": [{ "sexo": "mujer", "v": 1.7, "t": 1.2, "gira": 90 }, …] }
 */
const { chromium } = require('playwright'), { readFileSync, writeFileSync } = require('node:fs');
(async () => {
  const [, , lista, salida, base = 'http://127.0.0.1:4310'] = process.argv, l = JSON.parse(readFileSync(lista, 'utf8')), n = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await n.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|GPU stall/.test(m.text())) console.log(m.type(), m.text().slice(0, 1500)); });
  await p.goto(`${base}/herramientas/banco.html`); await p.waitForSelector('.lista', { timeout: 60000, state: 'attached' }); await p.evaluate((l) => banco.hoja(l.cuadros, l.columnas ?? 4, l.ancho ?? 300, l.alto ?? 420, l.hora, l.comun), l);
  writeFileSync(salida, Buffer.from((await p.evaluate(() => document.getElementById('hoja').toDataURL('image/png'))).split(',')[1], 'base64')); await n.close();
})().catch((e) => { console.error(e.message.slice(0, 900)); process.exit(1); });
