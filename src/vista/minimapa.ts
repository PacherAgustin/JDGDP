import type { Aldea } from '../sim/aldea';
import { CELDA } from '../sim/mapa';
import { U } from './ambiente';
import type { Camara } from './camara';

const LADO = 116, K = 2;
/** El mapa entero en chico, girado como la vista. Al tocarlo, la cámara va a ese lugar. */
export class Minimapa {
  private x: CanvasRenderingContext2D; private fondo = document.createElement('canvas'); private hecho = '';
  constructor(lienzo: HTMLCanvasElement, private aldea: Aldea, private cam: Camara) {
    lienzo.width = lienzo.height = LADO * K; lienzo.style.width = lienzo.style.height = `${LADO}px`; this.x = lienzo.getContext('2d')!;
    this.fondo.width = aldea.ancho; this.fondo.height = aldea.alto;
    let activo = false; const ir = (e: PointerEvent) => { const r = lienzo.getBoundingClientRect(), p = this.lugar(((e.clientX - r.left) / r.width - 0.5) * LADO, ((e.clientY - r.top) / r.height - 0.5) * LADO); cam.irA(p[0], p[1]); };
    lienzo.addEventListener('pointerdown', (e) => { activo = true; lienzo.setPointerCapture(e.pointerId); ir(e); }); lienzo.addEventListener('pointermove', (e) => { if (activo) ir(e); });
    for (const t of ['pointerup', 'pointercancel'] as const) lienzo.addEventListener(t, () => { activo = false; });
  }
  private get escala() { return (LADO * 0.985) / Math.hypot(this.aldea.ancho, this.aldea.alto); }
  private lugar(px: number, py: number): [number, number] { const c = Math.cos(this.cam.giro), s = Math.sin(this.cam.giro), k = this.escala; return [this.aldea.ancho / 2 + (px * c + py * s) / k, this.aldea.alto / 2 + (-px * s + py * c) / k]; }
  private pintarFondo() {
    const a = this.aldea, clave = `${a.cambios} ${U.uNieve.value.toFixed(1)} ${U.uPasto.value.getHexString()}`; if (clave === this.hecho) return; this.hecho = clave;
    const f = this.fondo.getContext('2d')!, nieve = U.uNieve.value > 0.5, pasto = nieve ? '#b9c0c0' : `#${U.uPasto.value.getHexString()}`, color: Record<number, string> = { [CELDA.agua]: '#3e758b', [CELDA.orilla]: '#a39076', [CELDA.arbol]: nieve ? '#5b6a5c' : '#2b5a2a', [CELDA.piedra]: '#a0a1a0', [CELDA.tronco]: '#805f41' };
    a.celdas.forEach((c, i) => { f.fillStyle = color[c] ?? pasto; f.fillRect(i % a.ancho, Math.floor(i / a.ancho), 1, 1); });
  }
  dibujar() {
    this.pintarFondo(); const { x, aldea: a, cam } = this, k = this.escala * K, v = cam.vista();
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, LADO * K, LADO * K); x.imageSmoothingEnabled = false;
    // En la pantalla, la derecha es (cos, -sin) y abajo es (sin, cos) en este y sur.
    const c = Math.cos(cam.giro) * k, s = Math.sin(cam.giro) * k; x.setTransform(c, s, -s, c, (LADO * K) / 2, (LADO * K) / 2); x.translate(-a.ancho / 2, -a.alto / 2);
    x.drawImage(this.fondo, 0, 0);
    for (const e of a.edificios) { x.fillStyle = e.terminado ? '#ffd34d' : '#ff9a26'; const w = Math.max(3, e.ancho), h = Math.max(3, e.alto); x.fillRect(e.este - w / 2, e.sur - h / 2, w, h); }
    for (const g of a.gente) { x.fillStyle = '#2a1509'; x.beginPath(); x.arc(g.este, g.sur, 2.2, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(g.este, g.sur, 1.4, 0, 7); x.fill(); }
    // Lo que se ve en la pantalla.
    x.translate(cam.centro.x, cam.centro.z); x.rotate(-cam.giro); x.strokeStyle = '#fff6dc'; x.lineWidth = 1.2; x.strokeRect(-v.ancho, -v.fondo, 2 * v.ancho, 2 * v.fondo);
  }
}
