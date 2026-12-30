import { FUENTES, type Juntable, material, sirven, VIDA } from '../src/sim/cosas';
import { cuantos, pesoDe, pilas } from '../src/sim/inventario';
import { FUERZAS, Juego, type Opcion, RUMBOS } from '../src/sim/juego';
import { claveDe, zonaDe } from '../src/sim/mundo';
import { terminada } from '../src/sim/obras';
import { TICKS } from '../src/sim/reloj';

interface Meta { este: number; sur: number; hace: (o: Opcion) => boolean; clave: string }
/** Alguien que juega solo, con las mismas órdenes que los dedos: junta, toma agua, come, hace el hacha, la fogata y el refugio, y duerme de noche. "cuidado" en false: camina y junta, pero no se ocupa de su cuerpo. */
export class Superviviente {
  private desvio = 0; private lado = 1; private antes = { e: 0, s: 0 }; private trabado = 0; private malas = new Set<string>(); private apuro = 0; private explora = 0; private fallas = 0;
  /** Segundos seguidos sin nada útil para hacer, y el peor. */ ocioso = 0; peorOcio = 0; /** Cuándo consiguió cada cosa, en minutos despierto. */ logros: Record<string, number> = {}; private despierto = 0;
  constructor(readonly j: Juego, private cuidado = true) {}
  private mover(rumbo: number | null, paso: 1 | 2 | 3 = 1) { const p = this.j.pide; if (p.rumbo !== rumbo || (rumbo !== null && p.paso !== paso)) this.j.ordenar({ tipo: 'mover', rumbo, paso, fuerza: FUERZAS }); }
  private tiene(q: string) { return cuantos(this.j.inv, q); }
  private obra(clave: string) { return this.j.obras.find((o) => o.clave === clave); }
  /** Lo más cercano de una lista, mirando varias zonas alrededor. */
  /** Lo que haya en el suelo que sirva para eso: un material o un grupo. */
  private busca(que: string): Meta | null {
    const { j } = this, vale = sirven(que), l: Juntable = vale.some((q) => material(q).familia === 'rama') ? 'ramas' : (Object.keys(FUENTES) as Juntable[]).find((x) => FUENTES[x].da === que)!, p = j.persona, zx = zonaDe(p.este), zy = zonaDe(p.sur); let mejor: Meta | null = null, d = 1e9;
    for (let r = 0; r <= 3 && d > (r - 1) * 32; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue; const k = claveDe(zx + x, zy + y); for (const c of j.mundo.zona(zx + x, zy + y)[l]) { const q = Math.hypot(c.este - p.este, c.sur - p.sur); if (q < d && !this.malas.has(`${k}:${c.id}`) && vale.includes(j.da(l, c)) && j.quedan(l, k, c) > 0) { d = q; mejor = { este: c.este, sur: c.sur, clave: `${k}:${c.id}`, hace: (o) => o.que === 'juntar' && o.cosa === l }; } } }
    return mejor;
  }
  /** Con el cuerpo cargado, o si no hay apuro, busca un ojo de agua; si no hay cerca, toma de donde haya. */
  private agua(): Meta | null { const c = this.j.cuerpo; if (c.agua > 12 && c.veneno < 90) { const m = this.agua1(true, c.veneno > 40 ? 280 : c.veneno > 15 ? 170 : 90); if (m) return m; } return c.veneno > 85 && c.agua > 8 ? null : this.agua1(false, 260); }
  private agua1(limpia: boolean, lejos: number): Meta | null { const p = this.j.persona; for (let r = 1; r < lejos; r += r < 30 ? 1.5 : 4) for (let i = 0; i < 24; i++) { const g = i * 0.2618, e = p.este + Math.cos(g) * r, s = p.sur + Math.sin(g) * r; if (this.j.mundo.altura(e, s) < -0.04 && (!limpia || this.j.mundo.aguaLimpia(e, s))) return { este: e, sur: s, clave: 'agua', hace: (o) => o.que === 'beber' && (!limpia || o.icono === 'beber') }; } return null; }
  private junto(clave: string, que: Opcion['que']): Meta | null { const o = this.obra(clave); return o ? { este: o.este, sur: o.sur, clave, hace: (x) => x.que === que } : null; }
  /** Con la barra llena, o muy cargado, deja lo que menos falta hace: con mucho peso nada tan lento que no llega. */
  private haceLugar() { const m = this.j.inv.barra; if (m.some((x) => !x) && pesoDe(this.j.inv) < VIDA.peso.libre) return; const i = m.findIndex((x) => x && (x.que === 'fibras' ? this.obra('refugio') : x.que === 'gruesa' || x.que === 'palo' || x.que.startsWith('ramita'))); if (i >= 0) this.j.ordenar({ tipo: 'dejar', lugar: i }); }
  private decide(): Meta | 'quieto' | null {
    const { j } = this, c = j.cuerpo, h = j.hora, refugio = this.obra('refugio'), fogata = this.obra('fogata'), bulto = j.bultos.find((b) => !b.muerte && b.desde <= j.tick && Object.keys(b.cosas).some((q) => this.tiene(q) < 12 && ['vara', 'ramas', 'piedra', 'bayas'].includes(q)) && Math.hypot(b.este - j.persona.este, b.sur - j.persona.sur) < 25);
    if (this.cuidado) {
      const noche = h > 20.5 || h < 5, come = pilas(j.inv).find(({ p }) => material(p.que).alimento); if (c.comida < 70 && come) { j.ordenar({ tipo: 'comer', lugar: come.de }); return 'quieto'; }
      if (c.agua < 45 || (h > 18 && h < 20.5 && c.agua < 75)) return this.agua();
      if (c.comida < 45 && c.agua > 30) { const b = this.busca('bayas'); if (b) return b; }
      if (fogata && terminada(fogata) && (fogata.lena ?? 0) < (c.calor < 45 && c.mojado > 0.3 ? 2 : 9) && (h > 19 || h < 5 || c.calor < 60)) return this.tiene('cualquier-rama') ? this.junto('fogata', 'lena') : this.busca('cualquier-rama');
      if (refugio && terminada(refugio) && (noche || c.energia < 25)) return this.junto('refugio', 'dormir');
      if ((c.energia < 12 || (noche && c.energia < 60)) && !refugio) { j.ordenar({ tipo: 'dormir' }); return 'quieto'; }
      if (c.calor < 45 && fogata?.lena) { if (Math.hypot(fogata.este - j.persona.este, fogata.sur - j.persona.sur) < 2) return 'quieto'; return { este: fogata.este, sur: fogata.sur, clave: 'fuego', hace: () => false }; }
    }
    if (bulto) return { este: bulto.este, sur: bulto.sur, clave: `bulto${bulto.id}`, hace: (o) => o.que === 'agarrar' };
    if (!this.tiene('hacha')) { if (!this.tiene('mango')) return this.busca('mango'); if (this.tiene('piedra') < 1) return this.busca('piedra'); if (this.tiene('fibras') < 3) return this.busca('fibras'); j.ordenar({ tipo: 'fabricar', clave: 'hacha' }); return 'quieto'; }
    for (const [clave, pide] of [['fogata', { piedra: 6, 'cualquier-rama': 5 }], ['refugio', { fibras: 16, 'ramas-largas': 10 }]] as const) {
      const o = this.obra(clave); if (o && terminada(o)) continue; if (o) { const q = j.opcion(); if (q?.falta) return this.busca(q.falta); return this.junto(clave, 'construir'); }
      for (const [q, n] of Object.entries(pide)) if (this.tiene(q) < n) return this.busca(q);
      const f = clave === 'refugio' && this.fallas < 12 ? this.obra('fogata') : undefined; if (f && Math.hypot(f.este - j.persona.este, f.sur - j.persona.sur) > 5) return { este: f.este + 3.5, sur: f.sur, clave: 'casa', hace: () => false };
      const l = j.probarLugar(clave, 'sur'); if (!l.motivo) { j.ordenar({ tipo: 'colocar', clave, orientacion: 'sur' }); return 'quieto'; } this.fallas++; this.explora += this.fallas % 7 ? 2 : 11; return null;
    }
    if (this.tiene('bayas') < 60) { const b = this.busca('bayas'); if (b) return b; } if (this.tiene('ramas-largas') < 14) return this.busca('ramas-largas');
    return 'quieto';
  }
  segundo() {
    const { j } = this, p = j.persona;
    if (j.duerme) { for (let i = 0; i < TICKS; i++) j.avanzar(); return; }
    this.despierto++; for (const o of j.obras) if (terminada(o)) this.logros[o.clave] ??= this.despierto / 60; if (this.tiene('hacha')) this.logros.hacha ??= this.despierto / 60;
    if (j.accion) { this.ocioso = 0; for (let i = 0; i < TICKS; i++) j.avanzar(); return; }
    this.haceLugar(); const m = this.decide(); 
    if (m === 'quieto') { this.mover(null); this.ocioso = j.accion || j.duerme ? 0 : this.ocioso + 1; this.peorOcio = Math.max(this.peorOcio, this.ocioso); for (let i = 0; i < TICKS; i++) j.avanzar(); return; }
    this.ocioso = 0; const g = m ? Math.atan2(m.este - p.este, -(m.sur - p.sur)) : this.explora * 0.1, d = m ? Math.hypot(m.este - p.este, m.sur - p.sur) : 9, r = ((Math.round((g / (2 * Math.PI)) * RUMBOS + this.desvio) % RUMBOS) + RUMBOS) % RUMBOS;
    for (let i = 0; i < TICKS; i++) {
      const o = i % 5 === 0 && m ? j.opcion() : null; if (o && m!.hace(o) && (!o.falta)) { this.mover(null); j.ordenar({ tipo: 'mano' }); if (!j.accion) { this.malas.add(m!.clave); for (let k = 0; k < TICKS; k++) j.avanzar(); } this.apuro = 0; this.desvio = 0; break; }
      this.mover(d < 1.1 && !this.desvio && i > 8 ? null : r); j.avanzar();
    }
    const fue = Math.hypot(p.este - this.antes.e, p.sur - this.antes.s); this.antes = { e: p.este, s: p.sur };
    if (fue < 0.8 && !j.accion) { this.trabado++; this.desvio = this.lado * (18 + (this.trabado % 5) * 9); if (this.trabado % 6 === 0) this.lado = -this.lado; } else { this.desvio *= 0.5; if (Math.abs(this.desvio) < 4) this.desvio = 0; }
    if (m && !j.accion && ++this.apuro > 90) { this.malas.add(m.clave); this.apuro = 0; } if (!m) this.explora++;
  }
}
