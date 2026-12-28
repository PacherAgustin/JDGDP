import * as THREE from 'three';
import './estilo.css';
import { Aldea, TICKS } from '../sim/aldea';
import datosMapa from '../datos/mapa.json';
import { estacionDe, TICKS_HORA } from '../sim/reloj';
import { Ambiente, ESTACIONES, U } from './ambiente';
import { Agua } from './agua';
import { Camara } from './camara';
import { Controles } from './controles';
import { Edificios, Fantasma } from './edificios';
import { Gente } from './gente';
import { Guardado } from './guardado';
import { Medidor } from './medidor';
import { Pisadas } from './pisadas';
import { Graficos } from './graficos';
import { Brotes, crearPiedras, detalleDeArboles, Plantas } from './plantas';
import { Pixeles } from './pixeles';
import { cargar } from './recursos';
import { Registro, copiar } from './registro';
import { crearCampo, crearPasto, crearTerreno } from './terreno';

const pedir = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const parametros = new URLSearchParams(location.search);

let aldea: Aldea | null = null;
// Lo primero de todo, para que también anote lo que falle al abrir.
const registro = new Registro(() => aldea);

async function empezar() {
  const barra = pedir('avance');
  const lienzo = pedir<HTMLCanvasElement>('escena');
  const gl = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  const r = await cargar((x) => { barra.style.width = `${x * 85}%`; });
  await new Promise((ok) => setTimeout(ok, 30));

  const pix = new Pixeles();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.BasicShadowMap; gl.shadowMap.autoUpdate = false;
  gl.info.autoReset = false;

  // Con ?semilla=N se prueba un mapa sin tocar la partida guardada.
  const pedida = Number(parametros.get('semilla')), guardado = new Guardado(!pedida), vuelve = guardado.cargar();
  let nueva = 7; try { nueva = Number(localStorage.getItem('aldea-semilla')) || 7; } catch { /* sin permiso */ }
  const a = (aldea = vuelve.aldea ?? new Aldea(pedida || nueva)), mapa = a.mapa;
  const escena = new THREE.Scene(), amb = new Ambiente(escena);
  const campo = crearCampo(mapa), terreno = crearTerreno(mapa, campo, r), pasto = crearPasto(), plantas = new Plantas(mapa, r), piedras = crearPiedras(mapa, r), agua = new Agua(mapa, campo, r), edificios = new Edificios(mapa, r), gente = new Gente(mapa.altura, r), pisadas = new Pisadas(mapa.ancho, mapa.alto), brotes = new Brotes(mapa, r), fantasma = new Fantasma(mapa.altura);
  gente.alturaDe = (...x) => edificios.alturaDe(...x);
  escena.add(terreno, pasto.grupo, plantas.visibles, plantas.sombras, plantas.reflejos, piedras.grupo, agua.malla, edificios.grupo, gente.grupo, gente.siluetas, brotes.grupo, fantasma.grupo);
  let controles: Controles | null = null, preparando = false;
  /** Qué se dibuja en cada pasada: la pantalla, las sombras o el reflejo. */
  const mostrar = (que: 'todo' | 'sombra' | 'reflejo') => {
    brotes.grupo.visible = que === 'todo'; fantasma.grupo.visible = que === 'todo' && (preparando || !!controles?.puesto);
    terreno.visible = pasto.grupo.visible = plantas.visibles.visible = agua.malla.visible = gente.grupo.visible = gente.siluetas.visible = que === 'todo';
    plantas.sombras.visible = que === 'sombra'; plantas.reflejos.visible = que === 'reflejo'; piedras.grupo.visible = edificios.grupo.visible = que !== 'reflejo';
    if (que === 'todo') { piedras.reponer(); edificios.reponer(); }
  };
  mostrar('todo');
  const cam = new Camara(lienzo, mapa, mapa.altura);
  cam.centro.set(datosMapa.claro.este - 2, 0, datosMapa.claro.sur - 1);

  // --- Sombras: siguen a la cámara y se rehacen solo cuando hace falta ---
  for (const { luz } of amb.soles) { const sc = luz.shadow; luz.castShadow = true; sc.autoUpdate = false; sc.bias = -0.0006; sc.normalBias = 0.04; sc.radius = 2.2; }
  const grafs = new Graficos(parametros), chico = new THREE.WebGLRenderTarget(1, 1), ultimos = amb.soles.map(() => ({ x: 1e9, z: 0, lado: 0, giro: 0 }));
  /** Dibuja la sombra de uno de los dos soles si la cámara se salió de su margen, o siempre si se lo fuerza. */
  const sombras = (forzar: boolean, cual = amb.vigente) => {
    const { luz: sol, dir } = amb.soles[cual], sc = sol.shadow, ultimo = ultimos[cual];
    const lado = Math.min(62, 9 + cam.distancia * 0.74), margen = lado * 0.12;
    const giro = cam.giro, adelante = cam.distancia * 0.1;
    const x = cam.centro.x - Math.sin(giro) * adelante, z = cam.centro.z - Math.cos(giro) * adelante;
    if (!forzar && Math.hypot(x - ultimo.x, z - ultimo.z) < margen && Math.abs(lado / ultimo.lado - 1) < 0.07 && Math.abs(giro - ultimo.giro) < 0.1) return false;
    Object.assign(ultimo, { x, z, lado, giro });
    const c = sc.camera, total = lado + margen; c.left = c.bottom = -total; c.right = c.top = total; c.near = 1; c.far = 190; c.updateProjectionMatrix();
    sol.target.position.set(x, 0, z); sol.position.copy(dir).multiplyScalar(95).add(sol.target.position);
    // La grilla de la sombra se ajusta a pasos fijos para que los bordes no tiemblen al mover.
    sol.target.updateMatrixWorld(); sol.updateMatrixWorld(); sc.updateMatrices(sol);
    const paso = (2 * total) / sc.mapSize.x, inv = c.matrixWorld.clone().invert(), p = sol.target.position.clone().applyMatrix4(inv);
    const ajuste = new THREE.Vector3(Math.round(p.x / paso) * paso - p.x, Math.round(p.y / paso) * paso - p.y, 0).transformDirection(c.matrixWorld).multiplyScalar(Math.hypot(Math.round(p.x / paso) * paso - p.x, Math.round(p.y / paso) * paso - p.y));
    if (Number.isFinite(ajuste.x)) { sol.target.position.add(ajuste); sol.position.add(ajuste); sol.target.updateMatrixWorld(); sol.updateMatrixWorld(); sc.updateMatrices(sol); }
    // Solo los árboles cuya sombra cae en la pantalla o apenas afuera. La sombra se alarga hacia el lado contrario al sol.
    const v = cam.vista(), d = dir, largo = Math.hypot(d.x, d.z) / d.y, sen = Math.sin(giro), cos = Math.cos(giro);
    const llega = (px: number, pz: number, radio: number) => {
      const medio = radio * 1.1, r = radio + medio * largo + margen, dx = px - (d.x / d.y) * medio - cam.centro.x, dz = pz - (d.z / d.y) * medio - cam.centro.z;
      return Math.abs(dx * cos - dz * sen) < v.ancho * 1.08 + r && Math.abs(dx * sen + dz * cos) < v.fondo * 1.08 + r;
    };
    plantas.elegirSombras(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), llega);
    mostrar('sombra'); sc.needsUpdate = gl.shadowMap.needsUpdate = true; gl.setRenderTarget(chico); gl.render(escena, cam.cam); gl.setRenderTarget(null); mostrar('todo');
    return true;
  };

  /** Cuántos puntos de la pantalla mide cada píxel del dibujo. */
  let grosor = 3;
  const ajustar = () => {
    const d = devicePixelRatio || 1, g = (grosor = Number(parametros.get('pixel')) || grafs.grosor(d)), w = Math.ceil((innerWidth * d) / g), h = Math.ceil((innerHeight * d) / g);
    gl.setPixelRatio(1); gl.setSize(Math.round(w * g), Math.round(h * g), false);
    lienzo.style.width = `${(w * g) / d}px`; lienzo.style.height = `${(h * g) / d}px`;
    pix.tamano(w, h); cam.tamano(w, h); antes = '';
  };
  const medidor = new Medidor(cam, mapa, () => ({ triangulos: gl.info.render.triangles, llamadas: gl.info.render.calls, dibujo: `${grafs.texto}, píxel ${grosor.toFixed(2)}` }), () => { if (!grafs.elegido && grafs.bajar()) { aplicar(); registro.evento(`va lento: gráficos ${grafs.texto}`); } }, (t) => registro.medido(t), () => registro.texto());

  let antes = '', otraVieja = false;
  addEventListener('resize', ajustar); addEventListener('orientationchange', () => setTimeout(ajustar, 300));
  /** Pone en marcha el estilo y la calidad elegidos, sin volver a cargar la página. */
  const aplicar = () => {
    const { calidad: q, realista } = grafs, tipo = realista ? THREE.PCFShadowMap : THREE.BasicShadowMap; U.uReal.value = realista ? 1 : 0;
    if (gl.shadowMap.type !== tipo) { gl.shadowMap.type = tipo; escena.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const x of Array.isArray(m) ? m : [m]) x.needsUpdate = true; }); for (const { luz } of amb.soles) { luz.shadow.map?.dispose(); luz.shadow.map = null; } }
    for (const { luz: { shadow: s } } of amb.soles) if (s.mapSize.x !== q.sombra) { s.mapSize.set(q.sombra, q.sombra); s.map?.dispose(); s.map = null; }
    pasto.cantidad(q.pasto); detalleDeArboles(q.detalle); agua.calidad(q.reflejo); pix.calidad(realista, q.suavizado); for (const u of ultimos) u.x = 1e9; ajustar(); otraVieja = true;
  };
  aplicar();

  const botonEstacion = pedir('estacion');
  /** La estación sale de la fecha. El botón de prueba muestra otra hasta que cambie la de verdad. */
  let estacion = estacionDe(a.tick);
  const ponerEstacion = (i: number, deGolpe = false) => { amb.cambiar(i, deGolpe); botonEstacion.textContent = `Ver: ${ESTACIONES[(amb.actual + 1) % ESTACIONES.length].toLowerCase()}`; };
  botonEstacion.onclick = () => ponerEstacion(amb.actual + 1); ponerEstacion(estacion, true); amb.actualizar(0, a.hora, 1); amb.apurar();
  pedir('girar').onclick = () => cam.girar();
  pedir('medir').onclick = () => { pedir('opciones').hidden = true; medidor.medir(); };
  let seguro = 0;
  pedir('de-nuevo').onclick = (e) => {
    const b = e.currentTarget as HTMLElement; if (Date.now() - seguro > 4000) { seguro = Date.now(); b.textContent = '¿Seguro? Se borra esta aldea. Tocá otra vez'; setTimeout(() => { b.textContent = 'Empezar de nuevo'; }, 4000); return; }
    // La semilla la elige la página, no la simulación.
    guardado.empezarDeNuevo(); try { localStorage.setItem('aldea-semilla', String(1 + Math.floor(Math.random() * 9998))); } catch { /* sin permiso */ } location.reload();
  };
  pedir('registro').onclick = async (e) => { const b = e.currentTarget as HTMLElement; b.textContent = (await copiar(registro.texto())) ? 'Copiado' : 'No se pudo copiar'; setTimeout(() => { b.textContent = 'Copiar registro'; }, 2000); };
  controles = new Controles(a, cam, gente, fantasma, mapa.altura, (t) => registro.evento(t), (que) => registro.toque(que), grafs, () => { registro.evento(`gráficos: ${grafs.texto}`); aplicar(); });
  registro.equipo(gl.getContext(), () => `${grafs.texto}, píxel ${grosor.toFixed(2)}, dibujo ${pix.destino.width}x${pix.destino.height}`);
  if (vuelve.aviso) controles.avisar(vuelve.aviso, 4000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardado.ya(a); }); addEventListener('pagehide', () => guardado.ya(a));

  let previo = performance.now(), cuadro = 0, reloj = 0, resto = 0, cambios = -1, sombraVieja = false, ultimaSombra = -99, revisado = 0, antesTri = 0, antesCpu = 0, previoSombras = false, previoReflejo = false, previoTicks = 0, previoMovio = false, obras = '', reflejoViejo = true, ultimoReflejo = -9;
  const ubicar = () => {
    cam.colocar(); cam.cam.getWorldDirection(U.uOjo.value).negate(); U.uZoom.value = cam.distancia;
    U.uCentro.value.set(cam.centro.x - Math.sin(cam.giro) * cam.distancia * 0.09, cam.centro.z - Math.cos(cam.giro) * cam.distancia * 0.09);
  };
  const elegir = () => { plantas.elegir(cam.cam, cam.distancia); brotes.elegir(cam.cam); pasto.elegir(cam.cam, cam.distancia, mapa.altura); };
  const reflejo = () => { mostrar('reflejo'); agua.reflejar(gl, escena, cam.cam, cam.giro, (caja) => plantas.elegirReflejo(caja)); mostrar('todo'); };
  const dibujar = (ahora: number) => {
    requestAnimationFrame(dibujar);
    const ms = ahora - previo, dt = Math.min(0.1, ms / 1000); previo = ahora; cuadro++;
    const inicio = performance.now(); gl.info.reset();
    // El tiempo entre cuadros corresponde al trabajo del cuadro anterior.
    registro.cuadro({ ms, cpu: antesCpu, sombras: previoSombras, reflejo: previoReflejo, ticks: previoTicks, movio: previoMovio, zoom: cam.distancia, triangulos: antesTri });
    medidor.cuadro(ms);
    // La simulación avanza de a ticks enteros; el dibujo completa el movimiento entre uno y otro.
    const c = controles!, ritmo = c.ritmo; resto += dt * TICKS * ritmo; let ticks = 0;
    while (resto >= 1 && ticks < 12) { a.avanzar(); resto--; ticks++; }
    if (resto >= 1) resto = 0.99;
    reloj += dt * ritmo; guardado.revisar(a, ms);
    if (ticks && a.tick - revisado >= 10) { revisado = a.tick; registro.revisar(); }
    // Las sombras se renuevan cuando cambia algo grande; cada pieza de una obra se ve enseguida, pero su sombra espera a que termine la etapa.
    if (a.cambios !== cambios) { cambios = a.cambios; piedras.actualizar(a); plantas.sacar(a, true); sombraVieja = true; }
    const poniendo = a.gente.map((g) => (g.accion.tipo === 'construir' ? g.accion.pieza : '')).join(), firma = `${a.cambios} ${a.avances} ${poniendo}`;
    if (firma !== obras) { obras = firma; edificios.rehacer(a); pisadas.pintar(a); }
    if (ms < 1000 && brotes.actualizar(a)) brotes.elegir(cam.cam); const cayo = plantas.caer(dt * ritmo); if (cayo === 2) sombraVieja = reflejoViejo = true;
    gente.dibujar(a, resto, reloj, c.elegido); edificios.poniendo(a, gente.lugar, resto); edificios.animar(reloj); c.actualizar(ms);
    if (estacionDe(a.tick) !== estacion) { estacion = estacionDe(a.tick); ponerEstacion(estacion); }
    const luz = amb.actualizar(dt, (a.hora + resto / TICKS_HORA) % 24, ritmo), cambia = luz.estacion; if (cambia) brotes.tenir(); gente.sombrear(amb.directa); cam.actualizar(dt); ubicar();
    const clave = `${cam.cam.position.x.toFixed(3)},${cam.cam.position.y.toFixed(3)},${cam.cam.position.z.toFixed(3)},${cam.giro.toFixed(3)}`, movio = clave !== antes; antes = clave;
    if (movio || cambia || cayo) elegir();
    // Si cambió algo de la aldea, la sombra se renueva como mucho una vez cada medio segundo.
    const renovar = sombraVieja && cuadro - ultimaSombra > 30, huboDeAhora = sombras((cambia && cuadro % 6 === 0) || renovar || luz.sol);
    // Si lo que se renovó fue por la cámara, la sombra anterior ya no alcanza: se pasa de una vez a la nueva. Si cambió la aldea, se renuevan las dos, una por cuadro.
    if (huboDeAhora) { if (!luz.sol && !renovar) amb.apurar(); otraVieja = renovar && amb.soles[1 - amb.vigente].peso > 0; if (!luz.sol || renovar) { sombraVieja = false; ultimaSombra = cuadro; } }
    const huboSombras = huboDeAhora || (otraVieja && sombras(true, 1 - amb.vigente)); if (!huboDeAhora) otraVieja = false;
    let huboReflejo = false;
    if (cambia || !agua.alcanza(cam.cam, cam.giro)) reflejoViejo = true;
    // Nunca en el mismo cuadro que las sombras, para no juntar dos trabajos pesados.
    if (reflejoViejo && !huboSombras && cuadro - ultimoReflejo >= 3) {
      reflejoViejo = false; huboReflejo = true; ultimoReflejo = cuadro;
      reflejo();
    }
    pix.iluminar(amb.tinte, amb.noche, edificios.encendidos, cam.centro, 0.93 + (0.07 / Math.max(1, ritmo / 3)) * Math.sin(Math.floor(reloj * 9) * 1.7));
    pix.dibujar(gl, escena, cam.cam, cam.corre);
    antesCpu = performance.now() - inicio; antesTri = gl.info.render.triangles; previoSombras = huboSombras; previoReflejo = huboReflejo; previoTicks = ticks; previoMovio = movio;
    medidor.trabajo(antesCpu);
  };
  // Lo que se dibuja por primera vez siempre tarda más: se hace una pasada por todo detrás de la pantalla de carga.
  const preparar = () => {
    const d = cam.distancia; plantas.preparando = true; const fuegos = edificios.encendidos; edificios.encender([new THREE.Vector3(cam.centro.x, 1, cam.centro.z)]); fantasma.mostrar('almacen', cam.centro.x, cam.centro.z, 'sur', true, [{ este: cam.centro.x, sur: cam.centro.z }]); preparando = true; gl.compile(escena, cam.cam);
    for (const x of [16, 42, 78]) { cam.distancia = x; ubicar(); elegir(); gente.dibujar(a, 0, 0, 0); sombras(true); sombras(true, 1 - amb.vigente); reflejo(); pix.dibujar(gl, escena, cam.cam, cam.corre); }
    plantas.preparando = preparando = false; edificios.encender(fuegos); fantasma.ocultar(); cam.distancia = d; ubicar();
  };
  piedras.actualizar(a); plantas.sacar(a, false); edificios.rehacer(a); pisadas.pintar(a); brotes.actualizar(a); brotes.tenir(); preparar(); sombras(true); barra.style.width = '100%';
  requestAnimationFrame((t) => { previo = t; dibujar(t); requestAnimationFrame(() => { document.body.classList.add('lista'); registro.arranque(); }); });
  // Para las pruebas automáticas.
  Object.assign(window, { prueba: { forzarSombras: () => sombras(true), plantas, agua, edificios, aldea: a, gente, controles, guardado, registro, cam, pisadas, amb, ponerEstacion, gl, medidor, pix } });
}

empezar().catch((e) => { console.error(e?.stack ?? e); pedir('carga').textContent = `No se pudo abrir la escena. Sacá una captura de esto: ${e?.message ?? e}`; });
