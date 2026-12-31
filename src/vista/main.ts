import * as THREE from 'three';
import './estilo.css';
import { Acomodo } from './acomodo';
import { Despeje, type Tapado } from './despeje';
import { FUENTES, VIDA } from '../sim/cosas';
import { Juego, type Modo, type Sexo } from '../sim/juego';
import { type Mundo, zonaDe } from '../sim/mundo';
import { mezclaDe, TICKS, TICKS_HORA } from '../sim/reloj';
import { solDe, temperaturaDe } from '../sim/frio';
import { Agua } from './agua';
import { Ambiente, ESTACIONES, U } from './ambiente';
import { Camara } from './camara';
import { Cambios } from './cambios';
import { Campo } from './campo';
import { Cota, Cuestas, Desnivel } from './cuestas';
import { Controles } from './controles';
import { Alivio, Graficos } from './graficos';
import { Guardado } from './guardado';
import { Hud } from './hud';
import { Medidor, type Parte } from './medidor';
import { Estela } from './estela';
import datosJuego from '../datos/juego.json';
import { Huellas, Polvo, SenderosVista } from './huellas';
import { Escurre, secado } from './escurre';
import { Vaho } from './vaho';
import { Radial } from './radial';
import { Apuro } from './apuro';
import { Toque } from './toque';
import { Gotas } from './gotas';
import { Virutas } from './virutas';
import { SombraPropia } from './sombra';
import { Roce } from './roce';
import { Fantasma, Obras } from './obras';
import { sueloDe } from './pasos';
import { Personaje } from './personaje';
import { Pixeles } from './pixeles';
import { Menu } from './menu';
import { Brotes, detalleDeArboles, Piedras, Plantas } from './plantas';
import { cargar, traerFinas } from './recursos';
import { copiar, Registro } from './registro';
import { Retrato } from './retrato';
import { ALCANCE_SOMBRA, prepararSombras } from './sombras';
import { crearPasto, Terreno } from './terreno';
import { Zonas } from './zonas';

const pedir = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const parametros = new URLSearchParams(location.search);
const QUIETA = new THREE.Vector2(), TODO = new THREE.Vector4(0, 0, 1, 1);
/** Cuántas veces más rápido pasa el tiempo mientras duerme. */
const SUENO = 30;
/** Estación sin bayas en los arbustos. */
const INVIERNO = ESTACIONES.length - 1;

let juego: Juego | null = null;
// Lo primero de todo, para que también anote lo que falle al abrir.
const registro = new Registro(() => juego);
const respiro = () => new Promise((ok) => setTimeout(ok, 0));

