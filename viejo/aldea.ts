import datos from '../datos/aldea.json';
import calendario from '../datos/calendario.json';
import datosMapa from '../datos/mapa.json';
import nombres from '../datos/nombres.json';
import { Azar } from './azar';
import { buscarCamino, Grilla, Punto, suavizar } from './caminos';
import { CELDA, crearMapa, Mapa, sePuedePisar } from './mapa';
import { celdasTapadas, costoHasta, etapaDe, evaluarLugar, Lugar, lugarDePieza, medidas, puestosDe, totalPiezas, zonasDe } from './obras';
import { conservaDe, entreEstaciones, frioDe, frioDeNoche } from './frio';
import { diaDe, ESTACIONES, fechaDe, horaDe, TICKS, TICKS_DIA, TICKS_HORA } from './reloj';

/**
 * La aldea en tiempo real, sin gráficos. Avanza de a un tick de duración fija y solo cambia por las órdenes.
 * Misma semilla y mismas órdenes en los mismos ticks: mismo resultado, a cualquier velocidad.
 */
export { TICKS } from './reloj';
export type Sexo = 'mujer' | 'hombre';
export type Orientacion = 'norte' | 'sur' | 'este' | 'oeste';
export type Cantidades = Record<string, number>;
/** Los grupos en que se muestra lo guardado. */
export const GRUPOS = datos.grupos as { clave: string; nombre: string }[];
export interface Material { clave: string; nombre: string; /** Si no tiene, va con las materias primas. */ grupo?: string; detalle?: string; /** Cuánta hambre saca cada unidad. */ alimento?: number; /** Días que dura en el acopio. */ dura?: number; /** Horas de fuego que da cada unidad, a pleno. */ combustible?: number }
export interface Faena { clave: string; nombre: string; corto: string; haciendo: string; material: string; habilidad: string; segundos: number; /** Cuánto rinde en cada estación. */ ritmo?: number[]; fuentes: string[]; /** Quien se está muriendo de hambre lo come en el lugar. */ seComeAhi?: boolean }
/** Una parte de la obra: se hace entera antes de pasar a la que sigue, y cada pieza la pone una persona. */
export interface Etapa { nombre: string; haciendo: string; gesto: string; /** Partes de la obra: desde [x, z] hasta [x, z], y cuántas piezas. De -1 a 1, mirando al sur. Sin esto, van en el medio. */ zonas?: number[][]; /** Las piezas van todo alrededor. */ anillo?: boolean; /** Hay que seguir el orden, porque una se apoya en otra. */ seguidas?: boolean; costo: Cantidades; piezas: number; /** Por pieza. */ segundos: number }
export interface TipoEdificio {
  clave: string; nombre: string; seccion: string; detalle?: string; ancho: number; alto: number; etapas: Etapa[]; /** La suma de las etapas. */ costo: Cantidades; habilidad?: string; alEmpezar?: boolean;
  /** Cuánto guarda de cada material, y cuántas veces más dura ahí la comida. */ capacidad?: number; conserva?: number;
  /** Lugares para dormir, y cuánto rinde al otro día quien durmió ahí. */ camas?: number; descanso?: number;
  /** Qué parte del frío deja pasar. */ abriga?: number;
  /** Alrededor se cena, se descansa, se calientan y se duerme si no hay cama. Gasta leña. */ fuego?: boolean;
}
export interface Seccion { clave: string; nombre: string; falta?: string }
interface Despeja { segundos: number; habilidad: string; haciendo: string; material?: string; unidades?: number; porEscala?: number }
export interface TipoFuente {
  nombre: string; unidad: string; /** Lista del mapa de la que sale, y qué celda ocupa si no deja pasar. */ lista?: 'arboles' | 'caidos' | 'piedras' | 'tocones' | 'arbustos' | 'juncos'; celda?: keyof typeof CELDA;
  /** Cuántos hay, en el agua y al alcance de la orilla. */ enElRio?: number; unidades: number[]; porEscala: number; seAgota: boolean; repone?: { dias: number; estaciones: number[] }; despeja: Despeja;
}

/** De dónde se saca un material. "indice" es su lugar en la lista del mapa. */
export interface Fuente {
  id: number; tipo: string; indice: number; celda: number; este: number; sur: number; queda: number; total: number;
  /** Lo que da al despejarla. */ rinde: number;
  /** Solo en las pilas del suelo: qué hay. */ material?: string;
  /** Ya no está en el mapa. */ fuera?: boolean;
}
export interface Edificio {
  id: number; clave: string; /** Centro, en metros: puede ser cualquier punto. */ este: number; sur: number; ancho: number; alto: number; orientacion: Orientacion;
  /** Materiales que ya llegaron. */ puesto: Cantidades; /** De 0 a 1. */ avance: number; terminado: boolean; /** Piezas que falta poner, en orden. */ faltan: number[];
  /** Lo que falta sacar del lugar antes de empezar. */ despejar: number[]; /** Si ya ocupa su lugar y no se puede pasar. */ firme: boolean;
  guarda: Cantidades; /** Parte de una unidad que ya se echó a perder. */ perdido: Cantidades;
  /** Solo en los fuegos: horas de leña que quedan, y si está prendido ahora. */ lena: number; prendido: boolean;
}
export interface Accion { tipo: 'nada' | 'esperar' | 'caminar' | 'juntar' | 'talar' | 'dejar' | 'tomar' | 'servirse' | 'comer' | 'descansar' | 'dormir' | 'construir' | 'avivar' | 'abrigarse' | 'socorrer' | 'caido'; falta: number; total: number; /** Edificio o pila donde lo hace, y qué va a buscar. */ edificio?: number; pila?: number; material?: string; /** Cuánto toma, si no es para una obra. */ cantidad?: number; /** Al construir: qué pieza pone y con qué gesto. */ pieza?: number; gesto?: string }
export type Rutina = 'trabajar' | 'comer' | 'descansar' | 'dormir' | 'abrigarse' | 'socorrer';
export type Causa = 'hambre' | 'frio';
export interface Aldeano {
  id: number; nombre: string; sexo: Sexo; edad: number;
  este: number; sur: number; antesEste: number; antesSur: number;
  /** Hacia dónde mira, en radianes: 0 es el sur y crece hacia el este. */
  mira: number;
  habilidades: Cantidades;
  /** Clave de una faena, "construir:<id>", o null si está libre. Comer y dormir no lo cambian. */
  trabajo: string | null;
  /** Fuente que se tocó a mano: empieza por ahí. */
  pedida: number | null; fuente: number | null; /** Lo que está juntando ahora, que puede no ser su trabajo. */ faena: string | null;
  lleva: { material: string; cantidad: number } | null;
  accion: Accion; camino: Punto[]; motivo: string; andado: number;
  /** Pieza de la obra que está por poner. */ pieza: number | null;
  /** En qué parte del día está. */ rutina: Rutina;
  /** Trabaja aunque sea hora de descansar, porque se lo pidieron: 0 no, 1 sí, 2 sí y ya había dormido casi todo. */ desvelo: 0 | 1 | 2;
  /** 100 es recién comido; 0, sin nada en la panza. */ saciedad: number;
  /** 100 es sin nada de frío; 0, helado. */
  calor: number;
  /** Baja mientras el hambre o el calor están en cero. */
  salud: number;
  /** Llegó a cero de salud: por qué, y hasta qué tick se lo puede salvar. */ caido: { causa: Causa; hasta: number } | null;
  /** A quién le está llevando ayuda. No cambia su trabajo. */ socorre: number | null;
  /** Cuánto rinde hoy según dónde durmió: 1 es bien descansado. */ descanso: number;
  /** Comida que fue a buscar para sí. */ vianda: { material: string; cantidad: number } | null;
  /** Edificio donde duerme, y edificio en el que está metido ahora. */ casa: number | null; adentro: number | null;
}
export type Orden =
  | { tipo: 'trabajo'; aldeano: number; trabajo: string | null; fuente?: number }
  | { tipo: 'obra'; edificio: number; aldeano: number }
  /** Llevarle comida o leña a alguien que cayó. Después vuelve a su trabajo. */
  | { tipo: 'socorrer'; aldeano: number; caido: number }
  | { tipo: 'colocar'; clave: string; este: number; sur: number; orientacion: Orientacion }
  | { tipo: 'derribar'; edificio: number }
  /** Deja de trabajar en la hora de descanso, sin perder su trabajo. */
  | { tipo: 'descanso'; aldeano: number };
/** Algo que pasó y conviene contar. Los importantes frenan la noche acelerada. */
export interface Aviso { numero: number; tick: number; clave: string; texto: string; importante: boolean; edificio?: number; aldeano?: number }
/** Algo que está frenado ahora y se arregla decidiendo. */
export interface Problema { clave: 'libre' | 'sin-gente' | 'falta' | 'lleno' | 'hambre' | 'sin-camino' | 'frio' | 'salud' | 'caido' | 'lena'; texto: string; edificio?: number; aldeano?: number; /** No se arregla solo. */ grave?: boolean }

export const FAENAS: Faena[] = datos.faenas;
export const MATERIALES: Material[] = datos.materiales;
export const HABILIDADES: Record<string, string> = datos.nombresHabilidades;
export const TIPOS_FUENTE = datos.fuentes as unknown as Record<string, TipoFuente>;
export const completar = (t: Omit<TipoEdificio, 'costo'>): TipoEdificio => ({ ...t, costo: costoHasta(t as TipoEdificio, t.etapas.length) });
export const EDIFICIOS = (datos.edificios as unknown as TipoEdificio[]).map(completar);
export const SECCIONES: Seccion[] = datos.secciones;
export const VELOCIDADES = datos.velocidades;
export const VELOCIDAD_NOCHE = datos.velocidadNoche;
export const CARGA_MAXIMA = datos.cargaMaxima;
export const tipoEdificio = (clave: string): TipoEdificio => EDIFICIOS.find((e) => e.clave === clave)!;
export const material = (clave: string): Material => MATERIALES.find((m) => m.clave === clave)!;
export interface Muerte { nombre: string; edad: number; tick: number; causa: string; este: number; sur: number }
/** Comienzos preparados, para probar una parte del año sin jugar todo lo anterior. */
export const ATAJOS = datos.atajos as Record<string, { dia: number; edificios: string[]; guarda: Cantidades; habilidad: number }>;
const { jornada: JORNADA, hambre: HAMBRE, sueno: SUENO, frio: FRIO, fuego: FUEGO, salud: SALUD } = datos;
/** Horas que faltan hasta que se levantan. */
const hastaElAlba = (h: number) => (JORNADA.despierta - h + 24) % 24;
/** Estos sacan sus números de la primera serie de azar; los que se sumaron después, de otra. Así las partidas de la etapa 2 se repiten igual. */
const PRIMEROS = ['arbol', 'tronco', 'piedra'];
const nada = (): Accion => ({ tipo: 'nada', falta: 0, total: 0 });
const minuscula = (s: string) => s[0].toLowerCase() + s.slice(1);

