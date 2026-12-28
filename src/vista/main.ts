import * as THREE from 'three';
import './estilo.css';
import { Aldea, ATAJOS, TICKS } from '../sim/aldea';
import datosMapa from '../datos/mapa.json';
import { mezclaDe, TICKS_HORA } from '../sim/reloj';
import { Ambiente, ESTACIONES, U } from './ambiente';
import { Agua } from './agua';
import { Camara } from './camara';
import { Controles } from './controles';
import { Edificios, Fantasma } from './edificios';
import { Gente } from './gente';
import { Guardado } from './guardado';
import { Medidor, type Parte } from './medidor';
import { Peces } from './peces';
import { Pisadas } from './pisadas';
import { Alivio, Graficos } from './graficos';
import { Brotes, crearPiedras, detalleDeArboles, Plantas } from './plantas';
import { Pixeles } from './pixeles';
import { cargar, traerFinas } from './recursos';
import { mapaDePies } from './pies';
import { ALCANCE_SOMBRA, prepararSombras } from './sombras';
import { Registro, copiar } from './registro';
import { crearCampo, crearPasto, crearTerreno } from './terreno';

const pedir = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const parametros = new URLSearchParams(location.search);

const QUIETA = new THREE.Vector2();

let aldea: Aldea | null = null;
// Lo primero de todo, para que también anote lo que falle al abrir.
const registro = new Registro(() => aldea);