async function empezar() {
  const barra = pedir('avance'), avance = (k: number) => { barra.style.width = `${k * 100}%`; };
  const lienzo = pedir<HTMLCanvasElement>('escena');
  const gl = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  const r = await cargar((x) => avance(x * 0.6));
  await new Promise((ok) => setTimeout(ok, 30));

  prepararSombras(); const pix = new Pixeles();
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false;
  gl.info.autoReset = false;

  // Con ?semilla=N se prueba un mundo sin tocar la partida guardada. Con "lugar=este,sur" se empieza en otro lado y con "sexo" no se pregunta: son para las pruebas automáticas.
  const pedida = Number(parametros.get('semilla')), guardado = new Guardado(!pedida), vuelve = guardado.cargar(), yaElegido = (['mujer', 'hombre'] as Sexo[]).find((x) => x === parametros.get('sexo'));
  const modoPedido = (['normal', 'permanente', 'paseo'] as Modo[]).find((x) => x === parametros.get('modo')) ?? 'normal';
  // La semilla la elige la página, no la simulación.
  let j = vuelve.juego ?? new Juego(pedida || 1 + Math.floor(Math.random() * 999999), yaElegido ?? 'mujer', undefined, modoPedido); const mundo: Mundo = j.mundo, lugar = parametros.get('lugar')?.split(',').map(Number);
  if (lugar?.length === 2 && lugar.every(Number.isFinite)) { const p = j.persona; for (let i = 0; i < 4000; i++) { const e = lugar[0] + Math.sin(i * 2.4) * Math.sqrt(i), s = lugar[1] + Math.cos(i * 2.4) * Math.sqrt(i); if (!j.libre(e, s) || mundo.altura(e, s) < 0.2) continue; p.este = p.antesEste = e; p.sur = p.antesSur = s; break; } }
  juego = j;
  const escena = new THREE.Scene(), amb = new Ambiente(escena);
  const campo = new Campo(), cuestas = new Cuestas(), terreno = new Terreno(r), agua = new Agua(r), plantas = new Plantas(r), piedras = new Piedras(r), brotes = new Brotes(r), zonas = new Zonas(mundo, campo, cuestas, terreno, agua, plantas, piedras, brotes, new Cambios(() => j)), pasto = crearPasto(campo, zonas.lista);
  /** La altura del suelo tal como se lo dibuja. */
  const altura = (e: number, s: number) => (zonas.lista(e, s, e, s) ? campo.en(e, s, 0) : mundo.altura(e, s));
  const desnivel = new Desnivel(altura), cota = new Cota();
  const obras = new Obras(altura, r), fantasma = new Fantasma(altura);
  const vaho = new Vaho(), virutas = new Virutas(), sombra = new SombraPropia((e, s) => personaje.sombraEn(e, s)), escurre = new Escurre(), huellas = new Huellas(escurre), senderos = new SenderosVista(), polvo = new Polvo(), gotas = new Gotas((e, s) => personaje.sombraEn(e, s));
  const personaje = new Personaje(sueloDe(() => mundo, altura), r), estela = new Estela(gl), roce = new Roce(), cam = new Camara(altura);
  personaje.grupo.traverse((o) => { if (!o.renderOrder) o.renderOrder = 0.7; });
  escena.add(terreno.grupo, pasto.grupo, plantas.visibles, plantas.sombras, plantas.reflejos, piedras.grupo, agua.grupo, brotes.grupo, obras.grupo, personaje.grupo, personaje.siluetas, estela.gotas, vaho.malla, virutas.malla, sombra.parche, huellas.malla, polvo.malla, gotas.grupo);
  let preparando = false, elegida = false;
  const apagado = new Set<string>(); // solo al medir por partes
  /** La muestra de lo que se va a construir: no hace sombra ni se refleja. */
  const cuerpos = new THREE.Group(); cuerpos.add(fantasma.grupo); escena.add(cuerpos);
  /** Qué se dibuja en cada pasada: la pantalla, las sombras o el reflejo. */
  const mostrar = (que: 'todo' | 'sombra' | 'reflejo') => {
    const todo = que === 'todo'; brotes.grupo.visible = terreno.grupo.visible = estela.gotas.visible = virutas.malla.visible = huellas.malla.visible = polvo.malla.visible = gotas.grupo.visible = sombra.parche.visible = personaje.grupo.visible = personaje.siluetas.visible = todo;
    pasto.grupo.visible = todo && !apagado.has('pasto'); plantas.visibles.visible = todo && !apagado.has('hojas') && (elegida || preparando); /* al elegir, ningún árbol tapa los cuerpos */ agua.grupo.visible = todo && !apagado.has('río');
    plantas.sombras.visible = que === 'sombra'; plantas.reflejos.visible = que === 'reflejo'; piedras.grupo.visible = que !== 'reflejo' || !!U.uRio.value; // el río detallado también refleja las piedras
    obras.grupo.visible = que !== 'reflejo'; cuerpos.visible = todo; if (que !== 'sombra') { piedras.reponer(); obras.reponer(); }
  };
  mostrar('todo');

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
  /** Deja listo lo que rodea a un lugar y lleva la vista ahí. */
  const saltarA = (e: number, s: number) => { for (const _ of zonas.asegurar(e, s)); cam.irA(e, s); desnivel.olvidar(); ubicar(); pasto.vaciar(); while (pasto.trabajar(cam.distancia)); antes = ''; ultimo.x = 1e9; };
  const retrato = new Retrato(gl, escena, amb, personaje);
  let base = { ...zonas.cuenta };
  const textoZonas = (de = { hechas: 0, ms: 0, peorZona: 0, peorParte: 0, tarde: 0 }) => { const c = zonas.cuenta, n = c.hechas - de.hechas; return `${n} nuevas, ${n ? ((c.ms - de.ms) / n).toFixed(1) : '-'} ms cada una (peor ${c.peorZona.toFixed(0)}, peor parte ${c.peorParte.toFixed(0)}), ${c.tarde - de.tarde} llegaron tarde, ${zonas.cuantas} en memoria`; };
  registro.zonasTexto = () => textoZonas();
  const medidor = new Medidor(cam, () => ({ triangulos: gl.info.render.triangles, llamadas: gl.info.render.calls, dibujo: `${grafs.texto}, píxel ${grosor.toFixed(2)}` }), { texto: () => textoZonas(base), empezar: () => { base = { ...zonas.cuenta }; zonas.cuenta.peorZona = zonas.cuenta.peorParte = 0; }, volver: (x, z) => saltarA(x, z) }, () => { if (!grafs.elegido && grafs.bajar()) { cambiar(); registro.evento(`va lento: gráficos ${grafs.texto}`); } }, (t) => registro.medido(t), () => registro.texto(), [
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
    const { trabajo: q, mejorado } = grafs, fino = mejorado && q.fino; U.uReal.value = mejorado ? 1 : 0;
    const tipo = fino ? THREE.BasicShadowMap : THREE.PCFShadowMap;
    if (sc.mapSize.x !== q.sombra || gl.shadowMap.type !== tipo) { gl.shadowMap.type = tipo; sc.mapSize.set(q.sombra, q.sombra); sc.map?.dispose(); sc.map = null; }
    pasto.cantidad(q.pasto); detalleDeArboles(q.detalle); agua.calidad(q.reflejo); agua.detallar(fino); plantas.detallar(fino); brotes.detallar(fino); obras.detallar(fino); zonas.conPies(fino); if (fino) void traerFinas(r); ultimo.x = 1e9; ajustar();
  };

  const botonEstacion = pedir('estacion');
  /** La estación sale de la fecha. El botón de prueba las muestra una por una y al final vuelve a la de verdad. */
  const ponerEstacion = (i: number | null) => { amb.forzada = i !== null && i < ESTACIONES.length ? i : null; const sigue = amb.forzada === null ? 0 : amb.forzada + 1; botonEstacion.textContent = `Ver: ${(ESTACIONES[sigue] ?? 'la de ahora').toLowerCase()}`; };
  botonEstacion.onclick = () => ponerEstacion(amb.forzada === null ? 0 : amb.forzada + 1); ponerEstacion(null); amb.actualizar(0, j.hora, 1, mezclaDe(j.tick));
  pedir('medir').onclick = () => { controles.panel(false); medidor.medir(j.persona.mira); };
  let seguro = 0;
  pedir('de-nuevo').onclick = (e) => {
    const b = e.currentTarget as HTMLElement; if (Date.now() - seguro > 4000) { seguro = Date.now(); b.textContent = '¿Seguro? Se borra esta partida. Tocá otra vez'; setTimeout(() => { b.textContent = 'Empezar de nuevo'; }, 4000); return; }
    guardado.empezarDeNuevo(); location.reload();
  };
  pedir('registro').onclick = async (e) => { const b = e.currentTarget as HTMLElement; b.textContent = (await copiar(registro.texto())) ? 'Copiado' : 'No se pudo copiar'; setTimeout(() => { b.textContent = 'Copiar registro'; }, 2000); };
  const acomodo = new Acomodo(), controles = new Controles(() => j, cam, grafs, lienzo, acomodo); controles.mirando = () => amb.forzada; const hud = new Hud(() => j, cam); controles.alGirarRueda = (d) => hud.llevo.rueda(d); hud.llevo.retratar = (c, l) => retrato.sacar(c, l); hud.llevo.examinar = (c, l, e) => retrato.examinar(c, l, e); hud.alAbrir = () => personaje.abrirMochila(j); hud.alGuardar = () => personaje.cerrarMochila(); hud.avisar = (t) => controles.avisar(t, 2200); hud.otraPartida = () => { guardado.empezarDeNuevo(); location.reload(); }; const menu = new Menu(() => j); hud.alMenu = () => { guardarYa(); controles.activo = false; menu.abrir(); }; menu.alSeguir = () => { controles.activo = true; }; menu.alEmpezar = hud.otraPartida; const toque = new Toque(() => j, cam, altura, (p) => plantas.hastaLasHojas(p)), radial = new Radial(() => j); controles.alTocar = () => { hud.panel(null); radial.cerrar(); }; radial.avisar = (t) => controles.avisar(t, 2600); const apuro = new Apuro(); radial.alAbrir = () => { hud.panel(null); toque.cerrar(); }; toque.alAbrir = (o) => hud.abrirObra(o); controles.alElegir = (x, y) => { if (elegida && !hud.planta && (!j.duerme || j.echado) && !j.muerto) toque.tocar(x, y); }; controles.alCambiarGraficos = () => { registro.evento(`gráficos: ${grafs.texto}`); cambiar(); };
  registro.equipo(gl.getContext(), () => `${grafs.texto}, píxel ${grosor.toFixed(2)}, dibujo ${pix.destino.width}x${pix.destino.height}`);
  const guardarYa = () => { if (elegida) guardado.ya(j); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) guardarYa(); }); addEventListener('pagehide', guardarYa);

  let previo = performance.now(), cuadro = 0, reloj = 0, resto = 0, sombraVieja = false, ultimaSombra = -99, antesTri = 0, antesCpu = 0, antesDibujo = 0, antesZona = 0, previoSombras = false, previoReflejo = false, previoTicks = 0, previoMovio = false, termino = false, reflejoViejo = true, ultimoReflejo = -9, vistas = 0, revisado = 0, bayas = -1;
  const ubicar = () => {
    cam.colocar(); cam.cam.getWorldDirection(U.uOjo.value).negate(); U.uZoom.value = cam.distancia; U.uPunto.value = (cam.distancia * 0.536) / pix.destino.height;
    U.uCentro.value.set(cam.centro.x - Math.sin(cam.giro) * cam.distancia * 0.09, cam.centro.z - Math.cos(cam.giro) * cam.distancia * 0.09);
  };
  /** Hasta dónde llega la vista, en metros, contando lo que asoma por abajo de los árboles altos. */
  const alcance = () => { const v = cam.vista(); return Math.hypot(v.ancho, v.fondo) + 4; };
  const epoca = () => (amb.forzada === null ? mezclaDe(j.tick) : { de: amb.forzada, a: amb.forzada, k: 1 }), daLaEpoca = () => { const m = epoca(), e = FUENTES.arbustos.estaciones!; return e[m.de] * (1 - m.k) + e[m.a] * m.k; };
  const cuantasBayas = () => { const m = epoca(); return (m.de === INVIERNO ? 0 : 1 - m.k) + (m.a === INVIERNO ? 0 : m.k); };
  /** Lo que tapa al personaje se borra. Al medir o al elegir personaje no hay nadie a quien destapar. */
  const despeje = new Despeje(), tapado: Tapado = { delante: 0, encima: 0, cerca: 0 }, nadaTapa: Tapado = { delante: 0, encima: 0, cerca: 0 };
  const despejar = (dt: number) => { const si = elegida && cam.activa; if (si && cuadro % 3 === 0) { plantas.tapan(personaje.lugar, U.uOjo.value, tapado); tapado.ladera = desnivel.empinada > 0.2; if (!tapado.delante && obras.tapan(j, personaje.lugar, U.uOjo.value)) tapado.delante = 1; } despeje.actualizar(dt, si ? tapado : nadaTapa, cam.distancia); despeje.poner(personaje.lugar, cam.centro.x, cam.centro.z); };
  const elegir = (zonasNuevas: boolean) => { plantas.elegir(cam.cam, cam.distancia); brotes.elegir(cam.cam, cam.distancia, cuantasBayas(), daLaEpoca()); piedras.elegir(cam.centro, alcance() + cam.distancia * 0.3, zonasNuevas); obras.elegir(cam.cam, cam.distancia, grafs.trabajo.detalle[0] * 0.8); pasto.elegir(cam.cam, cam.distancia); };
  const reflejo = () => { mostrar('reflejo'); Despeje.entero(() => agua.reflejar(gl, escena, cam.cam, (caja) => plantas.elegirReflejo(caja))); mostrar('todo'); };
  /** Cuánta luz hay, para que de noche no brille lo que no tiene luz propia. */ const claridad = () => { const l = amb.sol; return Math.min(1, 0.12 + (l.intensity * (l.color.r + l.color.g + l.color.b)) / 9); };
  /** Los segundos que pasaron en el juego: durmiendo o acelerando, más. */ const segundosDe = (dt: number, ticks: number) => (j?.dormido ? ticks / TICKS : dt * apuro.veces); let chorreaba = false;
  /** Lo rápido que se seca una mancha a pleno sol, y donde está el personaje. */ const secando = (): [number, number] => { const p = j.persona, g = temperaturaDe(j.tick), sol = solDe(j.tick); return [secado(g, sol), secado(g, sol * (1 - j.cuerpo.sombra), j.alFuego(p.este, p.sur))]; };
  const dibujar = (ahora: number) => {
    requestAnimationFrame(dibujar);
    const ms = ahora - previo, dt = Math.min(0.1, ms / 1000); previo = ahora; cuadro++;
    // La mochila tapa toda la pantalla: el juego espera y no hace falta dibujar el mundo.
    if (elegida && hud.llevo.abierta) { radial.cerrar(); if (toque.abierto) toque.cerrar(); controles.actualizar(ms); hud.actualizar(ms); return; }
    const inicio = performance.now(); gl.info.reset();
    // El tiempo entre cuadros corresponde al trabajo del cuadro anterior.
    registro.cuadro({ ms, cpu: antesCpu, dibujo: antesDibujo, sombras: previoSombras, reflejo: previoReflejo, zona: antesZona, ticks: previoTicks, movio: previoMovio, zoom: cam.distancia, triangulos: antesTri });
    medidor.cuadro(ms); if (grafs.mejorado && !preparando && !medidor.fijo && !parametros.has('graficos') && alivio.cuadro(ms)) ajustar();
    // La simulación avanza de a ticks enteros; el dibujo completa el movimiento entre uno y otro.
    let ticks = 0;
    if (elegida && !acomodo.abierto && !menu.abierto) { controles.mandar(); const rapido = j.dormido, tope = rapido ? 40 : 6 * apuro.veces; resto += dt * TICKS * (rapido ? SUENO : apuro.veces); while (resto >= 1 && ticks < tope) { j.avanzar(); resto--; ticks++; } if (rapido && !j.dormido) resto = 0; if (resto >= 1) resto = 0.99; guardado.revisar(j, ms); if (!j.muerto) termino = false; else if (!termino) { termino = true; guardarYa(); /* una sola vida: recargar la página no la devuelve */ } if (j.tick - revisado >= 30) { revisado = j.tick; registro.revisar(); } }
    controles.actualizar(ms); apuro.actualizar(ms, elegida ? j : null);
    // Al acelerar va más rápido todo lo del mundo, no solo la partida: el viento, el agua, el polvo y lo que se mueva. La cámara y los botones, no.
    const va = dt * apuro.veces; reloj += va;
    if (elegida) { personaje.pieza = obras.poniendo(j, personaje.lugar, j.persona.mira, resto); personaje.dibujar(j, resto, va, reloj); hud.actualizar(ms); const h = personaje.hachazo, x = h && j.mundo.zona(...(h.zona.split(',').map(Number) as [number, number]))[h.cosa as 'arboles'].find((q) => q.id === h.id); if (h && x) { virutas.saltar(h.este, h.alto, h.sur, h.ve, h.vs, h.cosa === 'arbustos', altura(h.este, h.sur)); plantas.temblar(h.zona, x.este, x.sur, -h.ve, -h.vs); } } else personaje.mostrar(parejas(), cam.giro, reloj, dt);
    if (elegida) { roce.actualizar(va, personaje.lugar, personaje.enAgua.ve, personaje.enAgua.vs); estela.actualizar(gl, va, personaje.enAgua, cam.distancia > 50); const lejos = cam.distancia > 50 || j.duerme || j.persona.nada; vaho.actualizar(va, cam.cam.quaternion, personaje.boca, j.persona.mira, personaje.pulmon, lejos ? 0 : personaje.nota.vaho, personaje.enAgua.ve, personaje.enAgua.vs); pix.nublar(j.duerme || j.muerto ? 0 : personaje.nota.nubla, reloj); }
    if (elegida) {
      const c = personaje.cayo, nieve = U.uNieve.value, carga = j.carga, peso = datosJuego.huellas.peso[j.persona.sexo] * (1 + datosJuego.huellas.carga * carga); const E = personaje.enAgua, pasa = segundosDe(dt, ticks), en = (q: { x: number; z: number }) => Object.assign(j.mundo.suelo(q.x, q.z), { sendero: senderos.gastado(q.x, q.z) });
      if (E.hondo > 0.03 || E.nado > 0.5) escurre.meter(E.hondo, personaje.estatura, E.nado > 0.5, j.persona.sexo); else { if (chorreaba && !j.persona.chorrea && personaje.ademanes.escurrido > 0) escurre.sacudir(); escurre.pasar(pasa, secando()[1], personaje.corre); } chorreaba = !!j.persona.chorrea;
      for (const q of personaje.pisadas) { const s = en(q); huellas.marcar(q, s, nieve, peso); if (!q.duro && s.orilla > 0) senderos.aplastar(q, carga); }
      if (c && (c.alto > 0.02 || c.arriba)) polvo.levantar(c.este, c.alto, c.sur, personaje.enAgua.ve, personaje.enAgua.vs, Math.min(1, c.fuerza / 4) * (c.arriba || j.mundo.barro(c.este, c.sur) > 0.3 ? 0.3 : 1), nieve > 0.45, claridad());
      if (cam.distancia < 60) { gotas.soltar(personaje.ademanes.gotas); gotas.soltar(personaje.chorrear(va, escurre)); }
      for (const q of personaje.plantados()) huellas.quieto(q, en(q), nieve, peso, pasa);
      senderos.actualizar(va, j.senderos, j.tick, personaje.lugar.x, personaje.lugar.z);
    }
    { const [abierto, aca] = elegida ? secando() : [1, 1], pasa = segundosDe(dt, ticks); huellas.actualizar(pasa, abierto, aca); gotas.actualizar(va, claridad(), (aca * pasa) / Math.max(va, 1e-3)); } polvo.actualizar(va, cam.cam.quaternion); virutas.actualizar(va); const tiembla = plantas.sacudir(va), cambioMundo = refrescar(va); obras.animar(reloj); mostrarPlanta();
    if (elegida && Math.hypot(personaje.lugar.x - cam.centro.x, personaje.lugar.z - cam.centro.z) > 60 && cam.activa) saltarA(j.persona.este, j.persona.sur);
    const luz = amb.actualizar(va, (j.hora + resto / TICKS_HORA) % 24, 1, mezclaDe(j.tick)), cambia = luz.estacion; if (cambia) brotes.tenir();
    const xx = cam.centro.x, zz = cam.centro.z, p = j.persona; if (elegida) cam.actualizar(dt, personaje.lugar.x, personaje.lugar.z, (p.este - p.antesEste) * TICKS, (p.sur - p.antesSur) * TICKS); ubicar(); despejar(dt); if (hud.hayPanel || hud.planta || j.muerto) radial.cerrar(); radial.actualizar(ms); if (toque.abierto) { if (hud.hayPanel || hud.planta || (j.duerme && !j.echado) || j.muerto) toque.cerrar(); else toque.actualizar(ms); }
    // Las zonas nuevas se preparan de a poco; el pasto, con el tiempo que sobra.
    const tz = zonas.trabajar(cam.centro.x, cam.centro.z, dt ? (cam.centro.x - xx) / dt : 0, dt ? (cam.centro.z - zz) / dt : 0, alcance(), ms > 24), pastoNuevo = tz.ms < 1 && pasto.trabajar(cam.distancia); if (tz.cambio) sombraVieja = true;
    const clave = `${cam.cam.position.x.toFixed(3)},${cam.cam.position.y.toFixed(3)},${cam.cam.position.z.toFixed(3)},${cam.distancia.toFixed(2)}`, movio = clave !== antes, b = Math.round(cuantasBayas() * 14) * 100 + Math.round(daLaEpoca() * 40); antes = clave;
    if (cambioMundo) sombraVieja = true; if (movio || cambia || tz.cambio || pastoNuevo || cambioMundo || tiembla || b !== bayas) { bayas = b; elegir(tz.cambio || cambioMundo); }
    // Si llegó una zona, su sombra se agrega cuando toque rehacerlas: como mucho una vez cada medio segundo.
    const huboSombras = !sombrasQuietas && sombras(luz.sol || cambia || (sombraVieja && cuadro - ultimaSombra > (tumbando ? 3 : 30))); if (huboSombras) { sombraVieja = false; ultimaSombra = cuadro; }
    let huboReflejo = false;
    if (cambia || tz.cambio || !agua.alcanza(cam.cam)) reflejoViejo = true;
    // Nunca en el mismo cuadro que las sombras, para no juntar dos trabajos pesados. Sin río a la vista no hace falta.
    if (reflejoViejo && !huboSombras && cuadro - ultimoReflejo >= 3 && agua.aLaVista(cam.cam)) { reflejoViejo = false; huboReflejo = true; ultimoReflejo = cuadro; reflejo(); }
    desnivel.actualizar(dt, cam.centro.x, cam.centro.z); desnivel.niebla(amb.bruma, pix.bajo); cam.aleja = elegida ? desnivel.aleja : 1;
    { const { x, z } = personaje.lugar, h = (e: number, s: number) => altura(x + e, z + s), este = (h(1.6, 0) - h(-1.6, 0)) / 3.2, sur = (h(0, 1.6) - h(0, -1.6)) / 3.2, c = Math.cos(cam.giro), s = Math.sin(cam.giro); desnivel.empinada = Math.hypot(este, sur); cota.actualizar(ms, elegida && !p.nada, h(0, 0), este * c - sur * s, -(este * s + sur * c)); }
    pix.iluminar(amb.tinte, amb.noche, amb.sol.color, amb.bruma, obras.encendidos, cam.centro, 1 + 0.07 * Math.sin(reloj * 9) + 0.05 * Math.sin(reloj * 5.3));
    // Lo que sobró al ajustar la cámara a la grilla: en los gráficos altos se corre la imagen ya hecha, así no pierde nitidez.
    if (grafs.mejorado) { const k = grosor / (devicePixelRatio || 1); lienzo.style.transform = `translate3d(${(-cam.corre.x * k).toFixed(3)}px, ${(cam.corre.y * k).toFixed(3)}px, 0)`; }
    if (elegida) pix.enfocar(personaje.caja(cam.cam), grafs.mejorado ? 1.1 / (grosor / (devicePixelRatio || 1)) : 1); else pix.enfocar(TODO, grafs.mejorado ? 1.1 / (grosor / (devicePixelRatio || 1)) : 1);
    sombra.actualizar(gl, personaje.bultos, elegida ? personaje.lugar : centroPareja.set(j.persona.este, altura(j.persona.este, j.persona.sur), j.persona.sur), amb, elegida ? 1.3 : 2.6, cam.distancia > 60 ? 0 : 1 - THREE.MathUtils.smoothstep(personaje.enAgua.hondo, 0.05, 0.4), personaje.pisan());
    cuestas.actualizar(gl); const pinta = performance.now(); pix.dibujar(gl, escena, cam.cam, grafs.mejorado ? QUIETA : cam.corre); antesDibujo = performance.now() - pinta;
    antesCpu = performance.now() - inicio; antesTri = gl.info.render.triangles; antesZona = tz.ms; previoSombras = huboSombras; previoReflejo = huboReflejo; previoTicks = ticks; previoMovio = movio; vistas++;
    medidor.trabajo(antesCpu);
  };
  /** Vuelve a dibujar lo que cambió en el mundo y mueve los árboles que caen. Devuelve si cambió algo. */
  const vistas1 = new Map<string, number>(); let deQuien: Juego | null = null, repaso = 0, vuelta = 0, tumbando = false;
  const refrescar = (dt: number): boolean => {
    let cambio = false; if (deQuien !== j) { deQuien = j; vistas1.clear(); }
    const c = plantas.caer(dt); tumbando = c.movio; for (const k of new Set(c.fin)) zonas.cayo(k);
    for (const [k, v] of j.tocadas) if (vistas1.get(k) !== v) { vistas1.set(k, v); if (zonas.refrescar(k)) cambio = true; }
    // Lo que se repone solo no avisa: se repasa de a una zona por vez.
    if ((repaso += dt) > 0.5) { repaso = 0; const l = Object.keys(j.cambios); if (l.length && zonas.refrescar(l[vuelta++ % l.length])) cambio = true; }
    return obras.rehacer(j) || cambio || c.movio || c.fin.length > 0;
  };
  /** Lo que se está por construir se ve adelante, verde si entra y rojo si no. */
  const mostrarPlanta = () => { const p = hud.planta; if (!p || !elegida) { fantasma.ocultar(); return; } const l = j.probarLugar(p.clave, p.orientacion); hud.ponerMotivo(l.motivo); fantasma.mostrar(p.clave, l.este, l.sur, p.orientacion, !l.motivo, j.siguiente); };
  const centroPareja = new THREE.Vector3();
  /** Los dos cuerpos para elegir, a los costados de donde se empieza. */
  const parejas = () => ([['mujer', -1.15], ['hombre', 1.15]] as [Sexo, number][]).map(([sexo, x]) => { const d = cam.alMundo(x, 0); return { sexo, este: j.persona.este + d.este, sur: j.persona.sur + d.sur }; });
  // Lo que se dibuja por primera vez siempre tarda más: se hace una pasada por todo detrás de la pantalla de carga, una cosa de cada tipo aunque no haya cerca.
  const preparar = () => {
    const d = cam.distancia, zx = zonaDe(cam.centro.x), zy = zonaDe(cam.centro.z), secar = agua.muestra(zx, zy); preparando = plantas.preparando = piedras.preparando = brotes.preparando = true; personaje.mostrar(parejas(), cam.giro, 0); estela.calentar(gl); obras.rehacer(j); obras.muestra(true, cam.centro.x, cam.centro.z); personaje.muestra(true, cam.centro.x, cam.centro.z); fantasma.mostrar('refugio', cam.centro.x, cam.centro.z, 'sur', true); gl.compile(escena, cam.cam);
    for (const x of [14, 30, 48]) { cam.distancia = x; ubicar(); while (pasto.trabajar(x)); elegir(true); sombras(true); reflejo(); cuestas.actualizar(gl); pix.dibujar(gl, escena, cam.cam, cam.corre); }
    preparando = plantas.preparando = piedras.preparando = brotes.preparando = false; secar(); obras.muestra(false); personaje.muestra(false); fantasma.ocultar(); cam.distancia = d; ubicar(); elegir(true); reflejoViejo = true; antes = '';
  };
  /** Cambia de gráficos y prepara todo en el momento: si no, el juego se frena la primera vez que se acerca la cámara. */
  function cambiar() { aplicar(); preparar(); sombras(true); }

  cam.irA(j.persona.este, j.persona.sur); let pintado = performance.now(); for (const k of zonas.asegurar(j.persona.este, j.persona.sur)) if (performance.now() - pintado > 60) { avance(0.6 + k * 0.3); await respiro(); pintado = performance.now(); }
  cam.irA(j.persona.este, j.persona.sur); aplicar(); brotes.tenir(); await respiro(); preparar(); sombras(true); avance(1);
  let modo: Modo = modoPedido; const modos = pedir('modos'); modos.innerHTML = VIDA.modos.map((m) => `<button data-modo="${m.clave}" class="${m.clave === modo ? 'si' : ''}"><b>${m.nombre}</b><small>${m.detalle}</small></button>`).join('');
  modos.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-modo]'); if (!b) return; modo = b.dataset.modo as Modo; for (const x of modos.children) x.classList.toggle('si', x === b); };
  const arrancar = (sexo: Sexo) => { if (elegida) return; if (!vuelve.juego && (j.persona.sexo !== sexo || j.modo !== modo)) juego = j = new Juego(j.semilla, sexo, mundo, modo); elegida = controles.activo = true; mostrar('todo'); document.body.classList.remove('eligiendo'); pedir('elegir').hidden = true; cam.zoom(1); cam.irA(j.persona.este, j.persona.sur); guardarYa(); };
  if (vuelve.juego || yaElegido) arrancar(j.persona.sexo);
  else { document.body.classList.add('eligiendo'); pedir('elegir').hidden = false; cam.distancia = 8.5; for (const b of document.querySelectorAll<HTMLElement>('[data-sexo]')) b.onclick = () => arrancar(b.dataset.sexo as Sexo); }
  requestAnimationFrame((t) => { previo = t; dibujar(t); requestAnimationFrame(() => { document.body.classList.add('lista'); registro.arranque(); if (vuelve.aviso) controles.avisar(vuelve.aviso, 8000); }); });
  // Para las pruebas automáticas.
  Object.assign(window, { prueba: { hud, menu, acomodo, toque, radial, obras, despeje, tapado, retrato, get juego() { return j; }, get vistas() { return vistas; }, zonas, plantas, agua, pasto, personaje, huellas, escurre, controles, guardado, registro, cam, amb, ponerEstacion, gl, medidor, pix, saltarA, sombras: () => sombras(true) } });
}

empezar().catch((e) => { console.error(e?.stack ?? e); pedir('carga').textContent = `No se pudo abrir la escena. Sacá una captura de esto: ${e?.message ?? e}`; });