export class Aldea implements Grilla {
  readonly mapa: Mapa; readonly ancho: number; readonly alto: number;
  readonly celdas: Uint8Array;
  readonly fuentes: Fuente[] = []; readonly edificios: Edificio[] = []; readonly gente: Aldeano[] = [];
  tick = 0;
  /** Todas las órdenes dadas, con su tick: alcanza para repetir la partida. */
  readonly registro: { tick: number; orden: Orden }[] = [];
  readonly avisos: Aviso[] = [];
  readonly muertes: Muerte[] = [];
  /** Frío de esta hora. */
  frio = 0;
  /** Cambia cada vez que se agota algo o se modifica un edificio, para que el dibujo se entere. */
  cambios = 0;
  /** Lo mismo para lo que crece o se junta sin hacer sombra: bayas y juncos. */
  brotes = 0;
  /** Y para cada pieza que se pone en una obra. */
  avances = 0;
  private tapadas = new Set<number>(); private fuenteEn = new Map<number, Fuente>(); private siguiente = 0; private numeroAviso = 0;

  constructor(readonly semilla: number, mapa?: Mapa, readonly inicio: string | null = null) {
    this.mapa = mapa ?? crearMapa(semilla); this.ancho = this.mapa.ancho; this.alto = this.mapa.alto; this.celdas = this.mapa.celdas.slice();
    const az = new Azar(semilla ^ 0x5bd1e995), az2 = new Azar(semilla ^ 0x1f83d9ab);
    for (const [tipo, t] of Object.entries(TIPOS_FUENTE)) if (t.lista) this.mapa[t.lista].forEach((p: { este: number; sur: number; escala: number }, indice: number) => {
      const celda = Math.floor(p.sur) * this.ancho + Math.floor(p.este), e2 = p.escala * p.escala, d = t.despeja;
      const total = Math.round((PRIMEROS.includes(tipo) ? az : az2).entre(t.unidades[0], t.unidades[1]) + t.porEscala * e2);
      if ((t.celda && this.celdas[celda] !== CELDA[t.celda]) || this.fuenteEn.has(celda)) return; // por ejemplo, piedras dentro del río
      const f: Fuente = { id: this.fuentes.length, tipo, indice, celda, este: p.este, sur: p.sur, queda: total, total, rinde: d.unidades === undefined ? -1 : Math.round(d.unidades + (d.porEscala ?? 0) * e2) };
      this.fuentes.push(f); this.fuenteEn.set(celda, f);
    });
    this.ponerPesqueros();
    for (const t of EDIFICIOS) if (t.alEmpezar) this.fundarAlEmpezar(t);
    const casa = this.edificios[0], pila = { mujer: [...nombres.mujer], hombre: [...nombres.hombre] } as Record<string, string[]>;
    datos.fundadores.forEach((f, id) => {
      const l = pila[f.sexo], este = casa.este + (id ? 1.2 : -1.2), sur = casa.sur + casa.alto / 2 + 1.5;
      this.gente.push({
        id, nombre: l.splice(az.entero(l.length), 1)[0], sexo: f.sexo as Sexo, edad: f.edad, este, sur, antesEste: este, antesSur: sur, mira: 0,
        habilidades: Object.fromEntries(Object.keys(HABILIDADES).map((h) => [h, 0])), trabajo: null, pedida: null, fuente: null, faena: null, lleva: null, accion: nada(), camino: [], motivo: '', andado: 0, pieza: null,
        rutina: 'trabajar', desvelo: 0, saciedad: HAMBRE.inicial, calor: 100, salud: 100, caido: null, socorre: null, descanso: 1, vianda: null, casa: null, adentro: null,
      });
    });
    if (inicio) this.adelantar(ATAJOS[inicio]);
    this.frio = frioDe(this.tick);
  }

  /** Los lugares de pesca, repartidos a lo largo de la orilla a la que se llega caminando. Van después de todo lo demás. */
  private ponerPesqueros() {
    const cuantos = Object.entries(TIPOS_FUENTE).filter(([, t]) => t.enElRio), llega = new Uint8Array(this.celdas.length), fila = [Math.floor(datosMapa.claro.sur) * this.ancho + Math.floor(datosMapa.claro.este)];
    for (let r = 1; !sePuedePisar(this.celdas[fila[0]]); r++) fila[0] += r % 2 ? r : -r;
    llega[fila[0]] = 1; for (let i = 0; i < fila.length; i++) for (const v of this.vecinas(fila[i])) if (!llega[v] && sePuedePisar(this.celdas[v]) && (v % this.ancho === fila[i] % this.ancho || Math.floor(v / this.ancho) === Math.floor(fila[i] / this.ancho))) { llega[v] = 1; fila.push(v); }
    for (const [tipo, t] of cuantos) {
      const n = t.enElRio!, todas: number[] = []; for (let c = 0; c < this.celdas.length; c++) if (this.celdas[c] === CELDA.agua && !this.fuenteEn.has(c) && this.vecinas(c).some((v) => llega[v])) todas.push(c);
      for (let i = 0; i < n; i++) {
        const medio = ((i + 0.5) * this.alto) / n, c = todas.filter((x) => !this.fuenteEn.has(x)).sort((x, y) => Math.abs(Math.floor(x / this.ancho) - medio) - Math.abs(Math.floor(y / this.ancho) - medio) || x - y)[0], x = c % this.ancho, y = Math.floor(c / this.ancho);
        const f: Fuente = { id: this.fuentes.length, tipo, indice: i, celda: c, este: x + 0.5, sur: y + 0.5, queda: t.unidades[1], total: t.unidades[1], rinde: 0 }; this.fuentes.push(f); this.fuenteEn.set(c, f);
      }
    }
  }
  /** Pone en el lugar libre más cercano a quien haya quedado parado donde hay un edificio: desde ahí no podría salir. */
  private sacarDeAdentro() {
    const adentro = new Set(this.edificios.filter((e) => e.terminado || e.firme).flatMap((e) => celdasTapadas(this, e)));
    for (const a of this.gente) {
      if (!adentro.has(this.celdaDe(a))) continue; let mejor = -1, menos = Infinity;
      for (let c = 0; c < this.celdas.length; c++) { if (!this.libre(c) || adentro.has(c)) continue; const d = Math.hypot((c % this.ancho) + 0.5 - a.este, Math.floor(c / this.ancho) + 0.5 - a.sur); if (d < menos) { menos = d; mejor = c; } }
      if (mejor < 0) continue; a.este = a.antesEste = (mejor % this.ancho) + 0.5; a.sur = a.antesSur = Math.floor(mejor / this.ancho) + 0.5; if (!a.caido) this.parar(a);
    }
  }
  /** Una aldea ya empezada, en otro momento del año. */
  private adelantar(x: (typeof ATAJOS)[string]) {
    this.tick = x.dia * TICKS_DIA; const base = this.edificios[0];
    for (const clave of x.edificios) {
      const t = tipoEdificio(clave); let listo = false;
      for (let r = 3; r < 16 && !listo; r += 0.5) for (let i = 0; i < 16 && !listo; i++) {
        const este = Math.round((base.este + Math.cos((i / 16) * 6.283) * r) * 100) / 100, sur = Math.round((base.sur + Math.sin((i / 16) * 6.283) * r) * 100) / 100, l = evaluarLugar(this, t, este, sur, 'sur'); if (l.motivo || l.despejar.length) continue;
        const e = this.fundar(t, este, sur, 'sur', []); Object.assign(e, { puesto: { ...t.costo }, faltan: [], avance: 1, terminado: true, lena: t.fuego ? FUEGO.alEncender : 0 }); listo = true;
      }
    }
    // Quien quedó donde va un edificio se corre: si no, ese edificio seguiría esperando que salga.
    for (const e of this.edificios) if (!e.firme) {
      this.sacarDeAdentro(); this.afirmar(e);
    }
    for (const [m, n] of Object.entries(x.guarda)) { const e = [...this.edificios].reverse().find((o) => this.espacio(o, m) >= n); if (e) e.guarda[m] = n; }
    for (const a of this.gente) for (const h of Object.keys(a.habilidades)) a.habilidades[h] = x.habilidad;
  }

  libre(celda: number): boolean { return sePuedePisar(this.celdas[celda]) && !this.tapadas.has(celda); }
  celdaDe(p: Punto): number { return Math.floor(p.sur) * this.ancho + Math.floor(p.este); }
  segundos(): number { return this.tick / TICKS; }
  get hora(): number { return horaDe(this.tick); }
  tipo(e: Edificio): TipoEdificio { return tipoEdificio(e.clave); }
  /** El número que va a llevar el próximo edificio. */
  get proximo(): number { return this.siguiente; }
  edificio(id: number | null | undefined): Edificio | undefined { return id === null || id === undefined ? undefined : this.edificios.find((e) => e.id === id); }
  /** Lo que hay guardado de un material entre todos los depósitos. */
  guardado(m: string): number { return this.edificios.reduce((n, e) => n + (e.guarda[m] ?? 0), 0); }
  /** Cuánto entra de cada material entre todos los depósitos. */
  capacidad(): number { return this.edificios.reduce((n, e) => n + (e.terminado ? this.tipo(e).capacidad ?? 0 : 0), 0); }
  /** Dónde se puede guardar, y cuánto queda en ese lugar. */
  private depositos(sirve: (e: Edificio) => boolean): Edificio[] { return this.edificios.filter((e) => e.terminado && this.tipo(e).capacidad && sirve(e)); }
  private espacio(e: Edificio, m: string): number { return Math.max(0, (this.tipo(e).capacidad ?? 0) - (e.guarda[m] ?? 0)); }
  todosDuermen(): boolean { return this.gente.length > 0 && this.gente.every((a) => a.accion.tipo === 'dormir' || a.caido); }
  /** No queda nadie: la partida terminó. */
  get terminada(): boolean { return !this.gente.length && this.muertes.length > 0; }

  /** La orden se cumple entre un tick y otro, así también se ve en pausa. Devuelve si se pudo cumplir. */
  ordenar(o: Orden): boolean { this.registro.push({ tick: this.tick, orden: o }); return this.cumplir(o); }

