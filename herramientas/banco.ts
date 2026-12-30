import * as THREE from 'three';
import { Juego, type Accion, type Gesto, type Orden, type Sexo } from '../src/sim/juego';
import { TICKS } from '../src/sim/reloj';
import { type Obra, puestoDeTrabajo } from '../src/sim/obras';
import { altoDe, pisable } from '../src/sim/bordes';
import { piedrasBajas } from '../src/sim/relieve';
import { Ambiente, U } from '../src/vista/ambiente';
import { Gotas } from '../src/vista/gotas';
import { Obras } from '../src/vista/obras';
import { Personaje } from '../src/vista/personaje';
import { Pixeles } from '../src/vista/pixeles';
import { cargar } from '../src/vista/recursos';
import { SombraPropia } from '../src/vista/sombra';

/**
 * Banco de posturas: dibuja al personaje solo, sobre un piso liso, en el momento justo de cualquier movimiento y desde cualquier lado.
 * Sirve para mirar de cerca si las manos llegan, si los pies patinan y si algo se atraviesa. Se usa desde `herramientas/ver-posturas.cjs` y no se publica.
 */
export interface Cuadro {
  sexo?: Sexo; /** Metros por segundo hacia donde mira, y cuánto dobla por segundo. */ v?: number; dobla?: number; /** Hacia dónde va respecto de donde mira, en grados: 90, de costado; 180, para atrás. */ rumbo?: number; /** Metros de agua. */ agua?: number; /** Segundos desde que empieza hasta la foto. */ t?: number;
  /** Lo que está haciendo: qué, cuánto tarda, a qué distancia y altura está, y por dónde va (0 a 1). */ accion?: Partial<Accion> & { que: Accion['que']; k: number; lejos?: number; costado?: number };
  /** Una obra a medio hacer, para poner la pieza que sigue. */ obra?: Partial<Obra> & { clave: string }; /** Un tronco adelante: radio. */ tronco?: number;
  /** Un pedazo del mundo de verdad (semilla 7): el tronco caído o la piedra (chica, mediana o grande) número "n", desde cuántos metros y en qué ángulo llega, y el joystick: segundo, hacia dónde respecto de eso (grados, o nada para frenar), paso y fuerza. */ pista?: { que: 'tronco' | 'piedra' | 'mediana' | 'roca' | 'llano'; n: number; lejos?: number; angulo?: number; ordenes: [number, number | null, (1 | 2 | 3)?, number?][]; /** Saltar, treparse a la roca, bajar o un gesto del círculo: segundo y qué. */ hace?: [number, 'saltar' | 'trepar' | 'bajar' | 'construir' | 'agachar' | Gesto][]; /** El tamaño más chico de roca. */ desde?: number };
  mano?: string; cuerpo?: Record<string, unknown>; duerme?: boolean; /** A los cuántos segundos se muere. */ muere?: number; /** Desde dónde se mira: vuelta y altura en grados, cuántos metros entran y a qué altura apunta. */ gira?: number; sube?: number; alto?: number; mira?: number; corre?: number; agachado?: boolean; /** Cuántos metros mide cada píxel, para verlo como en los gráficos de píxeles. */ punto?: number; sinPelo?: boolean; texto?: string; /** Algo más para preparar. */ antes?: string;
}
const TODO = new THREE.Vector4(0, 0, 1, 1);
async function empezar() {
  const gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }), r = await cargar(() => {}), escena = new THREE.Scene(), amb = new Ambiente(escena), pix = new Pixeles(), piso = { alto: 0.05 }; gl.setPixelRatio(1); U.uReal.value = 1;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#6f7a4c' })), rejas = new THREE.GridHelper(400, 800, '#55603a', '#5d6841'), agua = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3f6f7c', transparent: true, opacity: 0.45, depthWrite: false })); escena.add(suelo, rejas, agua);
  const real = { mundo: null as Juego['mundo'] | null }, altura = (e: number, s: number) => real.mundo?.altura(e, s) ?? piso.alto, obras = new Obras((e, s) => altura(e, s), r), sombra = new SombraPropia((e, s) => altura(e, s)), gotas = new Gotas((e, s) => altura(e, s)); escena.add(obras.grupo, sombra.parche, gotas.grupo); const mundo7 = new Juego(7, 'mujer').mundo, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260), estado = { personaje: null as Personaje | null, j: null as Juego | null }, cosas = new THREE.Group(); escena.add(cosas);
  /** Prepara un cuadro y deja al personaje como tiene que estar en ese momento. */
  const preparar = (c: Cuadro) => {
    if (!estado.personaje) { const q = (estado.personaje = new Personaje({ altura, duros: (e, s, d, f) => real.mundo?.duros(e, s, d, f, 0, 0, false), troncos: (e, s, m, f) => real.mundo?.troncos(e, s, m, f), piedras: (e, s, m, f) => real.mundo && piedrasBajas(real.mundo, e, s, m, f) }, r)); escena.add(q.grupo, q.siluetas); q.siluetas.visible = false; } const w = estado.personaje;
    const j = (estado.j = new Juego(7, c.sexo ?? 'mujer', c.pista ? mundo7 : undefined, c.cuerpo ? 'normal' : 'paseo')), p = j.persona, a = c.accion; piso.alto = c.agua ? -c.agua : 0.05; suelo.position.y = rejas.position.y = piso.alto; rejas.position.y += 0.002; agua.visible = !!c.agua; Object.assign(p, { este: 0, sur: 0, antesEste: 0, antesSur: 0, mira: 0, antesMira: 0, nada: (c.agua ?? 0) > 1.1 }); Object.assign(j.cuerpo, c.cuerpo ?? {}); if (c.agachado) p.agachado = true;
    if (c.mano) { j.mochila[0] = { que: c.mano, n: 1 }; j.mano = 0; } if (c.duerme) j.duerme = { obra: null }; let murio = false; cosas.clear(); if (c.antes) new Function('j', 'w', 'THREE', 'cosas', 'r', c.antes)(j, w, THREE, cosas, r);
    real.mundo = null; suelo.visible = rejas.visible = true; const ordenes: [number, number | null, 1 | 2 | 3, number][] = [], hace: [number, Orden][] = []; let revisa = () => {}, resto = 0;
    if (c.pista) {
      const q = c.pista, l: { este: number; sur: number; giro: number; radio: number; escala: number; modelo: number }[] = []; for (let zy = -4; zy < 4; zy++) for (let zx = -4; zx < 4; zx++) { const z = j.mundo.zona(zx, zy); if (q.que === 'tronco') l.push(...(z.caidos as never[])); else if (q.que === 'llano') l.push({ este: zx * 24 + 12, sur: zy * 24 + 12, giro: 0, radio: 0, escala: 1, modelo: 0 }); else if (q.que === 'roca') { for (const c of z.piedras) if (c.escala >= (q.desde ?? 1.2)) l.push(c); } else for (const c of z.piedras) if (q.que === 'piedra' ? pisable(c) && c.escala > 0.55 : !pisable(c) && altoDe(c) > 0.36 && altoDe(c) < 0.56) l.push(c); }
      const x = l.filter((o) => { if (q.que === 'roca') { for (let a = 0; a < 12; a++) if (j.mundo.altura(o.este + Math.sin(a) * 2, o.sur + Math.cos(a) * 2) < 0.1) return false; return true; } for (let a = 0; a < 16; a++) for (const d of [0.9, 2, 3]) if (!j.libre(o.este + Math.sin(a) * d, o.sur + Math.cos(a) * d) || j.mundo.altura(o.este + Math.sin(a) * d, o.sur + Math.cos(a) * d) < 0.1) return false; return true; })[q.n], g = x.giro + ((q.angulo ?? 0) * Math.PI) / 180, d = q.lejos ?? 1.2;
      p.este = p.antesEste = x.este - Math.sin(g) * d; p.sur = p.antesSur = x.sur - Math.cos(g) * d; p.mira = p.antesMira = g; real.mundo = j.mundo; suelo.visible = rejas.visible = false;
      for (const [t, r, paso, fuerza] of q.ordenes) ordenes.push([t, r === null ? null : ((Math.round(((Math.PI - g - (r * Math.PI) / 180) / (2 * Math.PI)) * 128) % 128) + 128) % 128, paso ?? 1, fuerza ?? 0]);
      const N = 80, G = new THREE.PlaneGeometry(10, 10, N, N).rotateX(-Math.PI / 2), P = G.getAttribute('position'); for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) + x.este, altura(P.getX(i) + x.este, P.getZ(i) + x.sur), P.getZ(i) + x.sur); G.computeVertexNormals(); cosas.add(new THREE.Mesh(G, new THREE.MeshLambertMaterial({ color: '#6f7a4c' })));
      for (const [t, que] of c.obra ? [] : q.hace ?? []) { if (['sentarse', 'acostarse', 'dormir', 'pararse'].includes(que)) { hace.push([t, { tipo: 'gesto', cual: que as Gesto }]); continue; } if (que === 'agachar') { hace.push([t, { tipo: 'agachar' }]); continue; } const z = que === 'saltar' ? '' : [...Array(81)].map((_, i) => `${(i % 9) - 4},${Math.floor(i / 9) - 4}`).find((k) => { const [a, b] = k.split(',').map(Number); return j.mundo.zona(a, b).piedras.includes(x as never); }); hace.push([t, que === 'saltar' || que === 'trepar' ? { tipo: 'saltar' } : { tipo: 'hacer', que, a: { de: 'piedras', zona: z, id: (x as unknown as { id: number }).id, este: x.este, sur: x.sur } }]); }
      if (q.que !== 'tronco' && q.que !== 'llano') for (let zy = -4; zy < 5; zy++) for (let zx = -4; zx < 5; zx++) for (const c of j.mundo.zona(zx, zy).piedras) { if (Math.hypot(c.este - x.este, c.sur - x.sur) > 6) continue; const d = 0.5 * c.escala, h = (a: number, b: number) => j.mundo.altura(c.este + a, c.sur + b), n = new THREE.Vector3(h(-d, 0) - h(d, 0), 2 * d, h(0, -d) - h(0, d)).normalize(), Y = new THREE.Vector3(0, 1, 0), m = new THREE.Mesh(r.geo[`roca${c.modelo}`], new THREE.MeshLambertMaterial({ map: r.tex.roca })); m.position.set(c.este, h(0, 0) - 0.12 * c.escala, c.sur); m.quaternion.setFromUnitVectors(Y, n).multiply(new THREE.Quaternion().setFromAxisAngle(Y, c.giro)); m.scale.setScalar(c.escala); cosas.add(m); }
      const madera = new THREE.MeshLambertMaterial({ color: '#6b553f' }), piedra = new THREE.MeshLambertMaterial({ color: '#8a8a86' }); j.mundo.troncos(x.este, x.sur, 0.3, (_c, ne, ns, ancho, arriba, queda) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(ancho, ancho, queda * 2, 14), madera); m.position.set(x.este, arriba - ancho, x.sur); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-ns, 0, ne).normalize()); cosas.add(m); });
    }
    if (!c.antes) j.obras.length = 0; if (c.obra && c.pista) { const o = { id: 3, orientacion: 'sur', hechas: 0, ...c.obra, este: p.este, sur: p.sur } as Obra; j.obras.push(o); p.sur = p.antesSur = p.sur + 2.2; j.mochila = [...Array(7)].map((_, i) => ({ que: i % 2 ? 'fibras' : 'ramas', n: 10 })); for (const [t, que] of c.pista.hace ?? []) hace.push([t, que === 'saltar' ? { tipo: 'saltar' } : { tipo: 'hacer', que, a: { de: 'obras', id: 3, este: o.este, sur: o.sur } }]); let hechas = o.hechas; revisa = () => { if (o.hechas !== hechas) { hechas = o.hechas; obras.rehacer(j); } w.pieza = obras.poniendo(j, w.lugar, p.mira, resto); }; } else if (c.obra) { const o = { id: 3, este: 0, sur: 0, orientacion: 'sur', hechas: 0, ...c.obra } as Obra; j.obras.push(o); const l = puestoDeTrabajo(o, p.este, p.sur + 2); p.este = p.antesEste = l.este; p.sur = p.antesSur = l.sur; p.mira = p.antesMira = Math.atan2(l.paraEste - l.este, l.paraSur - l.sur); } obras.rehacer(j);
    if (c.tronco) { const m = new THREE.Mesh(new THREE.CylinderGeometry(c.tronco, c.tronco * 1.15, 3, 14), new THREE.MeshLambertMaterial({ color: '#6b553f' })); m.position.set(0, 1.5 + piso.alto, a?.lejos ?? 1); cosas.add(m); }
    gotas.actualizar(99, 1); // sin gotas de la foto anterior
    // Primero un segundo quieto, para que el pelo se acomode; después, el movimiento hasta el instante de la foto.
    // Cada foto empieza de cero: si no, el cuerpo sigue el movimiento de la foto anterior.
    Object.values((w as unknown as { figuras: Record<string, { pasos: { listo: boolean } }> }).figuras).forEach((f) => (f.pasos.listo = false));
    const FPS = 60, total = a ? (a.total ?? 45) : 0, dura = a ? (a.k * total) / TICKS : (c.t ?? 1.5); let reloj = 3;
    const cuadro = (anda: boolean, t: number) => {
      if (c.muere !== undefined && anda && !murio && t >= c.muere) { murio = true; j.cuerpo.salud = 0; (j as unknown as { morir(): void }).morir(); } if (murio) { resto += TICKS / FPS; while (resto >= 1) { resto--; j.avanzar(); } w.dibujar(j, resto, 1 / FPS, (reloj += 1 / FPS)); return; }
      if (c.pista && anda) { while (ordenes.length && ordenes[0][0] <= t) { const [, rumbo, paso, fuerza] = ordenes.shift()!; j.ordenar({ tipo: 'mover', rumbo, paso, fuerza }); } while (hace.length && hace[0][0] <= t) j.ordenar(hace.shift()![1]); resto += TICKS / FPS; while (resto >= 1) { resto--; j.avanzar(); } revisa(); w.dibujar(j, resto, 1 / FPS, (reloj += 1 / FPS)); gotas.soltar(w.ademanes.gotas); gotas.actualizar(1 / FPS, 1); return; }
      resto += TICKS / FPS; while (resto >= 1) { resto--; p.antesEste = p.este; p.antesSur = p.sur; p.antesMira = p.mira; if (anda && p.chorrea) p.chorrea.quieto++; if (anda) { p.mira += (c.dobla ?? 0) / TICKS; const g = p.mira + ((c.rumbo ?? 0) * Math.PI) / 180; p.este += (Math.sin(g) * (c.v ?? 0)) / TICKS; p.sur += (Math.cos(g) * (c.v ?? 0)) / TICKS; } }
      j.accion = a && anda ? { este: p.este + Math.sin(p.mira) * (a.lejos ?? 0.5) + Math.cos(p.mira) * (a.costado ?? 0), sur: p.sur + Math.cos(p.mira) * (a.lejos ?? 0.5) - Math.sin(p.mira) * (a.costado ?? 0), ...a, total, falta: total - t * TICKS + resto } as Accion : null; if (c.obra && j.accion) j.accion.id = 3; w.pieza = obras.poniendo(j, w.lugar, p.mira, resto); if (c.tronco && a) (w as unknown as { buscada: unknown }).buscada = { clave: 'arboles:0,0:1', cosa: { radio: c.tronco, escala: 1 } }; w.dibujar(j, resto, 1 / FPS, (reloj += 1 / FPS)); gotas.soltar(w.ademanes.gotas); gotas.actualizar(1 / FPS, 1);
    };
    for (let i = 0; i < 50; i++) cuadro(false, 0); const n = Math.round(dura * FPS); for (let i = 1; i <= n; i++) cuadro(true, i / FPS); return { j, w };
  };
  const pintar = (c: Cuadro, ancho: number, alto: number) => {
    for (const f of estado.personaje!.todas) for (const m of f.peinados) m.visible = !c.sinPelo;
    const p = estado.personaje!.figura.en.o, g = THREE.MathUtils.degToRad(c.gira ?? 30) , s = THREE.MathUtils.degToRad(c.sube ?? 12), h = c.alto ?? 2.1, m = new THREE.Vector3(p.x, p.y + (c.mira ?? 0.88), p.z); m.x += Math.cos(g) * (c.corre ?? 0); m.z -= Math.sin(g) * (c.corre ?? 0);
    cam.top = h / 2; cam.bottom = -h / 2; cam.right = (h / 2) * (ancho / alto); cam.left = -cam.right; cam.updateProjectionMatrix(); cam.position.set(m.x + Math.sin(g) * Math.cos(s) * 60, m.y + Math.sin(s) * 60, m.z + Math.cos(g) * Math.cos(s) * 60); cam.lookAt(m); cam.updateMatrixWorld(); sombra.actualizar(gl, estado.personaje!.bultos, estado.personaje!.lugar, amb, 1.3, c.agua ? 0 : 1, estado.personaje!.pisan()); amb.sol.target.position.copy(p); amb.sol.position.copy(amb.dir).multiplyScalar(90).add(p);
    // Con "punto" (cuántos metros mide cada píxel) se dibuja como en los gráficos de píxeles; sin eso, como en los altos.
    const real = !c.punto, w = real ? ancho : Math.round((h * ancho) / alto / c.punto!), n = real ? alto : Math.round(h / c.punto!); U.uReal.value = real ? 1 : 0; U.uPunto.value = h / n; gl.setSize(w, n, false); pix.calidad(real, 4, false); pix.tamano(w, n); pix.enfocar(TODO, real ? Math.max(1, (0.006 * n) / h) : 1); pix.iluminar(amb.tinte, 0, amb.sol.color, 0, [], p, 1); pix.dibujar(gl, escena, cam, new THREE.Vector2());
  };
  Object.assign(window, { banco: {
    estado, amb, U, THREE, preparar,
    /** Dibuja varios cuadros en una sola hoja. */
    hoja(cuadros: Cuadro[], columnas: number, ancho: number, alto: number, hora = 11, comun: Cuadro = {}) {
      for (let i = 0; i < 3; i++) amb.actualizar(1, hora, 1, { de: 0, a: 0, k: 1 }); const h = document.getElementById('hoja') as HTMLCanvasElement, filas = Math.ceil(cuadros.length / columnas); h.width = columnas * ancho; h.height = filas * alto; const x = h.getContext('2d')!; x.font = '15px sans-serif';
      x.imageSmoothingEnabled = false; cuadros.forEach((q, i) => { const c = { ...comun, ...q }; preparar(c); pintar(c, ancho, alto); x.drawImage(gl.domElement, (i % columnas) * ancho, Math.floor(i / columnas) * alto, ancho, alto); if (c.texto) { x.fillStyle = '#000a'; x.fillRect((i % columnas) * ancho, Math.floor(i / columnas) * alto, x.measureText(c.texto).width + 10, 21); x.fillStyle = '#fff'; x.fillText(c.texto, (i % columnas) * ancho + 5, Math.floor(i / columnas) * alto + 16); } });
      return [h.width, h.height];
    },
  } }); document.body.classList.add('lista');
}
empezar().catch((e) => { console.error(e?.stack ?? e); });
