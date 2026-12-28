import * as THREE from 'three';
import './estilo.css';
import { crearMapa } from '../sim/mapa';
import datosMapa from '../datos/mapa.json';
import { Ambiente, ESTACIONES, U } from './ambiente';
import { Agua } from './agua';
import { Camara } from './camara';
import { Medidor } from './medidor';
import { Plantas, crearPiedras } from './plantas';
import { Pixeles } from './pixeles';
import { cargar } from './recursos';
import { crearCampo, crearPasto, crearTerreno } from './terreno';

const pedir = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
interface Estilo { pixel: number; contorno: number; paleta: number; saturacion: number; tinte: [number, number, number]; sombra: [number, number, number] }
/** Muestras para elegir el estilo. Cuando se elija uno, los demás se borran. */
const ESTILOS: Record<string, Estilo> = {
  A: { pixel: 3, contorno: 0.55, paleta: 1, saturacion: 1.05, tinte: [0.95, 0.95, 0.95], sombra: [0, 0, 0] },
  B: { pixel: 5, contorno: 0.12, paleta: 1, saturacion: 1.35, tinte: [1.12, 1.1, 1.05], sombra: [0, 0, 0] },
  C: { pixel: 4, contorno: 0.35, paleta: 1, saturacion: 0.8, tinte: [0.56, 0.58, 0.68], sombra: [0.002, 0.005, 0.014] },
  D: { pixel: 1, contorno: 0.15, paleta: 0, saturacion: 1.12, tinte: [1.05, 1.08, 1.12], sombra: [0.004, 0.006, 0.01] },
};
const parametros = new URLSearchParams(location.search);