  avanzar() {
    if (this.terminada) return;
    this.tick++;
    if (this.tick % TICKS === 0) this.arder();
    if (this.tick % TICKS_HORA === 0) this.pasarHora();
    for (const a of [...this.gente]) {
      a.antesEste = a.este; a.antesSur = a.sur;
      if (a.caido) { if (this.tick >= a.caido.hasta) this.morir(a, a.caido.causa); continue; }
      if ((this.tick + a.id) % TICKS === 0 && this.sentir(a)) continue;
      a.saciedad = Math.max(0, a.saciedad - (a.accion.tipo === 'dormir' ? HAMBRE.porHoraDormido : HAMBRE.porHora) / TICKS_HORA);
      if (a.accion.tipo === 'caminar') { this.caminar(a); if ((this.tick + a.id * 3) % TICKS === 0) this.cortarPorNecesidad(a); }
      else if (a.accion.falta > 0) { a.accion.falta--; if (a.accion.falta <= 0) this.terminar(a); }
      // Cada uno decide en su propio tick, para no pensar todos a la vez.
      else if ((this.tick + a.id) % datos.decidirCada === 0) this.decidir(a);
    }
  }

  // --- Lo que cambia con las horas ---
  private pasarHora() {
    this.frio = frioDe(this.tick); const h = Math.round(this.hora) % 24, { estacion, dia } = fechaDe(this.tick), d = diaDe(this.tick);
    // Cada fuente crece una vez por día, repartidas entre las horas. Lo que crece menos de una unidad por día se junta entre varios.
    for (const f of this.fuentes) {
      const r = TIPOS_FUENTE[f.tipo].repone; if (!r || f.fuera || f.id % 24 !== h) continue;
      const antes = f.queda, x = (f.total * r.estaciones[estacion]) / r.dias; f.queda = Math.min(f.total, Math.max(0, f.queda + Math.floor((d + 1) * x) - Math.floor(d * x)));
      if (f.queda !== antes) this.brotes++;
    }
    if (h === JORNADA.despierta) {
      this.pudrir();
      if (dia === 1) this.avisar('estacion', `Empieza ${estacion ? 'el' : 'la'} ${minuscula(ESTACIONES[estacion].nombre)}`, false);
    }
    const conHambre = this.gente.filter((a) => !a.caido && a.saciedad < HAMBRE.come), conFrio = this.gente.filter((a) => !a.caido && a.calor < FRIO.busca);
    if (h % 4 === 0 && conHambre.length && !this.hayComida()) this.avisar('hambre', `${conHambre.map((a) => a.nombre).join(' y ')}: con hambre, y no hay comida guardada`, true, { aldeano: conHambre[0].id });
    if (h % 4 === 0 && conFrio.length && !this.puedenCalentarse()) this.avisar('frio', `${conFrio.map((a) => a.nombre).join(' y ')}: con frío, y no hay dónde calentarse`, true, { aldeano: conFrio[0].id });
  }
  /** Si hay un fuego que se pueda usar. */
  puedenCalentarse(): boolean { const l = this.fuegos(); return l.length > 0 && (this.hayLena() || l.some((e) => e.lena > 0)); }
  // --- El cuerpo ---
  /** Una vez por segundo: cuánto se enfría o se calienta, y qué le hace a la salud. Devuelve si cayó o murió. */
  private sentir(a: Aldeano): boolean {
    const horas = TICKS / TICKS_HORA, casa = this.edificio(a.adentro), trabaja = ['caminar', 'juntar', 'construir', 'talar'].includes(a.accion.tipo);
    const pasa = casa ? this.tipo(casa).abriga ?? FRIO.abriga : trabaja ? FRIO.trabajando : 1, fuego = this.edificios.some((e) => e.prendido && this.leLlega(e, a));
    a.calor = Math.min(100, Math.max(0, a.calor + ((a.saciedad > 0 ? FRIO.propio : 0) - this.frio * pasa + (fuego ? FUEGO.calienta : 0)) * horas));
    const hambre = a.saciedad <= 0, frio = a.calor <= 0;
    if (hambre || frio) a.salud -= ((hambre ? SALUD.hambrePorHora : 0) + (frio ? SALUD.frioPorHora : 0)) * horas;
    else if (a.saciedad >= SALUD.recuperaDesde && a.calor >= SALUD.recuperaDesde) a.salud = Math.min(100, a.salud + SALUD.recupera * horas);
    if (a.salud > 0) return false;
    // Por una sola causa se lo puede salvar; por las dos a la vez, no.
    if (hambre && frio) this.morir(a, 'hambre y frio'); else this.caer(a, hambre ? 'hambre' : 'frio');
    return true;
  }
  /** Si a esta persona le llega el calor de un fuego: parada cerca, o adentro de un refugio cercano. */
  private leLlega(e: Edificio, a: Aldeano): boolean { const casa = this.edificio(a.adentro), p = casa ?? a; return Math.hypot(p.este - e.este, p.sur - e.sur) < (casa ? FUEGO.alcanceRefugio : FUEGO.alcance); }
  private caer(a: Aldeano, causa: Causa) {
    a.salud = 0; if (a.lleva) this.soltar(a.lleva.material, a.lleva.cantidad, a);
    Object.assign(a, { lleva: null, vianda: null, adentro: null, fuente: null, pedida: null, faena: null, socorre: null, desvelo: 0, rutina: 'trabajar' }); this.parar(a);
    a.accion = { tipo: 'caido', falta: 0, total: 0 }; a.caido = { causa, hasta: this.tick + SALUD.horasCaido * TICKS_HORA }; this.cambios++;
    this.avisar('caido', `${a.nombre} cayó por el ${causa === 'frio' ? 'frío' : 'hambre'}. Hay un día para llevarle ${causa === 'frio' ? 'leña' : 'comida'}`, true, { aldeano: a.id });
  }
  private morir(a: Aldeano, causa: string) {
    const c = causa.replace('frio', 'frío'); if (a.lleva) this.soltar(a.lleva.material, a.lleva.cantidad, a);
    this.gente.splice(this.gente.indexOf(a), 1); this.muertes.push({ nombre: a.nombre, edad: a.edad, tick: this.tick, causa: c, este: a.este, sur: a.sur }); this.cambios++;
    for (const x of this.gente) if (x.socorre === a.id) { x.socorre = null; if (x.rutina === 'socorrer') { x.rutina = 'trabajar'; this.parar(x); } }
    this.avisar('muerte', `${a.nombre} murió de ${c}`, true);
  }

  // --- El fuego ---
  /** Horas de leña que gasta por hora: más cuanto más frío. */
  private gasto(frio: number): number { return FUEGO.gastoMinimo + (FUEGO.gastoPleno - FUEGO.gastoMinimo) * Math.min(1, frio / FUEGO.frioPleno); }
  /** Cuánto gasta un fuego prendido a esta hora. */
  gastoAhora(): number { return this.gasto(this.frio); }
  /** Un fuego encendido arde hasta que se le acaba la leña, haya o no alguien cerca. Para prenderlo de nuevo hay que llevarle más. */
  private arder() {
    for (const e of this.edificios) {
      if (!e.terminado || !this.tipo(e).fuego) continue;
      const antes = Math.ceil(e.lena); e.lena = Math.max(0, e.lena - (this.gasto(this.frio) * TICKS) / TICKS_HORA); const prendido = e.lena > 0;
      if (prendido !== e.prendido || Math.ceil(e.lena) !== antes) this.avances++; e.prendido = prendido;
    }
  }
  /** Leña que hace falta para pasar la noche. */
  private paraLaNoche(): number { return Math.min(FUEGO.lenaMaxima, hastaElAlba(this.hora) * this.gasto(Math.max(this.frio, frioDeNoche(this.tick) * 0.9)) + 0.5); }
  private combustibles(): Material[] { return MATERIALES.filter((m) => m.combustible); }
  /** Si hay leña guardada o en el suelo. */
  hayLena(): boolean { return this.combustibles().some((m) => this.guardado(m.clave) > 0 || this.fuentes.some((f) => f.tipo === 'pila' && !f.fuera && f.material === m.clave)); }
  fuegos(): Edificio[] { return this.edificios.filter((e) => e.terminado && this.tipo(e).fuego); }
  /** Si al fuego le queda menos de "desde", va a buscar leña hasta llegar a "quiere"; si ya la tiene, la pone. Devuelve si se ocupó de eso. */
  private alimentar(a: Aldeano, e: Edificio, quiere: number, desde = quiere - 1): boolean {
    const m = a.lleva ? material(a.lleva.material) : undefined;
    if (m) {
      if (!m.combustible || FUEGO.lenaMaxima - e.lena < m.combustible || !this.irAUna(a, this.alrededor(e))) return false;
      if (this.quieto(a)) { this.mirarEdificio(a, e); this.empezar(a, 'avivar', datos.segundosDejar); a.accion.edificio = e.id; } return true;
    }
    const viene = this.gente.reduce((n, x) => n + (x !== a && x.lleva && x.rutina !== 'trabajar' ? (material(x.lleva.material).combustible ?? 0) * x.lleva.cantidad : 0), 0), hay = e.lena + viene, falta = quiere - hay;
    return falta > 0 && (hay < desde || e.lena <= 0) && this.combustibles().some((c) => this.irABuscar(a, c.clave, Math.min(CARGA_MAXIMA, Math.ceil(falta / c.combustible!))));
  }
  /** Con frío va a calentarse, y vuelve a lo suyo cuando entró en calor. Devuelve si se ocupó de eso. */
  private decidirAbrigo(a: Aldeano): boolean {
    if (a.calor >= (a.rutina === 'abrigarse' ? FRIO.deja : FRIO.busca)) return false;
    const e = this.fuegoCercano(a); if (!e || (e.lena <= 0 && !this.hayLena())) return false;
    const antes = a.rutina; a.rutina = 'abrigarse'; if (this.alimentar(a, e, FUEGO.paraCalentarse, 1)) return true;
    if (e.lena <= 0 || !this.irAUna(a, this.alrededor(e))) { a.rutina = antes; return false; }
    if (this.quieto(a)) { this.mirarEdificio(a, e); this.empezar(a, 'abrigarse', 8); } return true;
  }

