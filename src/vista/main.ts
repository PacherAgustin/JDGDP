import * as THREE from 'three';
import './estilo.css';
import { crearMapa } from '../sim/mapa';
import datosMapa from '../datos/mapa.json';
import { Ambiente, ESTACIONES, U } from './ambiente';
import { Agua } from './agua';
import { Camara } from './camara';
import { Medidor } from './medidor';
import { Plantas, crearPiedras } from './plantas';
import { cargar } from './recursos';
import { crearCampo, crearPasto, crearTerreno } from './terreno';

const pedir = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const parametros = new URLSearchParams(location.search);

async function empezar() {
  const barra = pedir('avance');
  const lienzo = pedir<HTMLCanvasElement>('escena');
  const gl = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  const r = await cargar((x) => { barra.style.width = `${x * 85}%`; });
  await new Promise((ok) => setTimeout(ok, 30));

  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.92;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  gl.info.autoReset = false;

  const mapa = crearMapa(Number(parametros.get('semilla')) || 7);
  const escena = new THREE.Scene(), amb = new Ambiente(escena);
  const campo = crearCampo(mapa), terreno = crearTerreno(mapa, campo, r), pasto = crearPasto(), plantas = new Plantas(mapa, r), piedras = crearPiedras(mapa, r), agua = new Agua(mapa, campo, r);
  escena.add(terreno, pasto, plantas.visibles, plantas.sombras, piedras, agua.malla);
  plantas.sombras.visible = false;
  const cam = new Camara(lienzo, mapa, mapa.altura);
  cam.centro.set(datosMapa.claro.este - 2, 0, datosMapa.claro.sur - 1);

  // --- Sombras: siguen a la cámara y se rehacen solo cuando hace falta ---
  const sol = amb.sol, sc = sol.shadow; sol.castShadow = true; sc.mapSize.set(2048, 2048); sc.bias = -0.0006; sc.normalBias = 0.04; sc.radius = 2.2;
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
    const paso = (2 * total) / 2048, inv = c.matrixWorld.clone().invert(), p = sol.target.position.clone().applyMatrix4(inv);
    const ajuste = new THREE.Vector3(Math.round(p.x / paso) * paso - p.x, Math.round(p.y / paso) * paso - p.y, 0).transformDirection(c.matrixWorld).multiplyScalar(Math.hypot(Math.round(p.x / paso) * paso - p.x, Math.round(p.y / paso) * paso - p.y));
    if (Number.isFinite(ajuste.x)) { sol.target.position.add(ajuste); sol.position.add(ajuste); sol.target.updateMatrixWorld(); sol.updateMatrixWorld(); sc.updateMatrices(sol); }
    plantas.elegirSombras(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    const mostrar = (v: boolean) => { terreno.visible = pasto.visible = plantas.visibles.visible = agua.malla.visible = v; plantas.sombras.visible = !v; };
    mostrar(false); gl.shadowMap.needsUpdate = true; gl.setRenderTarget(chico); gl.render(escena, cam.cam); gl.setRenderTarget(null); mostrar(true);
  };

  let nitidez = Math.min(devicePixelRatio || 1, 2);
  const ajustar = () => { const w = innerWidth, h = innerHeight; gl.setPixelRatio(nitidez); gl.setSize(w, h, false); cam.tamano(w, h); antes = ''; };
  const medidor = new Medidor(cam, mapa, () => ({ triangulos: gl.info.render.triangles, llamadas: gl.info.render.calls, nitidez }), (n) => { nitidez = n; ajustar(); });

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
    amb.bruma.near = cam.distancia * 1.15 + 12; amb.bruma.far = cam.distancia * 2.1 + 75;
    pasto.userData.zoom(cam.distancia);
    const clave = `${cam.cam.position.x.toFixed(3)},${cam.cam.position.y.toFixed(3)},${cam.cam.position.z.toFixed(3)},${cam.giro.toFixed(3)}`, movio = clave !== antes; antes = clave;
    if (movio) plantas.elegir(cam.cam, 40);
    sombras(cambia && cuadro % 6 === 0);
    if (movio || cambia) reflejoViejo = true;
    if (reflejoViejo && cuadro % 2 === 0) {
      reflejoViejo = false;
      terreno.visible = pasto.visible = agua.malla.visible = false; agua.reflejar(gl, escena, cam.cam, amb.bruma); terreno.visible = pasto.visible = agua.malla.visible = true;
    }
    gl.render(escena, cam.cam);
  };
  sombras(true); barra.style.width = '100%';
  requestAnimationFrame((t) => { previo = t; dibujar(t); requestAnimationFrame(() => document.body.classList.add('lista')); });
  // Para las pruebas automáticas.
  Object.assign(window, { prueba: { cam, amb, ponerEstacion, gl, medidor, agua, escena } });
}

empezar().catch((e) => { console.error(e); pedir('carga').textContent = `No se pudo abrir la escena. Sacá una captura de esto: ${e?.message ?? e}`; });