async function empezar() {
  const barra = pedir('avance');
  const lienzo = pedir<HTMLCanvasElement>('escena');
  const gl = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  const r = await cargar((x) => { barra.style.width = `${x * 85}%`; });
  await new Promise((ok) => setTimeout(ok, 30));

  prepararSombras(); const pix = new Pixeles();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  gl.info.autoReset = false;

  // Con ?semilla=N se prueba un mapa sin tocar la partida guardada.
  // Con ?prueba=otono se abre una aldea ya empezada, que se guarda aparte.
  const atajo = parametros.get('prueba') ?? '', inicio = atajo in ATAJOS ? atajo : null;
  const pedida = Number(parametros.get('semilla')), guardado = new Guardado(!pedida, inicio ?? ''), vuelve = guardado.cargar();
  let nueva = 7; try { nueva = Number(localStorage.getItem('aldea-semilla')) || 7; } catch { /* sin permiso */ }
  const a = (aldea = vuelve.aldea ?? new Aldea(pedida || nueva, undefined, inicio)), mapa = a.mapa;
  const escena = new THREE.Scene(), amb = new Ambiente(escena);
  const campo = crearCampo(mapa), terreno = crearTerreno(mapa, campo, r), pasto = crearPasto(mapa, campo), plantas = new Plantas(mapa, r), piedras = crearPiedras(mapa, r), agua = new Agua(mapa, campo, r), edificios = new Edificios(mapa, r), gente = new Gente(mapa.altura, r), pisadas = new Pisadas(mapa.ancho, mapa.alto), brotes = new Brotes(mapa, r), fantasma = new Fantasma(mapa.altura), peces = new Peces(mapa, a);
  gente.alturaDe = (...x) => edificios.alturaDe(...x);
  escena.add(terreno, pasto.grupo, plantas.visibles, plantas.sombras, plantas.reflejos, piedras.grupo, agua.malla, edificios.grupo, gente.grupo, gente.siluetas, brotes.grupo, fantasma.grupo, peces.grupo);
  let controles: Controles | null = null, preparando = false;
  /** Qué se dibuja en cada pasada: la pantalla, las sombras o el reflejo. */
  const apagado = new Set<string>(); // solo al medir por partes
  const mostrar = (que: 'todo' | 'sombra' | 'reflejo') => {
    brotes.grupo.visible = peces.grupo.visible = que === 'todo'; fantasma.grupo.visible = que === 'todo' && (preparando || !!controles?.puesto);
    terreno.visible = pasto.grupo.visible = plantas.visibles.visible = agua.malla.visible = gente.grupo.visible = gente.siluetas.visible = que === 'todo';
    plantas.sombras.visible = que === 'sombra'; plantas.reflejos.visible = que === 'reflejo'; piedras.grupo.visible = edificios.grupo.visible = que !== 'reflejo' || !!U.uRio.value; // el río detallado también refleja piedras y edificios
    if (que === 'todo') { if (apagado.has('hojas')) plantas.visibles.visible = false; if (apagado.has('pasto')) pasto.grupo.visible = false; if (apagado.has('río')) agua.malla.visible = false; }
    if (que !== 'sombra') { piedras.reponer(); edificios.reponer(); }
  };
  mostrar('todo');
  const cam = new Camara(lienzo, mapa, mapa.altura);
  cam.centro.set(datosMapa.claro.este - 2, 0, datosMapa.claro.sur - 1);

  // --- Sombras: siguen a la cámara y se rehacen solo cuando hace falta ---
  const sol = amb.sol, sc = sol.shadow; sol.castShadow = true; sc.autoUpdate = false;
  const grafs = new Graficos(parametros), chico = new THREE.WebGLRenderTarget(1, 1), ultimo = { x: 1e9, z: 0, lado: 0, giro: 0 };
  /** Dibuja la sombra si la cámara se salió de su margen, o siempre si se lo fuerza. */
  const sombras = (forzar: boolean) => {
    const dir = amb.dir;
    const fino = grafs.mejorado && grafs.trabajo.fino, lado = Math.min(62, 9 + cam.distancia * 0.74), margen = lado * (fino ? 0.2 : 0.12); // con más margen se rehace menos veces al mover el mapa
    const giro = cam.giro, adelante = cam.distancia * 0.1;
    const x = cam.centro.x - Math.sin(giro) * adelante, z = cam.centro.z - Math.cos(giro) * adelante;
    if (!forzar && Math.hypot(x - ultimo.x, z - ultimo.z) < margen && Math.abs(lado / ultimo.lado - 1) < 0.07 && Math.abs(giro - ultimo.giro) < 0.1) return false;
    Object.assign(ultimo, { x, z, lado, giro });
    const c = sc.camera, total = lado + margen; c.left = c.bottom = -total; c.right = c.top = total; c.near = 1; c.far = 1 + ALCANCE_SOMBRA; c.updateProjectionMatrix();
    sol.target.position.set(x, 0, z); sol.position.copy(dir).multiplyScalar(95).add(sol.target.position);
    // La grilla de la sombra se ajusta a pasos fijos para que los bordes no tiemblen al mover.
    sol.target.updateMatrixWorld(); sol.updateMatrixWorld(); sc.updateMatrices(sol);
    const paso = (2 * total) / sc.mapSize.x, inv = c.matrixWorld.clone().invert(), p = new THREE.Vector3(Math.round(x / 16) * 16, 0, Math.round(z / 16) * 16).applyMatrix4(inv); // un punto fijo del suelo, cercano: alrededor de él la grilla no se corre ni cuando se mueve la cámara ni cuando gira el sol
    // Lo justo para que nada se haga sombra a sí mismo, medido en puntos del mapa. Con el borde suave alcanza con mucho menos.
    if (fino) { sc.bias = -0.012 / ALCANCE_SOMBRA; sc.normalBias = paso * 0.9; sc.radius = 1 / (2 * total); } else { sc.bias = -0.0006; sc.normalBias = 0.04; sc.radius = 2.2; }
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
  let grosor = 3, mitad = 1, sombrasQuietas = false;
  /** En los gráficos altos, si el teléfono no llega se dibuja apenas más grueso, y si sobra se vuelve. */
  const alivio = new Alivio();
  const ajustar = () => {
    const d = devicePixelRatio || 1, g = (grosor = Number(parametros.get('pixel')) || grafs.grosor(d) * (grafs.mejorado ? alivio.cuanto : 1) * mitad), borde = grafs.mejorado ? 1 : 0, w = Math.ceil((innerWidth * d) / g) + 2 * borde, h = Math.ceil((innerHeight * d) / g) + 2 * borde;
    // En los gráficos altos la imagen se termina en su propio tamaño y la agranda el navegador, que no cuesta nada. Va un punto más afuera de cada lado, para poder correrla.
    gl.setPixelRatio(1); if (borde) gl.setSize(w, h, false); else gl.setSize(Math.round(w * g), Math.round(h * g), false);
    lienzo.style.width = `${(w * g) / d}px`; lienzo.style.height = `${(h * g) / d}px`; lienzo.style.left = lienzo.style.top = `${(-borde * g) / d}px`; lienzo.style.transform = '';
    // Si hace falta aliviar, lo primero que se achica es el suavizado de bordes, que se nota menos que la nitidez.
    pix.calidad(grafs.mejorado, grafs.mejorado && alivio.cuanto > 1 ? Math.min(2, grafs.trabajo.suavizado) : grafs.trabajo.suavizado, grafs.mejorado && grafs.trabajo.fino);
    pix.tamano(w, h); cam.tamano(w, h); antes = '';
  };
  const medidor = new Medidor(cam, mapa, () => ({ triangulos: gl.info.render.triangles, llamadas: gl.info.render.calls, dibujo: `${grafs.texto}, píxel ${grosor.toFixed(2)}` }), () => { if (!grafs.elegido && grafs.bajar()) { cambiar(); registro.evento(`va lento: gráficos ${grafs.texto}`); } }, (t) => registro.medido(t), () => registro.texto(), [
    ...[['árboles', 'hojas'], ['pasto', 'pasto'], ['río', 'río']].map(([nombre, k]): Parte => ({ nombre, apagar: (si) => { if (si) apagado.add(k); else apagado.delete(k); mostrar('todo'); } })),
    { nombre: 'sombra de contacto', apagar: (si) => { pix.contacto = !si; } },
    { nombre: 'mover sombras', apagar: (si) => { sombrasQuietas = si; } },
    { nombre: 'la mitad de los puntos', apagar: (si) => { mitad = si ? Math.SQRT2 : 1; ajustar(); } },
  ]);

  let antes = '';
  addEventListener('resize', ajustar); addEventListener('orientationchange', () => setTimeout(ajustar, 300));
  /** Pone en marcha los gráficos elegidos, sin volver a cargar la página. */
  const aplicar = () => {
    alivio.empezar(); // lo que hizo falta en unos gráficos no sirve para otros
    const { trabajo: q, mejorado } = grafs; U.uReal.value = mejorado ? 1 : 0;
    const tipo = mejorado && q.fino ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    if (sc.mapSize.x !== q.sombra || gl.shadowMap.type !== tipo) { gl.shadowMap.type = tipo; sc.mapSize.set(q.sombra, q.sombra); sc.map?.dispose(); sc.map = null; }
    pasto.cantidad(q.pasto); detalleDeArboles(q.detalle); agua.calidad(q.reflejo); agua.detallar(mejorado && q.fino); plantas.detallar(mejorado && q.fino); brotes.detallar(mejorado && q.fino); if (mejorado && q.fino && !U.uPies.value) { U.uPies.value = mapaDePies(mapa); U.uPiesCaja.value.set(-mapa.borde, -mapa.borde, mapa.ancho + 2 * mapa.borde, mapa.alto + 2 * mapa.borde); } if (mejorado && q.fino) void traerFinas(r); edificios.detallar(mejorado && q.fino); edificios.rehacer(a); ultimo.x = 1e9; ajustar();
  };
  aplicar();

  const botonEstacion = pedir('estacion');
  /** La estación sale de la fecha. El botón de prueba las muestra una por una y al final vuelve a la de verdad. */
  const ponerEstacion = (i: number | null) => { amb.forzada = i !== null && i < ESTACIONES.length ? i : null; const sigue = amb.forzada === null ? 0 : amb.forzada + 1; botonEstacion.textContent = `Ver: ${(ESTACIONES[sigue] ?? 'la de ahora').toLowerCase()}`; };
  botonEstacion.onclick = () => ponerEstacion(amb.forzada === null ? 0 : amb.forzada + 1); ponerEstacion(null); amb.actualizar(0, a.hora, 1, mezclaDe(a.tick));
  pedir('girar').onclick = () => cam.girar();
  pedir('medir').onclick = () => { pedir('opciones').hidden = true; medidor.medir(); };
  // La semilla la elige la página, no la simulación.
  const otra = () => { guardado.empezarDeNuevo(); try { localStorage.setItem('aldea-semilla', String(1 + Math.floor(Math.random() * 9998))); } catch { /* sin permiso */ } location.reload(); };
  const prueba = pedir('prueba'); if (inicio) { prueba.textContent = 'Volver a mi aldea'; pedir('prueba-dice').textContent = 'Esta es la aldea de prueba. La tuya te espera como la dejaste'; }
  prueba.onclick = () => { guardado.ya(a); location.search = inicio ? '' : '?prueba=otono'; };
  let seguro = 0;
  pedir('de-nuevo').onclick = (e) => {
    const b = e.currentTarget as HTMLElement; if (Date.now() - seguro > 4000) { seguro = Date.now(); b.textContent = '¿Seguro? Se borra esta aldea. Tocá otra vez'; setTimeout(() => { b.textContent = 'Empezar de nuevo'; }, 4000); return; }
    otra();
  };
  pedir('registro').onclick = async (e) => { const b = e.currentTarget as HTMLElement; b.textContent = (await copiar(registro.texto())) ? 'Copiado' : 'No se pudo copiar'; setTimeout(() => { b.textContent = 'Copiar registro'; }, 2000); };
  controles = new Controles(a, cam, gente, fantasma, mapa.altura, (t) => registro.evento(t), (que) => registro.toque(que), grafs, () => { registro.evento(`gráficos: ${grafs.texto}`); cambiar(); });
  registro.equipo(gl.getContext(), () => `${grafs.texto}, píxel ${grosor.toFixed(2)}, dibujo ${pix.destino.width}x${pix.destino.height}`);
  controles.alEmpezarOtra = otra; controles.mirando = () => amb.forzada;
  if (vuelve.aviso) controles.avisar(vuelve.aviso, 4000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardado.ya(a); }); addEventListener('pagehide', () => guardado.ya(a));

  let previo = performance.now(), cuadro = 0, reloj = 0, resto = 0, cambios = -1, sombraVieja = false, ultimaSombra = -99, revisado = 0, antesTri = 0, antesCpu = 0, previoSombras = false, previoReflejo = false, previoTicks = 0, previoMovio = false, obras = '', reflejoViejo = true, ultimoReflejo = -9;
  const ubicar = () => {
    cam.colocar(); cam.cam.getWorldDirection(U.uOjo.value).negate(); U.uZoom.value = cam.distancia;
    U.uCentro.value.set(cam.centro.x - Math.sin(cam.giro) * cam.distancia * 0.09, cam.centro.z - Math.cos(cam.giro) * cam.distancia * 0.09);
  };
  const elegir = () => { plantas.elegir(cam.cam, cam.distancia); brotes.elegir(cam.cam, cam.distancia); edificios.elegir(cam.cam, cam.distancia, grafs.trabajo.detalle[0] * 0.8); pasto.elegir(cam.cam, cam.distancia); };
  const reflejo = () => { mostrar('reflejo'); agua.reflejar(gl, escena, cam.cam, cam.giro, (caja) => plantas.elegirReflejo(caja)); mostrar('todo'); };
  const dibujar = (ahora: number) => {
    requestAnimationFrame(dibujar);
    const ms = ahora - previo, dt = Math.min(0.1, ms / 1000); previo = ahora; cuadro++;
    const inicio = performance.now(); gl.info.reset();
    // El tiempo entre cuadros corresponde al trabajo del cuadro anterior.
    registro.cuadro({ ms, cpu: antesCpu, sombras: previoSombras, reflejo: previoReflejo, ticks: previoTicks, movio: previoMovio, zoom: cam.distancia, triangulos: antesTri });
    medidor.cuadro(ms); if (grafs.mejorado && !preparando && !medidor.fijo && !parametros.has('graficos') && alivio.cuadro(ms)) ajustar();
    // La simulación avanza de a ticks enteros; el dibujo completa el movimiento entre uno y otro.
    const c = controles!, ritmo = c.ritmo; resto += dt * TICKS * ritmo; let ticks = 0;
    while (resto >= 1 && ticks < 12) { a.avanzar(); resto--; ticks++; }
    if (resto >= 1) resto = 0.99;
    reloj += dt * ritmo; guardado.revisar(a, ms);
    if (ticks && a.tick - revisado >= 10) { revisado = a.tick; registro.revisar(); }
    // Las sombras se renuevan cuando cambia algo grande; cada pieza de una obra se ve enseguida, pero su sombra espera a que termine la etapa.
    if (a.cambios !== cambios) { cambios = a.cambios; piedras.actualizar(a); plantas.sacar(a, true); sombraVieja = true; }
    const poniendo = a.gente.map((g) => (g.accion.tipo === 'construir' ? g.accion.pieza : g.accion.tipo === 'socorrer' ? 'ayuda' : '')).join(), firma = `${a.cambios} ${a.avances} ${poniendo}`;
    if (firma !== obras) { obras = firma; edificios.rehacer(a); edificios.elegir(cam.cam, cam.distancia, grafs.trabajo.detalle[0] * 0.8); pisadas.pintar(a); if (U.uRio.value) reflejoViejo = true; }
    if (ms < 1000 && brotes.actualizar(a)) brotes.elegir(cam.cam, cam.distancia); const cayo = plantas.caer(dt * ritmo); if (cayo === 2) sombraVieja = reflejoViejo = true;
    gente.dibujar(a, resto, reloj, c.elegido); edificios.poniendo(a, gente.lugar, resto); edificios.animar(reloj); peces.animar(reloj); c.actualizar(ms);
    const luz = amb.actualizar(dt, (a.hora + resto / TICKS_HORA) % 24, ritmo, mezclaDe(a.tick)), cambia = luz.estacion; if (cambia) brotes.tenir(); gente.sombrear(amb.directa); cam.actualizar(dt); ubicar();
    const clave = `${cam.cam.position.x.toFixed(3)},${cam.cam.position.y.toFixed(3)},${cam.cam.position.z.toFixed(3)},${cam.giro.toFixed(3)}`, movio = clave !== antes; antes = clave;
    if (movio || cambia || cayo) elegir();
    // Si cambió algo de la aldea, la sombra se renueva como mucho una vez cada medio segundo.
    const huboSombras = !sombrasQuietas && sombras(luz.sol || cambia || (sombraVieja && cuadro - ultimaSombra > 30)); if (huboSombras) { sombraVieja = false; ultimaSombra = cuadro; }
    let huboReflejo = false;
    if (cambia || !agua.alcanza(cam.cam, cam.giro)) reflejoViejo = true;
    // Nunca en el mismo cuadro que las sombras, para no juntar dos trabajos pesados.
    if (reflejoViejo && !huboSombras && cuadro - ultimoReflejo >= 3) {
      reflejoViejo = false; huboReflejo = true; ultimoReflejo = cuadro;
      reflejo();
    }
    pix.iluminar(amb.tinte, amb.noche, amb.sol.color, amb.bruma, edificios.encendidos, cam.centro, 0.93 + (0.07 / Math.max(1, ritmo / 3)) * Math.sin(Math.floor(reloj * 9) * 1.7));
    // Lo que sobró al ajustar la cámara a la grilla: en los gráficos altos se corre la imagen ya hecha, así no pierde nitidez.
    if (grafs.mejorado) { const k = grosor / (devicePixelRatio || 1); lienzo.style.transform = `translate3d(${(-cam.corre.x * k).toFixed(3)}px, ${(cam.corre.y * k).toFixed(3)}px, 0)`; }
    pix.dibujar(gl, escena, cam.cam, grafs.mejorado ? QUIETA : cam.corre);
    antesCpu = performance.now() - inicio; antesTri = gl.info.render.triangles; previoSombras = huboSombras; previoReflejo = huboReflejo; previoTicks = ticks; previoMovio = movio;
    medidor.trabajo(antesCpu);
  };
  // Lo que se dibuja por primera vez siempre tarda más: se hace una pasada por todo detrás de la pantalla de carga.
  const preparar = () => {
    const d = cam.distancia; plantas.preparando = true; const fuegos = edificios.encendidos; edificios.encender([new THREE.Vector3(cam.centro.x, 1, cam.centro.z)]); fantasma.mostrar('almacen', cam.centro.x, cam.centro.z, 'sur', true, [{ este: cam.centro.x, sur: cam.centro.z }]); preparando = true; gl.compile(escena, cam.cam);
    for (const x of [16, 42, 78]) { cam.distancia = x; ubicar(); elegir(); gente.dibujar(a, 0, 0, 0); sombras(true); reflejo(); pix.dibujar(gl, escena, cam.cam, cam.corre); }
    plantas.preparando = preparando = false; edificios.encender(fuegos); fantasma.ocultar(); cam.distancia = d; ubicar();
  };
  /** Cambia de gráficos y prepara todo en el momento: si no, el juego se frena la primera vez que se acerca la cámara. */
  function cambiar() { aplicar(); preparar(); sombras(true); controles?.remostrar(); }
  piedras.actualizar(a); plantas.sacar(a, false); edificios.rehacer(a); pisadas.pintar(a); brotes.actualizar(a); brotes.tenir(); preparar(); sombras(true); barra.style.width = '100%';
  requestAnimationFrame((t) => { previo = t; dibujar(t); requestAnimationFrame(() => { document.body.classList.add('lista'); registro.arranque(); }); });
  // Para las pruebas automáticas.
  Object.assign(window, { prueba: { forzarSombras: () => sombras(true), plantas, agua, edificios, aldea: a, gente, controles, guardado, registro, cam, pisadas, amb, ponerEstacion, gl, medidor, pix } });
}

empezar().catch((e) => { console.error(e?.stack ?? e); pedir('carga').textContent = `No se pudo abrir la escena. Sacá una captura de esto: ${e?.message ?? e}`; });