  // --- Socorrer ---
  private decidirSocorro(a: Aldeano): boolean {
    const c = this.gente.find((x) => x.id === a.socorre && x.caido); if (!c) { a.socorre = null; if (a.rutina === 'socorrer') a.rutina = 'trabajar'; return false; }
    a.rutina = 'socorrer'; const sirve = (m: string) => (c.caido!.causa === 'hambre' ? !!material(m).alimento : !!material(m).combustible), pide = SALUD.socorro.unidades, tiene = a.lleva?.cantidad ?? 0, celda = this.celdaDe(c);
    if (a.lleva && !sirve(a.lleva.material)) { this.librarManos(a); return true; }
    if (tiene < pide) {
      const l = MATERIALES.filter((m) => sirve(m.clave) && (!a.lleva || a.lleva.material === m.clave));
      if (l.some((m) => this.irABuscar(a, m.clave, pide - tiene))) return true;
      if (FAENAS.some((f) => l.some((m) => m.clave === f.material) && this.recolectar(a, f))) return true; // no hay guardado: lo junta
      if (!tiene) { this.esperar(a, `No encuentra ${c.caido!.causa === 'hambre' ? 'comida' : 'leña'} para llevarle a ${c.nombre}`); return true; }
    }
    if (!this.ir(a, (x) => x === celda || this.alLado(x, celda))) { this.esperar(a, `No puede llegar hasta ${c.nombre}`); return true; }
    if (this.quieto(a)) { this.mirar(a, c.este, c.sur); this.empezar(a, 'socorrer', SALUD.socorro.segundos); } return true;
  }
  private levantar(a: Aldeano) {
    const c = this.gente.find((x) => x.id === a.socorre && x.caido); a.socorre = null; a.rutina = 'trabajar'; if (!c) return;
    const { causa } = c.caido!, s = SALUD.socorro; a.lleva = null; c.caido = null; c.salud = s.salud; c.accion = nada(); this.cambios++;
    c.saciedad = Math.max(c.saciedad, causa === 'hambre' ? s.repone : s.minimo); c.calor = Math.max(c.calor, causa === 'frio' ? s.repone : s.minimo);
    this.avisar('salvado', `${a.nombre} salvó a ${c.nombre}`, true, { aldeano: c.id });
  }

  /** Cada mañana se echa a perder una parte de la comida. En un almacén, menos. */
  private pudrir() {
    const perdido: Cantidades = {}, frio = conservaDe(this.tick); // con frío dura más
    for (const m of MATERIALES) if (m.dura) {
      for (const e of this.edificios) {
        const n = e.guarda[m.clave] ?? 0; if (!n) continue;
        const p = (e.perdido[m.clave] ?? 0) + n / (m.dura * frio * (this.tipo(e).conserva ?? 1)), q = Math.min(n, Math.floor(p));
        e.perdido[m.clave] = p - q; e.guarda[m.clave] = n - q; perdido[m.clave] = (perdido[m.clave] ?? 0) + q;
      }
      for (const f of this.fuentes) if (f.tipo === 'pila' && !f.fuera && f.material === m.clave) { const q = Math.ceil(f.queda / (m.dura * frio * datos.enElSuelo.conserva)); f.queda -= Math.min(f.queda, q); perdido[m.clave] = (perdido[m.clave] ?? 0) + q; if (!f.queda) this.sacar(f); }
    }
    const lista = Object.entries(perdido).filter(([, n]) => n > 0); if (!lista.length) return;
    this.cambios++; this.avisar('podrido', `Se echó a perder comida: ${lista.map(([m, n]) => `${n} de ${minuscula(material(m).nombre)}`).join(' y ')}`, false);
  }
  private avisar(clave: string, texto: string, importante: boolean, donde: { edificio?: number; aldeano?: number } = {}) {
    this.avisos.push({ numero: ++this.numeroAviso, tick: this.tick, clave, texto, importante, ...donde }); if (this.avisos.length > 40) this.avisos.shift();
  }

  // --- Órdenes ---
  /** Si un edificio entra en un lugar, y qué hay que sacar antes. */
  evaluar(clave: string, este: number, sur: number, orientacion: Orientacion): Lugar { return evaluarLugar(this, tipoEdificio(clave), este, sur, orientacion); }
  /** Si se puede derribar: nunca el último lugar para guardar. */
  sePuedeDerribar(e: Edificio): boolean { return !e.terminado || !this.tipo(e).capacidad || this.depositos((x) => x !== e).length > 0; }
  /** Lo que se recupera: todo si es una obra; una parte si está terminado. */
  recupera(e: Edificio): Cantidades { return Object.fromEntries(Object.entries(e.puesto).map(([m, n]) => [m, e.terminado ? Math.floor(n * datos.colocar.devuelve) : n]).filter(([, n]) => (n as number) > 0)); }

  private cumplir(o: Orden): boolean {
    if (o.tipo === 'colocar') {
      const t = EDIFICIOS.find((e) => e.clave === o.clave); if (!t || t.alEmpezar) return false;
      const lugar = evaluarLugar(this, t, o.este, o.sur, o.orientacion); if (lugar.motivo) return false;
      this.fundar(t, o.este, o.sur, o.orientacion, lugar.despejar); return true;
    }
    if (o.tipo === 'derribar') { const e = this.edificio(o.edificio); if (!e || !this.sePuedeDerribar(e)) return false; this.derribar(e); return true; }
    const a = this.gente.find((x) => x.id === o.aldeano); if (!a || a.caido) return false;
    if (o.tipo === 'socorrer') { const c = this.gente.find((x) => x.id === o.caido); if (!c?.caido || c === a) return false; if (a.socorre === c.id) return true; a.socorre = c.id; a.adentro = null; if (!a.vianda) this.parar(a); return true; }
    if (o.tipo === 'descanso') { if (!a.desvelo) return false; a.desvelo = 0; if (a.rutina === 'trabajar') this.parar(a); return true; }
    if (o.tipo === 'obra') { const e = this.edificio(o.edificio); if (!e || e.terminado) return false; this.asignar(a, `construir:${e.id}`, null); return true; }
    const faena = FAENAS.find((f) => f.clave === o.trabajo), fuente = o.fuente === undefined ? undefined : this.fuentes[o.fuente];
    if (o.trabajo !== null && !faena) return false;
    this.asignar(a, o.trabajo, fuente && faena && this.sirve(faena, fuente) ? fuente.id : null); return true;
  }
  private asignar(a: Aldeano, trabajo: string | null, fuente: number | null) {
    if (a.socorre !== null) { a.socorre = null; a.rutina = 'trabajar'; this.parar(a); }
    const pide = trabajo !== null && this.horaDeDescanso(a), sigue = a.trabajo === trabajo && fuente === null;
    if (sigue && (!pide || a.desvelo)) return;
    // Una orden dada en la hora de descanso se cumple igual: se levanta y va. Si ya casi había terminado de dormir, no lo paga al otro día.
    if (pide && !a.desvelo) a.desvelo = a.accion.tipo === 'dormir' && a.accion.falta < 2 * TICKS_HORA ? 2 : 1;
    if (trabajo === null) a.desvelo = 0;
    if (sigue && a.rutina === 'trabajar') return;
    a.trabajo = trabajo; a.pedida = fuente; a.fuente = null;
    if (a.vianda || (a.rutina !== 'trabajar' && trabajo === null)) return; // termina lo que está comiendo
    a.adentro = null; a.rutina = 'trabajar'; this.parar(a);
  }
  private parar(a: Aldeano) { a.pieza = null; a.camino = []; a.accion = nada(); a.motivo = ''; }

  // --- Decisiones ---
  private decidir(a: Aldeano) {
    a.motivo = ''; a.pieza = null;
    if (this.apartarse(a)) return;
    if (a.socorre !== null && !a.vianda && this.decidirSocorro(a)) return;
    const h = this.hora, corrida = this.corrida(a), noche = h >= JORNADA.duerme + corrida || h < JORNADA.despierta + corrida;
    if (a.desvelo && !this.horaDeDescanso(a)) { if (a.desvelo === 1) a.descanso = SUENO.sinDormir; a.desvelo = 0; } // lo agarró la mañana sin dormir
    if (a.trabajo === null) a.desvelo = 0;
    const sigue = a.desvelo > 0 || this.porTerminar(a);
    if (noche && !sigue) return this.irADormir(a);
    if (this.decidirComer(a, h, sigue)) return;
    if (this.decidirAbrigo(a)) return;
    if (h >= JORNADA.descansa && !sigue) return this.decidirDescanso(a, h);
    a.rutina = 'trabajar';
    const obra = this.obraDe(a);
    if (obra) return this.decidirObra(a, obra);
    const f = FAENAS.find((x) => x.clave === a.trabajo);
    if (!f) { if (a.lleva) this.librarManos(a); else a.accion = nada(); return; }
    if (a.lleva && a.lleva.material !== f.material) return this.librarManos(a);
    if (a.lleva && a.lleva.cantidad >= CARGA_MAXIMA) { if (!this.irAGuardar(a)) this.esperar(a, `No hay lugar para más ${minuscula(material(f.material).nombre)}`); return; }
    if (this.recolectar(a, f)) return;
    if (a.lleva && this.irAGuardar(a)) return;
    this.esperar(a, `No hay ${minuscula(material(f.material).nombre)} a su alcance`);
  }
  /** Va a la fuente que le pidieron, a la que ya usaba o a la más cercana que nadie esté usando, y junta de a una unidad. Falso si no hay ninguna a su alcance. */
  private recolectar(a: Aldeano, f: Faena): boolean {
    if (a.pedida !== null) { if (this.sirve(f, this.fuentes[a.pedida])) a.fuente = a.pedida; a.pedida = null; }
    if (a.fuente !== null && this.sirve(f, this.fuentes[a.fuente]) && this.ir(a, (c) => this.alLado(c, this.fuentes[a.fuente!].celda))) { this.juntarSiLlego(a, f); return true; }
    a.fuente = null; const usadas = this.usadas(a); let hallada: Fuente | null = null;
    const alcanza = (c: number) => { for (const v of this.vecinas(c)) { const x = this.fuenteEn.get(v); if (x && this.sirve(f, x) && !usadas.has(x.id)) { hallada = x; return true; } } return false; };
    if (!this.ir(a, alcanza) || !hallada) return false;
    a.fuente = (hallada as Fuente).id; this.juntarSiLlego(a, f); return true;
  }
  /** Los horarios de cada uno se corren unos minutos, para que no hagan todo al mismo tiempo. */
  private corrida(a: Aldeano): number { return (((a.id * 5) % 8) / 8) * JORNADA.variacion; }
  /** Si es la hora en que, sin una orden, esta persona no trabaja. */
  horaDeDescanso(a: Aldeano): boolean { const h = this.hora; return h >= JORNADA.descansa || h < JORNADA.despierta + this.corrida(a); }
  /** A la obra le falta poco y ya tiene todos los materiales: la termina antes de ir a descansar. */
  private porTerminar(a: Aldeano): boolean {
    const obra = a.rutina === 'trabajar' ? this.obraDe(a) : undefined; if (!obra || obra.terminado || !obra.firme || Object.keys(this.falta(obra)).length) return false;
    const t = this.tipo(obra); return obra.faltan.reduce((n, p) => n + t.etapas[etapaDe(t, p).etapa].segundos, 0) / this.rapidez(a, t.habilidad ?? '') <= JORNADA.termina;
  }
  /** Vuelve a intentar un rato después: buscar caminos todo el tiempo cuesta. */
  private esperar(a: Aldeano, motivo: string) { this.empezar(a, 'esperar', 1.5); a.motivo = motivo; }
  private sirve(f: Faena, x: Fuente): boolean { return !x.fuera && x.queda > 0 && (x.tipo === 'pila' ? x.material === f.material : f.fuentes.includes(x.tipo)); }
  private usadas(a: Aldeano): Set<number | null> { return new Set(this.gente.filter((x) => x !== a).map((x) => x.fuente)); }
  private juntarSiLlego(a: Aldeano, f: Faena) {
    a.faena = f.clave;
    if (a.accion.tipo === 'caminar') return;
    const x = this.fuentes[a.fuente!]; this.mirar(a, x.este, x.sur);
    this.empezar(a, 'juntar', x.tipo === 'pila' ? datos.segundosDejar : f.segundos / (this.rapidez(a, f.habilidad) * (f.ritmo ? entreEstaciones(this.tick, (e) => f.ritmo![e]) : 1))); // levantar del suelo es rápido
  }
  /** Quien quedó parado donde va una obra se corre. */
  private apartarse(a: Aldeano): boolean {
    const c = this.celdaDe(a); if (!this.edificios.some((e) => !e.firme && !e.despejar.length && celdasTapadas(this, e).includes(c))) return false;
    const adentro = new Set(this.edificios.filter((e) => !e.firme).flatMap((e) => celdasTapadas(this, e)));
    return this.ir(a, (x) => !adentro.has(x)) && a.accion.tipo === 'caminar';
  }

