import * as THREE from 'three';

const CERCA = 14, LEJOS = 48, INCLINACION = 0.72;
/** Cuánto se puede correr la vista arrastrándola, como parte de media pantalla. Un poco menos de lo que deja "encuadrar". */
const ASOMA_X = 0.54, ASOMA_Y = 0.6;
/** Hasta dónde puede quedar el personaje del centro, como parte de media pantalla: siempre se lo ve entero. */
const BORDE_X = 0.58, BORDE_Y = 0.72, ESTATURA = 1.6;

/** Cámara en diagonal desde arriba. Sigue al personaje; se acerca y se la arrastra hacia un lado, pero no gira. */
export class Camara {
  readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260);
  /** Resto que queda al ajustar la cámara a la grilla, en píxeles: así el paisaje se desliza sin temblar. */
  readonly corre = new THREE.Vector2();
  /** Lo que queda en el medio de la pantalla. */ readonly centro = new THREE.Vector3();
  distancia = 24; /** Desde dónde se mira. Es siempre el mismo ángulo: la cámara no gira. */ readonly giro = Math.PI / 4;
  /** Cuando es falso, no sigue a nadie (se usa al medir). */ activa = true;
  /** Hacia dónde se la arrastró, en metros. */ readonly asoma = new THREE.Vector2(); private agarrada = false; private corrida = new THREE.Vector2(); private adelanto = new THREE.Vector2(); private sigue = new THREE.Vector2();
  /** Cuánto se aleja sola por el terreno: ver `cuestas.ts`. */ aleja = 1; private alejada = 1; private filas = 321; private aspecto = 2; private zoomPedido = 24;
  constructor(private altura: (e: number, s: number) => number) {}
  tamano(w: number, h: number) { this.aspecto = w / h; this.filas = h; }
  zoom(f: number) { if (this.activa) this.zoomPedido = THREE.MathUtils.clamp(this.zoomPedido * f, CERCA, LEJOS); }
  /** Pone la distancia sin esperar. */
  fijarZoom(d: number) { this.distancia = this.zoomPedido = d; }
  /** Pasa una dirección de la pantalla (derecha, abajo) a una del mundo (este, sur). El suelo se ve achatado: se corrige, para ir justo hacia donde apunta el dedo. */
  alMundo(x: number, y: number): { este: number; sur: number } { const b = y / Math.sin(INCLINACION), c = Math.cos(this.giro), s = Math.sin(this.giro); return { este: x * c + b * s, sur: -x * s + b * c }; }
  /** Arrastrar la vista: cuánto se movió el dedo, como parte del alto de la pantalla. Lo que se agarró va con el dedo. Sin nada, vuelve al personaje. */
  arrastrar(dedo: { x: number; y: number } | null) {
    this.agarrada = !!dedo; if (!dedo) { this.asoma.set(0, 0); return; } const alto = this.distancia * 0.536, tx = (alto / 2) * this.aspecto * ASOMA_X, ty = (alto / 2) * ASOMA_Y, d = this.alMundo(THREE.MathUtils.clamp(-dedo.x * alto, -tx, tx), THREE.MathUtils.clamp(-dedo.y * alto, -ty, ty)); this.asoma.set(d.este, d.sur);
  }
  /** Lleva la vista a un lugar de una vez. */
  irA(este: number, sur: number) { this.sigue.set(este, sur); this.corrida.set(0, 0); this.adelanto.set(0, 0); this.centro.set(este, Math.max(0, this.altura(este, sur)), sur); }
  /** Mitad del ancho y del fondo de suelo que entran en la pantalla, en metros. */
  vista(): { ancho: number; fondo: number } { const h = this.distancia * 0.268; return { ancho: h * this.aspecto, fondo: h / Math.sin(INCLINACION) }; }
  colocar() {
    const c = this.centro, alto = this.distancia * 0.536, px = alto / this.filas, k = this.cam;
    k.top = alto / 2; k.bottom = -k.top; k.right = k.top * this.aspecto; k.left = -k.right; k.updateProjectionMatrix();
    const h = Math.cos(INCLINACION) * 130, atras = new THREE.Vector3(Math.sin(this.giro) * h, Math.sin(INCLINACION) * 130, Math.cos(this.giro) * h);
    k.position.copy(c).add(atras); k.lookAt(c.x, c.y, c.z); k.updateMatrixWorld();
    const der = new THREE.Vector3().setFromMatrixColumn(k.matrixWorld, 0), arr = new THREE.Vector3().setFromMatrixColumn(k.matrixWorld, 1);
    const a = k.position.dot(der) / px, b = k.position.dot(arr) / px;
    this.corre.set(a - Math.round(a), b - Math.round(b));
    k.position.addScaledVector(der, -this.corre.x * px).addScaledVector(arr, -this.corre.y * px); k.updateMatrixWorld();
  }
  /** Corre la vista lo justo para que el personaje nunca salga de la pantalla, tampoco en una ladera. */
  private encuadrar(este: number, sur: number) {
    const x = este - this.centro.x, z = sur - this.centro.z, y = Math.max(0, this.altura(este, sur)) - this.centro.y, c = Math.cos(this.giro), s = Math.sin(this.giro), media = this.distancia * 0.268;
    const px = x * c - z * s, py = (x * s + z * c) * Math.sin(INCLINACION) - y * Math.cos(INCLINACION), tx = media * this.aspecto * BORDE_X, ty = media * BORDE_Y; // py crece hacia abajo
    const m = this.alMundo(px - THREE.MathUtils.clamp(px, -tx, tx), py - THREE.MathUtils.clamp(py, ESTATURA - ty, ty)); this.centro.x += m.este; this.centro.z += m.sur;
  }
  /** Sigue a alguien que está en (este, sur) y va a cierta velocidad. */
  actualizar(dt: number, este: number, sur: number, ve: number, vs: number) {
    const k = (n: number) => 1 - Math.exp(-dt * n);
    if (this.activa) {
      this.alejada += (this.aleja - this.alejada) * k(1.1); if (Math.abs(this.aleja - this.alejada) < 0.002) this.alejada = this.aleja; const quiere = Math.min(LEJOS, this.zoomPedido * this.alejada); this.distancia += (quiere - this.distancia) * k(12); if (Math.abs(quiere - this.distancia) < 0.01) this.distancia = quiere;
      // Pegada al personaje, apenas adelantada hacia donde va, para ver más de lo que viene. De cerca, menos: si no, queda contra el borde.
      const lleva = Math.min(0.55, this.distancia * 0.022);
      this.sigue.x += (este - this.sigue.x) * k(14); this.sigue.y += (sur - this.sigue.y) * k(14); this.adelanto.x += (ve * lleva - this.adelanto.x) * k(1.8); this.adelanto.y += (vs * lleva - this.adelanto.y) * k(1.8); this.corrida.lerp(this.asoma, k(this.agarrada ? 30 : 6)); if (this.corrida.lengthSq() < 1e-6) this.corrida.set(0, 0);
      this.centro.x = this.sigue.x + this.adelanto.x + this.corrida.x; this.centro.z = this.sigue.y + this.adelanto.y + this.corrida.y;
    }
    this.centro.y += (Math.max(0, this.altura(this.centro.x, this.centro.z)) - this.centro.y) * k(3);
    if (this.activa) this.encuadrar(este, sur);
  }
}
