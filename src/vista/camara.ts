import * as THREE from 'three';

const CERCA = 18, LEJOS = 74, INCLINACION = 0.72;
/** Desde qué distancia se muestra a una persona. */
const PERSONA = 32;

/** Cámara en diagonal desde arriba: un dedo mueve, dos dedos acercan. */
export class Camara {
  readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 260);
  /** Resto que queda al ajustar la cámara a la grilla, en píxeles: así el paisaje se desliza sin temblar. */
  readonly corre = new THREE.Vector2();
  private filas = 321; private aspecto = 2;
  readonly centro = new THREE.Vector3();
  distancia = 50; giro = Math.PI / 4;
  /** Cuando es falso, los dedos no hacen nada (se usa al medir). */
  activa = true;
  /** Se llama al tocar sin arrastrar, con el punto de la pantalla. */
  alTocar: (x: number, y: number) => void = () => {};
  /** Al apoyar un dedo: si devuelve algo, ese dedo mueve eso y no la cámara. */
  alApoyar: (x: number, y: number) => ((x: number, y: number) => void) | null = () => null;
  /** A quién sigue la vista. Si devuelve nada, deja de seguir. */
  private seguido: (() => { x: number; z: number } | undefined) | null = null; private acercando = false;
  private agarre: ((x: number, y: number) => void) | null = null;
  private toque: { x: number; y: number; t: number } | null = null;
  private giroPedido = Math.PI / 4;
  private dedos = new Map<number, { x: number; y: number }>();
  private impulso = new THREE.Vector2();
  private rayo = new THREE.Raycaster(); private plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(private lienzo: HTMLElement, private limite: { ancho: number; alto: number }, private altura: (e: number, s: number) => number) {
    lienzo.addEventListener('pointerdown', (e) => { lienzo.setPointerCapture(e.pointerId); this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.impulso.set(0, 0); this.toque = this.dedos.size === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null; this.agarre = this.dedos.size === 1 && this.activa ? this.alApoyar(e.clientX, e.clientY) : null; });
    lienzo.addEventListener('pointerup', (e) => { const t = this.toque; this.toque = null; if (t && this.activa && e.timeStamp - t.t < 500) this.alTocar(t.x, t.y); });
    lienzo.addEventListener('pointermove', (e) => this.mover(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) lienzo.addEventListener(t, (e) => this.dedos.delete(e.pointerId));
    lienzo.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012), e.clientX, e.clientY); }, { passive: false });
    // Safari agranda la página entera con dos dedos si no se lo impide.
    for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  }
  girar() { this.giroPedido += Math.PI / 2; }
  tamano(w: number, h: number) { this.aspecto = w / h; this.filas = h; }

  /** Punto del suelo que está bajo un punto de la pantalla, a cierta altura sobre el centro de la vista. */
  enSuelo(x: number, y: number, sube = 0): THREE.Vector3 | null { const d = new THREE.Vector3(); this.centro.y += sube; const bien = this.suelo(x, y, d); this.centro.y -= sube; return bien ? d : null; }
  /** Lleva la vista a un lugar. */
  irA(este: number, sur: number) { this.seguido = null; this.acercando = false; this.impulso.set(0, 0); this.centro.x = este; this.centro.z = sur; }
  /** Va hasta alguien, se acerca si estaba lejos y lo acompaña hasta que se arrastre el mapa. */
  seguir(quien: () => { x: number; z: number } | undefined) { this.seguido = quien; this.acercando = this.distancia > PERSONA; this.impulso.set(0, 0); }
  private suelo(x: number, y: number, d: THREE.Vector3): boolean {
    const r = this.lienzo.getBoundingClientRect();
    this.rayo.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.cam);
    this.plano.constant = -this.centro.y;
    return !!this.rayo.ray.intersectPlane(this.plano, d);
  }
  private arrastrar(ax: number, ay: number, bx: number, by: number) {
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    if (!this.suelo(ax, ay, a) || !this.suelo(bx, by, b)) return;
    a.sub(b); this.centro.x += a.x; this.centro.z += a.z;
    this.impulso.lerp(new THREE.Vector2(a.x, a.z), 0.4);
    this.colocar();
  }
  private zoom(f: number, x: number, y: number) {
    this.acercando = false;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    const antes = this.suelo(x, y, a);
    this.distancia = Math.min(LEJOS, Math.max(CERCA, this.distancia * f)); this.colocar();
    if (antes && this.suelo(x, y, b)) { this.centro.x += a.x - b.x; this.centro.z += a.z - b.z; this.colocar(); }
  }
  private mover(e: PointerEvent) {
    const d = this.dedos.get(e.pointerId); if (!d || !this.activa) return;
    // Un dedo nunca está del todo quieto: hasta 9 puntos sigue siendo un toque.
    if (this.toque) { if (Math.hypot(e.clientX - this.toque.x, e.clientY - this.toque.y) < 9) return; this.toque = null; }
    const otros = [...this.dedos].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    if (!otros.length && this.agarre) this.agarre(e.clientX, e.clientY);
    else if (!otros.length) { this.seguido = null; this.acercando = false; this.arrastrar(d.x, d.y, e.clientX, e.clientY); }
    else {
      const o = otros[0], antes = Math.hypot(d.x - o.x, d.y - o.y), ahora = Math.hypot(e.clientX - o.x, e.clientY - o.y);
      const mx = (o.x + d.x) / 2, my = (o.y + d.y) / 2, nx = (o.x + e.clientX) / 2, ny = (o.y + e.clientY) / 2;
      this.arrastrar(mx, my, nx, ny); this.impulso.set(0, 0);
      if (ahora > 10 && antes > 10) this.zoom(antes / ahora, nx, ny);
    }
    d.x = e.clientX; d.y = e.clientY;
  }
  /** Mitad del ancho y del fondo de suelo que entran en la pantalla, en metros. */
  vista(): { ancho: number; fondo: number } { const h = this.distancia * 0.268; return { ancho: h * this.aspecto, fondo: h / Math.sin(INCLINACION) }; }
  /** Lugar de la pantalla donde cae un punto del mundo. */
  aPantalla(p: THREE.Vector3): { x: number; y: number } {
    const r = this.lienzo.getBoundingClientRect(), v = p.clone().project(this.cam);
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  }
  colocar() {
    const c = this.centro, m = 4;
    c.x = Math.min(this.limite.ancho - m, Math.max(m, c.x)); c.z = Math.min(this.limite.alto - m, Math.max(m, c.z));
    const alto = this.distancia * 0.536, px = alto / this.filas, k = this.cam;
    k.top = alto / 2; k.bottom = -k.top; k.right = k.top * this.aspecto; k.left = -k.right; k.updateProjectionMatrix();
    const h = Math.cos(INCLINACION) * 130, atras = new THREE.Vector3(Math.sin(this.giro) * h, Math.sin(INCLINACION) * 130, Math.cos(this.giro) * h);
    k.position.copy(c).add(atras); k.lookAt(c.x, c.y, c.z); k.updateMatrixWorld();
    const der = new THREE.Vector3().setFromMatrixColumn(k.matrixWorld, 0), arr = new THREE.Vector3().setFromMatrixColumn(k.matrixWorld, 1);
    const a = k.position.dot(der) / px, b = k.position.dot(arr) / px;
    this.corre.set(a - Math.round(a), b - Math.round(b));
    k.position.addScaledVector(der, -this.corre.x * px).addScaledVector(arr, -this.corre.y * px); k.updateMatrixWorld();
  }
  actualizar(dt: number) {
    this.giro += (this.giroPedido - this.giro) * (1 - Math.exp(-dt * 7));
    if (Math.abs(this.giroPedido - this.giro) < 1e-4) this.giro = this.giroPedido;
    const va = this.activa && !this.dedos.size ? this.seguido?.() : null;
    if (va === undefined) { this.seguido = null; this.acercando = false; }
    if (va) {
      const k = 1 - Math.exp(-dt * 5); this.centro.x += (va.x - this.centro.x) * k; this.centro.z += (va.z - this.centro.z) * k;
      if (this.acercando) { this.distancia += (PERSONA - this.distancia) * k; if (this.distancia - PERSONA < 0.1) this.acercando = false; }
    }
    if (!this.dedos.size && this.impulso.lengthSq() > 1e-6) {
      this.centro.x += this.impulso.x; this.centro.z += this.impulso.y; this.impulso.multiplyScalar(Math.exp(-dt * 5.5));
    } else if (this.dedos.size) this.impulso.multiplyScalar(Math.exp(-dt * 9));
    this.centro.y += (Math.max(0, this.altura(this.centro.x, this.centro.z)) - this.centro.y) * (1 - Math.exp(-dt * 4));
  }
}