  private decidirObra(a: Aldeano, obra: Edificio) {
    const t = this.tipo(obra);
    if (obra.terminado) { a.trabajo = null; a.accion = nada(); return; }
    const falta = this.falta(obra);
    if (a.lleva && !falta[a.lleva.material]) return this.librarManos(a);
    if (obra.despejar.length) return this.decidirDespejar(a, obra);
    if (!this.afirmar(obra)) return this.esperar(a, 'Espera que salgan de la obra');
    if (a.lleva) {
      if (!this.irAUna(a, this.puestos(obra))) return this.esperar(a, 'No puede llegar a la obra');
      if (this.quieto(a)) { this.mirarEdificio(a, obra); this.empezar(a, 'dejar', datos.segundosDejar); a.accion.edificio = obra.id; }
      return;
    }
    // Primero lo que pide la etapa en curso. Con eso en la obra, se ponen las piezas de a una; quien no tiene pieza trae lo que viene después.
    const tomadas = new Set(this.gente.filter((x) => x !== a && x.trabajo === a.trabajo).map((x) => x.pieza)), { etapa } = etapaDe(t, obra.faltan[0]), pide = this.falta(obra, etapa);
    if (!Object.keys(pide).length) { const p = this.elegirPieza(a, obra, etapa, tomadas); if (p !== undefined) return this.ponerPieza(a, obra, p); }
    // Lo que ya trae otra persona no hace falta ir a buscarlo.
    const enCamino = (m: string) => this.gente.reduce((n, x) => n + (x !== a && x.trabajo === a.trabajo && x.lleva?.material === m ? x.lleva.cantidad : 0), 0);
    for (const c of [pide, falta]) for (const m of Object.keys(c)) if (c[m] > enCamino(m) && this.irABuscar(a, m)) return;
    const no = Object.entries(pide).map(([m, n]) => [m, n - enCamino(m)] as const).filter(([, n]) => n > 0);
    this.esperar(a, no.length ? `${t.nombre}: falta ${no.map(([m, n]) => `${n} de ${minuscula(material(m).nombre)}`).join(' y ')}` : 'Espera para seguir la obra');
  }
  /** La pieza que sigue: la más cercana entre las partes donde no hay nadie. Así cada uno termina su lado antes de pasar a otro. */
  private elegirPieza(a: Aldeano, obra: Edificio, etapa: number, tomadas: Set<number | null>): number | undefined {
    const t = this.tipo(obra), et = t.etapas[etapa], base = t.etapas.slice(0, etapa).reduce((n, e) => n + e.piezas, 0), faltan = new Set(obra.faltan), libre = (p: number) => faltan.has(p) && !tomadas.has(p);
    const zonas = zonasDe(et).map((z) => z.map((k) => base + k)); if (et.seguidas) return zonas.flat().find(libre);
    let mejor: number | undefined, menos = Infinity;
    for (const z of zonas) {
      const p = z.find(libre); if (p === undefined) continue;
      const l = lugarDePieza(t, obra, p), d = Math.hypot(l.este - a.este, l.sur - a.sur) + (z.some((x) => tomadas.has(x)) ? 1000 : 0); if (d < menos - 1e-6) { menos = d; mejor = p; }
    }
    return mejor;
  }
  /** Se para al lado del lugar de la pieza y la pone. */
  private ponerPieza(a: Aldeano, obra: Edificio, pieza: number) {
    const t = this.tipo(obra), e = t.etapas[etapaDe(t, pieza).etapa], l = lugarDePieza(t, obra, pieza), d = (c: number) => Math.hypot((c % this.ancho) + 0.5 - l.este, Math.floor(c / this.ancho) + 0.5 - l.sur);
    const cerca = puestosDe(this, obra, false, true).sort((x, y) => d(x) - d(y) || x - y); a.pieza = pieza;
    if (!this.irAUna(a, cerca.slice(0, 2)) && !this.irAUna(a, cerca)) { a.pieza = null; return this.esperar(a, 'No puede llegar a la obra'); }
    if (!this.quieto(a)) return;
    this.mirar(a, l.este, l.sur); if (!e.zonas && !e.anillo) this.mirarEdificio(a, obra);
    this.empezar(a, 'construir', e.segundos / this.rapidez(a, t.habilidad ?? '')); Object.assign(a.accion, { edificio: obra.id, pieza, gesto: e.gesto });
  }
  /** Va a lo más cercano que haya que sacar del lugar de la obra. */
  private decidirDespejar(a: Aldeano, obra: Edificio) {
    const usadas = this.usadas(a), quedan = obra.despejar.map((id) => this.fuentes[id]).filter((f) => !usadas.has(f.id));
    if (!quedan.length) return this.esperar(a, 'Espera que terminen de despejar');
    let hallada: Fuente | undefined;
    if (!this.ir(a, (c) => !!(hallada = quedan.find((f) => this.alLado(c, f.celda)))) || !hallada) return this.esperar(a, 'No puede llegar a lo que hay que despejar');
    a.fuente = hallada.id; if (!this.quieto(a)) return;
    const d = TIPOS_FUENTE[hallada.tipo].despeja; this.mirar(a, hallada.este, hallada.sur); this.empezar(a, 'talar', d.segundos / this.rapidez(a, d.habilidad));
  }