async function empezar() {
  const barra = pedir('avance');
  const lienzo = pedir<HTMLCanvasElement>('escena');
  const gl = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  const r = await cargar((x) => { barra.style.width = `${x * 85}%`; });
  await new Promise((ok) => setTimeout(ok, 30));

  const pix = new Pixeles();
  const estilo = ESTILOS[parametros.get('estilo') ?? 'A'] ?? ESTILOS.A;
  { const a = pix.ajustes; a.uContorno.value = estilo.contorno; a.uPaleta.value = estilo.paleta; a.uSat.value = estilo.saturacion; a.uTinte.value.setRGB(...estilo.tinte); a.uSombra.value.setRGB(...estilo.sombra); }
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.BasicShadowMap; gl.shadowMap.autoUpdate = false;
  gl.info.autoReset = false;

  const mapa = crearMapa(Number(parametros.get('semilla')) || 7);
  const escena = new THREE.Scene(), amb = new Ambiente(escena);
  const campo = crearCampo(mapa), terreno = crearTerreno(mapa, campo, r), pasto = crearPasto(), plantas = new Plantas(mapa, r), piedras = crearPiedras(mapa, r), agua = new Agua(mapa, campo, r);
  escena.add(terreno, pasto, plantas.visibles, plantas.sombras, piedras, agua.malla);
  plantas.sombras.visible = false;
  const cam = new Camara(lienzo, mapa, mapa.altura);
  cam.centro.set(datosMapa.claro.este - 2, 0, datosMapa.claro.sur - 1);

  // --- Sombras: siguen a la cámara y se rehacen solo cuando hace falta ---
  const sol = amb.sol, sc = sol.shadow; sol.castShadow = true; sc.mapSize.set(1536, 1536); sc.bias = -0.0006; sc.normalBias = 0.04; sc.radius = 2.2;
  const chico = new THREE.WebGLRenderTarget(1, 1), ultimo = { x: 1e9, z: 0, lado: 0 };
  const sombras = (forzar: boolean) => {
    const lado = Math.min(62, 9 + cam.distancia * 0.74), margen = lado * 0.09;
    const giro = cam.giro, adelante = cam.distancia * 0.1;
    const x = cam.centro.x - Math.sin(giro) * adelante, z = cam.centro.z - Math.cos(giro) * adelante;
    if (!forzar && Math.hypot(x - ultimo.x, z - ultimo.z) < margen && Math.abs(lado / ultimo.lado - 1) < 0.07) return;
    Object.assign(ultimo, { x, z, lado });
    const c = sc.camera, total = lado + margen; c.left = c.bottom = -total; c.right = c.top = total; c.near = 1; c.far = 190; c.updateProjectionMatrix();
    sol.target.position.set(x, 0, z); sol.position.copy(U.uDirSol.value).multiplyScalar(95).add(sol.target.position);
    // La grilla de la sombra se ajusta a pasos fijos para que los bordes no tiemblen al mover.
    sol.target.updateMatrixWorld(); sol.updateMatrixWorld(); sc.updateMatrices(sol);
    const paso = (2 * total) / 1536, inv = c.matrixWorld.clone().invert(), p = sol.target.position.clone().applyMatrix4(inv);
    const ajuste = new THREE.Vector3(Math.round(p.x / paso) * paso - p.x, Math.round(p.y / paso) * paso - p.y, 0).transformDirection(c.matrixWorld).multiplyScalar(Math.hypot(Math.round(p.x / paso) * paso - p.x, Math.round(p.y / paso) * paso - p.y));
    if (Number.isFinite(ajuste.x)) { sol.target.position.add(ajuste); sol.position.add(ajuste); sol.target.updateMatrixWorld(); sol.updateMatrixWorld(); sc.updateMatrices(sol); }
    plantas.elegirSombras(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    const mostrar = (v: boolean) => { terreno.visible = pasto.visible = plantas.visibles.visible = agua.malla.visible = v; plantas.sombras.visible = !v; };
    mostrar(false); gl.shadowMap.needsUpdate = true; gl.setRenderTarget(chico); gl.render(escena, cam.cam); gl.setRenderTarget(null); mostrar(true);
  };

  /** Cuántos puntos de la pantalla mide cada píxel del dibujo. */
  let grosor = Number(parametros.get('pixel')) || estilo.pixel;
  const ajustar = () => {
    const d = devicePixelRatio || 1, w = Math.ceil((innerWidth * d) / grosor), h = Math.ceil((innerHeight * d) / grosor);
    gl.setPixelRatio(1); gl.setSize(w * grosor, h * grosor, false);
    lienzo.style.width = `${(w * grosor) / d}px`; lienzo.style.height = `${(h * grosor) / d}px`;
    pix.tamano(w, h); cam.tamano(w, h); antes = '';
  };
  const medidor = new Medidor(cam, mapa, () => ({ triangulos: gl.info.render.triangles, llamadas: gl.info.render.calls, nitidez: grosor }), (n) => { grosor = n; ajustar(); });

  let antes = '';
  addEventListener('resize', ajustar); addEventListener('orientationchange', () => setTimeout(ajustar, 300)); ajustar();

  const botonEstacion = pedir('estacion');
  const ponerEstacion = (i: number) => { amb.cambiar(i); botonEstacion.textContent = ESTACIONES[amb.actual]; };
  botonEstacion.onclick = () => ponerEstacion(amb.actual + 1);
  pedir('girar').onclick = () => cam.girar();
  pedir('medir').onclick = () => medidor.medir();
  botonEstacion.textContent = ESTACIONES[0];

  let previo = performance.now(), cuadro = 0, reflejoViejo = true;
  const dibujar = (ahora: number) => {
    requestAnimationFrame(dibujar);
    const ms = ahora - previo, dt = Math.min(0.1, ms / 1000); previo = ahora; cuadro++;
    gl.info.reset();
    medidor.cuadro(ms);
    const cambia = amb.actualizar(dt); cam.actualizar(dt);
    U.uCentro.value.set(cam.centro.x - Math.sin(cam.giro) * cam.distancia * 0.09, cam.centro.z - Math.cos(cam.giro) * cam.distancia * 0.09); U.uZoom.value = cam.distancia;
    cam.cam.getWorldDirection(U.uOjo.value).negate();
    pasto.userData.zoom(cam.distancia);
    const clave = `${cam.cam.position.x.toFixed(3)},${cam.cam.position.y.toFixed(3)},${cam.cam.position.z.toFixed(3)},${cam.giro.toFixed(3)}`, movio = clave !== antes; antes = clave;
    if (movio) plantas.elegir(cam.cam, cam.distancia < 30);
    sombras(cambia && cuadro % 6 === 0);
    if (movio || cambia) reflejoViejo = true;
    if (reflejoViejo && cuadro % 2 === 0) {
      reflejoViejo = false;
      terreno.visible = pasto.visible = agua.malla.visible = false; agua.reflejar(gl, escena, cam.cam); terreno.visible = pasto.visible = agua.malla.visible = true;
    }
    pix.dibujar(gl, escena, cam.cam, cam.corre);
  };
  sombras(true); barra.style.width = '100%';
  requestAnimationFrame((t) => { previo = t; dibujar(t); requestAnimationFrame(() => document.body.classList.add('lista')); });
  // Para las pruebas automáticas.
  Object.assign(window, { prueba: { cam, amb, ponerEstacion, gl, medidor, agua, escena } });
}

empezar().catch((e) => { console.error(e); pedir('carga').textContent = `No se pudo abrir la escena. Sacá una captura de esto: ${e?.message ?? e}`; });
