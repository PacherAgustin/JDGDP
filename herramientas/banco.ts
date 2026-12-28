import * as THREE from 'three';
import { Juego, type Accion, type Sexo } from '../src/sim/juego';
import { TICKS } from '../src/sim/reloj';
import { type Obra, puestoDeTrabajo } from '../src/sim/obras';
import { Ambiente, U } from '../src/vista/ambiente';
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
  sexo?: Sexo; /** Metros por segundo hacia donde mira, y cuánto dobla por segundo. */ v?: number; dobla?: number; /** Metros de agua. */ agua?: number; /** Segundos desde que empieza hasta la foto. */ t?: number;
  /** Lo que está haciendo: qué, cuánto tarda, a qué distancia y altura está, y por dónde va (0 a 1). */ accion?: Partial<Accion> & { que: Accion['que']; k: number; lejos?: number; costado?: number };
  /** Una obra a medio hacer, para poner la pieza que sigue. */ obra?: Partial<Obra> & { clave: string }; /** Un tronco adelante: radio. */ tronco?: number;
  mano?: string; cuerpo?: Record<string, unknown>; duerme?: boolean; /** Desde dónde se mira: vuelta y altura en grados, cuántos metros entran y a qué altura apunta. */ gira?: number; sube?: number; alto?: number; mira?: number; corre?: number; /** Cuántos metros mide cada píxel, para verlo como en los gráficos de píxeles. */ punto?: number; sinPelo?: boolean; texto?: string; /** Algo más para preparar. */ antes?: string;
}
const TODO = new THREE.Vector4(0, 0, 1, 1);
async function empezar() {
  const gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true }), r = await cargar(() => {}), escena = new THREE.Scene(), amb = new Ambiente(escena), pix = new Pixeles(), piso = { alto: 0.05 }; gl.setPixelRatio(1); U.uReal.value = 1;
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#6f7a4c' })), rejas = new THREE.GridHelper(400, 800, '#55603a', '#5d6841'), agua = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3f6f7c', transparent: true, opacity: 0.45, depthWrite: false })); escena.add(suelo, rejas, agua);
  const obras = new Obras(() => piso.alto, r), sombra = new SombraPropia(() => piso.alto); escena.add(obras.grupo, sombra.parche); const altura = () => piso.alto, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260), estado = { personaje: null as Personaje | null, j: null as Juego | null }, cosas = new THREE.Group(); escena.add(cosas);
  /** Prepara un cuadro y deja al personaje como tiene que estar en ese momento. */
  const preparar = (c: Cuadro) => {
    if (!estado.personaje) { const q = (estado.personaje = new Personaje({ altura }, r)); escena.add(q.grupo, q.siluetas); q.siluetas.visible = false; } const w = estado.personaje;
    const j = (estado.j = new Juego(7, c.sexo ?? 'mujer', undefined, c.cuerpo ? 'normal' : 'paseo')), p = j.persona, a = c.accion; piso.alto = c.agua ? -c.agua : 0.05; suelo.position.y = rejas.position.y = piso.alto; rejas.position.y += 0.002; agua.visible = !!c.agua; Object.assign(p, { este: 0, sur: 0, antesEste: 0, antesSur: 0, mira: 0, antesMira: 0, nada: (c.agua ?? 0) > 1.1 }); Object.assign(j.cuerpo, c.cuerpo ?? {});
    if (c.mano) { j.mochila[0] = { que: c.mano, n: 1 }; j.mano = 0; } if (c.duerme) j.duerme = { obra: null }; cosas.clear(); if (c.antes) new Function('j', 'w', 'THREE', 'cosas', 'r', c.antes)(j, w, THREE, cosas, r);
    j.obras.length = 0; if (c.obra) { const o = { id: 3, este: 0, sur: 0, orientacion: 'sur', hechas: 0, ...c.obra } as Obra; j.obras.push(o); const l = puestoDeTrabajo(o, p.este, p.sur + 2); p.este = p.antesEste = l.este; p.sur = p.antesSur = l.sur; p.mira = p.antesMira = Math.atan2(l.paraEste - l.este, l.paraSur - l.sur); } obras.rehacer(j);
    if (c.tronco) { const m = new THREE.Mesh(new THREE.CylinderGeometry(c.tronco, c.tronco * 1.15, 3, 14), new THREE.MeshLambertMaterial({ color: '#6b553f' })); m.position.set(0, 1.5 + piso.alto, a?.lejos ?? 1); cosas.add(m); }
    // Primero un segundo quieto, para que el pelo se acomode; después, el movimiento hasta el instante de la foto.
    const FPS = 60, total = a ? (a.total ?? 45) : 0, dura = a ? (a.k * total) / TICKS : (c.t ?? 1.5); let reloj = 3, resto = 0;
    const cuadro = (anda: boolean, t: number) => {
      resto += TICKS / FPS; while (resto >= 1) { resto--; p.antesEste = p.este; p.antesSur = p.sur; p.antesMira = p.mira; if (anda) { p.mira += (c.dobla ?? 0) / TICKS; p.este += (Math.sin(p.mira) * (c.v ?? 0)) / TICKS; p.sur += (Math.cos(p.mira) * (c.v ?? 0)) / TICKS; } }
      j.accion = a && anda ? { este: p.este + Math.sin(p.mira) * (a.lejos ?? 0.5) + Math.cos(p.mira) * (a.costado ?? 0), sur: p.sur + Math.cos(p.mira) * (a.lejos ?? 0.5) - Math.sin(p.mira) * (a.costado ?? 0), ...a, total, falta: total - t * TICKS + resto } as Accion : null; if (c.obra && j.accion) j.accion.id = 3; w.pieza = obras.poniendo(j, w.lugar, p.mira, resto); if (c.tronco && a) (w as unknown as { buscada: unknown }).buscada = { clave: 'arboles:0,0:1', cosa: { radio: c.tronco, escala: 1 } }; w.dibujar(j, resto, 1 / FPS, (reloj += 1 / FPS));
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