  /** Con hambre o con frío, eso va primero: quien iba caminando a trabajar cambia de rumbo. Lo que ya estaba haciendo parado, lo termina. */
  private cortarPorNecesidad(a: Aldeano) {
    const hambre = a.saciedad < HAMBRE.come && (this.hayComida() || this.come(a) || a.saciedad <= 0), frio = a.calor < FRIO.busca && this.puedenCalentarse();
    if (a.rutina !== 'trabajar' || a.accion.tipo !== 'caminar' || !(hambre || frio)) return;
    const antes = { camino: a.camino, accion: a.accion, pieza: a.pieza, fuente: a.fuente, faena: a.faena }; this.parar(a);
    if (!(hambre && this.decidirComer(a, this.hora, a.desvelo > 0)) && !(frio && this.decidirAbrigo(a))) Object.assign(a, antes); // no puede llegar
  }
  /** Si lo que lleva en las manos se come. */
  private come(a: Aldeano): boolean { return !!a.lleva && !!material(a.lleva.material).alimento; }
  /** Desayuna, cena o corta el trabajo si tiene mucha hambre. Devuelve si se ocupó de eso. */
  private decidirComer(a: Aldeano, h: number, sigue: boolean): boolean {
    const cena = h >= JORNADA.descansa && !sigue;
    if (a.vianda) {
      a.rutina = 'comer';
      const fuego = cena ? this.fuegoCercano(a) : undefined;
      if (fuego && this.irAUna(a, this.alrededor(fuego))) { if (!this.quieto(a)) return true; this.mirarEdificio(a, fuego); }
      this.empezar(a, 'comer', a.vianda.cantidad * HAMBRE.segundosPorUnidad); return true;
    }
    const limite = cena ? HAMBRE.cena : !sigue && h < JORNADA.despierta + HAMBRE.horasDesayuno ? HAMBRE.desayuna : HAMBRE.come;
    if (a.saciedad >= limite) return false;
    // Con mucha hambre, lo que ya tiene en las manos.
    if (a.saciedad < HAMBRE.come && this.come(a)) { a.rutina = 'comer'; a.vianda = a.lleva; a.lleva = null; this.empezar(a, 'comer', a.vianda!.cantidad * HAMBRE.segundosPorUnidad); return true; }
    if (!this.hayComida()) return this.comerDeLaPlanta(a);
    // Con hambre va derecho a la comida, sin pasar antes a guardar lo que lleva: lo deja ahí mismo si entra, o sigue con eso después.
    if (a.lleva && a.saciedad >= HAMBRE.come && this.irAGuardar(a)) { a.rutina = 'comer'; return true; }
    const e = this.irALaComida(a);
    if (e === undefined) return false;
    a.rutina = 'comer'; if (!e) return true;
    if ('guarda' in e) { this.mirarEdificio(a, e); this.empezar(a, a.lleva && this.espacio(e, a.lleva.material) >= a.lleva.cantidad ? 'dejar' : 'servirse', datos.segundosDejar); a.accion.edificio = e.id; }
    else { this.mirar(a, e.este, e.sur); this.empezar(a, 'servirse', datos.segundosDejar); a.accion.pila = e.id; }
    return true;
  }
  /** Sin nada guardado, quien ya está perdiendo salud come en el mismo arbusto. Con hambre común sigue trabajando: juntar comida es un trabajo. */
  private comerDeLaPlanta(a: Aldeano): boolean {
    if (a.saciedad > 0 && !(a.rutina === 'comer' && a.salud < 100)) return false;
    if (a.lleva) { this.librarManos(a); a.rutina = 'comer'; return true; }
    if (!FAENAS.some((f) => f.seComeAhi && this.recolectar(a, f))) return false;
    a.rutina = 'comer'; return true;
  }
  /** Las pilas del suelo con algo para comer. */
  private comidaEnElSuelo(): Fuente[] { return this.fuentes.filter((f) => f.tipo === 'pila' && !f.fuera && !!material(f.material!).alimento); }
  /** Va a la comida más cercana, guardada o en el suelo. Devuelve dónde está si ya llegó, null si está en camino y undefined si no puede llegar. */
  private irALaComida(a: Aldeano): Edificio | Fuente | null | undefined {
    const d = this.depositos((x) => this.comidaEn(x) > 0), p = this.comidaEnElSuelo();
    if (!this.irAUna(a, [...d.flatMap((e) => this.puestos(e)), ...p.flatMap((f) => this.vecinas(f.celda).filter((c) => this.libre(c)))])) return undefined;
    if (!this.quieto(a)) return null;
    const c = this.celdaDe(a); return d.find((e) => this.puestos(e).includes(c)) ?? p.find((f) => this.alLado(c, f.celda));
  }
  private comidaEn(e: Edificio): number { return MATERIALES.reduce((n, m) => n + (m.alimento ? e.guarda[m.clave] ?? 0 : 0), 0); }
  /** Si hay algo para comer, guardado o en el suelo. */
  hayComida(): boolean { return this.edificios.some((e) => this.comidaEn(e) > 0) || this.comidaEnElSuelo().length > 0; }
  /** Para cuántos días alcanza la comida guardada, sin contar lo que se echa a perder. */
  diasDeComida(): number {
    const puntos = MATERIALES.reduce((n, m) => n + (m.alimento ?? 0) * this.guardado(m.clave), 0), duerme = JORNADA.despierta + 24 - JORNADA.duerme;
    return puntos / Math.max(1, this.gente.length * (duerme * HAMBRE.porHoraDormido + (24 - duerme) * HAMBRE.porHora));
  }
  private cuanta(a: Aldeano, m: Material, hay: number): number {
    const comensales = this.gente.filter((x) => x.saciedad < HAMBRE.desayuna && !x.vianda).length || 1, quiere = Math.min(HAMBRE.maximoPorComida, Math.ceil((100 - a.saciedad) / m.alimento!));
    return Math.max(1, Math.min(quiere, Math.ceil(hay / comensales)));
  }
  private servirseDelSuelo(a: Aldeano, f: Fuente) {
    if (f.fuera || !f.queda) return; const m = material(f.material!), cantidad = this.cuanta(a, m, f.queda);
    f.queda -= cantidad; a.vianda = { material: m.clave, cantidad }; this.cambios++; if (!f.queda) this.sacar(f);
  }
  private servirse(a: Aldeano, e: Edificio) {
    // Primero lo que se echa a perder antes. Si hay poco, se reparte entre los que tienen hambre.
    const m = MATERIALES.filter((x) => x.alimento && e.guarda[x.clave] > 0).sort((x, y) => (x.dura ?? 1e9) - (y.dura ?? 1e9))[0]; if (!m) return;
    const cantidad = this.cuanta(a, m, e.guarda[m.clave]);
    e.guarda[m.clave] -= cantidad; a.vianda = { material: m.clave, cantidad }; this.cambios++;
  }
  /** Terminó la jornada: deja lo que lleva y se sienta hasta la hora de dormir. */
  private decidirDescanso(a: Aldeano, h: number) {
    a.rutina = 'descansar'; const fuego = this.fuegoCercano(a);
    if (fuego && this.alimentar(a, fuego, this.paraLaNoche())) return;
    if (a.lleva && this.irAGuardar(a)) return;
    if (fuego && this.irAUna(a, this.alrededor(fuego))) { if (!this.quieto(a)) return; this.mirarEdificio(a, fuego); }
    this.empezar(a, 'descansar', ((JORNADA.duerme + this.corrida(a) - h) * TICKS_HORA) / TICKS);
  }
  private irADormir(a: Aldeano) {
    a.rutina = 'dormir'; const cerca = this.fuegoCercano(a); let casa = this.casaDe(a), calidad = SUENO.suelo;
    const tibia = !!casa && !!cerca && Math.hypot(casa.este - cerca.este, casa.sur - cerca.sur) < FUEGO.alcanceRefugio;
    // El fuego se carga para toda la noche si va a servir: para quien duerme al lado o en un refugio cercano.
    if (cerca && (!casa || tibia || a.calor < FRIO.deja) && this.alimentar(a, cerca, this.paraLaNoche())) return;
    if (a.lleva && this.irAGuardar(a)) return;
    if (casa && !tibia && cerca && cerca.lena > 1 && a.calor < FRIO.deja && this.frio * FRIO.abriga > FRIO.propio) casa = undefined; // helado, prefiere el fuego a una cama fría
    if (casa && this.irAUna(a, puestosDe(this, casa, true))) { if (!this.quieto(a)) return; a.adentro = casa.id; calidad = this.tipo(casa).descanso ?? 1; }
    else {
      const fuego = this.fuegoCercano(a);
      if (fuego && this.irAUna(a, this.alrededor(fuego))) { if (!this.quieto(a)) return; this.mirarEdificio(a, fuego); calidad = SUENO.fuego; }
    }
    a.descanso = calidad;
    this.empezar(a, 'dormir', (((JORNADA.despierta + this.corrida(a) - this.hora + 24) % 24) * TICKS_HORA) / TICKS);
  }
  /** Quien no tiene cama toma la libre más cercana, y la conserva. */
  private casaDe(a: Aldeano): Edificio | undefined {
    const propia = this.edificio(a.casa); if (propia) return propia;
    const libres = this.edificios.filter((e) => e.terminado && (this.tipo(e).camas ?? 0) > this.gente.filter((x) => x.casa === e.id).length);
    const e = libres.sort((x, y) => Math.hypot(x.este - a.este, x.sur - a.sur) - Math.hypot(y.este - a.este, y.sur - a.sur) || x.id - y.id)[0];
    a.casa = e?.id ?? null; return e;
  }
  private fuegoCercano(a: Aldeano): Edificio | undefined {
    return this.edificios.filter((e) => e.terminado && this.tipo(e).fuego).sort((x, y) => Math.hypot(x.este - a.este, x.sur - a.sur) - Math.hypot(y.este - a.este, y.sur - a.sur) || x.id - y.id)[0];
  }
  /** Celdas en ronda alrededor de un fuego. */
  private alrededor(e: Edificio): number[] {
    const r: number[] = [];
    for (let y = Math.floor(e.sur - 3); y <= e.sur + 3; y++) for (let x = Math.floor(e.este - 3); x <= e.este + 3; x++) {
      const d = Math.hypot(x + 0.5 - e.este, y + 0.5 - e.sur), c = y * this.ancho + x; if (d > 1.35 && d < 2.6 && x >= 0 && y >= 0 && x < this.ancho && y < this.alto && this.libre(c)) r.push(c);
    }
    return r;
  }

  // --- Acciones ---
  private terminar(a: Aldeano) {
    const { tipo, edificio, pila, material: busca, pieza, cantidad: cuanto } = a.accion, obra = this.obraDe(a); a.accion = nada();
    if (tipo === 'juntar') {
      const f = FAENAS.find((x) => x.clave === a.faena), x = this.fuentes[a.fuente!];
      if (!f || !x || !this.sirve(f, x)) return;
      x.queda--; a.lleva = { material: f.material, cantidad: (a.lleva?.cantidad ?? 0) + 1 }; if (x.tipo !== 'pila') this.aprender(a, f.habilidad, 1);
      const t = TIPOS_FUENTE[x.tipo]; if (t.seAgota) { this.cambios++; if (!x.queda) this.sacar(x); } else this.brotes++;
      if (!x.queda) a.fuente = null;
      this.decidir(a);
    } else if (tipo === 'construir') { if (obra && obra.id === edificio) this.construir(a, obra, pieza!); if (a.trabajo) this.decidir(a); }
    else if (tipo === 'talar') {
      const x = this.fuentes[a.fuente!], d = TIPOS_FUENTE[x.tipo].despeja, m = d.material ?? x.material!, n = x.rinde < 0 ? x.queda : x.rinde; a.fuente = null;
      if (x.fuera) return;
      this.sacar(x); this.aprender(a, d.habilidad, Math.max(1, Math.round(d.segundos / 8)));
      // Lo que sirve queda en la obra; el resto, en una pila al lado.
      const pone = obra ? Math.min(n, this.falta(obra)[m] ?? 0) : 0; if (pone) obra!.puesto[m] = (obra!.puesto[m] ?? 0) + pone;
      if (n > pone) this.soltar(m, n - pone, a);
    } else if (tipo === 'dejar' && a.lleva) {
      const { material: m, cantidad } = a.lleva, e = this.edificio(edificio); if (!e) return;
      const pone = Math.min(cantidad, e.terminado ? this.espacio(e, m) : this.falta(e)[m] ?? 0), donde = e.terminado ? e.guarda : e.puesto;
      donde[m] = (donde[m] ?? 0) + pone; a.lleva = cantidad > pone ? { material: m, cantidad: cantidad - pone } : null; // recién acá se suma al total
      this.cambios++;
    } else if (tipo === 'tomar' && (obra || cuanto !== undefined)) {
      const e = this.edificio(edificio), p = pila === undefined ? undefined : this.fuentes[pila];
      const m = busca!, falta = cuanto ?? this.falta(obra!)[m] ?? 0, hay = p ? (p.fuera ? 0 : p.queda) : e?.guarda[m] ?? 0;
      if (!hay || !falta || (a.lleva && a.lleva.material !== m)) return;
      const cantidad = Math.min(CARGA_MAXIMA, falta, hay); a.lleva = { material: m, cantidad: cantidad + (a.lleva?.cantidad ?? 0) }; this.cambios++;
      if (p) { p.queda -= cantidad; if (!p.queda) this.sacar(p); } else e!.guarda[m] -= cantidad;
    } else if (tipo === 'servirse') { const e = this.edificio(edificio); if (pila !== undefined) this.servirseDelSuelo(a, this.fuentes[pila]); else if (e) this.servirse(a, e); this.decidir(a); }
    else if (tipo === 'comer' && a.vianda) { a.saciedad = Math.min(100, a.saciedad + a.vianda.cantidad * (material(a.vianda.material).alimento ?? 0)); a.vianda = null; this.decidir(a); }
    else if (tipo === 'avivar' && a.lleva) {
      const e = this.edificio(edificio), c = material(a.lleva.material).combustible ?? 0; if (!e || !c) return;
      const n = Math.min(a.lleva.cantidad, Math.floor((FUEGO.lenaMaxima - e.lena) / c + 1e-6)); if (n > 0) { e.lena += n * c; a.lleva = n < a.lleva.cantidad ? { ...a.lleva, cantidad: a.lleva.cantidad - n } : null; this.avances++; }
      this.decidir(a);
    } else if (tipo === 'socorrer') { this.levantar(a); this.decidir(a); }
    else if (tipo === 'dormir') { a.adentro = null; this.decidir(a); }
    else if (tipo === 'descansar' || tipo === 'esperar' || tipo === 'abrigarse') this.decidir(a); // sin pausa, para que el aviso no parpadee
  }
  /** La pieza queda puesta. Con la última, la obra está terminada y quienes la hacían quedan libres. */
  private construir(a: Aldeano, obra: Edificio, pieza: number) {
    if (!obra.faltan.includes(pieza)) return;
    const t = this.tipo(obra), { etapa } = etapaDe(t, pieza); obra.faltan = obra.faltan.filter((x) => x !== pieza); obra.avance = 1 - obra.faltan.length / totalPiezas(t); this.avances++;
    if (t.habilidad) this.aprender(a, t.habilidad, 1);
    if (obra.faltan.length) { if (etapaDe(t, obra.faltan[0]).etapa !== etapa) this.cambios++; return; }
    obra.terminado = true; if (t.fuego) obra.lena = FUEGO.alEncender; this.cambios++; const libres = this.gente.filter((x) => x.trabajo === `construir:${obra.id}`);
    for (const x of libres) { x.trabajo = null; if (x.rutina === 'trabajar') this.parar(x); }
    this.avisar('obra', `${t.nombre}: obra terminada. ${libres.map((x) => x.nombre).join(' y ')} ${libres.length > 1 ? 'quedan libres' : 'queda libre'}`, true, { edificio: obra.id });
  }
  private caminar(a: Aldeano) {
    const carga = a.lleva ? a.lleva.cantidad / CARGA_MAXIMA : 0;
    let paso = (datos.caminar * (1 - (1 - datos.ritmoCargado) * carga)) / TICKS;
    while (paso > 0 && a.camino.length) {
      const p = a.camino[0], dx = p.este - a.este, dy = p.sur - a.sur, d = Math.hypot(dx, dy);
      if (d > 1e-6) a.mira = Math.atan2(dx, dy);
      if (d <= paso) { a.este = p.este; a.sur = p.sur; a.camino.shift(); paso -= d; a.andado += d; }
      else { a.este += (dx / d) * paso; a.sur += (dy / d) * paso; a.andado += paso; paso = 0; }
    }
    if (!a.camino.length) { a.accion = nada(); this.decidir(a); }
  }

  // --- Lugares y materiales ---
  /** Empieza a caminar hacia la meta. Falso si no hay cómo llegar; si ya está ahí, no se mueve. */
  private ir(a: Aldeano, meta: (celda: number) => boolean): boolean {
    const c = buscarCamino(this, this.celdaDe(a), meta); if (!c) return false;
    if (c.length) { a.camino = suavizar(this, a, c); a.accion = { tipo: 'caminar', falta: 0, total: 0 }; } else a.accion = nada();
    return true;
  }
  private quieto(a: Aldeano): boolean { return a.accion.tipo !== 'caminar'; }
  /** Va a la más cercana de estas celdas que no esté ocupada. Si están todas ocupadas, comparte. */
  private irAUna(a: Aldeano, celdas: number[]): boolean {
    if (!celdas.length) return false;
    const ocupadas = new Set(this.gente.filter((x) => x !== a).map((x) => this.celdaDe(x.camino.length ? x.camino[x.camino.length - 1] : x)));
    const todas = new Set(celdas), libres = new Set(celdas.filter((c) => !ocupadas.has(c)));
    return (libres.size > 0 && this.ir(a, (c) => libres.has(c))) || this.ir(a, (c) => todas.has(c));
  }
  /** Va al más cercano de estos edificios. Devuelve cuál es si ya está al lado, null si está en camino y undefined si no puede llegar. */
  private irAlMasCercano(a: Aldeano, lista: Edificio[]): Edificio | null | undefined {
    if (!this.irAUna(a, lista.flatMap((e) => this.puestos(e)))) return undefined;
    if (!this.quieto(a)) return null;
    const c = this.celdaDe(a); return lista.find((e) => this.puestos(e).includes(c));
  }
  /** Lleva lo que tiene al depósito más cercano con lugar. Falso si no hay ninguno. */
  private irAGuardar(a: Aldeano): boolean {
    const m = a.lleva!.material, e = this.irAlMasCercano(a, this.depositos((x) => this.espacio(x, m) > 0)); if (e === undefined) return false;
    if (e) { this.mirarEdificio(a, e); this.empezar(a, 'dejar', datos.segundosDejar); a.accion.edificio = e.id; }
    return true;
  }
  /** Para hacer otra cosa necesita las manos libres: guarda lo que lleva o, si no hay lugar, lo deja en el suelo. */
  private librarManos(a: Aldeano) {
    if (this.irAGuardar(a)) return;
    const l = a.lleva!; a.lleva = null; a.accion = nada(); this.soltar(l.material, l.cantidad, a);
  }
  /** Va a buscar un material al depósito o a la pila más cercana: para la obra, o la cantidad que se diga. */
  private irABuscar(a: Aldeano, m: string, cantidad?: number): boolean {
    const d = this.depositos((e) => (e.guarda[m] ?? 0) > 0), p = this.fuentes.filter((f) => f.tipo === 'pila' && !f.fuera && f.material === m);
    if (!this.irAUna(a, [...d.flatMap((e) => this.puestos(e)), ...p.flatMap((f) => this.vecinas(f.celda).filter((c) => this.libre(c)))])) return false;
    if (!this.quieto(a)) return true;
    const c = this.celdaDe(a), pila = p.find((f) => this.alLado(c, f.celda)), e = d.find((x) => this.puestos(x).includes(c)); if (!pila && !e) return false;
    if (e) this.mirarEdificio(a, e); else this.mirar(a, pila!.este, pila!.sur);
    this.empezar(a, 'tomar', datos.segundosDejar); a.accion.material = m; if (cantidad !== undefined) a.accion.cantidad = cantidad; if (e) a.accion.edificio = e.id; else a.accion.pila = pila!.id;
    return true;
  }
  /** Saca una fuente del mapa: el lugar queda libre. */
  private sacar(x: Fuente) {
    x.queda = 0; x.fuera = true; this.fuenteEn.delete(x.celda); if (TIPOS_FUENTE[x.tipo].celda) this.celdas[x.celda] = CELDA.pasto;
    for (const e of this.edificios) if (e.despejar.includes(x.id)) e.despejar = e.despejar.filter((id) => id !== x.id);
    this.cambios++; this.brotes++;
  }
  /** Deja materiales en el suelo, en pilas chicas: completa las que haya cerca y arma otras en los lugares libres más cercanos. */
  private soltar(m: string, cantidad: number, donde: Punto) {
    const tope = datos.enElSuelo.porPila; this.cambios++;
    for (const f of this.fuentes) {
      if (!cantidad) return; if (f.tipo !== 'pila' || f.fuera || f.material !== m || f.queda >= tope || Math.hypot(f.este - donde.este, f.sur - donde.sur) >= 3.5) continue;
      const n = Math.min(cantidad, tope - f.queda); f.queda += n; f.total = Math.max(f.total, f.queda); cantidad -= n;
    }
    for (; cantidad > 0; cantidad -= tope) this.apilar(m, Math.min(cantidad, tope), donde);
  }
  private apilar(m: string, cantidad: number, donde: Punto) {
    const obras = new Set(this.edificios.flatMap((e) => (e.firme ? [] : celdasTapadas(this, e)))), sirve = (c: number) => this.libre(c) && !obras.has(c) && !this.fuenteEn.has(c), desde = this.celdaDe(donde);
    const c = buscarCamino(this, desde, sirve), celda = c?.length ? c[c.length - 1] : desde, id = this.fuentes.length;
    const f: Fuente = { id, tipo: 'pila', indice: id, celda, este: (celda % this.ancho) + 0.5, sur: Math.floor(celda / this.ancho) + 0.5, queda: cantidad, total: cantidad, rinde: -1, material: m };
    this.fuentes.push(f); this.fuenteEn.set(celda, f);
  }
  private empezar(a: Aldeano, tipo: Accion['tipo'], segundos: number) { const t = Math.max(1, Math.round(segundos * TICKS)); a.accion = { tipo, falta: t, total: t }; }
  private mirar(a: Aldeano, este: number, sur: number) { a.mira = Math.atan2(este - a.este, sur - a.sur); }
  private mirarEdificio(a: Aldeano, e: Edificio) { this.mirar(a, e.este, e.sur); }
  /** Con hambre se trabaja más lento. */
  porHambre(a: Aldeano): number { return HAMBRE.ritmoMinimo + (1 - HAMBRE.ritmoMinimo) * Math.min(1, a.saciedad / HAMBRE.ritmoDesde); }
  rapidez(a: Aldeano, habilidad: string): number { return (1 + ((datos.habilidad.rapidezMaxima - 1) * (a.habilidades[habilidad] ?? 0)) / datos.habilidad.maxima) * a.descanso * this.porHambre(a) * this.porFrio(a) * this.porSalud(a); }
  /** Con frío y con mala salud, también. */
  porFrio(a: Aldeano): number { return FRIO.ritmoMinimo + (1 - FRIO.ritmoMinimo) * Math.min(1, a.calor / FRIO.ritmoDesde); }
  porSalud(a: Aldeano): number { return SALUD.ritmoMinimo + (1 - SALUD.ritmoMinimo) * Math.min(1, a.salud / SALUD.ritmoDesde); }
  private aprender(a: Aldeano, h: string, unidades: number) { a.habilidades[h] = Math.min(datos.habilidad.maxima, (a.habilidades[h] ?? 0) + datos.habilidad.porUnidad * unidades); }
  obraDe(a: Aldeano): Edificio | undefined { return a.trabajo?.startsWith('construir:') ? this.edificio(Number(a.trabajo.slice(10))) : undefined; }
  /** Quiénes tienen asignada una obra. */
  constructores(e: Edificio): Aldeano[] { return this.gente.filter((a) => a.trabajo === `construir:${e.id}`); }
  /** La etapa en curso de una obra. */
  etapa(e: Edificio): Etapa | undefined { return e.faltan.length ? this.tipo(e).etapas[etapaDe(this.tipo(e), e.faltan[0]).etapa] : undefined; }
  /** Los materiales que faltan llevar a una obra: todos, o solo hasta una etapa. */
  falta(e: Edificio, hasta = Infinity): Cantidades {
    const r: Cantidades = {}; for (const [m, n] of Object.entries(hasta === Infinity ? this.tipo(e).costo : costoHasta(this.tipo(e), hasta))) if ((e.puesto[m] ?? 0) < n) r[m] = n - (e.puesto[m] ?? 0);
    return r;
  }
  private vecinas(c: number): number[] {
    const x = c % this.ancho, y = (c - x) / this.ancho, r: number[] = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && x + i >= 0 && y + j >= 0 && x + i < this.ancho && y + j < this.alto) r.push((y + j) * this.ancho + x + i);
    return r;
  }
  private alLado(a: number, b: number): boolean { return Math.abs((a % this.ancho) - (b % this.ancho)) <= 1 && Math.abs(Math.floor(a / this.ancho) - Math.floor(b / this.ancho)) <= 1 && a !== b; }
  /** Celdas desde donde se usa un edificio: el frente primero y después los costados. Por la cara trasera, nunca. */
  puestos(e: Edificio): number[] { return puestosDe(this, e); }

  // --- Edificios ---
  private fundar(t: TipoEdificio, este: number, sur: number, orientacion: Orientacion, despejar: number[]): Edificio {
    const e: Edificio = { id: this.siguiente++, clave: t.clave, este, sur, ...medidas(t, orientacion), orientacion, puesto: {}, avance: 0, terminado: false, faltan: Array.from({ length: totalPiezas(t) }, (_, i) => i), despejar, firme: false, guarda: {}, perdido: {}, lena: 0, prendido: false };
    this.edificios.push(e); this.cambios++;
    if (!despejar.length) this.afirmar(e);
    return e;
  }
  /** El acopio del principio va en el lugar libre más cercano al medio del claro, con una celda de aire alrededor. */
  private fundarAlEmpezar(t: TipoEdificio) {
    const x0 = datosMapa.claro.este - 2, y0 = datosMapa.claro.sur - 2;
    for (let r = 0; r < 20; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      let sirve = true;
      for (let y = -1; y <= t.alto && sirve; y++) for (let x = -1; x <= t.ancho && sirve; x++) { const cx = x0 + i + x, cy = y0 + j + y; sirve = cx > 0 && cy > 0 && cx < this.ancho - 1 && cy < this.alto - 1 && this.libre(cy * this.ancho + cx); }
      if (sirve) { this.fundar(t, x0 + i + t.ancho / 2, y0 + j + t.alto / 2, 'sur', []).terminado = true; return; }
    }
    throw new Error(`No hay lugar para ${t.nombre}`);
  }
  /** La obra ocupa su lugar cuando ya no queda nada ni nadie adentro. */
  private afirmar(e: Edificio): boolean {
    if (e.firme) return true;
    const celdas = celdasTapadas(this, e); if (this.gente.some((a) => celdas.includes(this.celdaDe(a)))) return false;
    for (const c of celdas) this.tapadas.add(c);
    e.firme = true; this.cambios++;
    // Quien iba caminando vuelve a pensar su camino.
    for (const a of this.gente) if (a.accion.tipo === 'caminar') { a.camino = []; a.accion = nada(); }
    return true;
  }
  private derribar(e: Edificio) {
    this.edificios.splice(this.edificios.indexOf(e), 1); this.cambios++;
    this.tapadas = new Set(this.edificios.flatMap((x) => (x.firme ? celdasTapadas(this, x) : [])));
    const vuelve = this.recupera(e); for (const [m, n] of Object.entries(e.guarda)) if (n) vuelve[m] = (vuelve[m] ?? 0) + n;
    for (const a of this.gente) {
      if (a.trabajo === `construir:${e.id}`) { a.trabajo = null; a.fuente = null; if (a.rutina === 'trabajar') this.parar(a); }
      if (a.casa === e.id) a.casa = null;
      if (a.adentro === e.id) { a.adentro = null; this.parar(a); }
      if (a.accion.edificio === e.id) this.parar(a);
    }
    for (const [m, n] of Object.entries(vuelve)) this.soltar(m, n, e);
  }

  // --- Para mostrar ---
  /** Lo que está haciendo, en palabras. */
  describir(a: Aldeano): string {
    if (a.caido) return `Cayó por el ${a.caido.causa === 'frio' ? 'frío' : 'hambre'}`;
    if (a.motivo) return a.motivo;
    const f = FAENAS.find((x) => x.clave === a.trabajo), obra = this.obraDe(a), t = a.accion.tipo, lleva = a.lleva ? minuscula(material(a.lleva.material).nombre) : '';
    if (t === 'dormir') return a.adentro !== null ? `Duerme en el ${minuscula(this.tipo(this.edificio(a.adentro)!).nombre)}` : a.descanso === SUENO.fuego ? 'Duerme junto al fuego' : 'Duerme en el suelo';
    if (t === 'avivar') return 'Pone leña en el fuego'; if (t === 'abrigarse') return 'Se calienta junto al fuego'; if (t === 'socorrer') return `Ayuda a ${this.gente.find((x) => x.id === a.socorre)?.nombre ?? 'alguien'}`;
    if (t === 'juntar') return FAENAS.find((x) => x.clave === a.faena)?.haciendo ?? 'Junta';
    if (a.rutina === 'socorrer') return `Va a ayudar a ${this.gente.find((x) => x.id === a.socorre)?.nombre ?? 'alguien'}`;
    if (a.lleva && ['descansar', 'dormir', 'abrigarse'].includes(a.rutina) && material(a.lleva.material).combustible && t !== 'dejar') return 'Lleva leña al fuego';
    if (a.rutina === 'abrigarse') return 'Va a calentarse';
    if (t === 'comer') return 'Come'; if (t === 'descansar') return this.fuegoCercano(a) ? 'Descansa junto al fuego' : 'Descansa';
    if (a.lleva && (a.rutina !== 'trabajar' || t === 'dejar' || !f || a.lleva.cantidad >= CARGA_MAXIMA) && !obra) return `Va a guardar ${lleva}`;
    if (a.rutina === 'dormir') return 'Va a dormir'; if (a.rutina === 'comer') return 'Va a comer'; if (a.rutina === 'descansar') return 'Va a descansar';
    if (t === 'talar') return TIPOS_FUENTE[this.fuentes[a.fuente!].tipo].despeja.haciendo;
    if (obra) {
      if (a.lleva) return `Lleva ${lleva} a la obra`;
      if (obra.despejar.length) return 'Va a despejar el lugar';
      return a.pieza !== null ? this.tipo(obra).etapas[etapaDe(this.tipo(obra), a.pieza).etapa].haciendo : 'Busca materiales';
    }
    return f ? (f.fuentes.some((x) => TIPOS_FUENTE[x].enElRio) ? `Va a ${minuscula(f.nombre)}` : `Va a juntar ${minuscula(material(f.material).nombre)}`) : 'Libre';
  }
  /** Lo que está frenado y se arregla decidiendo. De noche no se cuenta quién está libre. */
  problemas(): Problema[] {
    const r: Problema[] = [], hay = this.hayComida(), calienta = this.puedenCalentarse();
    for (const a of this.gente) if (a.caido) r.push({ clave: 'caido', texto: `${a.nombre} cayó por el ${a.caido.causa === 'frio' ? 'frío: hay que llevarle leña' : 'hambre: hay que llevarle comida'}`, aldeano: a.id, grave: true });
    for (const a of this.gente) if (!a.caido && a.salud < SALUD.avisaDesde) r.push({ clave: 'salud', texto: `${a.nombre}: mal de salud`, aldeano: a.id, grave: true });
    for (const a of this.gente) if (!a.caido && a.calor < FRIO.busca) r.push({ clave: 'frio', texto: `${a.nombre}: con frío${calienta ? '' : ', y no hay dónde calentarse'}`, aldeano: a.id, grave: !calienta });
    if (frioDeNoche(this.tick) >= FRIO.avisaDesde && !this.hayLena()) { const l = this.fuegos(); if (!l.some((e) => e.lena >= 2)) r.push({ clave: 'lena', texto: l.length ? 'No queda leña y las noches son frías' : 'Las noches son frías y no hay una fogata', edificio: l[0]?.id }); }
    for (const a of this.gente) if (!a.caido && a.saciedad < HAMBRE.come) r.push({ clave: 'hambre', texto: `${a.nombre}: con hambre${hay ? '' : ', y no hay comida guardada'}`, aldeano: a.id, grave: !hay });
    for (const e of this.edificios) {
      if (e.terminado) continue;
      const gente = this.constructores(e), espera = gente.find((a) => a.accion.tipo === 'esperar');
      if (!gente.length) r.push({ clave: 'sin-gente', texto: `${this.tipo(e).nombre}: nadie lo construye`, edificio: e.id });
      else if (espera && gente.every((a) => a.accion.tipo === 'esperar')) r.push({ clave: 'falta', texto: espera.motivo, edificio: e.id });
    }
    for (const a of this.gente) {
      if (a.rutina !== 'trabajar' || a.caido) continue;
      if (a.trabajo === null && a.accion.tipo === 'nada') r.push({ clave: 'libre', texto: `${a.nombre}: sin trabajo`, aldeano: a.id });
      else if (a.accion.tipo === 'esperar' && !this.obraDe(a)) r.push({ clave: a.lleva ? 'lleno' : 'sin-camino', texto: `${a.nombre}: ${minuscula(a.motivo)}`, aldeano: a.id });
    }
    return r;
  }

  // --- Guardar y seguir ---
  /** Todo lo que hace falta para seguir igual. El mapa no se guarda: sale de la semilla. */
  foto() {
    return { semilla: this.semilla, inicio: this.inicio, muertes: this.muertes, tick: this.tick, siguiente: this.siguiente, numeroAviso: this.numeroAviso, edificios: this.edificios, gente: this.gente, avisos: this.avisos, registro: this.registro,
      quedan: this.fuentes.filter((f) => f.tipo !== 'pila').map((f) => (f.fuera ? -1 : f.queda)), pilas: this.fuentes.filter((f) => f.tipo === 'pila') };
  }
  static deFoto(f: ReturnType<Aldea['foto']>, mapa?: Mapa): Aldea {
    const a = new Aldea(f.semilla, mapa, f.inicio), g = structuredClone(f);
    if (g.quedan.length !== a.fuentes.length) throw new Error('El mapa de esta partida cambió');
    a.fuentes.forEach((x, i) => { if (g.quedan[i] < 0) { x.queda = 0; x.fuera = true; a.fuenteEn.delete(x.celda); if (TIPOS_FUENTE[x.tipo].celda) a.celdas[x.celda] = CELDA.pasto; } else x.queda = g.quedan[i]; });
    for (const p of g.pilas) { a.fuentes.push(p); if (!p.fuera) a.fuenteEn.set(p.celda, p); }
    const poner = <T>(lista: T[], otra: T[]) => { lista.length = 0; lista.push(...otra); };
    poner(a.edificios, g.edificios); poner(a.gente, g.gente); poner(a.avisos, g.avisos); poner(a.registro, g.registro); poner(a.muertes, g.muertes);
    a.tick = g.tick; a.siguiente = g.siguiente; a.numeroAviso = g.numeroAviso; a.frio = frioDe(a.tick - ((a.tick + calendario.horaInicial * TICKS_HORA) % TICKS_HORA)); a.tapadas = new Set(a.edificios.flatMap((x) => (x.firme ? celdasTapadas(a, x) : [])));
    a.sacarDeAdentro(); return a;
  }
}
